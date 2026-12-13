# PanHub · 全网最全的网盘搜索

> 一个搜索框，搜遍全网网盘资源 —— 即搜即得，找到就能直接保存

**在线体验**：<https://panhub.shenzjd.com>

**PanHub 是搜索工具，不是资源站**：不存储、不上传、不分发任何文件，
展示的链接全部来自网上公开索引，点开即跳转到对应网盘的官方页面。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fwu529778790%2Fpanhub.shenzjd.com)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fwu529778790%2Fpanhub.shenzjd.com)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/wu529778790/panhub.shenzjd.com)

## 为什么是 PanHub

别的站让你翻列表，PanHub 让你搜到就能存。

- **一次搜索，十个网盘**：聚合频道与第三方索引，自动去重排序，一个关键词搜完
- **结果直接可用**：点「获取」秒换一条新鲜分享链接，各家口令自动拼好；桌面端
  直接出二维码，扫码就到手机，省去复制粘贴
- **不登录也能搜**：搜索对所有人开放，只有真要转存时才登录一次
- **失效提前标注**：疑似失效打琥珀角标，不让你白点；真实转存会给结论
- **每天都有新的**：首页「今日更新」实时滚动官方账号最近转存分享的资源

**支持**：阿里云盘 / 夸克 / 百度网盘 / 115 / 迅雷 / UC / 天翼云盘 / 123 网盘 / 移动云盘 / 磁力

## 我们只是搜索工具

PanHub 不生产、不存储、不托管、不传播任何内容。这里出现的每一条链接，都是像
搜索引擎一样从网上**公开渠道**（公开频道、公开索引站）检索到的分享链接，内容和
版权归各自源站所有；点开即进入对应网盘的官方页面，是否保存由你和网盘平台决定。

已知涉及侵权投诉的资源会被拦截，不会出现在搜索结果和今日更新里。

## 一键部署

自带 GitHub Pages CI 和三个平台的一键按钮，也能一条 Docker 命令跑起来。产物是
静态文件，不占服务器、不用数据库，部署完即用。

| 平台 | 怎么做 |
|------|--------|
| **GitHub Pages** | fork 后推 `main`，内置 Action 自动构建发布 |
| **Cloudflare** | 点顶部 **Deploy to Cloudflare** 按钮 |
| **Vercel / Netlify** | 点顶部对应按钮，一路下一步（自动识别 Vite） |
| **Docker** | 见下方命令 |
| **任意静态托管** | `npm run build` 后把 `dist/` 整个传上去 |

> 部署在根路径或 `/仓库名/` 子路径都能正常工作，刷新任何页面都不会 404。

**GitHub Pages 首次开启**：Action 一般会自动开好；若没有，去仓库
**Settings → Pages** 把 **Source** 选成 **GitHub Actions**，等
`Deploy to GitHub Pages` 跑完，访问 `https://<用户名>.github.io/<仓库名>/`。

**Docker**（镜像已发布到 Docker Hub 与 GHCR，内含 amd64 / arm64 / armv7，
`docker run` 会按机器自动选择）：

```bash
docker run -d --name panhub -p 8080:80 wu529778790/panhub.shenzjd.com:latest
# 打开 http://localhost:8080
```

> 想固定版本就把 `latest` 换成某个 commit sha；镜像在每次推 `main` 时由 CI 更新。

## 页面

| 地址 | 页面 |
|------|------|
| `/` | 搜索（含今日更新） |
| `/#/about` | 官方声明 |
| `/#/privacy` | 隐私与数据处理说明 |

## 登录

搜索无需登录；「获取」转存需要一次登录：关注公众号 + 验证码，或小程序扫码。

## 注意

- 请用浏览器访问，不要用脚本或服务端代理转发请求
- 请勿在仓库中提交密钥或私有配置

## 免责声明

- PanHub 是搜索工具，不存储、不上传、不分发任何文件，不对第三方内容负责
- 所有结果均来自网上公开渠道，版权归原权利人；请遵守当地法律与各网盘平台条款
- 如认为某条结果侵犯权益，请联系源站，或在本仓库提交 issue，我们会核实处理

## 开源协议

本项目基于 [PolyForm Noncommercial License 1.0.0](./LICENSE) 授权：个人学习、研究等
**非商业用途**可自由使用、修改与分发；任何商业用途（销售、收费、商业部署、广告变现）
需事先获得作者书面授权。
