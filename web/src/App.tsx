import { useEffect, useState } from 'react';
import { db, type StoredCredential } from '@/storage/db';
import { AddCredential } from '@/components/AddCredential';
import { Dashboard } from '@/components/Dashboard';
import { ProxySettings } from '@/components/ProxySettings';

type Mode = 'loading' | 'empty' | 'ready';

export default function App() {
  const [mode, setMode] = useState<Mode>('loading');
  const [credential, setCredential] = useState<StoredCredential | null>(null);
  const [adding, setAdding] = useState(false);
  const [showProxy, setShowProxy] = useState(false);

  async function refresh() {
    const all = await db.credentials.toArray();
    if (all.length === 0) {
      setCredential(null);
      setMode('empty');
    } else {
      // Demo only supports a single credential at a time.
      setCredential(all[0]);
      setMode('ready');
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function removeCurrent() {
    if (credential?.id !== undefined) {
      await db.credentials.delete(credential.id);
      await refresh();
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-bold text-neutral-950">
              F
            </div>
            <div>
              <div className="text-sm font-semibold">FeeLens</div>
              <div className="text-[10px] uppercase tracking-widest text-neutral-500">
                看清你的交易磨损
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            {mode === 'ready' && credential && (
              <span className="hidden sm:inline">已连接：{credential.label}</span>
            )}
            <button
              className="btn-ghost text-xs"
              onClick={() => setShowProxy(true)}
              title="配置代理地址"
            >
              代理
            </button>
            {mode === 'ready' && credential && (
              <button
                className="btn-ghost text-xs"
                onClick={() => setAdding(true)}
                title="替换为新账号"
              >
                重新连接
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="px-4 py-8">
        {mode === 'loading' && (
          <div className="text-center text-sm text-neutral-500">加载中…</div>
        )}

        {mode === 'empty' && (
          <>
            <Hero />
            <div className="mt-8">
              <AddCredential onAdded={refresh} />
            </div>
          </>
        )}

        {mode === 'ready' && credential && !adding && (
          <Dashboard credential={credential} onRemove={removeCurrent} />
        )}

        {mode === 'ready' && adding && (
          <AddCredential
            onAdded={async () => {
              setAdding(false);
              await refresh();
            }}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-neutral-900 px-4 py-6 text-center text-xs text-neutral-600">
        所有 API Key 仅以 AES-GCM 密文形式存于本地浏览器 · 服务端仅作为无状态请求转发
      </footer>

      {showProxy && <ProxySettings onClose={() => setShowProxy(false)} />}
    </div>
  );
}

function Hero() {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        你今年给交易所付了多少 <span className="text-emerald-400">手续费</span>？
      </h1>
      <p className="mt-4 text-neutral-400">
        连接你的 Binance 只读 API，看清那些被忽略的交易磨损。
        <br />
        <span className="text-emerald-400">你的密钥永远不会离开这台设备。</span>
      </p>
    </div>
  );
}
