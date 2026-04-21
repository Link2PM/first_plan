import { useState } from 'react';
import { getProxyBase, setProxyBase } from '@/lib/config';

// Lets the user point the app at their own Cloudflare Worker. We never send
// API keys here — only at request time — so entering a URL is low-risk, but
// we still remind the user that whoever owns the proxy sees their traffic.
export function ProxySettings({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState(getProxyBase());
  const [status, setStatus] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  async function test() {
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch(`${value.replace(/\/$/, '')}/api/v3/ping`);
      if (res.ok) setStatus('✓ 代理连通，Binance 可达');
      else setStatus(`✗ 代理返回 ${res.status}`);
    } catch (e) {
      setStatus(`✗ 请求失败：${(e as Error).message}`);
    } finally {
      setTesting(false);
    }
  }

  function save() {
    setProxyBase(value);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="card w-full max-w-lg">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold">代理地址设置</h3>
            <p className="mt-1 text-xs text-neutral-400">
              浏览器无法直接跨域调用 Binance 的签名接口，需要一个无状态代理来转发。
            </p>
          </div>
          <button className="text-neutral-500 hover:text-neutral-300" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div>
            <label className="label">代理 Base URL</label>
            <input
              className="input font-mono"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://feelens-proxy.your-name.workers.dev"
            />
          </div>
          {status && (
            <div
              className={`text-xs ${
                status.startsWith('✓') ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {status}
            </div>
          )}
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={test} disabled={testing || !value}>
              {testing ? '测试中…' : '测试连通性'}
            </button>
            <button className="btn-primary flex-1" onClick={save}>
              保存
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-neutral-800 bg-neutral-950/50 p-3 text-xs leading-relaxed text-neutral-400">
          <div className="font-medium text-neutral-300">如何获得一个代理地址？</div>
          <ol className="mt-2 list-decimal space-y-1 pl-4">
            <li>注册 Cloudflare 账号（免费）</li>
            <li>
              在仓库里加两个 secret：<code className="text-emerald-400">CLOUDFLARE_API_TOKEN</code>{' '}
              和 <code className="text-emerald-400">CLOUDFLARE_ACCOUNT_ID</code>
            </li>
            <li>
              手动触发 <code>Deploy Worker</code> workflow，几秒后即有一个{' '}
              <code>*.workers.dev</code> 链接
            </li>
          </ol>
          <div className="mt-3 text-neutral-500">
            注：代理能看到你向 Binance 发送的 URL 和时间戳，但 API Secret 是在浏览器完成 HMAC 签名的，
            <span className="text-emerald-400"> 从不经过代理</span>。
          </div>
        </div>
      </div>
    </div>
  );
}
