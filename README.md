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
web/      Vite + React + TS 前端（可部署到 GitHub Pages）
worker/   Cloudflare Worker，/proxy/binance 的无状态转发层
```

## 在线试用（GitHub Pages 部署流程）

本仓库的 `.github/workflows/deploy-pages.yml` 会在 push 时把前端自动发布到：

```
https://link2pm.github.io/first_plan/
```

**首次启用步骤**：
1. 仓库 Settings → Pages → Source 选 `GitHub Actions`
2. push 一次（或手动触发 `Deploy Pages` workflow）
3. 等 Actions 跑完，访问上面的 URL

## 部署 Cloudflare Worker 代理（必需）

浏览器无法直接跨域调用 Binance 签名接口，需要一个无状态代理。

**推荐：用仓库的 Actions 一键部署**
1. 注册 Cloudflare 账号，拿到 API Token（权限：`Workers Scripts: Edit`）和 Account ID
2. 仓库 Settings → Secrets → 添加：
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
3. 手动触发 `Deploy Worker` workflow
4. 部署完成后，Worker 的 URL 形如 `https://feelens-proxy.<子域>.workers.dev`

**或者本地部署**：
```bash
cd worker
npm install
npx wrangler login
npx wrangler deploy
```

**拿到 Worker URL 后**：打开前端页面 → 右上角「代理」→ 粘贴 URL → 测试连通性 → 保存。

## 本地开发

```bash
cd web
npm install
npm run dev     # http://localhost:5173 —— 已自动代理 Binance，无需额外配置
```

## 路线图（demo 之后）

- 接入 OKX / Bybit / Bitget
- 合约 / 杠杆 / 期权手续费
- 本地历史快照（看趋势）
- 「同样金额放进 BTC 持有」对比
