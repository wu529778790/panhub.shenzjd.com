<template>
  <div class="home">
    <!-- 品牌区（对齐官方站 2026-09-22 三改）：居中一行「logo + 站名」，
         下面一句描述，无卡片、无渐变底。搜索站的首屏只需要回答"这是谁、干什么"，
         剩下的交给下面的搜索框 -->
    <header class="hero">
      <div class="hero-lockup">
        <img
          class="hero-logo"
          :src="LOGO_URL"
          alt=""
          width="48"
          height="48"
          fetchpriority="high"
          aria-hidden="true" />
        <h1 class="hero-brand">PanHub 网盘搜索</h1>
      </div>
      <!-- 注意 span 之间不能换行：Vue 会吃掉元素之间仅含空白的换行文本节点，
           分隔符会跟前后文字黏在一起；间距一律由 .hero-tagline__sep 的 margin 给 -->
      <!-- 文案（2026-12-11 改口径）：只说「检索工具」这一件事——聚合公开分享、
           用手机扫码或打开 App 保存。此前「10000000+ 资源」「最全」属无法核验的
           数量与绝对化宣称，踩《广告法》第 9 条，且与「本站不生产内容」的定位矛盾。
           注意 span 之间不能换行：Vue 会吃掉元素之间仅含空白的换行文本节点，
           分隔符会跟前后文字黏在一起；间距一律由 .hero-tagline__sep 的 margin 给 -->
      <p class="hero-tagline"><span>公开网盘分享，一处检索</span><span class="hero-tagline__sep" aria-hidden="true">·</span><span class="hero-tagline__platforms">聚合夸克、百度、迅雷、UC、移动等平台，</span><span>用手机扫码或打开网盘 App 保存</span></p>
    </header>

    <SearchBox
      v-model="kw"
      v-model:cat="searchCat"
      :loading="loading"
      :paused="paused"
      :searched="searched"
      placeholder="搜索网盘资源，支持百度云、阿里云盘、夸克网盘、115网盘、迅雷云盘、天翼云盘、123网盘、移动云盘、UC网盘等"
      @search="onSearch"
      @reset="fullReset"
      @pause="pauseSearch"
      @continue="handleContinueSearch" />

    <!-- 统计 + 平台过滤 -->
    <div v-if="searched" class="stats-bar">
      <div class="stats-main">
        <span class="stat-item">
          <span class="stat-label">结果</span>
          <span class="stat-value">{{ total }}</span>
        </span>
        <span class="stat-item">
          <span class="stat-label">用时</span>
          <span class="stat-value">{{ elapsedSeconds }}s</span>
        </span>
        <span v-if="deepLoading && !paused" class="loading-indicator">
          <span class="pulse-dot"></span>
          <span class="loading-text">持续搜索中…</span>
        </span>
        <span v-if="paused" class="paused-indicator-bar">
          <span>⏸</span>
          <span class="paused-text">
            {{ autoPausedAtLimit ? `已找到 ${total} 条结果，可继续搜索更多` : "搜索已暂停" }}
          </span>
        </span>
      </div>

      <div v-if="hasResults" class="platform-filters">
        <button
          :class="['filter-pill', { active: filterPlatform === 'all' }]"
          @click="filterPlatform = 'all'">
          全部 ({{ total }})
        </button>
        <button
          v-for="p in platforms"
          :key="p"
          :class="['filter-pill', { active: filterPlatform === p }]"
          @click="filterPlatform = p">
          {{ platformInfo(p).name }} ({{ merged[p]?.length || 0 }})
        </button>
      </div>
    </div>

    <!-- 结果区（2026-11-25 对齐官方站）：遮罩只在「首批新结果尚未到达」时盖 —
         chunk 是逐批到达的（线上首批 ≈0.7s，done 要等最慢的 urldb ≈2.2s），
         用 loading 会让内容明明已经渲染好了还被蒙层挡着 1.5 秒 -->
    <section
      v-if="hasResults"
      class="results-section"
      :class="{ 'results-section--refreshing': awaitingFirstChunk && !paused }">
      <!-- 阶梯降级提示（对齐官方站 2026-09-18）：长关键词退到更宽的核心名才召回
           得到结果时告知用户，避免误以为「搜错了/搜漏了」 -->
      <div v-if="matchHint" class="match-hint">
        <svg
          class="match-hint__icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
        <span>{{ matchHint.text }}</span>
      </div>

      <div class="results-grid">
        <ResultGroup
          v-for="group in groupedResults"
          :key="group.type"
          :type="group.type"
          :title="platformInfo(group.type).name"
          :color="platformInfo(group.type).color"
          :icon="platformInfo(group.type).icon"
          :items="sortedItems(group.items)"
          :expanded="filterPlatform !== 'all' || expandedSet.has(group.type)"
          :initial-visible="3"
          :can-toggle-collapse="false"
          @toggle="handleToggle(group.type)" />
      </div>
    </section>

    <!-- 骨架屏 -->
    <section v-else-if="loading || deepLoading" class="skeleton-section" aria-hidden="true">
      <div v-for="i in 2" :key="i" class="result-card skeleton-card">
        <div class="card-header">
          <span class="sk sk-circle"></span>
          <span class="sk sk-bar" style="width: 120px"></span>
        </div>
        <div class="skeleton-body">
          <span class="sk sk-bar" style="width: 72%"></span>
          <span class="sk sk-bar" style="width: 55%"></span>
          <span class="sk sk-bar" style="width: 38%"></span>
        </div>
      </div>
    </section>

    <!-- 空状态 -->
    <section v-else-if="searched && !loading && !deepLoading && !paused" class="empty-state">
      <div class="empty-card">
        <div class="empty-card__main">
          <div class="empty-icon" aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
              <path d="m8.5 8.5 5 5" />
              <path d="m13.5 8.5-5 5" />
            </svg>
          </div>
          <div class="empty-card__text">
            <h3>未找到相关资源</h3>
            <p>试试其他关键词，或稍后再试</p>
            <!-- 关键词太长/太多时的可执行引导（2026-12-02）：给一个一键重搜的核心词 -->
            <div v-if="emptyKeywordAdvice" class="empty-advice">
              <span class="empty-advice__text">
                这个词有 {{ emptyKeywordAdvice.words }} 个词，去掉季数、清晰度和字幕更容易搜到
              </span>
              <button
                type="button"
                class="empty-advice__tag"
                @click="quickSearch(emptyKeywordAdvice.term)">
                只搜「{{ emptyKeywordAdvice.term }}」
              </button>
            </div>
          </div>
        </div>
        <div v-if="emptySuggestions.length > 0" class="empty-suggestions">
          <span class="empty-suggestions__label">试试这些：</span>
          <div class="empty-suggestions__tags">
            <button
              v-for="term in emptySuggestions"
              :key="term"
              class="empty-suggestions__tag"
              @click="quickSearch(term)">
              {{ term }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- 错误提示 -->
    <section v-if="error" class="error-alert">
      <span class="error-icon">⚠️</span>
      <span>{{ error }}</span>
    </section>

    <!-- 推荐关键词快搜（对齐官方站 2026-09-22）：搜索时隐藏。
         词表由官方站后台「热门关键词」配置下发（/api/hot-keywords），
         组件挂载时拉一次 -->
    <!-- v-show 而非 v-if：v-if 搜索时会销毁组件，重置回首页后重新挂载
         （多拉一次词表、入场动画重放）；v-show 保留组件与已取到的词表 -->
    <section v-show="!searched" class="hot-keyword-wrap">
      <HotKeywordSection :on-search="quickSearch" />
    </section>

    <!-- 今日更新（对齐官方站 2026-11-04）：全站唯一资源列表 = 自动采集产出 + 运营精选
         （只当标签，不置顶）。2026-12-12 对齐闭源版去掉「网友转存」tab。
         精选资源区块已随官方站一起下线，空列表整块不渲染 -->
    <section v-show="!searched" class="daily-update-wrap">
      <DailyUpdateSection />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import SearchBox from "../components/SearchBox.vue";
import ResultGroup from "../components/ResultGroup.vue";
import HotKeywordSection from "../components/HotKeywordSection.vue";
import DailyUpdateSection from "../components/DailyUpdateSection.vue";
import { useTransfer, setTransferSearchTerm } from "../composables/useTransfer";
import { useSearch } from "../composables/useSearch";
import { useHotKeywords } from "../composables/useHotKeywords";
import { platformInfo } from "../config/platforms";
import { forceVerify } from "../api/auth";
import { orderDriverGroups } from "../utils/driverPriority";
import type { MergedLink } from "../types";

// 供 KeepAlive 按名字缓存（只缓存首页：搜索状态不因去「每日更新」再回来而丢失，
// 每日更新页每次进入都重新拉最新数据）
defineOptions({ name: "HomeView" });

// ===== 状态 =====
const kw = ref("");
// 最近一次「已提交」的搜索词（输入框改了但没点搜索时，结果仍属于上一个词，
// 阶梯提示必须按真正搜过的那个词算，不能用 kw 现值）
const submittedKw = ref("");
const searchCat = ref("");
const filterPlatform = ref("all");
const expandedSet = ref<Set<string>>(new Set());

const {
  loading,
  deepLoading,
  paused,
  error,
  searched,
  elapsedMs,
  total,
  merged,
  hasResults,
  awaitingFirstChunk,
  autoPausedAtLimit,
  performSearch,
  continueSearch,
  pauseSearch,
  resetSearch,
} = useSearch();

// 用时展示：毫秒数是给开发看的，用户只关心「几秒」。
// 保留一位小数（如 7.5s）——整数会把 1~2 秒档位压成同一个数字，看不出差别。
const elapsedSeconds = computed(() => (elapsedMs.value / 1000).toFixed(1));

// 推荐词表（后台固定词表，与热词区块共用一次请求）
const { keywords: hotKeywords, ensureLoaded: ensureHotKeywords } = useHotKeywords();
// 空状态推荐词：取词表前 5 个（官方站 2026-09-23 口径，替代已下线的热搜统计）
const emptySuggestions = computed(() => hotKeywords.value.slice(0, 5));

/**
 * 空结果页的「关键词太多/太长」引导（2026-12-02 用户拍板）。
 *
 * 线上 24h 的 939 次零结果里，不少是把整串「片名 + 季数 + 集数 + 清晰度 + 字幕」
 * 一次性塞进来（首轮只搜原文，拆词降级要到结果 <10 才跑，而且拆出来的变体仍
 * 偏整串）。所以空结果页要明确告诉用户「词太多了，去掉修饰再搜」，并给一个
 * 一键重搜的核心词——比只丢一句「试试其他关键词」可执行得多。
 *
 * 触发条件（偏保守，避免对正常短词打扰）：
 * - 空格/逗号分隔 ≥3 个词、整串 >14 字，或含季集/清晰度/字幕这类修饰词；
 * - 简化后必须与原词不同，否则不给按钮。
 */
const emptyKeywordAdvice = computed(() => {
  const raw = submittedKw.value.trim();
  if (!raw) return null;
  const tokens = raw.split(/[\s,，、|/]+/).filter((t) => t.length > 0);
  const NOISE_RE =
    /[0-9一二三四五六七八九十]+\s*(集|季|话|期|卷|部)|4K|8K|1080P|2160P|HDR|REMUX|WEB-?DL|蓝光|内封|中字|字幕|国语|粤语/i;
  const looksNoisy =
    tokens.length >= 3 || raw.length > 14 || NOISE_RE.test(raw);
  if (!looksNoisy) return null;
  // 核心词取最长的那个词（片名通常最长），再剥掉括注、季集话、清晰度/字幕修饰
  const core = [...tokens].sort((a, b) => b.length - a.length)[0] ?? raw;
  const term = core
    .replace(/[（(【\[][^）)】\]]*[）)】\]]/g, "")
    .replace(/[0-9一二三四五六七八九十]+\s*(集|季|话|期|卷|部)/g, "")
    .replace(/(4K|8K|1080P|2160P|HDR|REMUX|WEB-?DL|蓝光|内封|中字|字幕|国粤双语|国语|粤语)/gi, "")
    .trim();
  if (!term || term === raw) return null;
  return { words: tokens.length, term };
});

// 站点 logo：用本地同源图标（与 index.html 的 favicon 一致，不走第三方 CDN）
const LOGO_URL = "./icons/logo.svg";

// ===== 搜索 =====

// 「获取」401 处理（对齐官方站 2026-09-24）：搜索对访客放开后，登录卡点收敛到
// 「获取」——401 时直接吊起 wx-auth SDK 登录弹窗（等同手动点登录），
// forceVerify 在登录成功（isVerified 置位）时返回 true，useTransfer 收到后
// 自动重试本次获取——全程无需再点一次。模块级注册：ResultGroup 等无参调用
// 触发的获取同样生效。
useTransfer(() => forceVerify());

/** 服务端 401：登录态失效 → 强制重新认证后重试 */
let authRetrying = false;
async function handleAuthRequired() {
  if (authRetrying) return;
  authRetrying = true;
  try {
    const ok = await forceVerify();
    if (ok) {
      resetSearch();
      await doSearch();
    }
  } finally {
    authRetrying = false;
  }
}

async function doSearch() {
  const keyword = kw.value.trim();
  if (!keyword || loading.value) return;
  submittedKw.value = keyword;
  // 搜索词上下文（2026-09-24 漏斗闭环）：之后所有「获取」请求都带上 term，
  // 后端据此把点击/交付归因到搜索词
  setTransferSearchTerm(keyword);
  syncUrl(keyword);
  await performSearch({
    keyword,
    cat: searchCat.value || undefined,
    onAuthRequired: handleAuthRequired,
  });
}

/** 搜索词与类别同步到 URL（可分享，刷新后自动重搜） */
function syncUrl(keyword: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("q", keyword);
  if (searchCat.value) url.searchParams.set("cat", searchCat.value);
  else url.searchParams.delete("cat");
  window.history.replaceState(null, "", url.toString());
}

async function onSearch() {
  if (!kw.value.trim()) return;
  if (paused.value) resetSearch();
  if (loading.value) return;
  // 访客准入（对齐官方站 2026-09-24）：搜索不再强制登录，登录卡点收敛到
  // 「获取」转存。匿名票据由 useSearch 在建连前带上（fail-open）。
  await doSearch();
}

async function quickSearch(keyword: string) {
  kw.value = keyword;
  await onSearch();
}

async function handleContinueSearch() {
  if (!paused.value) return;
  await continueSearch({
    keyword: kw.value.trim(),
    cat: searchCat.value || undefined,
    onAuthRequired: handleAuthRequired,
  });
}

function fullReset() {
  kw.value = "";
  searchCat.value = "";
  filterPlatform.value = "all";
  expandedSet.value = new Set();
  resetSearch();
  const url = new URL(window.location.href);
  url.search = "";
  window.history.replaceState(null, "", url.toString());
}

// ===== 结果展示 =====

/**
 * 平台 pill 与分组顺序统一走 orderDriverGroups：接了转存的几家占前几位
 * （同档之间按结果数降序），其余盘型按结果数降序，低活平台沉底。
 * SSE 推送时 merged 的 key 按首个结果到达顺序插入，次序随机，不能依赖 key 顺序。
 */
const platforms = computed(() => {
  const m = merged.value || {};
  return orderDriverGroups(
    Object.keys(m).filter((type) => (m[type]?.length ?? 0) > 0),
    (type) => m[type]?.length ?? 0
  );
});

const groupedResults = computed(() => {
  const source =
    filterPlatform.value === "all"
      ? merged.value
      : { [filterPlatform.value]: merged.value[filterPlatform.value] || [] };
  return orderDriverGroups(
    Object.keys(source).filter((type) => (source[type]?.length ?? 0) > 0),
    (type) => source[type]?.length ?? 0
  ).map((type) => ({ type, items: source[type] || [] }));
});

function handleToggle(type: string) {
  filterPlatform.value = type;
}

/**
 * 排序（对齐官方站 2026-09-17：相关性优先，同档按发布时间降序）
 *
 * 为什么不能只按时间：搜「楚门的世界」时，正文里恰好出现「世界」两个字的当日新帖
 * （综艺/动画更新）会压在真正叫《楚门的世界》的老资源前面。score 由后端按标题
 * 算好随条目下发（0~100，口径见 utils/searchRelevance.ts），这里必须再排一次：
 * SSE 是多批到达的，chunk 合并后组内顺序会乱。
 *
 * 缺 score 的条目（本地缓存的旧响应）视为 0 沉底，不会因 undefined 比较出 NaN。
 */
function sortedItems(items: MergedLink[]): MergedLink[] {
  const scoreOf = (item: MergedLink) =>
    typeof item?.score === "number" ? item.score : 0;
  const timeOf = (item: MergedLink) => {
    const t = new Date(item?.datetime || "1970-01-01").getTime();
    return Number.isFinite(t) ? t : 0;
  };
  return [...items].sort((a, b) => {
    const diff = scoreOf(b) - scoreOf(a);
    if (diff !== 0) return diff;
    return timeOf(b) - timeOf(a);
  });
}

/**
 * 阶梯降级提示（对齐官方站 2026-09-18）
 *
 * 长关键词（「《利刃出鞘 3：醒来死去的男人》Wake Up Dead Man 4K」）会退到更宽的
 * 核心名（「利刃出鞘 3」「游戏王」）才召回得到结果。这里明说一句「是按更宽的词
 * 给的」，用户才不会以为搜错了或搜漏了。
 *
 * 判断依据与文案里的词**全部来自后端下发的 matchFallback**（精确命中为空串）：
 * 前端不计算阶梯——分词词典 3.8MB 只部署在服务端（浏览器根本不需要），
 * 前后端各算一套也迟早会漂移。
 */
const matchHint = computed(() => {
  const keyword = submittedKw.value.trim();
  if (keyword.length <= 1) return null;

  const all = Object.values(merged.value || {}).flat() as MergedLink[];
  if (all.length === 0) return null;

  // 降级条目 = 后端标了 fallback 词的（字段缺失时按「精确」处理，静默不提示）
  const degraded = all.filter(
    (item) =>
      typeof item?.matchFallback === "string" && item.matchFallback.length > 0
  );
  if (degraded.length === 0) return null;

  // 用**最短**的那个降级词来解释（降得最狠的那个，如「游戏王」而不是「游戏王动画」）
  const fallback = (degraded.map((item) => item.matchFallback) as string[]).sort(
    (a, b) => a.length - b.length
  )[0];

  const exactCount = all.length - degraded.length;

  return {
    fallback,
    text:
      exactCount > 0
        ? `另有 ${degraded.length} 条结果来自更宽的关键词「${fallback}」`
        : `未找到「${keyword}」的精确资源，以下为「${fallback}」的匹配结果`,
  };
});

// ===== 生命周期 =====

onMounted(async () => {
  // 推荐词表（热词区块 + 空状态推荐词共用）：只在挂载时拉一次
  void ensureHotKeywords();

  // 从 URL 读取搜索词与类别，自动搜索（?q= 直访）
  const params = new URLSearchParams(window.location.search);
  const q = params.get("q");
  const cat = params.get("cat");
  if (cat) searchCat.value = cat;
  if (q) {
    kw.value = q;
    await onSearch();
  }
});
</script>

<style scoped>
/* ===== 首页容器（布局在 App.vue，这里只负责首页自身的纵向节奏） ===== */
.home {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* ===== 品牌区（对齐官方站）：居中、无卡片无底色。一行「logo + 站名」48px 高，
   下面一句描述；不加渐变底/阴影/圆角——越干净越像搜索站的首屏 ===== */
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 6px 0 0;
  text-align: center;
}

.hero-lockup {
  display: flex;
  align-items: center;
  gap: 14px;
}

/* 不写死 border-radius / object-fit:fill：logo 是 512 方形 SVG（自带圆角），
   一律等比缩放，绝不被容器拉扁 */
.hero-logo {
  display: block;
  flex: none;
  width: 48px;
  height: 48px;
  aspect-ratio: 1 / 1;
  object-fit: contain;
}

.hero-brand {
  margin: 0;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
  color: var(--text-primary);
}

.hero-tagline {
  margin: 0;
  /* 860px：整句约 57 字，宽屏一行放得下；窄屏自然折成两行（居中，不显突兀） */
  max-width: 860px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-secondary);
}

/* 分隔符间距由 margin 给（模板里 span 之间不留换行，见模板块注释） */
.hero-tagline__sep {
  margin: 0 6px;
  opacity: 0.65;
}

/* ===== 统计栏 ===== */
.stats-bar {
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  padding: 16px;
  box-shadow: var(--shadow-md);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.stats-main {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.stat-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--bg-secondary);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-light);
}
.stat-label {
  font-size: 13px;
  color: var(--text-tertiary);
  font-weight: 500;
}
.stat-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--primary);
}
.loading-indicator {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(15, 118, 110, 0.1);
  border-radius: var(--radius-md);
  border: 1px solid rgba(15, 118, 110, 0.2);
}
.pulse-dot {
  width: 8px;
  height: 8px;
  background: var(--primary);
  border-radius: 50%;
  animation: pulse 1.5s ease-in-out infinite;
}
.loading-text {
  font-size: 13px;
  color: var(--primary);
  font-weight: 500;
}
.paused-indicator-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(245, 158, 11, 0.1);
  border-radius: var(--radius-md);
  border: 1px solid rgba(245, 158, 11, 0.3);
  color: #f59e0b;
  font-weight: 500;
}
.paused-text {
  font-size: 13px;
}
.platform-filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.filter-pill {
  padding: 6px 12px;
  border: 1px solid var(--border-light);
  background: var(--bg-secondary);
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transition-fast);
}
.filter-pill:hover {
  background: var(--bg-primary);
  border-color: var(--border-medium);
  transform: translateY(-1px);
}
.filter-pill.active {
  background: linear-gradient(135deg, var(--primary), var(--secondary));
  color: white;
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(15, 118, 110, 0.28);
}

/* ===== 结果区 ===== */
.results-section {
  position: relative;
}
/* 阶梯降级提示条：轻量一行，不抢结果的视觉重心 */
.match-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 14px;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.55;
}
.match-hint__icon {
  flex: none;
  margin-top: 2px;
  color: var(--text-tertiary);
}
.results-section--refreshing::before {
  content: "";
  position: absolute;
  inset: -8px;
  z-index: 5;
  background: var(--bg-primary);
  opacity: 0.55;
  border-radius: 16px;
  cursor: progress;
}
.results-section--refreshing::after {
  content: "正在搜索新内容…";
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  padding: 8px 16px;
  background: rgba(17, 24, 39, 0.85);
  color: #fff;
  font-size: 13px;
  border-radius: 999px;
  pointer-events: none;
}
.results-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

/* ===== 骨架屏 ===== */
.skeleton-section {
  display: grid;
  gap: 20px;
}
.skeleton-card {
  padding-bottom: 8px;
  pointer-events: none;
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: 16px;
  overflow: hidden;
}
.skeleton-card .card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-light);
}
.skeleton-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px 16px;
}
.sk {
  display: inline-block;
  height: 14px;
  border-radius: 8px;
  background: linear-gradient(90deg, var(--bg-secondary) 25%, var(--bg-hover) 37%, var(--bg-secondary) 63%);
  background-size: 400% 100%;
  animation: sk-shimmer 1.2s ease infinite;
}
.sk-circle {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  flex-shrink: 0;
}
@keyframes sk-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: -100% 0;
  }
}

/* ===== 空状态 ===== */
.empty-state {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}
.empty-card {
  width: 100%;
  background: var(--bg-primary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-xl);
  padding: 40px 44px;
  box-shadow: var(--shadow-xl);
  display: flex;
  align-items: center;
  gap: 40px;
  flex-wrap: wrap;
}
.empty-card__main {
  display: flex;
  align-items: center;
  gap: 24px;
  min-width: 280px;
  flex: 1 1 320px;
}
.empty-icon {
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-input);
  border: 1px solid var(--border-light);
  color: var(--primary);
}
.empty-card__text h3 {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
}
.empty-card__text p {
  margin: 0;
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.6;
}
/* 空结果页「关键词太多/太长」引导（2026-12-02） */
.empty-advice {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}
.empty-advice__text {
  font-size: 13px;
  color: var(--text-tertiary);
  line-height: 1.6;
}
.empty-advice__tag {
  font-size: 13px;
  padding: 5px 14px;
  border-radius: 999px;
  border: 1px solid var(--primary);
  background: transparent;
  color: var(--primary);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.empty-advice__tag:hover {
  background: var(--primary);
  color: #fff;
  transform: translateY(-1px);
}
/* 空状态右侧的热搜推荐：与左侧图标区并排，窄屏时改为上下堆叠 */
.empty-suggestions {
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  border-left: 1px solid var(--border-light);
  padding-left: 40px;
}
.empty-suggestions__label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary);
}
.empty-suggestions__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.empty-suggestions__tag {
  font-size: 14px;
  padding: 6px 16px;
  border-radius: 999px;
  border: 1px solid var(--border-light);
  background: var(--bg-secondary);
  color: var(--text-primary);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.empty-suggestions__tag:hover {
  border-color: var(--primary);
  color: var(--primary);
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.06);
}
/* ===== 错误 ===== */
.error-alert {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: var(--radius-md);
  padding: 12px 16px;
  color: var(--error);
  font-weight: 500;
}

@media (max-width: 640px) {
  .hero-logo {
    width: 40px;
    height: 40px;
  }
  .hero-brand {
    font-size: 24px;
  }
  .hero-tagline {
    font-size: 12.5px;
  }
  .hero-tagline__platforms {
    display: none;
  }
  .stats-bar {
    padding: 12px;
  }
  .empty-card {
    padding: 24px 20px;
    flex-direction: column;
    align-items: flex-start;
    gap: 20px;
  }
  .empty-icon {
    width: 64px;
    height: 64px;
  }
  .empty-suggestions {
    width: 100%;
    border-left: none;
    padding-left: 0;
    padding-top: 16px;
    border-top: 1px solid var(--border-light);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pulse-dot,
  .sk {
    animation: none;
  }
}
</style>
