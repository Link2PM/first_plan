// Binance Spot client. Signs requests in the browser; the proxy is unaware of
// the secret because it only forwards already-signed URLs and the X-MBX-APIKEY
// header. The proxy never receives the secret in any form.

import { getProxyBase } from '@/lib/config';

export interface BinanceTrade {
  symbol: string;
  id: number;
  orderId: number;
  price: string;
  qty: string;
  quoteQty: string;
  commission: string;
  commissionAsset: string;
  time: number;
  isBuyer: boolean;
  isMaker: boolean;
}

export interface AccountInfo {
  canTrade: boolean;
  canWithdraw: boolean;
  canDeposit: boolean;
  balances: Array<{ asset: string; free: string; locked: string }>;
}

async function hmacSHA256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function handleError(res: Response, path: string): Promise<never> {
  const body = await res.text();
  // Binance errors come back as {"code": -1234, "msg": "..."}. A 5xx with an
  // empty body almost always means the proxy couldn't reach Binance at all
  // (geo-block, DNS, or the Worker isn't deployed).
  let detail = body;
  try {
    const parsed = JSON.parse(body);
    if (parsed.msg) detail = `${parsed.msg}${parsed.code ? ` (code ${parsed.code})` : ''}`;
  } catch {
    // not JSON — keep raw body
  }
  if (!detail.trim()) {
    if (res.status >= 500) {
      detail = '代理无法连接到 Binance。你的网络可能无法访问 api.binance.com —— 请在右上角「代理」里部署并配置 Cloudflare Worker。';
    } else {
      detail = '(无响应内容)';
    }
  }
  throw new Error(`Binance ${path} ${res.status}: ${detail}`);
}

async function signedGet<T>(
  path: string,
  params: Record<string, string | number>,
  apiKey: string,
  apiSecret: string,
): Promise<T> {
  const query = new URLSearchParams({
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    timestamp: String(Date.now()),
    recvWindow: '10000',
  });
  const signature = await hmacSHA256Hex(apiSecret, query.toString());
  query.set('signature', signature);
  let res: Response;
  try {
    res = await fetch(`${getProxyBase()}${path}?${query.toString()}`, {
      headers: { 'X-MBX-APIKEY': apiKey },
    });
  } catch (e) {
    throw new Error(`代理请求失败：${(e as Error).message}。请检查「代理」地址是否配置正确。`);
  }
  if (!res.ok) await handleError(res, path);
  return (await res.json()) as T;
}

async function publicGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const qs = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)]),
  ).toString();
  const base = getProxyBase();
  const url = qs ? `${base}${path}?${qs}` : `${base}${path}`;
  let res: Response;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error(`代理请求失败：${(e as Error).message}`);
  }
  if (!res.ok) await handleError(res, path);
  return (await res.json()) as T;
}

// Hits Binance's public /api/v3/time through the configured proxy. Useful as a
// quick health probe that touches the full network path without needing a key.
export async function pingBinance(): Promise<{ ok: boolean; detail: string }> {
  try {
    const data = await publicGet<{ serverTime: number }>('/api/v3/time');
    const skew = Math.abs(Date.now() - data.serverTime);
    return {
      ok: true,
      detail: `代理可达 Binance，服务端时间差 ${skew}ms${skew > 10_000 ? '（⚠️ 时钟偏差过大，可能签名失败）' : ''}`,
    };
  } catch (e) {
    return { ok: false, detail: (e as Error).message };
  }
}

export async function getAccountInfo(apiKey: string, apiSecret: string): Promise<AccountInfo> {
  return signedGet('/api/v3/account', {}, apiKey, apiSecret);
}

// Fetch all trades for a symbol in [startMs, endMs]. Binance requires paging
// when results exceed 1000; we walk forward by `fromId` to be exhaustive.
export async function getMyTrades(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  startMs: number,
  endMs: number,
): Promise<BinanceTrade[]> {
  const all: BinanceTrade[] = [];
  // Binance caps a single window to ~24h when both startTime/endTime are set,
  // so chunk by day to be safe.
  const DAY = 24 * 60 * 60 * 1000;
  for (let cursor = startMs; cursor < endMs; cursor += DAY) {
    const windowEnd = Math.min(cursor + DAY, endMs);
    let fromId: number | undefined;
    // Inner page loop within this 24h window.
    while (true) {
      const params: Record<string, string | number> = {
        symbol,
        limit: 1000,
        startTime: cursor,
        endTime: windowEnd,
      };
      if (fromId !== undefined) {
        // When fromId is set Binance ignores startTime/endTime, so don't combine.
        delete params.startTime;
        delete params.endTime;
        params.fromId = fromId;
      }
      const page = await signedGet<BinanceTrade[]>(
        '/api/v3/myTrades',
        params,
        apiKey,
        apiSecret,
      );
      if (page.length === 0) break;
      all.push(...page);
      if (page.length < 1000) break;
      fromId = page[page.length - 1].id + 1;
    }
  }
  // Dedupe by id in case fromId paging overlaps.
  const byId = new Map(all.map((t) => [t.id, t]));
  return [...byId.values()].filter((t) => t.time >= startMs && t.time <= endMs);
}

// All current spot prices, keyed by symbol.
export async function getAllPrices(): Promise<Record<string, number>> {
  const arr = await publicGet<Array<{ symbol: string; price: string }>>('/api/v3/ticker/price');
  return Object.fromEntries(arr.map((t) => [t.symbol, Number(t.price)]));
}
