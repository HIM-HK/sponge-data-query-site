# 海绵数据查询站

当前开放 4 个数据分区：

- **B 站**：用户资料、直播间、投稿列表、视频详情、评论区
- **天气**：实时天气、温度、风力与气象预警（建议填写城市名称；留空则按服务器出口 IP 定位）
- **电影**：实时电影票房大盘与影片票房排行，支持按片名关键词、上映状态、上映时长筛选，按票房/排片/上座率/场均人次/累计票房排序，并可调整显示数量
- **翻译**：多语言文本翻译，自动识别源语言，支持 100 多种目标语言

## 本地运行

安装 Node.js 22 或更新版本后，双击 `start.bat`。也可以在项目目录运行：

```powershell
npm ci
npm run dev
```

本地开发时，Vite 会将 `/api/bilibili/*`、`/api/weather`、`/api/movie`、`/api/translate` 转发到 uapis.cn。

## 部署到 Netlify（推荐）

仓库根目录的 `netlify.toml` 已配置好构建与代理：

- 构建命令 `npm run build`，发布目录 `dist`，Node.js 22。
- `/api/bilibili/*` 以 `200` 状态重写到 `https://uapis.cn/api/v1/social/bilibili/:splat`，静态站点与接口代理同域，因此不需要额外处理跨域，也不需要单独配置环境变量。
- `/api/weather` 重写到 `https://uapis.cn/api/v1/misc/weather`。
- `/api/movie` 重写到 `https://uapis.cn/api/v1/misc/movie-box-office`。
- `/api/translate` 通过 `netlify/functions/translate.mjs` 转发 POST JSON 请求到 `https://uapis.cn/api/v1/translate/text`（因为翻译接口使用 POST，且 uapis.cn 不直接允许浏览器跨域调用）。

部署步骤：

1. 在 [Netlify](https://app.netlify.com) 选择 **Add new site → Import an existing project**，连接 GitHub 仓库 `HIM-HK/sponge-data-query-site`。
2. 构建设置会自动读取 `netlify.toml`，直接确认部署即可。
3. 之后每次推送到 `main`，Netlify 会自动重新构建发布。

如使用自定义域名或其他域名，只要仍由 Netlify 站点提供服务，代理同样可用。

## GitHub Pages（仅静态镜像）

仓库仍保留 `.github/workflows/pages.yml`，推送到 `main` 后会把纯静态页面发布到 GitHub Pages。由于 GitHub Pages 只托管静态文件、不提供 API 反向代理，而 uapis.cn 不允许浏览器跨域直接调用，GitHub Pages 版本只能浏览页面，查询功能会提示缺少线上 API 代理。

如果需要在 GitHub Pages 上也能查询，可以在仓库 **Settings → Secrets and variables → Actions → Variables** 设置 `VITE_API_BASE_URL` 指向一个允许跨域的代理服务。代理地址不要设置为 uapis.cn 本身。

## 其他平台

本地开发时，Vite 会将 `/api/bilibili/*`、`/api/weather`、`/api/movie`、`/api/translate` 转发到 uapis.cn；`npm run preview` 同样带有这些代理。任何支持同域反向代理或 Serverless Function 的静态托管平台都可以按同样思路部署，把相同路径转发到对应的 uapis.cn 接口即可。