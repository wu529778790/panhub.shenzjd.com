/** 单条搜索结果的统一模型（与后端 merged_by_type 结构对齐） */
export interface MergedLink {
  url: string;
  password?: string;
  note?: string;
  datetime?: string;
  source?: string;
  /**
   * 转存标识。有 tid 说明该盘型已接入官方转存：直链已被服务端剥离，
   * 必须调 POST /api/transfer 换回我们的新分享链接才能拿到内容。
   */
  tid?: string;
  /**
   * 搜索词相关性分数（0~100，越大越相关）：后端按标题算好下发，
   * 展示层按「分数降序 → 时间降序」排序（SSE 多批合并后顺序会乱）。
   */
  score?: number;
  /**
   * 命中的关键词阶梯层级（MATCH_LEVEL 数值，越小越精确）：
   * 1=原文 2=去噪 3=中文主名 4=核心名 5=英文主名 6=子词组合 7=短核心名 8=单个子词。
   */
  matchLevel?: number;
  /**
   * 这条结果是被**哪个更宽的查询词**召回的（精确命中时为空串）。
   * 前端只做「非空就显示一行」，不自己算阶梯（分词词典只在服务端）。
   */
  matchFallback?: string;
}

/** 按网盘类型分组的结果集 */
export type MergedLinks = Record<string, MergedLink[]>;

/** 后端统一响应信封 */
export interface GenericResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface SearchResponse {
  merged_by_type?: MergedLinks;
  results?: any[];
  items?: any[];
  list?: any[];
  [key: string]: any;
}

/** 平台展示信息（图标位于 public/icons/） */
export interface PlatformInfo {
  name: string;
  color: string;
  icon: string;
}
