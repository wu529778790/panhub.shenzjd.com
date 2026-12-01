/**
 * 资源信息流的数据形状（2026-11-05）
 *
 * 首页「今日更新」区块与 /daily 页共用同一套渲染（聊天式消息流），
 * 数据也都来自 /api/daily-resources 与 /api/community-shares 两个接口，
 * 所以类型放在这里统一维护，避免两处各写一份 interface 慢慢漂移。
 */

export interface DailyFeedItem {
  id: number;
  name: string;
  platform: string;
  shareUrl: string;
  passcode: string;
  category: string;
  channel: string;
  /** 同一条 TG 消息的多条资源共享它；精选为空串 */
  messageId?: string;
  /** 原帖发布时间（t.me 上的时间） */
  publishedAt: number;
  /** 我们这边入库上线的时间——消息流排序与时间胶囊以此为准 */
  createdAt?: number;
  /** 运营精选（只当标签，不置顶） */
  pinned?: boolean;
  /** 网友转存专属：被多少人点「获取」交付过 */
  hot?: number;
  /** 帖子配图（服务端加密 token，渲染时经 /api/cover?t= 代理；没有则空串） */
  cover?: string;
  /** 帖子简介（正文去链接、去频道签名后的一段话） */
  summary?: string;
}

/** 一条消息（一条 TG 帖子 / 一条交付记录）内的全部资源，顺序即列表顺序 */
export interface DailyFeedGroup {
  key: string;
  items: DailyFeedItem[];
}
