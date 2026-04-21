# FeeLens · 看清你的交易磨损

一个让加密用户「看见自己付出了多少手续费」的 Web/H5 应用。
连接交易所只读 API → 在浏览器本地加密保存 → 计算并可视化手续费支出。

## 安全模型

- **API Key 永不离开你的浏览器**：使用 Web Crypto API（AES-GCM + PBKDF2，20 万次迭代）以你的主密码为种子加密，密文存于 IndexedDB。
- **服务端只是无状态代理**：Cloudflare Worker 仅转发已签名的 Binance 请求，不读取参数、不写日志、不落库。
- **只接受只读 Key**：连接时探测 `canTrade` / `canWithdraw`，凡是有写权限的 Key 一律拒绝保存。
- **Tab 隐藏即清空**：解密后的明文 Key 仅存活在内存中，切走标签页就立即清除。

## 项目结构

```
web/      Vite + React + TS 前端（dev server 自带 Binance 代理）
worker/   Cloudflare Worker，生产环境的 /proxy/binance 转发层
```

## 快速开始

```bash
cd web
npm install
npm run dev          # http://localhost:5173
```

打开后：
1. 填入 Binance 的 **只读** API Key + Secret，再设一个本地主密码；
2. 选一段时间（默认近 30 天）和几个交易对；
3. 看见你贡献的 USD 手续费总额、按交易对/按日的分布、币种构成。

## 部署

- **前端**：`cd web && npm run build` → 把 `dist/` 丢到 Cloudflare Pages / Vercel / 任何静态托管。
- **代理**：`cd worker && npm install && npx wrangler deploy`，前端把 `/proxy/binance/*` 改写到 Worker 域名即可。

## 路线图（demo 之后）

- 接入 OKX / Bybit / Bitget
- 合约 / 永续手续费
- 本地历史快照（看趋势）
- 「同样金额放进 BTC 持有」对比
