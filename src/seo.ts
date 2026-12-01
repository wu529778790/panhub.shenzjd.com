/**
 * 结构化数据与 canonical（对齐官方站 2026-11-30 的品牌实体声明）
 *
 * 官方站是 Nuxt SSR，这两段直接写进 HTML；静态版没有服务端渲染，只能在启动时
 * 注入——搜索引擎对 JS 注入的 JSON-LD 也能识别，只是时效不如首屏 HTML。
 *
 * 站点地址取 `document.baseURI`（不是写死域名）：本工程会被部署到任意域名与
 * 子路径（GitHub Pages 的 /repo/），canonical 必须自指当前部署，指到官方域名
 * 等于把第三方部署的权重全送给官方站。
 *
 * hash 路由对搜索引擎不可见（#/daily 不算独立 URL），所以 canonical 恒为站点
 * 根地址——这与「搜索页由客户端渲染」是同一个取舍：SEO 由官方站承担。
 */
const REPO_URL = "https://github.com/wu529778790/panhub";

function upsertScript(id: string, json: Record<string, unknown>): void {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement("script");
    el.id = id;
    el.type = "application/ld+json";
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(json);
}

export function applySeoHead(): void {
  const base = new URL(".", document.baseURI);
  const siteUrl = base.toString().replace(/\/$/, "");
  const logo = new URL("icons/logo.svg", base).toString();

  // canonical 自指站点根（hash 页面不是独立 URL）
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.setAttribute("rel", "canonical");
    document.head.appendChild(canonical);
  }
  canonical.setAttribute("href", `${siteUrl}/`);

  // 品牌实体：url 指向当前部署，sameAs 指向开源仓库（搜索引擎用它确认实体同一性）
  upsertScript("panhub-jsonld-organization", {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: "PanHub",
    alternateName: ["PanHub 网盘搜索", "PanHub网盘搜索"],
    url: `${siteUrl}/`,
    logo,
    sameAs: [REPO_URL],
  });

  upsertScript("panhub-jsonld-website", {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: "PanHub",
    alternateName: "PanHub 网盘搜索",
    url: `${siteUrl}/`,
    inLanguage: "zh-CN",
    publisher: { "@id": `${siteUrl}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  });
}
