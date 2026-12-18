/**
 * 盘型分组排序
 *
 * 背景：结果页是按网盘平台分组渲染的（每个平台一个卡片 + 顶部平台页签），
 * 组顺序原本是「结果数降序」。
 *
 * 当前规则（对齐官方站 2026-12-02 修订：第一档改成收益固定序）：
 *   1) **第一档**：接了转存且能挣到钱的五家，固定顺序
 *      夸克 → 百度 → 迅雷 → 移动 → UC（见 PAID_DRIVER_ORDER）——用户点「获取」
 *      我们会代存并带上推广，每一次都是收益；顺序按收益确定性排，不随结果数抖动。
 *   2) **第二档**：其余盘型（115 / 123 / 磁力…）按结果数降序；
 *   3) **第三档**：低活平台（天翼 / 阿里 / 115，见 LOW_QUALITY_DRIVERS）——坏链率
 *      52%~79%，点进去大概率拿不到东西，压到最后；
 *   4) 同一档内部（第二、三档）按结果数降序，数量相同按盘型名稳定排序。
 *
 * 为什么第一档不按结果数：结果数最多的几乎总是夸克，但百度/迅雷/UC 的量常被
 * 115/天翼这类我们转不了、也就没有收益的盘盖住；按结果数排会让不挣钱的盘
 * 骑到挣钱盘前面，等于把最值钱的入口埋了。
 *
 * 为什么 UC 排最后：它转存链路是通的、也有 CPS，但线上实测几乎没人真的转存，
 * 所以排在其余四个收益盘之后、非收益盘之前——有钱的排前面，没钱的一律往后。
 */

/** 我们接了转存的五家盘型（成员判定，不含顺序语义；顺序见 PAID_DRIVER_ORDER） */
export const TRANSFER_DRIVERS: readonly string[] = [
  "quark",
  "baidu",
  "xunlei",
  "uc",
  "mobile",
];

/**
 * 第一档的收益顺序（2026-12-02 用户拍板）：夸克 > 百度 > 迅雷 > 移动 > UC。
 *
 * 这五家点「获取」都会真实转存并带推广（= 有收益），所以一律排在第一档。
 * 移动虽然线上转存次数少、坏链率 70.5%，但既然有收益，就按用户口径排在迅雷
 * 之后；UC 有收益但几乎没人转存，排最后。
 */
export const PAID_DRIVER_ORDER: readonly string[] = [
  "quark",
  "baidu",
  "xunlei",
  "mobile",
  "uc",
];

/**
 * 低活平台（2026-11-10 加）：一律压到最后一档。
 *
 * 依据（11-09~11-10 线上 33h，49290 条探活）：天翼 79.1%、阿里 69.9% 坏链。
 * 移动（坏链 70.5%）2026-12-02 起移出本档：它有收益，按用户口径进第一档排在
 * 迅雷之后——收益优先于坏链率。
 *
 * 2026-12-07（用户拍板「115/阿里/天翼 我们挣不到钱，可以降权」）：115 加入本档。
 * 它不在 TRANSFER_DRIVERS 里——点条目只是跳到 115 官网，我们既不代存也拿不到
 * 任何返利，属于「纯占首屏、无收益」的盘型，与天翼/阿里同档。
 *
 * 只重排，不隐藏、不禁用（与「探活只是猜测」的口径一致）。
 */
export const LOW_QUALITY_DRIVERS: readonly string[] = [
  "tianyi",
  "aliyun",
  "115",
];

/** 收益盘型在第一档内的名次（不在表里返回 -1） */
function paidRankOf(type: string): number {
  return PAID_DRIVER_ORDER.indexOf(type);
}

/** 档位：越小越靠前（收益盘优先判定，避免低活名单里再出现收益盘时互相打架） */
function tierOf(type: string): number {
  if (paidRankOf(type) >= 0) return 0;
  if (LOW_QUALITY_DRIVERS.includes(type)) return 2;
  return TRANSFER_DRIVERS.includes(type) ? 0 : 1;
}

/**
 * 盘型分组排序。
 * @param types   参与排序的盘型（调用方需自行滤掉空分组）
 * @param countOf 取该盘型的结果数（第二/三档内按它降序）
 */
export function orderDriverGroups(
  types: readonly string[],
  countOf: (type: string) => number
): string[] {
  return [...types].sort((a, b) => {
    // 第一优先级：档位（收益盘 → 其余盘 → 低活平台）
    const tierA = tierOf(a);
    const tierB = tierOf(b);
    if (tierA !== tierB) return tierA - tierB;
    // 收益盘之间固定顺序（夸克 → 百度 → 迅雷 → 移动 → UC），不随结果数抖动
    const rankA = paidRankOf(a);
    const rankB = paidRankOf(b);
    if (rankA >= 0 && rankB >= 0 && rankA !== rankB) return rankA - rankB;
    // 其余情况比结果数，多的在前
    const diff = countOf(b) - countOf(a);
    if (diff !== 0) return diff;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}
