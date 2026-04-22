import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FeeBreakdown } from '@/lib/fees';

const BAR_COLORS = ['#34d399', '#10b981', '#059669', '#047857', '#065f46', '#064e3b'];

export function FeeResults({ result }: { result: FeeBreakdown }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card">
        <h3 className="text-sm font-medium text-neutral-300">按交易对</h3>
        <div className="mt-3 h-64">
          <ResponsiveContainer>
            <BarChart data={result.bySymbol.slice(0, 8)}>
              <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
              <XAxis dataKey="symbol" tick={{ fill: '#a3a3a3', fontSize: 11 }} />
              <YAxis tick={{ fill: '#a3a3a3', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: '#171717',
                  border: '1px solid #262626',
                  borderRadius: 8,
                }}
                formatter={(v: number) => [`$${v.toFixed(2)}`, '手续费']}
              />
              <Bar dataKey="usd" radius={[4, 4, 0, 0]}>
                {result.bySymbol.slice(0, 8).map((_, i) => (
                  <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="text-sm font-medium text-neutral-300">按日</h3>
        <div className="mt-3 h-64">
          <ResponsiveContainer>
            <BarChart data={result.byDay}>
              <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: '#a3a3a3', fontSize: 10 }} />
              <YAxis tick={{ fill: '#a3a3a3', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: '#171717',
                  border: '1px solid #262626',
                  borderRadius: 8,
                }}
                formatter={(v: number) => [`$${v.toFixed(2)}`, '手续费']}
              />
              <Bar dataKey="usd" fill="#34d399" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card md:col-span-2">
        <h3 className="text-sm font-medium text-neutral-300">手续费币种构成</h3>
        <div className="mt-3 overflow-hidden rounded-lg border border-neutral-800">
          <table className="w-full text-sm">
            <thead className="bg-neutral-900 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-3 py-2 text-left">币种</th>
                <th className="px-3 py-2 text-right">数量</th>
                <th className="px-3 py-2 text-right">折合 USD</th>
              </tr>
            </thead>
            <tbody>
              {result.byAsset.map((row) => (
                <tr key={row.asset} className="border-t border-neutral-800">
                  <td className="px-3 py-2 font-mono">{row.asset}</td>
                  <td className="px-3 py-2 text-right font-mono">{row.amount.toFixed(8)}</td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-400">
                    {row.usd === null ? '—' : `$${row.usd.toFixed(2)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
