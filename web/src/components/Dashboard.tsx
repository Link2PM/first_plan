import { useEffect, useState } from 'react';
import { fromSerialized, type StoredCredential } from '@/storage/db';
import { decryptString } from '@/crypto/vault';
import { getAllPrices, getMyTrades, type BinanceTrade } from '@/exchanges/binance';
import { feeAnalogy, summarizeFees, type FeeBreakdown } from '@/lib/fees';
import { FeeResults } from './FeeResults';

const DEFAULT_SYMBOLS = 'BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT';

export function Dashboard({
  credential,
  onRemove,
}: {
  credential: StoredCredential;
  onRemove: () => void;
}) {
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState<{ apiKey: string; apiSecret: string } | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [symbolsInput, setSymbolsInput] = useState(DEFAULT_SYMBOLS);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FeeBreakdown | null>(null);

  // Auto-clear decrypted secrets when the tab becomes hidden, as a small
  // belt-and-suspenders measure against shoulder-surfing / forgotten tabs.
  useEffect(() => {
    function onHide() {
      if (document.visibilityState === 'hidden') setUnlocked(null);
    }
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  async function unlock() {
    setUnlockError(null);
    try {
      const apiKey = await decryptString(fromSerialized(credential.apiKey), password);
      const apiSecret = await decryptString(fromSerialized(credential.apiSecret), password);
      setUnlocked({ apiKey, apiSecret });
      setPassword('');
    } catch (e) {
      setUnlockError((e as Error).message);
    }
  }

  async function calculate() {
    if (!unlocked) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const symbols = symbolsInput
        .split(/[\s,，]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      if (symbols.length === 0) throw new Error('请至少输入一个交易对');

      const endMs = Date.now();
      const startMs = endMs - days * 24 * 60 * 60 * 1000;

      const allTrades: BinanceTrade[] = [];
      for (let i = 0; i < symbols.length; i++) {
        const s = symbols[i];
        setProgress(`(${i + 1}/${symbols.length}) 拉取 ${s} 成交记录…`);
        const trades = await getMyTrades(unlocked.apiKey, unlocked.apiSecret, s, startMs, endMs);
        allTrades.push(...trades);
      }

      setProgress('换算 USD 价格…');
      const prices = await getAllPrices();
      const summary = summarizeFees(allTrades, prices);
      setResult(summary);
      setProgress('');
    } catch (e) {
      setError((e as Error).message);
      setProgress('');
    } finally {
      setBusy(false);
    }
  }

  if (!unlocked) {
    return (
      <div className="card mx-auto max-w-md">
        <h2 className="text-lg font-semibold">解锁 {credential.label}</h2>
        <p className="mt-1 text-sm text-neutral-400">
          输入主密码以在本地解密 API Key。密钥不会离开你的浏览器。
        </p>
        <div className="mt-4 space-y-3">
          <input
            className="input"
            type="password"
            placeholder="主密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && unlock()}
            autoFocus
          />
          {unlockError && <div className="text-sm text-red-400">{unlockError}</div>}
          <button className="btn-primary w-full" onClick={unlock} disabled={!password}>
            解锁
          </button>
          <button
            className="btn-ghost w-full text-xs"
            onClick={() => {
              if (confirm('确认删除这个本地账号？所有加密数据会被清除。')) onRemove();
            }}
          >
            删除此本地账号
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[260px]">
            <label className="label">交易对（逗号分隔）</label>
            <input
              className="input"
              value={symbolsInput}
              onChange={(e) => setSymbolsInput(e.target.value)}
              placeholder="BTCUSDT, ETHUSDT…"
            />
          </div>
          <div className="w-32">
            <label className="label">时间范围</label>
            <select
              className="input"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>近 7 天</option>
              <option value={30}>近 30 天</option>
              <option value={90}>近 90 天</option>
              <option value={180}>近 180 天</option>
              <option value={365}>近 1 年</option>
            </select>
          </div>
          <button className="btn-primary" onClick={calculate} disabled={busy}>
            {busy ? '计算中…' : '计算手续费'}
          </button>
        </div>
        {progress && <div className="mt-3 text-xs text-neutral-500">{progress}</div>}
        {error && (
          <div className="mt-3 rounded-lg border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-200">
            {error}
          </div>
        )}
      </div>

      {result && <ResultPanel result={result} days={days} />}
    </div>
  );
}

function ResultPanel({ result, days }: { result: FeeBreakdown; days: number }) {
  const pctOfVolume = result.totalVolumeUsd > 0
    ? (result.totalUsd / result.totalVolumeUsd) * 100
    : 0;

  return (
    <>
      <div className="card text-center">
        <div className="text-xs uppercase tracking-widest text-neutral-500">
          过去 {days} 天，你贡献了
        </div>
        <div className="mt-3 font-mono text-6xl font-bold tracking-tight text-emerald-400">
          ${result.totalUsd.toFixed(2)}
        </div>
        <div className="mt-3 text-sm text-neutral-300">手续费</div>
        <div className="mt-1 text-sm text-neutral-500">≈ {feeAnalogy(result.totalUsd)}</div>
        {result.totalVolumeUsd > 0 && (
          <div className="mt-4 text-xs text-neutral-500">
            占成交额 ${result.totalVolumeUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
            的 <span className="text-neutral-300">{pctOfVolume.toFixed(3)}%</span>，共{' '}
            {result.totalTrades} 笔成交
          </div>
        )}
        {result.unconvertedAssets.length > 0 && (
          <div className="mt-3 text-xs text-amber-400/80">
            未能换算 USD 的手续费币种：{result.unconvertedAssets.join(', ')}
          </div>
        )}
      </div>

      <FeeResults result={result} />
    </>
  );
}
