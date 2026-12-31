# 海绵数据查询站

当前开放 B 站分区，包含用户资料、直播间、投稿、视频详情和评论查询；其他数据分区可在此基础上扩展。

## 本地运行

安装 Node.js 22 或更新版本后，双击 `start.bat`。也可以在项目目录运行：

```powershell
npm ci
npm run dev
```

本地开发时，Vite 会将 `/api/bilibili/*` 转发到 uapis.cn。

## 发布到 GitHub Pages

仓库包含 `.github/workflows/pages.yml`。推送到 `main` 或 `master` 后，GitHub Actions 会构建并发布 `dist/`。首次发布前，在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **GitHub Actions**。

GitHub Pages 只托管静态文件，不提供 API 反向代理；uapis.cn 当前也没有允许浏览器跨域的响应头。仓库已包含固定转发到 uapis.cn 的 Cloudflare Worker。要部署它：

1. 在 Cloudflare 创建最小权限 API Token，授权当前账户的 Workers Scripts 编辑权限。
2. 在仓库 **Settings → Secrets and variables → Actions** 添加 Secret `CLOUDFLARE_API_TOKEN`，并添加 Variable `CLOUDFLARE_ACCOUNT_ID`。
3. 确认 Cloudflare 账户已启用 `workers.dev` 子域名，然后推送 `worker/` 或手动运行 **Deploy API Proxy Worker** workflow。
4. 将 Worker URL 加上 `/api/bilibili`，设为仓库 Variable `VITE_API_BASE_URL`。例如 `https://sponge-data-query-api.<你的 workers.dev 子域名>.workers.dev/api/bilibili`。

之后每次更新站点，Pages workflow 会读取该变量并自动构建发布。没有配置 Worker 地址时，静态页面仍可访问，但查询会提示缺少线上 API 代理。

没有配置代理时，静态页面仍可发布，但查询会提示缺少线上 API 代理。代理地址不要设置为 uapis.cn 本身，因为浏览器仍会受到 CORS 限制。