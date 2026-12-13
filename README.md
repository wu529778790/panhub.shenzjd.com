# PanHub · 全网最全的网盘搜索

> 一个搜索框，搜遍全网网盘资源 —— 即搜即得、聚合去重、轻量部署

**在线体验**：<https://panhub.shenzjd.com>

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fwu529778790%2Fpanhub.shenzjd.com)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fwu529778790%2Fpanhub.shenzjd.com)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/wu529778790/panhub.shenzjd.com)

## ✨ 核心特性

- **多源聚合**：Telegram 频道 + 第三方插件，聚合去重、智能排序
- **一键获取**：接入转存的网盘可换取新分享链接，自动拼装各网盘官方口令；
  桌面端出**资源二维码**（扫码转手机端保存），移动端地址点开即用
- **访客可搜**：搜索不强制登录（匿名票据），登录卡点收敛到「获取」转存
- **链接探活**：疑似失效弱提示（琥珀角标），真实转存给结论，不误拦
- **今日更新**：首页聊天式消息流，展示官方账号最近转存并重新分享的资源，滚动加载
- **关于 / 隐私**：`#/about` 官方声明、`#/privacy` 数据处理说明
- **零运维**：纯静态页面，构建产物丢到任意静态托管即可运行
- **多端部署**：GitHub Pages（内置 CI）/ Cloudflare Workers / Vercel / Netlify / Docker

## 🧭 页面

站点没有引入 vue-router，用 hash 路由区分页面，部署在任意静态托管都不需要
写服务端回退规则：

| 地址 | 页面 |
|------|------|
| `/` | 搜索入口（含今日更新消息流） |
| `/#/about` | 官方声明 |
| `/#/privacy` | 隐私与数据处理说明 |

hash 路由对搜索引擎不可见（`#/about` 不是独立 URL），SEO 由官方站承担；
本工程启动时用 `src/seo.ts` 注入 canonical（自指当前部署）与 Organization /
WebSite 结构化数据，地址取 `document.baseURI`，不写死域名。

## ⚡ 一键部署

构建产物是纯静态的 `dist/`，三条设计让它「放哪儿都能跑」：`base` 用相对路径
（部署在 `/仓库名/` 子路径也正常）、hash 路由不需要服务端回退（刷新任何页面
都不会 404）、产物文件名不打 hash（覆盖即生效）。

先按需求选平台：

| 平台 | 部署方式 | 适合 |
|------|---------|------|
| GitHub Pages | fork 后推 `main` 自动发布（仓库内置 CI） | 零配置，有 GitHub 账号即可 |
| Cloudflare Workers | 点顶部按钮一键部署（内置 `wrangler.jsonc`） | 免费额度大、想绑自己的域名 |
| Vercel | 点顶部按钮一键部署 | 想快、需要预览部署 |
| Netlify | 点顶部按钮一键部署 | 同上 |
| Docker | 拉现成多架构镜像 | 自有 VPS / NAS / 软路由 |
| 任意静态托管 | 本地 `npm run build` 后上传 `dist/` | 已有托管空间 |

### GitHub Pages（零配置，仓库已内置自动部署）

不用授权任何第三方平台，fork 或直接用本仓库即可：推到 `main` 就自动构建并发布。
Action 会尝试自动开启 Pages，若因仓库权限导致失败，手动开一次：

1. 打开仓库 **Settings → Pages**，**Source** 选 **GitHub Actions**
2. 到 **Actions** 页等 `Deploy to GitHub Pages` 跑完
3. 访问 `https://<用户名>.github.io/<仓库名>/`

> 项目站点部署在仓库子路径下，产物的相对路径已处理好，不需要改 `base`。

### Cloudflare

点顶部 **Deploy to Cloudflare** 按钮，授权后向导会克隆仓库并跑 `npm run build`
（配置在 `wrangler.jsonc`，托管方式是 Workers 静态资产）。也可以在本地手动：

```bash
npm ci && npm run build
npx wrangler deploy
```

### Vercel / Netlify

点顶部对应按钮，授权后一路下一步即可，两者都能自动识别 Vite 工程、无需填配置。
手动导入时选框架 `Vite`、构建命令 `npm run build`、输出目录 `dist`。

### Docker（镜像由 CI 同时发布到 GHCR 与 Docker Hub，push 到 `main` 即更新）

两个 registry 的内容完全一致，同一份产物、同一组标签，任选其一拉取：

| Registry | 镜像地址 |
|------|------|
| Docker Hub | `wu529778790/panhub.shenzjd.com:latest` |
| GitHub Container Registry | `ghcr.io/wu529778790/panhub.shenzjd.com:latest` |

```bash
# Docker Hub（国内拉取更稳）
docker run -d --name panhub.shenzjd.com -p 8080:80 wu529778790/panhub.shenzjd.com:latest

# 或 GHCR
docker run -d --name panhub.shenzjd.com -p 8080:80 ghcr.io/wu529778790/panhub.shenzjd.com:latest

# 打开 http://localhost:8080
```

> 本地没有镜像时 `docker run` 会自动拉取，无需手动 build。每个 registry 都同时打
> `latest` 与 `<commit sha>` 两个标签，想固定版本时用后者。

**支持的架构**：`latest` / `<sha>` 都是多架构清单（manifest list），`docker run`
会按机器自动选择，不用写 `--platform`：

| 平台 | 典型设备 |
|------|------|
| `linux/amd64` | 绝大多数 x86 云服务器 / VPS、Intel 版 NAS、x86 软路由 |
| `linux/arm64` | Apple Silicon（M 系列 Mac）、ARM 云服务器（AWS Graviton、Oracle Ampere、阿里云倚天等）、树莓派 3/4/5 的 64 位系统、ARM 版群晖 |
| `linux/arm/v7` | 树莓派 32 位系统、玩客云 / 斐讯 N1 等 ARMv7 小主机、老 ARM NAS |

> 早期版本只构建了 `linux/amd64`，ARM 机器拉取会报
> `no matching manifest for linux/arm64/v8`（或 `linux/arm/v7`）。重新
> `docker pull` 一次 `latest` 即可，本地若缓存了旧的同 tag 镜像也可用
> `docker pull --platform linux/arm64 ...` 强制覆盖。

**Fork 后自行发布**：GHCR 走内置 `GITHUB_TOKEN`，不用配置；Docker Hub 需要在
仓库 **Settings → Secrets and variables → Actions** 里加两个 Secret：

- `DOCKERHUB_USERNAME`：Docker Hub 用户名（同时决定镜像的命名空间）
- `DOCKERHUB_TOKEN`：Docker Hub 的 Access Token（**推荐**，在 Account Settings →
  Security 里生成）或账号密码

配好后推 `main` 即同时发布到两处，镜像名自动跟着 `DOCKERHUB_USERNAME` 走。

- 两阶段构建：Node 20 编译产物 → `nginx:1.27-alpine` 托管，镜像里不含源码与 node_modules
- 多架构：一次构建产出 `linux/amd64` / `linux/arm64` / `linux/arm/v7`，合成同一个清单；
  构建阶段固定在构建机架构上跑（`$BUILDPLATFORM`），交叉构建不需要 QEMU 模拟
- nginx 已配好 gzip、协商缓存（产物文件名固定不打 hash，no-cache + ETag 保证发版即生效）
  与 `try_files` 兜底，自带 `HEALTHCHECK`
- 反代或端口映射随意（容器内监听 80），无需任何环境变量

## 📦 支持平台

阿里云盘 / 夸克 / 百度网盘 / 115 / 迅雷 / UC / 天翼云盘 / 123 网盘 / 移动云盘 / 磁力链接

## 🔐 登录

搜索对访客开放（wx-auth 签发的匿名票据随请求上报）；「获取」转存需登录：
登录态由独立的认证服务 wx-auth 校验（关注公众号 + 验证码 / 小程序扫码）。

## ⚠️ 注意事项

- 请使用浏览器访问，不要用脚本或服务端代理转发请求
- 请勿在仓库中提交密钥或私有配置

## 🛡️ 免责声明

- 不存储、不传播任何受版权保护的内容；资源链接均来自公开网络
- 请遵守当地法律法规与平台使用条款；侵权问题请联系源站处理

## 📄 开源协议

本项目基于 [PolyForm Noncommercial License 1.0.0](./LICENSE) 授权：

- ✅ 允许个人学习、研究等**非商业用途**的自由使用、修改与分发
- ❌ 任何商业用途（包括但不限于销售、收费服务、商业网站部署、广告变现）需事先获得作者书面授权
