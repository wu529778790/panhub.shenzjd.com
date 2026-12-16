/**
 * 外链/外图协议白名单：接口下发的 URL 一律先过这里。
 *
 * 只放行 http(s) 与站内相对路径（./xxx、/xxx），拦掉 javascript:、data: 等
 * 可执行协议——后台配置或源站数据一旦被污染，模板里的 :href / :src 也不会
 * 变成脚本注入入口。校验失败返回空串，调用方据空串不输出该属性。
 */
export function safeUrl(raw: unknown): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return "";
  // 反斜杠在浏览器 URL 解析里等价于斜杠（"/\evil.com" 会变成 "//evil.com"），一律拒绝
  if (s.includes("\\")) return "";
  // 站内相对路径原样放行（排除 //host 协议相对地址）
  if (/^(?:\/(?!\/)|\.{1,2}\/)/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? s : "";
  } catch {
    return "";
  }
}
