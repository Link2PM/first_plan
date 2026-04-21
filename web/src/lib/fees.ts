import type { BinanceTrade } from '@/exchanges/binance';

const STABLES = new Set(['USDT', 'USDC', 'BUSD', 'FDUSD', 'TUSD', 'DAI']);

// Convert a (asset, amount) pair into USD using a price table. We approximate
// stablecoins as $1 and look up everything else against USDT first, then BTC.
export function toUsd(
  asset: string,
  amount: number,
  prices: Record<string, number>,
): number | null {
  if (STABLES.has(asset)) return amount;
  const direct = prices[`${asset}USDT`];
  if (direct) return amount * direct;
  const viaBtc = prices[`${asset}BTC`];
  const btcUsd = prices['BTCUSDT'];
  if (viaBtc && btcUsd) return amount * viaBtc * btcUsd;
  return null;
}

export interface FeeBreakdown {
  totalUsd: number;
  unconvertedAssets: string[]; // assets we couldn't price
  bySymbol: Array<{ symbol: string; usd: number; trades: number }>;
  byAsset: Array<{ asset: string; amount: number; usd: number | null }>;
  byDay: Array<{ date: string; usd: number }>;
  totalTrades: number;
  totalVolumeUsd: number;
}

export function summarizeFees(
  trades: BinanceTrade[],
  prices: Record<string, number>,
): FeeBreakdown {
  const bySymbol = new Map<string, { usd: number; trades: number }>();
  const byAsset = new Map<string, number>();
  const byDay = new Map<string, number>();
  const unconverted = new Set<string>();
  let totalUsd = 0;
  let totalVolumeUsd = 0;

  for (const t of trades) {
    const fee = Number(t.commission);
    const feeUsd = toUsd(t.commissionAsset, fee, prices);
    byAsset.set(t.commissionAsset, (byAsset.get(t.commissionAsset) ?? 0) + fee);

    if (feeUsd === null) {
      unconverted.add(t.commissionAsset);
    } else {
      totalUsd += feeUsd;
      const cur = bySymbol.get(t.symbol) ?? { usd: 0, trades: 0 };
      bySymbol.set(t.symbol, { usd: cur.usd + feeUsd, trades: cur.trades + 1 });
      const day = new Date(t.time).toISOString().slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + feeUsd);
    }
    // Trade volume: quoteQty is the trade value in the quote asset; we approximate
    // USD by treating the quote like an asset (works perfectly for *USDT pairs).
    const quote = t.symbol.match(/(USDT|USDC|BUSD|FDUSD|BTC|ETH|BNB)$/)?.[1];
    if (quote) {
      const volUsd = toUsd(quote, Number(t.quoteQty), prices);
      if (volUsd) totalVolumeUsd += volUsd;
    }
  }

  return {
    totalUsd,
    unconvertedAssets: [...unconverted],
    bySymbol: [...bySymbol.entries()]
      .map(([symbol, v]) => ({ symbol, ...v }))
      .sort((a, b) => b.usd - a.usd),
    byAsset: [...byAsset.entries()].map(([asset, amount]) => ({
      asset,
      amount,
      usd: toUsd(asset, amount, prices),
    })),
    byDay: [...byDay.entries()]
      .map(([date, usd]) => ({ date, usd }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    totalTrades: trades.length,
    totalVolumeUsd,
  };
}

// Translate the dollar number into something visceral. The thresholds are
// intentionally coarse — the goal is emotional resonance, not precision.
export function feeAnalogy(usd: number): string {
  if (usd < 1) return '不到一杯白开水';
  if (usd < 10) return `约 ${Math.round(usd / 5)} 杯瑞幸咖啡`;
  if (usd < 50) return `约 ${Math.round(usd / 8)} 杯星巴克`;
  if (usd < 200) return `约 ${Math.round(usd / 50)} 顿外卖`;
  if (usd < 1000) return `约 ${(usd / 200).toFixed(1)} 件优衣库外套`;
  if (usd < 10_000) return `约 ${(usd / 1200).toFixed(1)} 部 iPhone`;
  return `约 ${(usd / 30_000).toFixed(1)} 辆比亚迪海鸥`;
}
