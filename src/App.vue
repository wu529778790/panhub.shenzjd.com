<template>
  <div class="layout">
    <!-- 背景装饰光斑（纯径向渐变，滚动零重绘） -->
    <div class="bg-decoration" aria-hidden="true">
      <div class="blob blob-1"></div>
      <div class="blob blob-2"></div>
      <div class="blob blob-3"></div>
    </div>

    <!--
      顶部导航：外部 Web Component（站点导航 + 头像登录）。
      登录态与本页共用同一个 wx-auth 单例，登录成功会同步到 isVerified，
      因此搜索前的认证校验不会重复弹窗。
    -->
    <site-navbar></site-navbar>

    <!-- 公告条 -->
    <div v-if="announcementVisible" class="announce-bar" role="status">
      <span class="announce-bar__icon" aria-hidden="true">📢</span>
      <div ref="viewportEl" class="announce-bar__viewport">
        <span :key="announcementIndex" class="announce-bar__slide">
          <span
            ref="textEl"
            class="announce-bar__text"
            :class="{ 'announce-bar__text--scrolling': scrollDistance > 0 }"
            :style="scrollStyle">
            <a
              v-if="currentAnnouncement?.link"
              :href="currentAnnouncement.link"
              target="_blank"
              rel="noopener">{{ currentAnnouncement.text }}</a>
            <template v-else>{{ currentAnnouncement?.text }}</template>
          </span>
        </span>
      </div>
      <button class="announce-bar__close" type="button" aria-label="关闭公告" title="关闭" @click="dismissAnnouncement">✕</button>
    </div>

    <!-- 主内容区：hash 路由切换视图。KeepAlive 只缓存首页——搜索状态不因切到
         关于/隐私页再回来而丢失；独立页面每次进入都重新渲染 -->
    <main class="main">
      <KeepAlive include="HomeView">
        <component :is="currentView" />
      </KeepAlive>
    </main>

    <!-- 页脚（对齐官方站 2026-11-30）：上一行链接、下一行唯一官方站点声明。
         链接走 hash 路由（纯静态托管无需服务端回退）。
         （2026-12-12 对齐闭源版：删除 #/daily 页，页脚「每日更新」入口一并去掉。） -->
    <footer class="site-footer">
      <nav class="site-footer__row">
        <a href="#/about" class="footer-link">关于</a>
        <span class="footer-sep" aria-hidden="true">·</span>
        <a href="#/delete" class="footer-link">侵权投诉</a>
        <span class="footer-sep" aria-hidden="true">·</span>
        <a href="#/privacy" class="footer-link">隐私政策</a>
        <span class="footer-sep" aria-hidden="true">·</span>
        <span class="footer-copy">© {{ year }} PanHub</span>
      </nav>
      <p class="site-footer__note">
        请认准唯一官方站点 panhub.shenzjd.com，其他同名站点均非官方运营。
      </p>
    </footer>

    <!-- 「获取」等待/复制弹窗（含积分不足看广告、限流、回退等全部状态） -->
    <TransferStatusDialog />
    <!-- 弹窗公告：内容来自官方站后台配置（/api/notice-popup），关闭时自动不弹 -->
    <NoticeModal />
  </div>

  <!-- 全站 Toast -->
  <div v-if="toast.show" class="toast" :class="toast.type" role="status" aria-live="polite">
    {{ toast.message }}
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from "vue";
import TransferStatusDialog from "./components/TransferStatusDialog.vue";
import NoticeModal from "./components/NoticeModal.vue";
import HomeView from "./views/HomeView.vue";
import AboutView from "./views/AboutView.vue";
import PrivacyView from "./views/PrivacyView.vue";
import DeleteView from "./views/DeleteView.vue";
import { useAnnouncement } from "./composables/useAnnouncement";
import { useToast } from "./composables/useToast";
import { useDarkMode } from "./composables/useDarkMode";
import { currentRoute } from "./router";

// ===== 视图切换（hash 路由，见 src/router.ts） =====
const VIEWS = {
  home: HomeView,
  about: AboutView,
  privacy: PrivacyView,
  delete: DeleteView,
} as const;

const year = new Date().getFullYear();

const currentView = computed(
  () => VIEWS[currentRoute.value.name as keyof typeof VIEWS] || HomeView
);

// 路由切换后回到顶部：hash 导航不会触发浏览器默认的滚动恢复，
// 从首页滑到底再点「每日更新」时页面会停在中段
watch(
  () => currentRoute.value.name,
  () => window.scrollTo({ top: 0 })
);

// ===== 公告 =====
const {
  items: announcementItems,
  visible: announcementVisible,
  load: loadAnnouncement,
  dismiss: dismissAnnouncement,
} = useAnnouncement();
const { toast } = useToast();
const { init: initDarkMode } = useDarkMode();

const announcementIndex = ref(0);
let rotateTimer: ReturnType<typeof setInterval> | null = null;

const currentAnnouncement = computed(
  () => announcementItems.value[announcementIndex.value] ?? null
);

// 公告跑马灯：单条一行放不下时左右来回滚动（hover 暂停），能放下就静止居中。
// 是否滚动由实测宽度决定——不能只看字数，等宽字体与标点都会影响实际宽度。
const viewportEl = ref<HTMLElement | null>(null);
const textEl = ref<HTMLElement | null>(null);
const scrollDistance = ref(0); // >0 表示当前条目超宽，需要来回滚动

const scrollStyle = computed(() => {
  if (scrollDistance.value <= 0) return {};
  const duration = Math.max(6, Math.round(scrollDistance.value / 30));
  return {
    "--announce-scroll-distance": `-${scrollDistance.value}px`,
    "--announce-scroll-duration": `${duration}s`,
  };
});

/** 超宽判定：文本实际宽度超出视口可视宽度才启用左右滚动动画 */
function measureScroll() {
  const vp = viewportEl.value;
  const tx = textEl.value;
  if (!vp || !tx) {
    scrollDistance.value = 0;
    return;
  }
  const dist = Math.ceil(tx.scrollWidth - vp.clientWidth);
  scrollDistance.value = dist > 4 ? dist : 0;
}

watch(announcementIndex, () => {
  nextTick(measureScroll);
});

function onResize() {
  if (announcementVisible.value) measureScroll();
}

// ===== 生命周期 =====

onMounted(async () => {
  // 暗色模式：跟随系统主题实时变化（首屏由 index.html 阻塞脚本即时应用）
  initDarkMode();
  // 窗口尺寸变化时重新判定公告是否需要滚动
  window.addEventListener("resize", onResize);

  loadAnnouncement().then(async () => {
    if (announcementItems.value.length > 1) {
      rotateTimer = setInterval(() => {
        announcementIndex.value =
          (announcementIndex.value + 1) % announcementItems.value.length;
      }, 6000);
    }
    // 首条公告渲染完量一次宽度，决定是否需要来回滚动
    await nextTick();
    measureScroll();
  });
});

onBeforeUnmount(() => {
  if (rotateTimer) clearInterval(rotateTimer);
  window.removeEventListener("resize", onResize);
});
</script>

<style scoped>
/* ===== 布局骨架 ===== */
.layout {
  /* 用文档级滚动（不设 height + overflow-y）：
     内层 100vh 滚动容器会让移动端的原生惯性滚动、回弹、地址栏自动收起
     全部失效，滚动发涩。由 body 承担滚动才符合移动端预期 */
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow-x: hidden;
}

/* 背景装饰光斑：径向渐变（不用 filter: blur，滚动零重绘开销） */
.bg-decoration {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: -1;
  overflow: hidden;
}
.blob {
  position: absolute;
  border-radius: 50%;
  opacity: 0.28;
  animation: blobFloat 8s ease-in-out infinite;
}
.blob-1 {
  width: 400px;
  height: 400px;
  background: radial-gradient(circle at 40% 40%, #14b8a6 0%, #0f766e 45%, transparent 72%);
  top: -100px;
  left: -100px;
}
.blob-2 {
  width: 300px;
  height: 300px;
  background: radial-gradient(circle at 40% 40%, #fb7185 0%, #f59e0b 45%, transparent 72%);
  bottom: -50px;
  right: -50px;
  animation-delay: 2s;
}
.blob-3 {
  width: 250px;
  height: 250px;
  background: radial-gradient(circle at 40% 40%, #14b8a6 0%, #0ea5e9 45%, transparent 72%);
  top: 50%;
  left: 70%;
  animation-delay: 4s;
}
@keyframes blobFloat {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  33% {
    transform: translate(30px, -50px) scale(1.1);
  }
  66% {
    transform: translate(-20px, 20px) scale(0.9);
  }
}

/* ===== 公告条 ===== */
.announce-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 12px;
  padding: 7px 16px;
  background: linear-gradient(90deg, rgba(15, 118, 110, 0.08) 0%, rgba(59, 130, 246, 0.08) 100%);
  border-bottom: 1px solid rgba(15, 118, 110, 0.12);
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}
.announce-bar__viewport {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-align: center;
}
.announce-bar__slide {
  display: inline-block;
  max-width: 100%;
}
.announce-bar__slide a {
  color: var(--primary);
  text-decoration: underline;
}
.announce-bar__text {
  display: inline-block;
  white-space: nowrap;
}
.announce-bar__text a {
  color: var(--primary);
  text-decoration: underline;
}
/* 超宽来回滚动（alternate 往返）；hover 暂停方便阅读/点链接 */
.announce-bar__text--scrolling {
  animation: announceBounce var(--announce-scroll-duration, 12s) ease-in-out infinite alternate;
  will-change: transform;
}
.announce-bar__viewport:hover .announce-bar__text--scrolling {
  animation-play-state: paused;
}
@keyframes announceBounce {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(var(--announce-scroll-distance, -100px));
  }
}
.announce-bar__close {
  flex-shrink: 0;
  background: none;
  border: none;
  font-size: 14px;
  color: var(--text-tertiary);
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
}
.announce-bar__close:hover {
  color: var(--text-secondary);
}

/* ===== 主内容 ===== */
.main {
  flex: 1;
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px;
}

/* ===== 页脚 ===== */
.site-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 18px 16px 28px;
  font-size: 13px;
  color: var(--text-tertiary);
}
.site-footer__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.site-footer__note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
  opacity: 0.85;
}
.footer-link {
  color: var(--text-secondary);
  text-decoration: none;
}
.footer-link:hover {
  color: var(--primary);
}
.footer-sep {
  opacity: 0.5;
}

/* ===== Toast ===== */
.toast {
  position: fixed;
  top: 80px;
  right: 24px;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  background: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--border-light);
  font-weight: 500;
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 8px;
}
.toast.info {
  color: var(--primary);
  border-left: 4px solid var(--primary);
}
.toast.success {
  color: var(--success);
  border-left: 4px solid var(--success);
}
.toast.error {
  color: var(--error);
  border-left: 4px solid var(--error);
}

@media (max-width: 900px) {
  .main {
    padding: 16px;
  }
  .toast {
    right: 16px;
    left: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .blob {
    animation: none;
  }
}
</style>
