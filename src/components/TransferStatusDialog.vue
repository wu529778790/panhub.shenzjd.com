<template>
  <!-- 「获取」等待/资源弹窗：样式跟全站 token（亮/暗色自动跟随）。
       状态与动作全部来自 useTransfer 模块级单例（useTransferDialog），组件无自有业务状态 -->
  <Teleport to="body">
    <div v-if="dialogOpen" class="tsd-mask" @click.self="closeTransferDialog">
      <div
        class="tsd-modal"
        :class="{
          'tsd-modal--res': showResourcePanel,
          'tsd-modal--desk': showResourcePanel && isDesktop && !!qrUrlText,
        }"
        role="dialog"
        aria-modal="true"
        aria-label="获取资源">
        <button class="tsd-close" type="button" aria-label="关闭" title="关闭" @click="closeTransferDialog">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <!-- 标题：给用户的第一个动作指令（随视图切换——二维码视图直接说用哪个 APP 扫码，
             其余状态说当前进展） -->
        <h3 class="tsd-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
            <line x1="12" y1="18" x2="12.01" y2="18"></line>
          </svg>
          {{ dialogTitle }}
        </h3>

        <!-- 资源面板（对齐官方站 2026-12-18）：
             获取成功后不再给「复制」主按钮，直接把资源本身摊开——
             桌面端主视觉是**资源二维码**（PC 上复制口令后大概率在电脑上打开保存，
             按 PC 端结算；扫码转到手机端保存才走移动端结算），
             手机端主视觉是**「在 X 中打开」主按钮**（同一次手势内直接跳我们的分享
             链接，universal link 唤起 APP）。
             桌面端口令折叠为次级入口，并给「没装 APP」的用户补一条相机/浏览器扫码指引；
             所有用户都保留一句「保存到我的网盘」轻提醒。 -->
        <div
          v-if="showResourcePanel"
          class="tsd-status tsd-status--res"
          :class="{ 'tsd-status--desk': isDesktop && !!qrUrlText }">
          <!-- 每日代存额度打满时**不出任何说明**（2026-11-18 官方站拍板）：
               该规则只在内部（服务端日志 / 埋点 kind=daily_budget）可见，
               前端与正常交付同态，用户拿到的就是一份可用链接。 -->

          <!-- 桌面端左栏：扫码主路径（2026-12-18 改两栏布局，默认状态整卡约 420px 高，
               常规桌面屏幕无需滚动；矮屏仍保留 overflow-y:auto 兜底） -->
          <div v-if="isDesktop && qrUrlText" class="tsd-res-left">
            <p class="tsd-sub">打开{{ pasteApp }} → 找到「扫一扫」→ 扫码</p>

            <button v-if="qrImage" class="tsd-qr-btn" type="button" title="点击放大" @click="zoomQr">
              <img :src="qrImage" :alt="`${qrAppName}资源二维码`" />
            </button>
            <!-- 出码中 / 出不来：都不阻断，下方口令始终可用 -->
            <div v-else class="tsd-qr-box">
              <svg v-if="!qrFailed" class="tsd-spin" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
              </svg>
              <span>{{ qrFailed ? "二维码暂时生成不了，直接点击下方「复制口令」" : "正在生成二维码…" }}</span>
            </div>

            <!-- 没装网盘 APP 的新用户也要有路：引导用手机相机/浏览器扫码，
                 再按页面提示安装并打开 App 保存 -->
            <p v-if="qrImage" class="tsd-sub tsd-sub--noapp">
              还没装{{ pasteApp }}？用手机相机或浏览器扫上面的二维码，按提示安装并打开{{ pasteApp }}保存
            </p>
          </div>

          <!-- 右栏（桌面）/ 主内容（手机）：首存引导、主按钮、保存提醒、名称与口令 -->
          <div class="tsd-res-main">
            <!-- 首存引导（2026-10-26 上线，2026-12-18 改时效紧迫话术）：后端
                 first_use=true 表示这是该用户第一次在这个盘型上拿到我们的分享。 -->
            <div v-if="isFirstUse" class="tsd-newbie">
              <p class="tsd-newbie-head">资源有时效，请尽快用{{ pasteApp }}保存</p>
              <p class="tsd-newbie-step">
                <span class="tsd-newbie-n">1</span>
                <span>{{ newbieStepOne }}</span>
              </p>
              <p class="tsd-newbie-step">
                <span class="tsd-newbie-n">2</span>
                <span>打开分享页后立刻点<b>「保存到我的网盘」</b>——存进自己的网盘才永久有效，晚了可能失效</span>
              </p>
            </div>

            <!-- 移动端主按钮（2026-12-15）：同一次用户手势内直接跳我们的分享链接 -->
            <button
              v-if="!isDesktop && qrUrlText"
              class="tsd-open-app"
              type="button"
              @click="openInApp">
              在{{ qrAppLabel }}中打开
            </button>

            <!-- 保存轻提醒（2026-12-18）：所有非首存用户都显示 -->
            <p v-if="!isFirstUse && saveHint" class="tsd-save-hint">{{ saveHint }}</p>

            <div class="tsd-meta">
              <p v-if="qrName" class="tsd-meta-name">名称：{{ qrName }}</p>

              <!-- 口令交付（2026-12-18 全盘型统一）：复制只给官方整段口令（含链接与提取码），
                   不再展示/复制裸链接与单独提取码。桌面端折叠为次级入口。 -->
              <details v-if="isDesktop" class="tsd-kouling tsd-kouling--folded">
                <summary class="tsd-kouling-summary">手机不在身边？复制口令到手机{{ pasteApp }}打开</summary>
                <div class="tsd-kouling-head">
                  <span class="tsd-kouling-label">{{ koulingLabel }}</span>
                  <button class="tsd-kouling-copy" type="button" @click="copyKouling">
                    {{ copiedKouling ? "已复制口令" : "复制口令" }}
                  </button>
                </div>
                <p class="tsd-kouling-text">{{ shareText }}</p>
              </details>
              <div v-else class="tsd-kouling">
                <div class="tsd-kouling-head">
                  <span class="tsd-kouling-label">{{ koulingLabel }}</span>
                  <button class="tsd-kouling-copy" type="button" @click="copyKouling">
                    {{ copiedKouling ? "已复制口令" : "复制口令" }}
                  </button>
                </div>
                <p class="tsd-kouling-text">{{ shareText }}</p>
              </div>
            </div>

            <p v-if="!isDesktop && qrUrlText" class="tsd-sub">
              按钮打不开就点「复制口令」，打开{{ pasteApp }}粘贴
            </p>
          </div>
        </div>

        <!-- 其余状态：正在获取 / 每日限流 / 失效失败（获取成功的资源面板见上） -->
        <template v-else>
          <!-- 正在获取 -->
          <div v-if="dialogStatus === 'loading'" class="tsd-status">
            <svg class="tsd-spin" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"></path>
            </svg>
            <p class="tsd-status-title">正在努力获取</p>
            <p class="tsd-sub">当前资源较大，获取需要一些时间，请稍候片刻…</p>
          </div>

          <!-- 每日限流：当日该盘型达上限，只停该盘型，其他网盘照常可用 -->
          <div v-else-if="dialogStatus === 'limited'" class="tsd-status">
            <p class="tsd-status-title tsd-status-title--fail">{{ dialogMsg }}</p>
            <p class="tsd-sub">每个网盘每天都有一定的获取上限，换个网盘试试吧</p>
          </div>

          <!-- 失效 / 失败 / 链接协议下线：给出原因 -->
          <div v-else class="tsd-status">
            <p class="tsd-status-title tsd-status-title--fail">{{ dialogMsg || "获取失败，请稍后再试" }}</p>
            <p class="tsd-sub" v-if="dialogStatus === 'dead'">该资源已失效</p>
            <p class="tsd-sub" v-if="dialogStatus === 'blocked'">本站不再提供该类链接的获取</p>
          </div>
        </template>

      </div>

      <!-- 全屏放大：PC 上用户拿手机扫屏幕上的码，码越大越容易识别；点空白处关闭。
           2026-12-18：扫码后用户视线转到手机上，最关键的第 2 步（点保存）必须在放大层里直接写出来。 -->
      <div v-if="qrZoomed && qrImage" class="tsd-zoom" @click="qrZoomed = false">
        <img :src="qrImage" :alt="`${qrAppName}资源二维码`" />
        <p class="tsd-zoom-tip">用{{ pasteApp }}扫一扫</p>
        <p class="tsd-zoom-sub">资源有时效，打开分享页后立刻点「保存到我的网盘」</p>
        <p class="tsd-zoom-sub">还没装{{ pasteApp }}？用手机相机扫，按提示安装后保存</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { API_BASE } from "../config";
import { appNameOf, buildShareQrUrl, buildShareText } from "../utils/shareText";
import { safeUrl } from "../utils/safeUrl";
import { renderQrDataUrl } from "../utils/qrcodeImage";
import { getTransferSearchTerm, useTransferDialog } from "../composables/useTransfer";

const {
  dialogOpen,
  dialogStatus,
  dialogDelivery,
  dialogMsg,
  dialogKey,
  closeTransferDialog,
} = useTransferDialog();

/**
 * 交付动作埋点（对齐官方站 2026-10-26）。
 *
 * 为什么需要：CPS 收益几乎全由「新用户第一次保存到自己网盘」贡献，而漏斗在
 * 「拿到口令」之后就断了。埋点失败一律静默，绝不打扰用户。
 *
 * 静态站跨域调用：不能用 Cookie（通配 CORS 下 credentials 会被拒），统一
 * credentials: "omit"；用 fetch + keepalive 保证用户点完就切 APP / 关页面时
 * 请求仍发出。
 */
function trackStage(stage: string): void {
  if (typeof window === "undefined") return;
  try {
    void fetch(`${API_BASE}/track`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        stage,
        tid: dialogKey.value,
        driver: dialogDelivery.value?.driver || "",
        term: getTransferSearchTerm(),
        firstUse: dialogDelivery.value?.firstUse === true,
        // 交付来源（2026-12-18）：search=搜索结果经 /api/transfer；daily=首页
        // 今日更新/精选直接复用弹窗。落库后在后台可按来源拆分观察
        source: dialogDelivery.value?.source || "search",
      }),
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
  } catch {
    /* 埋点永不打扰用户 */
  }
}

// —— 资源二维码（2026-09-21）——
// 只在桌面端展示：手机用户自己扫自己屏幕没有意义。用 pointer/hover 能力判断
// 而非 UA 或屏宽——触屏笔记本会被正确判成桌面端，手机/平板一律走移动端视图。
const isDesktop = ref(false);
onMounted(() => {
  isDesktop.value = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
});

/** 二维码内容：裸分享链接（整段中文口令做出来是一张密到扫不动的码） */
const qrUrlText = computed(() => {
  const d = dialogDelivery.value;
  return d ? buildShareQrUrl(d.url, d.passcode) : "";
});

/** 交付成功（含转存失败退原链接的兜底态）→ 摊开资源本身，不再给「复制」主按钮。 */
const showResourcePanel = computed(
  () =>
    (dialogStatus.value === "ready" || dialogStatus.value === "fallback") &&
    !!dialogDelivery.value?.url
);

/** APP 名（二维码标题用）：按链接域名认，认不出退「对应网盘」→ 标题换通用话术 */
const qrAppName = computed(() => appNameOf(dialogDelivery.value?.url));
/** 正文话术里的称呼：认不出盘型时说「网盘 APP」比「对应网盘」顺口 */
const qrAppLabel = computed(() =>
  qrAppName.value === "对应网盘" ? "网盘 APP" : qrAppName.value
);
const qrName = computed(() => dialogDelivery.value?.name || "");
/** 口令块标题：按链接域名认盘型（夸克口令 / 百度网盘口令 / …），认不出用「资源口令」 */
const koulingLabel = computed(() =>
  qrAppName.value === "对应网盘" ? "资源口令" : `${qrAppName.value}口令`
);
/** 话术里的 APP 称呼（带 APP 后缀）：夸克 APP / 百度网盘 APP / 网盘 APP */
const pasteApp = computed(() =>
  qrAppName.value === "对应网盘" ? "网盘 APP" : `${qrAppName.value} APP`
);
/** 官方整段口令：按盘型拼各 APP 剪贴板可识别格式（buildShareText） */
const shareText = computed(() => {
  const d = dialogDelivery.value;
  if (!d) return "";
  return buildShareText({ share_url: d.url, passcode: d.passcode, name: d.name });
});
/** 新用户首存引导：只对「该盘型首次拿到我们的分享」的用户展示 */
const isFirstUse = computed(
  () => dialogStatus.value === "ready" && dialogDelivery.value?.firstUse === true
);

/** 首存引导第一步的话术（2026-12-18 全盘型统一「APP 扫码 / 复制口令」+ 紧迫语气） */
const newbieStepOne = computed(() => {
  if (isDesktop.value && qrUrlText.value) return `马上用${pasteApp.value}扫上面的二维码打开分享`;
  if (!qrUrlText.value) return `马上复制下面的口令，打开${pasteApp.value}粘贴打开`;
  return `马上点下面的「在${qrAppLabel.value}中打开」按钮（或复制口令，打开${pasteApp.value}粘贴）`;
});

/** 保存轻提醒（2026-12-18）：非首存用户也显示一句，统一带上「资源有时效」 */
const saveHint = computed(() => {
  if (isDesktop.value && qrUrlText.value) return "资源有时效，扫码打开后尽快在手机上点「保存到我的网盘」";
  return "资源有时效，打开分享页后尽快点「保存到我的网盘」";
});

/** 交付面板展示：每个条目只报一次（重开弹窗不重复计，否则漏斗分母虚高） */
let lastShownKey = "";
watch(
  () => (showResourcePanel.value ? dialogKey.value : ""),
  (key) => {
    if (!key || key === lastShownKey) return;
    lastShownKey = key;
    trackStage("delivery_shown");
  }
);
/** 新用户首存引导曝光：CPS 最相关的一段曝光，单独计数才能算「引导 → 有效」 */
watch(
  isFirstUse,
  (v) => {
    if (v) trackStage("newbie_shown");
  },
  { immediate: true }
);

const qrImage = ref("");
const qrFailed = ref(false);
const qrZoomed = ref(false);
/** 出码代际：弹窗换条目/关闭时旧结果直接丢弃 */
let qrGen = 0;
watch(
  // 只有桌面端才出码（手机端扫自己屏幕没意义），因此也只在桌面端触发生成
  () => (isDesktop.value && showResourcePanel.value ? qrUrlText.value : ""),
  async (text) => {
    const gen = ++qrGen;
    qrZoomed.value = false;
    qrFailed.value = false;
    qrImage.value = "";
    if (!text) return;
    const dataUrl = await renderQrDataUrl(text);
    if (gen !== qrGen) return;
    qrImage.value = dataUrl;
    qrFailed.value = !dataUrl;
  },
  { immediate: true }
);

const copiedKouling = ref(false);
let copiedTimer: ReturnType<typeof setTimeout> | null = null;
/** 写剪贴板：优先异步 API，非安全上下文/被拒时回退 execCommand */
async function writeClipboardText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
/** 复制口令（2026-12-18 全盘型统一）：唯一复制动作，复制整段官方口令，埋点走 copy_kouling */
async function copyKouling() {
  const text = shareText.value;
  if (!text) return;
  const ok = await writeClipboardText(text);
  if (!ok) {
    copiedKouling.value = false;
    return;
  }
  copiedKouling.value = true;
  trackStage("copy_kouling");
  if (copiedTimer) clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (copiedKouling.value = false), 2000);
}

/** 桌面端放大二维码（扫码成功率的代理指标） */
function zoomQr(): void {
  qrZoomed.value = true;
  trackStage("qr_zoom");
}

/**
 * 移动端「在 X 中打开」主按钮（2026-12-15）：同一次用户手势内 location.href
 * 直接跳我们的分享链接（universal link 唤起 APP）。跳转先埋点 open_app。
 * 静态站安全约束：地址必须过 http(s) 白名单，拦掉非协议链接。
 */
function openInApp(): void {
  const url = qrUrlText.value;
  if (!url || !safeUrl(url) || !/^https?:\/\//i.test(url)) return;
  trackStage("open_app");
  window.location.href = url;
}

/** 标题 = 当前该做的动作 */
const dialogTitle = computed(() => {
  if (showResourcePanel.value) {
    if (isDesktop.value && qrUrlText.value) {
      return qrAppName.value === "对应网盘"
        ? "用手机扫码获取"
        : `请使用 ${qrAppName.value}APP 扫码获取`;
    }
    return dialogStatus.value === "fallback" ? "为你准备了原始链接" : "获取成功";
  }
  if (dialogStatus.value === "loading") return "正在努力获取";
  if (dialogStatus.value === "ready") return "获取成功";
  if (dialogStatus.value === "fallback") return "为你准备了原始链接";
  if (dialogStatus.value === "limited") return "该网盘今日已达上限";
  if (dialogStatus.value === "dead") return "该资源已失效";
  if (dialogStatus.value === "blocked") return "该类链接已下线";
  return "获取失败";
});

// Esc：先收起放大层，再关弹窗
function onKeydown(e: KeyboardEvent) {
  if (e.key !== "Escape") return;
  if (qrZoomed.value) {
    qrZoomed.value = false;
    return;
  }
  if (dialogOpen.value) closeTransferDialog();
}

// 弹窗打开期间锁定页面滚动；关弹窗时收起放大层
watch(dialogOpen, (open) => {
  if (typeof document === "undefined") return;
  document.body.style.overflow = open ? "hidden" : "";
  if (!open) qrZoomed.value = false;
});

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  if (copiedTimer) clearTimeout(copiedTimer);
  if (typeof document !== "undefined") document.body.style.overflow = "";
});
</script>

<style scoped>
/* 遮罩：全屏居中，点空白关闭 */
.tsd-mask {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.45);
  animation: tsd-fade 0.18s ease;
}

/* 弹窗卡片：跟全站主题 token，亮/暗色自动适配 */
.tsd-modal {
  position: relative;
  width: 360px;
  max-width: 92vw;
  max-height: 88vh;
  overflow-y: auto;
  background: var(--bg-primary, #fff);
  border: 1px solid var(--border-light, rgba(17, 24, 39, 0.08));
  border-radius: 16px;
  box-shadow: 0 24px 48px rgba(17, 24, 39, 0.18);
  padding: 24px 24px 20px;
  text-align: center;
  animation: tsd-rise 0.22s ease;
}

/* 右上角关闭 */
.tsd-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-tertiary, #9ca3af);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.tsd-close:hover {
  background: var(--bg-hover, rgba(17, 24, 39, 0.06));
  color: var(--text-primary, #111827);
}
.tsd-close svg {
  stroke: currentColor;
}

/* 标题：弹窗第一视觉焦点 */
.tsd-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin: 0 0 14px;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary, #111827);
  line-height: 1.3;
}
.tsd-title svg {
  color: var(--primary, #0f766e);
  flex-shrink: 0;
}

/* 状态区 */
.tsd-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-height: 96px;
  justify-content: center;
  margin-bottom: 12px;
}

.tsd-status-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary, #111827);
  line-height: 1.4;
}
.tsd-status-title--ok {
  color: var(--success, #10b981);
}
.tsd-status-title--fail {
  font-size: 15px;
  color: var(--text-secondary, #4b5563);
  font-weight: 600;
}
.tsd-status-title svg {
  stroke: currentColor;
}

.tsd-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-tertiary, #6b7280);
  line-height: 1.5;
}
/* 桌面端未安装 App 的兜底指引（2026-12-18）：不能比主指令更抢眼，但要能被看到 */
.tsd-sub--noapp {
  font-size: 12px;
  line-height: 1.55;
  max-width: 280px;
}
/* 保存轻提醒（2026-12-18）：非首存用户的常驻一句，琥珀色与首存教程同一语义 */
.tsd-save-hint {
  width: 100%;
  margin: 0;
  padding: 7px 10px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.1);
  color: #b45309;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
  box-sizing: border-box;
}

/* 转圈 */
.tsd-spin {
  color: var(--primary, #0f766e);
  animation: tsd-spin 0.8s linear infinite;
}
@keyframes tsd-spin {
  to {
    transform: rotate(360deg);
  }
}

/* —— 资源面板 —— */
/* 桌面端码是主 CTA，卡片给宽一点让码尽量大；手机端宽度无影响 */
.tsd-modal--res {
  width: 400px;
}
/* 桌面端出码：左右两栏（左二维码 / 右引导与口令），需要更宽的卡片承载（2026-12-18） */
.tsd-modal--desk {
  width: 600px;
}
.tsd-status--res {
  justify-content: flex-start;
  min-height: 0;
  gap: 10px;
}
/* 桌面端两栏布局（2026-12-18）：默认状态整卡约 420px 高，二维码与保存引导同时可见 */
.tsd-status--desk {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 14px 20px;
  text-align: left;
}
.tsd-res-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}
.tsd-res-main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 0;
}
.tsd-status--desk .tsd-res-main {
  align-items: stretch;
}

/* 新用户首存引导：琥珀色（正向、非警告） */
.tsd-newbie {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  background: linear-gradient(
    180deg,
    rgba(245, 158, 11, 0.12),
    rgba(245, 158, 11, 0.05)
  );
  border: 1px solid rgba(245, 158, 11, 0.3);
  text-align: left;
  box-sizing: border-box;
}
.tsd-newbie-head {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
  color: #b45309;
}
.tsd-newbie-step {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0 0 6px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary, #4b5563);
}
.tsd-newbie-step:last-child {
  margin-bottom: 0;
}
.tsd-newbie-step b {
  color: var(--text-primary, #111827);
}
.tsd-newbie-n {
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  border-radius: 50%;
  background: rgba(245, 158, 11, 0.9);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}
.tsd-qr-btn {
  display: block;
  padding: 0;
  border: none;
  background: none;
  line-height: 0;
  cursor: zoom-in;
}
.tsd-qr-btn img {
  width: 240px;
  height: 240px;
  /* 二维码必须白底黑块：暗色模式下也不能跟着反色，反色扫不出来 */
  background: #fff;
  border-radius: 10px;
  border: 1px solid var(--border-light, rgba(17, 24, 39, 0.08));
}
/* 出码中 / 出不来：占位与码同尺寸，避免出码完成时弹窗跳一下 */
.tsd-qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 240px;
  height: 240px;
  padding: 12px;
  text-align: center;
  border: 1px dashed var(--border-light, rgba(17, 24, 39, 0.16));
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-tertiary, #9ca3af);
  box-sizing: border-box;
}

/* 移动端主按钮（2026-12-15）：整宽大点击区，主色底白字——手机端唯一的主视觉动作 */
.tsd-open-app {
  display: block;
  width: 100%;
  padding: 12px 16px;
  border: none;
  border-radius: 10px;
  background: var(--primary, #0f766e);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: opacity var(--transition-fast);
}
.tsd-open-app:active {
  opacity: 0.85;
}

/* 名称 + 口令块（2026-12-18：全盘型统一口令交付，不再展示裸链接与单独提取码） */
.tsd-meta {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-light, rgba(17, 24, 39, 0.12));
  text-align: left;
  box-sizing: border-box;
}
.tsd-meta-name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #111827);
  line-height: 1.5;
  word-break: break-word;
}

/* 口令块：整段官方口令复制给对应 APP 剪贴板识别 */
.tsd-kouling {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border-light, rgba(17, 24, 39, 0.08));
  border-radius: 8px;
  background: var(--bg-hover, rgba(17, 24, 39, 0.03));
  text-align: left;
  box-sizing: border-box;
}
.tsd-kouling-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tsd-kouling-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, #4b5563);
}
.tsd-kouling-copy {
  flex-shrink: 0;
  padding: 3px 10px;
  border: none;
  border-radius: 6px;
  background: var(--primary, #0f766e);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  transition: opacity var(--transition-fast);
}
.tsd-kouling-copy:active {
  opacity: 0.85;
}
.tsd-kouling-text {
  margin: 0;
  max-height: 96px;
  overflow-y: auto;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-tertiary, #6b7280);
  white-space: pre-wrap;
  word-break: break-all;
  user-select: text;
}
/* 桌面端口令折叠（2026-12-18）：默认只露一行次级标题，点击才展开口令文本与复制按钮 */
.tsd-kouling--folded {
  display: block;
  padding: 0;
}
.tsd-kouling-summary {
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-tertiary, #6b7280);
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.tsd-kouling-summary::-webkit-details-marker {
  display: none;
}
.tsd-kouling-summary::before {
  content: "▸ ";
  color: var(--text-tertiary, #9ca3af);
}
.tsd-kouling--folded[open] .tsd-kouling-summary::before {
  content: "▾ ";
}
.tsd-kouling--folded[open] .tsd-kouling-summary {
  border-bottom: 1px dashed var(--border-light, rgba(17, 24, 39, 0.12));
  color: var(--text-secondary, #4b5563);
}
.tsd-kouling--folded .tsd-kouling-head {
  padding: 8px 10px 0;
}
.tsd-kouling--folded .tsd-kouling-text {
  padding: 6px 10px 8px;
}

/* 全屏放大：PC 上用户拿手机扫屏幕，码越大越好识别 */
.tsd-zoom {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  background: rgba(15, 23, 42, 0.92);
  cursor: zoom-out;
  animation: tsd-fade 0.16s ease;
}
.tsd-zoom img {
  width: min(78vw, 78vh);
  height: min(78vw, 78vh);
  background: #fff;
  border-radius: 12px;
}
.tsd-zoom-tip {
  margin: 0;
  font-size: 14px;
  color: #e5e7eb;
}
.tsd-zoom-sub {
  margin: 0;
  max-width: 320px;
  font-size: 13px;
  line-height: 1.6;
  color: #cbd5e1;
  text-align: center;
}

@keyframes tsd-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes tsd-rise {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* 减少动画模式 */
@media (prefers-reduced-motion: reduce) {
  .tsd-mask,
  .tsd-modal,
  .tsd-spin {
    animation: none;
  }
}
</style>
