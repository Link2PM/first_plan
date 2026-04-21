import { useState } from 'react';
import { encryptString, scorePassword } from '@/crypto/vault';
import { db, toSerialized } from '@/storage/db';
import { getAccountInfo } from '@/exchanges/binance';

export function AddCredential({ onAdded }: { onAdded: () => void }) {
  const [label, setLabel] = useState('我的 Binance 主账号');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pw = scorePassword(password);

  async function submit() {
    setError(null);
    if (password !== confirm) return setError('两次密码输入不一致');
    if (pw.score < 2) return setError('主密码强度不够，请至少 12 位混合字符');
    if (!apiKey || !apiSecret) return setError('请填写 API Key 和 Secret');

    setBusy(true);
    try {
      // Probe permissions before persisting. If the key can trade or withdraw,
      // refuse to save it — only read-only keys are acceptable for this app.
      const info = await getAccountInfo(apiKey.trim(), apiSecret.trim());
      if (info.canTrade || info.canWithdraw) {
        throw new Error(
          '该 API Key 拥有交易或提现权限。为保护你的资金，请在 Binance 重新创建一个仅勾选「读取」的 Key。',
        );
      }

      const [encKey, encSecret] = await Promise.all([
        encryptString(apiKey.trim(), password),
        encryptString(apiSecret.trim(), password),
      ]);
      await db.credentials.add({
        exchange: 'binance',
        label: label.trim() || 'Binance',
        createdAt: Date.now(),
        apiKey: toSerialized(encKey),
        apiSecret: toSerialized(encSecret),
        permissionsChecked: {
          canTrade: info.canTrade,
          canWithdraw: info.canWithdraw,
          checkedAt: Date.now(),
        },
      });
      onAdded();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto max-w-xl">
      <h2 className="text-lg font-semibold">连接 Binance 账号</h2>
      <p className="mt-1 text-sm text-neutral-400">
        我们 <span className="text-emerald-400">不会</span> 把你的 API Key 上传到服务器。
        Key 在你的浏览器里用 AES-GCM 加密后存入 IndexedDB，只有你的主密码能解开。
      </p>

      <div className="mt-5 space-y-4">
        <div>
          <label className="label">账号标签</label>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div>
          <label className="label">API Key（只读权限）</label>
          <input
            className="input font-mono"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="在 Binance API 管理页创建，仅勾选「读取」"
          />
        </div>
        <div>
          <label className="label">API Secret</label>
          <input
            className="input font-mono"
            type="password"
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
          />
        </div>
        <div className="border-t border-neutral-800 pt-4">
          <label className="label">主密码（用于加密上面的 Key）</label>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="12 位以上，混合大小写、数字、符号"
          />
          {password && (
            <div className="mt-1 text-xs text-neutral-500">
              强度：<span className="text-emerald-400">{pw.hint}</span>
            </div>
          )}
        </div>
        <div>
          <label className="label">再次输入主密码</label>
          <input
            className="input"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {error && (
          <div className="rounded-lg border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-200">
            {error}
          </div>
        )}
        <button className="btn-primary w-full" onClick={submit} disabled={busy}>
          {busy ? '验证中…' : '加密并保存'}
        </button>
      </div>

      <details className="mt-5 text-xs text-neutral-500">
        <summary className="cursor-pointer">如何创建只读 API Key？</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>登录 Binance → 头像 → API 管理</li>
          <li>创建 API → 选择「系统生成」</li>
          <li>权限只勾选「启用读取」，其余 <strong>全部不勾</strong></li>
          <li>复制 Key 与 Secret 粘贴到上方</li>
        </ol>
      </details>
    </div>
  );
}
