<template>
  <div class="daily-page">
    <div class="daily-page-head">
      <h1 class="daily-page-title">每日更新</h1>
      <p class="daily-page-desc">
        <template v-if="tab === 'community'">
          最近 24 小时大家点「获取」拿到的资源，按时间排，点开即可保存到自己的网盘。
          都是本站账号已经分享出来的链接，随时可能失效，看到合适的先存。
        </template>
        <template v-else>
          本站网盘的资源清单，共 {{ total }} 条：运营精选 + 每天自动采集转存，点开即可保存到自己的网盘。
          想找表里没有的？用顶部搜索框搜全网。
        </template>
      </p>
    </div>

    <!-- 主栏白卡：tab + 聊天式消息流（福利吧同款层次：白卡上浮白气泡） -->
    <div class="daily-panel">
      <!-- 双 tab：今日更新（自动采集）/ 网友转存（最近 24 小时交付记录） -->
      <div class="daily-tabs" role="tablist" aria-label="资源列表切换">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          :class="['daily-tab', { 'daily-tab--on': tab === t.key }]"
          @click="switchTab(t.key)"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- 消息流：一条**消息** = 头像 + 昵称 + 气泡；有配图的先发图消息。
           同一条 TG 帖子的多条资源共享一条消息，精选只是气泡上方的「精选」标签 -->
      <DailyChatFeed v-if="groups.length" :groups="groups" class="daily-body" />
      <div v-else class="daily-empty">
        <template v-if="loading">正在加载…</template>
        <template v-else-if="failed">列表加载失败了，刷新页面再试一次</template>
        <template v-else-if="tab === 'community'">
          最近 24 小时还没有人转存，用顶部搜索框搜一搜，点「获取」就会出现在这里
        </template>
        <template v-else>还没有更新，等下一班采集（每天 2 点 / 14 点）</template>
      </div>

      <!-- 滚动加载：滑到底自动追加，不再点按钮 -->
      <div ref="sentinel" class="daily-sentinel" aria-hidden="true" />
      <div v-if="loading" class="daily-more">加载中…</div>
      <div v-else-if="!hasMore && groups.length" class="daily-end">已经到底啦</div>
    </div>

    <!-- 完整表格：资源合集页下线后，表格版挪到夸克网盘承载，
         本地不再随仓库分发 xlsx（省仓库体积，也不怕表格改版要重新发版） -->
    <div v-if="tab === 'auto'" class="daily-extra">
      想离线翻表格？
      <a href="https://pan.quark.cn/s/82541cdbf13f" target="_blank" rel="noopener noreferrer">
        下载完整表格版（Excel · 夸克网盘）
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { API_BASE } from "../config";
import { currentRoute } from "../router";
import DailyChatFeed from "../components/DailyChatFeed.vue";
import type { DailyFeedItem } from "../types/daily";

/**
 * /daily 每日更新页（对齐官方站 2026-11-04）
 *
 * 全站唯一的资源列表（首页「今日更新」区块只出最近几天）：自动采集流水线的
 * 时间流 + 运营精选（仅标签，不置顶）。数据 GET /api/daily-resources——全是
 * **我们自己账号的分享链接**，直链打开即存。
 *
 * 静态版没有 SSR：首屏靠客户端拉取（2s 熔断，库故障时不让页面一直转圈），
 * 兼容官方站 useAsyncData 的降级语义——拉不到显示空态。
 */
interface DailyPayload {
  items: DailyFeedItem[];
  hasMore: boolean;
}

/** 单次拉取上限（服务端 cap 200） */
const FETCH_LIMIT = 200;

type TabKey = "auto" | "community";

/** 两个 tab：自动采集 / 网友转存（最近 24 小时交付记录） */
const TABS: { key: TabKey; label: string }[] = [
  { key: "auto", label: "今日更新" },
  { key: "community", label: "网友转存" },
];

/**
 * 初始 tab 从 hash 查询取：首页「查看更多」在网友转存下会带 ?tab=community 过来，
 * 落地即是同一个 tab，不会让用户再点一次。
 */
const tab = ref<TabKey>(
  currentRoute.value.query.get("tab") === "community" ? "community" : "auto"
);

const ENDPOINT: Record<TabKey, string> = {
  auto: "/daily-resources",
  community: "/community-shares",
};

const items = ref<DailyFeedItem[]>([]);
const hasMore = ref(false);
const loading = ref(true);
/** 两次都拉不到（网络/接口故障）——空态文案要说「失败」，不能说「还没有更新」 */
const failed = ref(false);

interface DailyEnvelope {
  code: number;
  message: string;
  data?: DailyPayload;
}

async function fetchPage(offset: number, limitMs = 2000): Promise<DailyPayload | null> {
  // 2s 熔断：这个页面的列表就是它的全部价值，网络/Turso 抖不能卡住整页
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), limitMs));
  // 接口是 { code, message, data:{items,hasMore} } 信封，必须拆一层——
  // 直接把信封当 payload 用会让 items 永远 undefined（页面永远空）
  const task = fetch(`${API_BASE}${ENDPOINT[tab.value]}?limit=${FETCH_LIMIT}&offset=${offset}`)
    .then((res) => res.json() as Promise<DailyEnvelope>)
    .then((res) => (res?.code === 0 && res.data ? res.data : null))
    .catch(() => null);
  return Promise.race([task, timeout]);
}

/** 把结果铺进列表。返回是否拿到了数据 */
function applyData(payload: DailyPayload | null): boolean {
  if (payload?.items?.length) {
    items.value = payload.items;
    hasMore.value = !!payload.hasMore;
    loading.value = false;
    return true;
  }
  return false;
}

/**
 * 滚动到底自动加载（2026-11-04）：替代「加载更早的资源」按钮。
 * 数据量小、接口 max-age=60，多拉一批对服务端几乎无成本。
 */
const sentinel = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

async function autoLoad() {
  if (loading.value || !hasMore.value) return;
  await loadMore();
}

/** 每批拉完补一次判断：列表撑不满一屏时哨兵常驻视口，IntersectionObserver 不会再回调 */
function fillViewport() {
  const el = sentinel.value;
  if (!el || loading.value || !hasMore.value) return;
  if (el.getBoundingClientRect().top <= window.innerHeight + 300) void autoLoad();
}

onMounted(async () => {
  // 首次 2s 熔断拿不到就补拉一次（官方站是 SSR 一次 + 客户端 refresh 一次，
  // 静态版没有 SSR，只有这一次机会——不补拉的话慢网用户会看到假空态）
  const first = (await fetchPage(0)) ?? (await fetchPage(0, 8000));
  // 拿到空列表 ≠ 失败：只有两次都没拿到响应才算失败
  failed.value = !first;
  if (!applyData(first)) loading.value = false;
  if (!sentinel.value || typeof IntersectionObserver === "undefined") return;
  // 首次回调时 hasMore 可能还没刷新，补一次主动判断
  fillViewport();
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) void autoLoad();
    },
    { rootMargin: "300px 0px" }
  );
  observer.observe(sentinel.value);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
});

async function loadMore() {
  loading.value = true;
  try {
    const next = await fetchPage(items.value.length, 8000);
    if (next?.items?.length) {
      items.value = [...items.value, ...next.items];
      hasMore.value = !!next.hasMore;
    } else {
      hasMore.value = false;
    }
  } finally {
    loading.value = false;
  }
  fillViewport();
}

const total = computed(() => items.value.length);

/** 切 tab：重新拉第一页（列表不做分类/关键词筛选，直接整表重拉） */
async function switchTab(next: TabKey) {
  if (tab.value === next) return;
  tab.value = next;
  items.value = [];
  hasMore.value = false;
  loading.value = true;
  failed.value = false;
  try {
    // 切 tab 是用户主动操作，允许等久一点（2s 熔断会把慢网用户直接晾成空态）
    const nextPage = await fetchPage(0, 8000);
    failed.value = !nextPage;
    if (nextPage?.items?.length) {
      items.value = nextPage.items;
      hasMore.value = !!nextPage.hasMore;
    }
  } finally {
    loading.value = false;
  }
  fillViewport();
}

/** 按消息合并：一条 TG 帖子的多条资源共用一条消息（messageId 为空=精选，单独一条） */
const groups = computed<{ key: string; items: DailyFeedItem[] }[]>(() => {
  const out: { key: string; items: DailyFeedItem[] }[] = [];
  const seen = new Map<string, { key: string; items: DailyFeedItem[] }>();
  for (const it of items.value) {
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
});
</script>

<style scoped>
.daily-page {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.daily-page-head {
  text-align: center;
}

.daily-page-title {
  margin: 0 0 6px;
  font-size: 26px;
  font-weight: 800;
  color: var(--text-primary);
}

.daily-page-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-secondary);
}

/* 主栏白卡：tab + 消息流一体，和首页 DailyUpdateSection 同一套层次 */
.daily-panel {
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  overflow: hidden;
}

/* 双 tab：福利吧同款下划线样式（17px / gap 28px / 3px 圆角下划线） */
.daily-tabs {
  display: flex;
  align-items: flex-end;
  gap: 28px;
  padding: 12px 16px 0;
  border-bottom: 1px solid var(--border-light);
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

.daily-tab:hover {
  color: var(--text-primary);
}

.daily-tab--on,
.daily-tab--on:hover {
  color: var(--text-primary);
  font-weight: 700;
}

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

/* 消息流内边距：气泡不贴边 */
.daily-body {
  padding: 2px 16px 6px;
}

.daily-empty {
  text-align: center;
  padding: 48px 0;
  color: var(--text-tertiary);
  font-size: 14px;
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
  padding: 6px 0;
  font-size: 12px;
  color: var(--text-tertiary);
}

.daily-extra {
  text-align: center;
  font-size: 13px;
  color: var(--text-tertiary);
}

.daily-extra a {
  color: var(--primary);
  font-weight: 600;
  text-decoration: none;
}

.daily-extra a:hover {
  text-decoration: underline;
}

@media (max-width: 640px) {
  .daily-page-title {
    font-size: 22px;
  }
  .daily-tabs {
    gap: 20px;
    padding: 10px 12px 0;
  }
  .daily-tab {
    padding-bottom: 10px;
    font-size: 15px;
  }
  .daily-body {
    padding: 2px 12px 6px;
  }
}
</style>
