/**
 * 精选资源分类字典（与官方站 panhub config/curatedCategories.ts 保持一致；
 * key 是 API /api/curated-resources 下发的稳定标识，改这里要同步官方站）
 *
 * 2026-11-04 官方站把精选并入「每日更新」时把这套字典收敛成 4 类（与每日更新的
 * 分类同 key），API 下发的 category 只可能是这 4 个值。
 */
export const CURATED_CATEGORIES = [
  { key: "course", label: "课程教程", emoji: "📚" },
  { key: "material", label: "资料合集", emoji: "📦" },
  { key: "software", label: "软件工具", emoji: "🛠️" },
  { key: "other", label: "其他", emoji: "✨" },
] as const;

export type CuratedCategoryKey = (typeof CURATED_CATEGORIES)[number]["key"];

/** 默认分类：老缓存响应没有 category 字段时归这里 */
export const DEFAULT_CURATED_CATEGORY: CuratedCategoryKey = "other";
