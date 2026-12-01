<template>
  <!-- 「网友转存」tab 即使空也保持整块渲染：点了 tab 区块直接消失会像出故障 -->
  <section v-if="hasAny || tab === 'community'" class="daily-section">
    <div class="daily-head">
      <div class="daily-tabs" role="tablist" aria-label="资源列表切换">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          :class="['daily-tab', { 'daily-tab--on': tab === t.key }]"
          @click="onTabClick(t.key)"
        >
          {{ t.label }}
          <!-- 今日更新角标（2026-11-13）：今天有新增且本地未浏览过（或浏览后
               又采到新内容）才显示，纯 localStorage 已读，不进数据库 -->
          <span
            v-if="t.key === 'auto' && badgeCount > 0"
            class="daily-tab-badge"
            aria-label="今日有新内容"
          >{{ badgeCount }}</span>
          <!-- 网友转存实况标（2026-11-13）：绿色呼吸灯 + 实时更新——内容确实是
               别人刚点「获取」的实时记录，不虚标；与红角标语义错开
               （红=未读数字，绿=这里持续有新东西） -->
          <span v-if="t.key === 'community'" class="daily-tab-live" aria-hidden="true">
            <span class="daily-tab-live__dot"></span>实时更新
          </span>
        </button>
      </div>
      <!-- 更新播报：让「今天有没有新东西」在标题行就能看到 -->
      <div class="daily-hint">
        <span v-if="todayCount > 0" class="daily-hint__dot" aria-hidden="true" />
        <span class="daily-hint__text">{{ hintMain }}</span>
        <span v-if="hintExtra" class="daily-hint__extra">· {{ hintExtra }}</span>
      </div>
      <a :href="moreLink" class="daily-head__more">
        查看更多 <span aria-hidden="true">→</span>
      </a>
    </div>

    <!-- 聊天式消息流（2026-11-05：照抄福利吧的「微信群分享」排版）：
         头像 + 昵称 + 气泡，跨天一条日期胶囊（带「复制整天」），同分钟合并一个时间。
         流内任意点击 = 浏览动作，记今日已读（角标消失，见 markSeen） -->
    <DailyChatFeed
      v-if="hasAny"
      :groups="feedGroups"
      class="daily-body"
      @click.capture="markSeen"
    />

    <div v-else-if="!loading" class="daily-empty">
      最近 24 小时还没有人转存，先去搜一搜？搜到想要的点「获取」，就会出现在这里。
    </div>

    <!-- 滚动加载：滑到底自动追加下一批，不再让用户点按钮 -->
    <div ref="sentinel" class="daily-sentinel" aria-hidden="true" />
    <div v-if="loading" class="daily-more">加载中…</div>
    <div v-else-if="!hasMore && hasAny" class="daily-end">已经到底啦</div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { API_BASE } from "../config";
import { formatDayKey } from "../composables/useDailyTime";
import DailyChatFeed from "./DailyChatFeed.vue";
import type { DailyFeedGroup, DailyFeedItem } from "../types/daily";

/**
 * 首页「今日更新」（2026-11-04，2026-11-05 改聊天流）
 *
 * 两个 tab 的数据来源不同：
 * - 「今日更新」自动采集流水线（GET /api/daily-resources），按天分页；
 * - 「网友转存」最近 24 小时用户点「获取」的交付记录（GET /api/community-shares），
 *   按条分页。
 *
 * 渲染粒度：**一条帖子一组消息**（有图先发图消息，再发文字气泡），跨天用日期
 * 胶囊分段——用户要的就是福利吧那种「像微信群」的观感，而不是资源卡片列表。
 *
 * 分页单位：
 * - auto 分页单位是**天**（同一天必须一次给全，否则「复制整天」只复制到半截）；
 * - community 分页单位是**条**。
 *
 * 空列表整块不渲染、不做骨架屏（空是常态，闪一下比晚出现更像出错）。
 */

interface DailyGroup {
  key: string;
  items: DailyFeedItem[];
}

/** 按天聚合的一天 */
interface DailyDay {
  date: string;
  items: DailyFeedItem[];
}

interface DailyResponse {
  code: number;
  message: string;
  data?: { items?: DailyFeedItem[]; days?: DailyDay[]; hasMore?: boolean };
}

/** 网友转存：一批多少条 */
const PAGE_SIZE = 20;
/** 今日更新：一批多少天（一天的量约一屏多一点） */
const DAY_PAGE_SIZE = 3;

/** 网友转存的平铺条目（仍然按 messageId 合组） */
const items = ref<DailyFeedItem[]>([]);
/** 今日更新的按天分组 */
const dayGroups = ref<DailyDay[]>([]);
const hasMore = ref(false);
const loading = ref(false);

type TabKey = "auto" | "community";

/** 两个 tab：自动采集流水线 / 网友转存（最近 24 小时的交付记录） */
const TABS: { key: TabKey; label: string }[] = [
  { key: "auto", label: "今日更新" },
  { key: "community", label: "网友转存" },
];

const tab = ref<TabKey>("auto");

/** tab → 接口路径（community 侧字段已补齐成同一结构，消息组件无需分支） */
const ENDPOINT: Record<TabKey, string> = {
  auto: "/daily-resources",
  community: "/community-shares",
};

/** 「查看更多」带上 tab：#/daily 页按查询初始化到同一个 tab */
const moreLink = computed(() =>
  tab.value === "community" ? "#/daily?tab=community" : "#/daily"
);

/**
 * 请求序号：切 tab 时上一个请求可能还在路上，回来后会把手里的旧数据写进新
 * 列表（用户看到「今日更新」的内容出现在「网友转存」里）。用它丢弃过期响应。
 */
let reqSeq = 0;

/**
 * 按「消息」合组：一条 TG 帖子里常有十几条盘链接，一条链接一条消息会出现
 * 十几个昵称/时间完全一样的消息（2026-11-04 用户反馈"全是重复的"）。
 * messageId 为空的是运营精选（一条资源就是一条消息），单独成组。
 */
const groups = computed<DailyGroup[]>(() => messageGroupsOf(items.value));

/** 今日更新已加载的全部条目（口径统计用；数据在 dayGroups 里） */
const autoItems = computed(() => dayGroups.value.flatMap((d) => d.items));

/** 喂给消息流的组：auto 把每天再拆回消息组，community 本来就是按条 */
const feedGroups = computed<DailyFeedGroup[]>(() =>
  tab.value === "auto"
    ? dayGroups.value.flatMap((d) => messageGroupsOf(d.items))
    : groups.value
);

/** 当前 tab 是否有内容（决定整块渲染与否） */
const hasAny = computed(() => feedGroups.value.length > 0);

/**
 * 今天新增条数：按 createdAt（我们入库的时间）算，不按 publishedAt（原帖发布
 * 时间）——补采老帖时后者是几天前，会让"今天明明采了一批"显示成 0。
 */
const todayCount = computed(() => {
  const today = formatDayKey(Date.now());
  return autoItems.value.filter(
    (it) => !it.pinned && formatDayKey(it.createdAt ?? it.publishedAt) === today
  ).length;
});

/** 最近一次入库时间（更新播报里的「最近 HH:MM」） */
const latestClock = computed(() => {
  const list = tab.value === "auto" ? autoItems.value : items.value;
  const ts = list.reduce((max, it) => Math.max(max, it.createdAt ?? it.publishedAt ?? 0), 0);
  return ts ? clockOf(ts) : "";
});

/** 北京时间「10:30」——只给播报行用，完整时间由消息流的时间胶囊给 */
function clockOf(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts + 8 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/**
 * 区块播报：今日更新报「新增数字 + 最近时间」（更新感最直接的信号）；
 * 网友转存不报条数（那只是已加载数，说成总数会误导），改成口径说明。
 */
const hintMain = computed(() => {
  if (tab.value === "community") return "最近 24 小时 · 大家刚拿到的";
  return todayCount.value > 0 ? `今天新增 ${todayCount.value} 条` : "每天自动采集转存";
});

const hintExtra = computed(() =>
  tab.value === "community" || !latestClock.value ? "" : `最近 ${latestClock.value}`
);

/** 按 messageId 合组，顺序按首次出现（列表本身已按入库时间倒序） */
function messageGroupsOf(list: DailyFeedItem[]): DailyGroup[] {
  const out: DailyGroup[] = [];
  const seen = new Map<string, DailyGroup>();
  for (const it of list) {
    const key = it.messageId ? `${it.channel}:${it.messageId}` : `row:${it.id}`;
    let g = seen.get(key);
    if (!g) {
      g = { key, items: [] };
      seen.set(key, g);
      out.push(g);
    }
    g.items.push(it);
  }
  return out;
}

/** 单条资源的形状校验：接口偶尔会带出空行，直接丢掉 */
function validItem(it: DailyFeedItem | undefined): it is DailyFeedItem {
  return !!it && typeof it.shareUrl === "string" && it.shareUrl.length > 0;
}

/**
 * 拉一页。offset 含义随 tab 变化：
 * - auto：已加载的**天数**（分页单位是天）
 * - community：已加载的**条数**
 */
async function fetchPage(offset: number) {
  const seq = ++reqSeq;
  const isDay = tab.value === "auto";
  const url = isDay
    ? `${API_BASE}${ENDPOINT.auto}?groupBy=day&days=${DAY_PAGE_SIZE}&offset=${offset}`
    : `${API_BASE}${ENDPOINT.community}?limit=${PAGE_SIZE}&offset=${offset}`;
  try {
    const res = await fetch(url);
    const data: DailyResponse = await res.json();
    // 已经切到别的 tab：这份响应过期了，丢弃（否则两个 tab 的数据会串）
    if (seq !== reqSeq) return;
    if (isDay) {
      const days = data?.code === 0 && Array.isArray(data.data?.days) ? data.data!.days : [];
      const clean = days
        .filter((d) => d && typeof d.date === "string" && Array.isArray(d.items))
        .map((d) => ({ date: d.date, items: d.items.filter(validItem) }))
        .filter((d) => d.items.length > 0);
      dayGroups.value = offset === 0 ? clean : [...dayGroups.value, ...clean];
    } else {
      const list = data?.code === 0 ? data.data?.items : [];
      const next = Array.isArray(list) ? list.filter(validItem) : [];
      items.value = offset === 0 ? next : [...items.value, ...next];
    }
    hasMore.value = !!data?.data?.hasMore;
  } catch {
    if (seq !== reqSeq) return;
    if (offset === 0) {
      items.value = [];
      dayGroups.value = [];
    }
    hasMore.value = false;
  }
}

/** tab 点击：切到「今日更新」即记今日已读（显式点击 = 用户表达「我看过了」） */
function onTabClick(next: TabKey) {
  switchTab(next);
  if (next === "auto") markSeen();
}

/**
 * 本地已读记录（2026-11-13）：只存 {date, count}——
 * - date = 北京日 key：跨天自动失效，角标在新的一天重新可亮；
 * - count = 看过时的今日条数：同一天内又采到新内容（count 涨了）角标重新亮。
 * 单 key 覆盖写（panhub_daily_seen），不累积历史；库不记，纯前端。
 */
const DAILY_SEEN_KEY = "panhub_daily_seen";
const seen = ref<{ date: string; count: number } | null>(null);
const seenReady = ref(false);

onMounted(() => {
  seenReady.value = true;
  try {
    const raw = localStorage.getItem(DAILY_SEEN_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { date?: unknown; count?: unknown };
    if (
      parsed &&
      typeof parsed.date === "string" &&
      typeof parsed.count === "number"
    ) {
      seen.value = { date: parsed.date, count: parsed.count };
    }
  } catch {
    // 坏数据当没看过处理（角标多亮一天无害），下次 markSeen 覆盖
  }
});

/** 角标数字：今天有新增 && 没看过或看过后又有新内容 */
const badgeCount = computed(() => {
  if (!seenReady.value || todayCount.value <= 0) return 0;
  const today = formatDayKey(Date.now());
  if (seen.value && seen.value.date === today && seen.value.count >= todayCount.value) {
    return 0;
  }
  return todayCount.value;
});

/** 记今日已读：覆盖写 {今天, 当前条数}。没有新增时写它也无害（顺带刷新 count） */
function markSeen() {
  const today = formatDayKey(Date.now());
  if (todayCount.value <= 0) return;
  const rec = { date: today, count: todayCount.value };
  seen.value = rec;
  try {
    localStorage.setItem(DAILY_SEEN_KEY, JSON.stringify(rec));
  } catch {
    // 隐私模式写入失败：仅本次会话内角标消失，下次再来再亮，可接受
  }
}

async function switchTab(next: TabKey) {
  if (tab.value === next) return;
  tab.value = next;
  items.value = [];
  dayGroups.value = [];
  hasMore.value = false;
  loading.value = true;
  try {
    await fetchPage(0);
  } finally {
    loading.value = false;
  }
  // 等 v-if 把区块渲染出来（哨兵 ref 才有值）再重建观察器，否则拿到的是 null
  await nextTick();
  ensureObserver();
  fillViewport();
}

async function loadMore() {
  loading.value = true;
  try {
    // auto 的分页单位是天，传条数会导致重复拉同一批
    await fetchPage(tab.value === "auto" ? dayGroups.value.length : items.value.length);
  } finally {
    loading.value = false;
  }
  // 列表短到撑不满一屏时哨兵一直在视口里，IntersectionObserver 不会再触发
  // （初次回调时 hasMore 还是 false），所以每批拉完主动补一次判断
  fillViewport();
}

/** 哨兵是否已经进入视口（含 300px 提前量）；是就继续拉下一批 */
function fillViewport() {
  const el = sentinel.value;
  if (!el || loading.value || !hasMore.value) return;
  if (el.getBoundingClientRect().top <= window.innerHeight + 300) void autoLoad();
}

/**
 * 滚动到底自动加载（2026-11-04）：替代「加载更早的资源」按钮。
 * 用 IntersectionObserver 提前 300px 触发，滑到底时下一批基本已经就位；
 * 列表短到撑不满屏幕时会连续补几批，直到填满或 hasMore=false 为止。
 */
const sentinel = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

function teardownObserver() {
  observer?.disconnect();
  observer = null;
}

async function autoLoad() {
  if (loading.value || !hasMore.value) return;
  await loadMore();
}

/**
 * 建立（或重建）滚动哨兵的观察器。
 *
 * 为什么必须支持「重建」：区块在该 tab 无数据时整块不渲染（v-if），切 tab 会让
 * 哨兵节点销毁重建。旧 observer 仍盯着已卸载的节点，回调永远不会再来，滚动加载
 * 就此静默失效——这种失效没有任何报错，只有"滑到底不加载"的体感。
 */
function ensureObserver() {
  if (!sentinel.value || typeof IntersectionObserver === "undefined") return;
  teardownObserver();
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) void autoLoad();
    },
    { rootMargin: "300px 0px" }
  );
  observer.observe(sentinel.value);
}

onMounted(async () => {
  await fetchPage(0);
  fillViewport();
  ensureObserver();
});

onBeforeUnmount(teardownObserver);
</script>

<style scoped>
/* 主栏做成一张白卡：气泡是白的，没有底色衬托会糊成一片（福利吧同款层次） */
.daily-section {
  width: 100%;
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  overflow: hidden;
}

/* 标题行 = 福利吧的下划线 tab（17px / gap 28px / 3px 圆角下划线） */
.daily-head {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  padding: 12px 16px 0;
  border-bottom: 1px solid var(--border-light);
}

.daily-tabs {
  display: flex;
  align-items: flex-end;
  gap: 28px;
  flex: none;
}

.daily-tab {
  position: relative;
  padding: 2px 0 12px;
  border: none;
  background: none;
  font-size: 17px;
  line-height: 1.4;
  font-weight: 400;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--transition-fast);
}

/* 今日更新未读角标：tab 文字右上角小红点数字。
   pointer-events:none 让点击穿透到 tab 本身；边界外溢靠 daily-tabs 不裁剪 */
.daily-tab-badge {
  position: absolute;
  top: -7px;
  right: -16px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.4);
  animation: badge-pop 0.18s ease;
}
@keyframes badge-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .daily-tab-badge,
  .daily-tab-live__dot {
    animation: none;
  }
}

/* 网友转存「实时更新」呼吸灯标：绿色系与站点主色一致，
   视觉强度刻意低于左邻的红数字角标（引导≠未读） */
.daily-tab-live {
  position: absolute;
  top: -8px;
  right: -18px;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #059669;
  font-size: 10px;
  font-weight: 600;
  line-height: 18px;
  pointer-events: none;
  border: 1px solid rgba(16, 185, 129, 0.35);
  box-shadow: 0 2px 6px rgba(16, 185, 129, 0.25);
  animation: badge-pop 0.18s ease;
}
.daily-tab-live__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  animation: live-pulse 1.6s ease-in-out infinite;
}
@keyframes live-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.75);
  }
}

.daily-tab:hover {
  color: var(--text-primary);
}

.daily-tab:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.daily-tab--on,
.daily-tab--on:hover {
  color: var(--text-primary);
  font-weight: 700;
}

/* 下划线平时收成一条缝，选中时铺满文字宽度（福利吧的动画） */
.daily-tab::after {
  content: "";
  position: absolute;
  left: 50%;
  right: 50%;
  bottom: 0;
  height: 3px;
  border-radius: 3px;
  background: var(--primary);
  transition: left 0.2s, right 0.2s;
}

.daily-tab--on::after {
  left: 0;
  right: 0;
}

/* 更新播报：小圆点 + 「今天新增 N 条 · 最近 13:05」 */
.daily-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  padding-bottom: 13px;
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
}

.daily-hint__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.daily-hint__extra {
  flex: none;
}

.daily-hint__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--primary);
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.12);
  animation: hintPulse 2s ease-in-out infinite;
}

@keyframes hintPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

.daily-head__more {
  flex: none;
  padding-bottom: 13px;
  font-size: 13px;
  font-weight: 600;
  color: var(--primary);
  text-decoration: none;
  white-space: nowrap;
}

.daily-head__more:hover {
  text-decoration: underline;
}

/* 消息区内边距：左右留白比 tab 稍大，气泡不贴边 */
.daily-body {
  padding: 2px 16px 6px;
}

.daily-empty {
  padding: 22px 16px;
  text-align: center;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-tertiary);
}

/* 滚动触发哨兵：1px 高、不可见，进视口即加载下一批 */
.daily-sentinel {
  width: 100%;
  height: 1px;
}

.daily-more,
.daily-end {
  display: flex;
  justify-content: center;
  padding: 10px 0 4px;
  font-size: 12px;
  color: var(--text-tertiary);
}

@media (max-width: 640px) {
  .daily-section {
    border-radius: 10px;
  }

  .daily-head {
    gap: 8px;
    padding: 10px 12px 0;
  }

  .daily-tabs {
    gap: 20px;
  }

  .daily-tab {
    padding-bottom: 10px;
    font-size: 15px;
  }

  /* 窄屏只留播报主句，「最近几点」让位给「查看更多」 */
  .daily-hint {
    font-size: 11px;
  }

  .daily-hint__extra {
    display: none;
  }

  .daily-hint__dot {
    width: 5px;
    height: 5px;
  }

  .daily-head__more {
    font-size: 12px;
  }

  .daily-body {
    padding: 2px 12px 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .daily-hint__dot {
    animation: none;
  }

  .daily-tab::after {
    transition: none;
  }
}
</style>
