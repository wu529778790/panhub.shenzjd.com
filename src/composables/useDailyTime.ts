/**
 * 每日更新列表的时间工具（2026-11-04）
 *
 * 展示形态是聊天消息流，没有分组标题——每条消息自己带时间胶囊
 * （今天 14:02 / 昨天 19:38 / 11-02 14:02），这才是「一直在更新」的观感来源。
 * 时区口径与采集侧的日期键一致（UTC+8），纯函数、可在客户端任意调用。
 */
const BEIJING_OFFSET = 8 * 3600_000;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 北京时间的「当天 0 点」 */
export function dayStartOf(ts: number): number {
  const d = new Date(ts + BEIJING_OFFSET);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - BEIJING_OFFSET;
}

/** 北京时间的日期键 YYYY-MM-DD（与采集侧、按天聚合的 SQL 口径一致） */
export function formatDayKey(ts: number): string {
  const d = new Date(ts + BEIJING_OFFSET);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * 日期标签「11月3日」（跨年补年份），不带时分。
 * 按天聚合的卡片用它——一天一条消息时，精确到分钟反而误导。
 */
export function formatDayLabel(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts + BEIJING_OFFSET);
  const md = `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  const thisYear = new Date(dayStartOf(Date.now()) + BEIJING_OFFSET).getUTCFullYear();
  return d.getUTCFullYear() === thisYear ? md : `${d.getUTCFullYear()}年${md}`;
}

/**
 * 消息时间：微信式绝对时间「11月4日 09:40」（跨年补年份）。
 *
 * 不用「今天/昨天」相对时间：精选等置顶项常驻，相对时间会让整列看起来
 * 「永远是今天」，反而弱化了「天天在更新」的观感。
 */
export function formatMsgTime(ts: number): string {
  if (!ts) return "";

  const d = new Date(ts + BEIJING_OFFSET);
  const hm = `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  const md = `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  const thisYear = new Date(dayStartOf(Date.now()) + BEIJING_OFFSET).getUTCFullYear();
  return d.getUTCFullYear() === thisYear ? `${md} ${hm}` : `${d.getUTCFullYear()}年${md} ${hm}`;
}
