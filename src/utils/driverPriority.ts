/**
 * 盘型分组排序
 *
 * 背景：结果页是**按网盘平台分组**渲染的（每个平台一个卡片 + 顶部平台页签），
 * 组顺序原本是「结果数降序」。
 *
 * 当前规则（对齐官方站 2026-11-10，在 2026-09-16 版基础上加「低活平台沉底」）：
 *   1) **第一档**：接了转存、且实测可用的四家（夸克/百度/迅雷/UC）——能一键转存，
 *      用户点了就有东西拿，值得占住首屏；
 *   2) **第二档**：其余盘型（115 / 123 / 磁力…）；
 *   3) **第三档**：低活平台（天翼 / 阿里 / 移动，见 LOW_QUALITY_DRIVERS）——坏链率
 *      52%~79%，点进去大概率拿不到东西，压到最后；
 *   4) 同一档内部按结果数降序，数量相同按盘型名稳定排序。
 * 本次搜索没有结果的盘型自然不占位（空分组由调用方过滤）。
 *
 * 为什么不做「全部按结果数排」：结果数最多的几乎总是夸克，但 115/天翼这类
 * 转不了的盘也常常量很大——它们排在能转存的盘前面，用户点进去只能拿到原始
 * 链接，等于把最有价值的入口埋了。
 */

/** 我们接了转存的五家盘型（只用于成员判定，**不含顺序语义**——它们之间按结果数排） */
export const TRANSFER_DRIVERS: readonly string[] = [
  "quark",
  "baidu",
  "xunlei",
  "uc",
  "mobile",
];

/**
 * 低活平台（2026-11-10 加）：一律压到最后一档。
 *
 * 依据（11-09~11-10 线上 33h，49290 条探活）：天翼 **79.1%**、移动 70.5%、
 * 阿里 69.9% 坏链；同批对比夸克 19.1%、UC 54.1%、115 52.8%、迅雷 57.6%。
 * 组内「死链沉底」只有探活能判的盘才有效，而阿里/UC/123 结构上探不动
 * （probeUnsupported），天翼的 bad 判定还有关键词误杀风险——用户在首屏看到它们
 * 就是纯赌：点了大概率拿到「链接不可用」。
 *
 * 移动在 TRANSFER_DRIVERS 里（有转存能力），但 33h 只成功 1 次转存（6 次交付），
 * 换来的是 70.5% 的空点击，收益接近零，所以一并降到这一档；
 * 它仍然可点、仍然能转存，只是不再占首屏位置。
 *
 * 只**重排**，不隐藏、不禁用（与「探活只是猜测」的口径一致）。
 */
export const LOW_QUALITY_DRIVERS: readonly string[] = [
  "tianyi",
  "aliyun",
  "mobile",
];

/** 档位：越小越靠前 */
function tierOf(type: string): number {
  if (LOW_QUALITY_DRIVERS.includes(type)) return 2;
  return TRANSFER_DRIVERS.includes(type) ? 0 : 1;
}

/**
 * 盘型分组排序。
 * @param types   参与排序的盘型（调用方需自行滤掉空分组）
 * @param countOf 取该盘型的结果数（同档内按它降序）
 */
export function orderDriverGroups(
  types: readonly string[],
  countOf: (type: string) => number
): string[] {
  return [...types].sort((a, b) => {
    // 第一优先级：档位（可用盘 → 其余盘 → 低活平台）
    const tierA = tierOf(a);
    const tierB = tierOf(b);
    if (tierA !== tierB) return tierA - tierB;
    // 同一档内比结果数，多的在前
    const diff = countOf(b) - countOf(a);
    if (diff !== 0) return diff;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}
