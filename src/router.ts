/**
 * 极简 hash 路由（2026-12-01）
 *
 * 为什么不用 vue-router：本工程是纯静态前台（`base: "./"`、产物丢到任意静态
 * 托管就能跑）。history 模式需要服务端把未知路径回退到 index.html——GitHub
 * Pages 做不到，用户一刷新 /daily 就是 404。hash 形式（#/daily）不需要任何
 * 服务端配合，也不影响相对路径资源（文档地址始终停在 index.html 上）。
 *
 * 代价：URL 带 #，搜索引擎抓不到独立页面（闭源官方站是 Nuxt 多页 + SSR）。
 * 这是静态版的既定取舍：搜索页本身也是客户端渲染，SEO 由官方站承担。
 *
 * 路由表：
 *   #/            首页（搜索）
 *   #/daily       每日更新（?tab=community 直达网友转存）
 *   #/about       官方声明
 *   #/privacy     隐私政策
 */
import { readonly, ref } from "vue";

export type RouteName = "home" | "daily" | "about" | "privacy";

export interface RouteState {
  name: RouteName;
  /** hash 内自带的查询串（如 #/daily?tab=community） */
  query: URLSearchParams;
}

/** 每个页面自己的标题与描述（与闭源官方站页面级 SEO 口径一致） */
const PAGE_META: Record<RouteName, { title: string; description: string }> = {
  home: {
    title: "网盘搜索 - 百度网盘、夸克网盘、迅雷资源免费搜 · PanHub",
    description:
      "PanHub 盘搜·云盘搜索：10000000+ 网盘资源免费领，一站搜百度网盘、夸克网盘、迅雷、UC、移动云盘，找到即可复制分享链接免费保存，点开即用。",
  },
  daily: {
    title: "每日更新 - 每天新增的网盘资源清单 · PanHub",
    description:
      "每天新增的网盘资源清单：影视、课程教程、资料合集、软件工具等，全部是本站账号已分享的有效链接，点开即可保存到自己的网盘。",
  },
  about: {
    title: "官方声明与站点说明 · PanHub",
    description:
      "PanHub 的唯一官方网站是 https://panhub.shenzjd.com。官方从未发布任何客户端或安装包，其他同名站点、镜像站、Fork 部署与第三方打包下载均非官方运营。",
  },
  privacy: {
    title: "隐私政策 · PanHub",
    description: "PanHub 隐私政策：说明搜索词、搜索历史等数据的收集与使用方式。",
  },
};

/** 解析 location.hash → 路由状态；未知路径一律回首页（不出现空白页） */
export function parseHash(hash: string): RouteState {
  const raw = String(hash || "").replace(/^#\/?/, "");
  const qIndex = raw.indexOf("?");
  const path = (qIndex >= 0 ? raw.slice(0, qIndex) : raw).replace(/\/+$/, "");
  const query = new URLSearchParams(qIndex >= 0 ? raw.slice(qIndex + 1) : "");
  if (path === "daily") return { name: "daily", query };
  if (path === "about") return { name: "about", query };
  if (path === "privacy") return { name: "privacy", query };
  return { name: "home", query };
}

const state = ref<RouteState>(
  parseHash(typeof window === "undefined" ? "" : window.location.hash)
);

/** 当前路由（只读；组件里直接用即可） */
export const currentRoute = readonly(state);

/** 路由跳转：拼 hash 交给浏览器，由 hashchange 统一驱动视图 */
export function navigate(name: RouteName, query?: Record<string, string>): void {
  const qs = new URLSearchParams(query || {}).toString();
  const path = name === "home" ? "" : `/${name}`;
  const next = `#${path}${qs ? `?${qs}` : ""}`;
  if (window.location.hash === next) return;
  window.location.hash = next;
}

/** 更新 document.title 与 meta description（SPA 没有服务端渲染，只能运行时改） */
function applyPageMeta(name: RouteName): void {
  const meta = PAGE_META[name];
  document.title = meta.title;
  let el = document.querySelector('meta[name="description"]');
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", "description");
    document.head.appendChild(el);
  }
  el.setAttribute("content", meta.description);
}

/** 启动路由：监听 hash 变化（含浏览器前进/后退），并同步页面标题 */
export function initRouter(): void {
  const sync = () => {
    state.value = parseHash(window.location.hash);
    applyPageMeta(state.value.name);
  };
  window.addEventListener("hashchange", sync);
  sync();
}
