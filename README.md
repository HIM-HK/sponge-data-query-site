# 海绵数据查询站

当前开放 B 站分区，包含用户资料、直播间、投稿、视频详情和评论查询；其他数据分区可在此基础上扩展。

## 本地运行

安装 Node.js 22 或更新版本后，双击 `start.bat`。也可以在项目目录运行：

```powershell
npm ci
npm run dev
```

本地开发时，Vite 会将 `/api/bilibili/*` 转发到 uapis.cn。

## 部署到 Netlify（推荐）

仓库根目录的 `netlify.toml` 已配置好构建与代理：

- 构建命令 `npm run build`，发布目录 `dist`，Node.js 22。
- `/api/bilibili/*` 以 `200` 状态重写到 `https://uapis.cn/api/v1/social/bilibili/:splat`，静态站点与接口代理同域，因此不需要额外处理跨域，也不需要单独的函数代码或环境变量。

部署步骤：

1. 在 [Netlify](https://app.netlify.com) 选择 **Add new site → Import an existing project**，连接 GitHub 仓库 `HIM-HK/sponge-data-query-site`。
2. 构建设置会自动读取 `netlify.toml`，直接确认部署即可。
3. 之后每次推送到 `main`，Netlify 会自动重新构建发布。

如使用自定义域名或其他域名，只要仍由 Netlify 站点提供服务，代理同样可用。

## GitHub Pages（仅静态镜像）

仓库仍保留 `.github/workflows/pages.yml`，推送到 `main` 后会把纯静态页面发布到 GitHub Pages。由于 GitHub Pages 只托管静态文件、不提供 API 反向代理，而 uapis.cn 不允许浏览器跨域直接调用，GitHub Pages 版本只能浏览页面，查询功能会提示缺少线上 API 代理。

如果需要在 GitHub Pages 上也能查询，可以在仓库 **Settings → Secrets and variables → Actions → Variables** 设置 `VITE_API_BASE_URL` 指向一个允许跨域的代理服务。代理地址不要设置为 uapis.cn 本身。

## 其他平台

本地开发时，Vite 会将 `/api/bilibili/*` 转发到 uapis.cn；`npm run preview` 同样带有该代理。任何支持同域反向代理或 Serverless Function 的静态托管平台都可以按同样思路部署，只需让 `/api/bilibili/*` 转发到 `https://uapis.cn/api/v1/social/bilibili/*`。