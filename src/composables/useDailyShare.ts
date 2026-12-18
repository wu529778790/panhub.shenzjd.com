/**
 * 资源口令文案与剪贴板（2026-11-05）
 *
 * 从消息卡抽出来单独维护：气泡要复制单条 / 整条，日期胶囊要复制整天，
 * 三处文案必须完全一致（复制出去的东西是用户转发给朋友的成品，格式漂移
 * 会直接变成「提取码：undefined」这类事故）。
 */
import { PLATFORM_INFO } from "../config/platforms";
import { stripPromoTrailer } from "../utils/stripPromo";
import { buildShareText } from "../utils/shareText";

export interface ShareItemLike {
  name: string;
  platform: string;
  shareUrl: string;
  passcode: string;
}

export function platformNameOf(platform: string): string {
  return PLATFORM_INFO[platform]?.name || PLATFORM_INFO.others.name;
}

/** 提取码只在没拼进链接里时单独展示 */
export function passcodeOf(it: ShareItemLike): string {
  const code = it.passcode || "";
  return code && !it.shareUrl.includes(code) ? code : "";
}

/**
 * 展示用标题（2026-11-26）：历史入库数据里有一批标题挂着源站推广尾巴
 * （「网盘 2e5dhttps://fuyezy com/58079 h」），清洗放在展示层兜一层——
 * 源头修好之前入库的条目也不会把别人的网址露出来。
 * 清洗后为空（标题整条都是广告）就退回原文，绝不渲染空标题。
 */
export function itemNameOf(it: ShareItemLike): string {
  return stripPromoTrailer(it.name) || String(it.name ?? "");
}

/**
 * 单条口令（2026-12-18 改）：统一走各盘型官方口令格式（buildShareText）。
 *
 * 旧版是「标题 / 夸克网盘：链接 / 提取码」，既不是任何网盘 App 的剪贴板识别
 * 格式，也容易让用户把裸链接粘到电脑浏览器里打开（落 PC 结算）。现在与搜索
 * 交付弹窗共用同一份口令文案：夸克多行官方话术、百度单行、迅雷带 # 等。
 * 清理源站推广尾巴仍走 itemNameOf，保证复制出去的标题干净。
 */
export function shareItemText(it: ShareItemLike): string {
  return buildShareText({
    share_url: it.shareUrl,
    passcode: it.passcode,
    name: itemNameOf(it),
  });
}

/**
 * 标题指纹：判断两个条目是不是「同一个资源的两个盘链接」。
 *
 * 只做无风险的归一化（NFKC 全半角统一、去掉所有空白、大小写不敏感）——
 * 「11月24日短剧更新汇总 度盘 …」这类长标题在采集链路里可能只差一个空格或多点
 * 全角空格，肉眼一样、字符串不等。**绝不做模糊匹配**：标题真的是两个资源时宁可
 * 各写一遍标题，也不能把两条不同的资源并成一条（并错=用户复制到错的内容）。
 */
export function titleKeyOf(it: ShareItemLike): string {
  // 用清洗后的标题算指纹：同一条帖子的多盘链接原文都带同一段推广尾巴，
  // 剥掉之后才算「同一个标题」，否则合并逻辑会被尾巴里的推广码干扰
  return itemNameOf(it)
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .toLowerCase();
}

export interface ShareGroup<T extends ShareItemLike = ShareItemLike> {
  key: string;
  /** 组内第一条的原始标题（保留原排版，不展示归一化后的串） */
  name: string;
  items: T[];
}

/**
 * 按标题把同一条消息里的条目合并（2026-11-24）
 *
 * 背景：自动采集会把同一个资源的多盘链接拆成多条（百度一条、夸克一条），
 * 气泡里就变成「标题 / 百度链接 / 标题 / 夸克链接」——标题重复写两遍又占地方。
 * 合并后是「标题 / 百度链接 / 夸克链接」：标题一遍，下面并排列各盘链接。
 *
 * 顺序：按每个标题**首次出现**的位置排列，组内保持原顺序——采集侧给什么顺序，
 * 用户就看到什么顺序，不重排。
 */
export function groupByTitle<T extends ShareItemLike>(items: T[]): ShareGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const key = titleKeyOf(it);
    const bucket = map.get(key);
    if (bucket) bucket.push(it);
    else map.set(key, [it]);
  }
  return [...map.entries()].map(([key, list]) => ({
    key,
    // 分组展示的标题同样走清洗，气泡与复制文案用的一直是同一份文本
    name: itemNameOf(list[0]),
    items: list,
  }));
}

/**
 * 多条口令：空行分隔，一条一段。
 * 同标题的多盘链接合并成一段（标题一遍），与气泡里的呈现保持一致——
 * 复制出去的东西和看到的东西必须是同一个样子。
 *
 * 2026-12-18：每条都走 shareItemText（官方口令格式）。同标题多盘时每条口令
 * 各自带自己的官方话术，App 才能识别——不能再为省标题把话术拼丢。
 */
export function shareTextOf(items: ShareItemLike[]): string {
  return groupByTitle(items)
    .map((g) => g.items.map(shareItemText).join("\n\n"))
    .join("\n\n");
}

/** 站点地址（「复制整天」尾注指引用，与 QQ 群推送尾注同一入口） */
const SITE_URL = "https://panhub.shenzjd.com/";

/**
 * 「复制整天」整段文案（2026-12-18）：在当天全部口令的首尾各加一段——
 * 开头点明日期 + 时效/和谐风险催尽快保存，结尾引导失效后回站重新搜索。
 * 日期键是北京时间 YYYY-MM-DD，这里转成「12月18日」口语格式。
 */
export function dayShareText(day: string, items: ShareItemLike[]): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const dateLabel = m ? `${Number(m[2])}月${Number(m[3])}日` : day;
  return [
    `${dateLabel}分享，尽快保存，容易失效，容易和谐`,
    shareTextOf(items),
    `如果失效，请访问我们的网址进行重新搜索：${SITE_URL}`,
  ].join("\n\n");
}

/** 写剪贴板：优先异步 API，非安全上下文（http/老 WebView）退回 execCommand */
export async function writeClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}
