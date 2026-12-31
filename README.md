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

GitHub Pages 只托管静态文件，不提供 API 反向代理；uapis.cn 当前也没有允许浏览器跨域的响应头。要让线上查询工作，需要先准备一个允许 Pages 域名跨域访问的代理服务，将请求转发到 `https://uapis.cn/api/v1/social/bilibili/{接口名}`，然后在仓库 **Settings → Secrets and variables → Actions → Variables** 新建 `VITE_API_BASE_URL`，值设为代理地址前缀，例如 `https://api.example.com/api/bilibili`。

没有配置代理时，静态页面仍可发布，但查询会提示缺少线上 API 代理。代理地址不要设置为 uapis.cn 本身，因为浏览器仍会受到 CORS 限制。