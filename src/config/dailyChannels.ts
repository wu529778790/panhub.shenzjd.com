/**
 * 消息流「群名片」（2026-11-05 建，2026-11-23 收敛）
 *
 * 对外不展示任何内部搜索源：采集频道（TG username）、搜索插件名都是核心资产
 * ——暴露出来等于把源清单送给竞争对手，也给平台封禁提供现成名单。
 *
 * 所以所有来源统一收敛为站点自身身份：观感仍是「一个人在发资源」，
 * 但看不出背后有几个源。采集条目的 `channel` 字段在后端下发时已换成不透明短码，
 * 前端不再能据此推断来源。
 */
export interface DailyChannelMeta {
  /** 显示昵称（现恒为站点身份） */
  name: string;
  /** 色块头像的背景色（品牌色，暗色下同样可读） */
  tone: string;
  /** 有真实 logo 时优先用图片（本站资源库） */
  avatar?: string;
}

/** 唯一名片：站点自身（所有来源共用） */
export const DAILY_FALLBACK_META: DailyChannelMeta = {
  name: "PanHub 资源库",
  tone: "#0f766e",
  avatar: "./icons/logo.svg",
};

/**
 * 频道 → 名片。
 * 参数保留是为了不改动调用方（DailyChatMessage 仍会把 channel 传进来做未来扩展）。
 */
export function dailyChannelMeta(_channel?: string): DailyChannelMeta {
  return DAILY_FALLBACK_META;
}
