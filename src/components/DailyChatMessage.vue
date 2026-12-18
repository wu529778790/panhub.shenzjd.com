<template>
  <!-- 一条消息 = 头像 + 昵称 + 气泡（2026-11-05：照抄福利吧的「微信群分享」流）
       有配图的帖子先发一条「图片消息」，再发文字气泡——和那个站一模一样的行为，
       也正好对上「不用全部带图，有图的发上去」。 -->
  <div class="chat-msg">
    <div v-if="coverUrl" class="chat-row">
      <img
        v-if="meta.avatar"
        class="chat-av"
        :src="meta.avatar"
        alt=""
        width="40"
        height="40"
        loading="lazy"
      />
      <span v-else class="chat-av chat-av--text" :style="{ background: meta.tone }" aria-hidden="true">
        {{ meta.name.slice(0, 1) }}
      </span>
      <div class="chat-main">
        <div class="chat-nick">{{ meta.name }}</div>
        <a
          class="chat-img"
          :href="coverUrl"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`查看大图：${itemNameOf(primary)}`"
        >
          <img
            :src="coverUrl"
            :alt="itemNameOf(primary)"
            loading="lazy"
            decoding="async"
            @error="onCoverError"
          />
        </a>
      </div>
    </div>

    <div class="chat-row">
      <img
        v-if="meta.avatar"
        class="chat-av"
        :src="meta.avatar"
        alt=""
        width="40"
        height="40"
        loading="lazy"
      />
      <span v-else class="chat-av chat-av--text" :style="{ background: meta.tone }" aria-hidden="true">
        {{ meta.name.slice(0, 1) }}
      </span>

      <div class="chat-main">
        <div class="chat-nick">
          {{ meta.name }}
          <span v-if="pinned" class="chat-tag">精选</span>
          <span v-else-if="isNew" class="chat-tag chat-tag--new">NEW</span>
        </div>

        <div class="chat-bub">
          <!-- 每个资源都带自己的名称：一条 TG 帖子里十几条链接是按正文切出来的
               不同资源，各自有标题——只在气泡顶上放第一条的名字，下面 13 行全
               变成光秃秃的「夸克网盘：链接」，等于把标题丢了。
               2026-11-24：同标题的多盘条目合并成一块（标题一遍 + 并排几条链接）。 -->
          <div v-for="(g, gi) in groups" :key="g.key" class="bub-item">
            <!-- 2026-12-18：标题不再直接外链跳分享页（桌面点开落 PC 网页版、无移动端
                 引导、无埋点），改为点开统一交付弹窗：桌面出码/手机出主按钮+口令 -->
            <button
              type="button"
              class="bub-title"
              :class="{ 'bub-title--lead': items.length === 1 }"
              @click="openItem(g.items[0])"
            >{{ g.name }}</button>

            <!-- 简介属于整条帖子，挂在第一块下面即可 -->
            <p v-if="gi === 0 && primary.summary" class="bub-desc">{{ primary.summary }}</p>

            <p v-for="it in g.items" :key="it.id" class="bub-line">
              <img
                class="bub-ico"
                :src="iconOf(it)"
                :alt="nameOf(it)"
                :title="nameOf(it)"
                width="14"
                height="14"
                loading="lazy"
              />
              <span class="bub-plat">{{ nameOf(it) }}：</span><button
                type="button"
                class="bub-get"
                @click="openItem(it)"
              >获取</button><span
                v-if="pwdOf(it)"
                class="bub-pwd"
              > 提取码：{{ pwdOf(it) }}</span><button
                type="button"
                class="bub-copy"
                :class="{ 'bub-copy--ok': copiedId === it.id }"
                @click="copyText(it)"
              >{{ copiedId === it.id ? "已复制口令" : "复制口令" }}</button>
            </p>
          </div>

          <!-- 一条帖子十几条链接时逐条点复制太累，给个总开关 -->
          <div v-if="items.length > 1" class="bub-all">
            <button
              type="button"
              class="bub-copy"
              :class="{ 'bub-copy--ok': copiedAll }"
              @click="copyAll"
            >{{ copiedAll ? "已复制整条" : `复制全部 ${items.length} 条` }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { API_BASE } from "../config";
import { PLATFORM_INFO } from "../config/platforms";
import { dailyChannelMeta } from "../config/dailyChannels";
import {
  groupByTitle,
  itemNameOf,
  passcodeOf,
  platformNameOf,
  shareItemText,
  shareTextOf,
  writeClipboard,
} from "../composables/useDailyShare";
import { presentDelivery } from "../composables/useTransfer";
import type { DailyFeedItem } from "../types/daily";

const props = defineProps<{
  /** 同一条消息内的全部资源（至少 1 条） */
  items: DailyFeedItem[];
  /** 今天入库（由列表按北京时间算好传进来） */
  isNew?: boolean;
}>();

const copiedId = ref<number | null>(null);
const copiedAll = ref(false);
/** 取图失败就不再渲染图片消息（自动退化成纯文字帖，不留破图） */
const coverFailed = ref(false);

/** 消息级信息取第一条：同一条消息的频道/配图/精选标记必然一致 */
const primary = computed(() => props.items[0]);

/**
 * 同标题的多盘条目合并成一块（2026-11-24）：同一资源有百度 + 夸克两份链接时，
 * 标题只写一遍、下面并排列链接；标题不同的条目行为完全不变。
 * 「复制全部 N 条」仍按链接条数算，不受合并影响。
 */
const groups = computed(() => groupByTitle(props.items));
const pinned = computed(() => !!primary.value?.pinned);
const meta = computed(() => dailyChannelMeta(primary.value?.channel));

/**
 * 封面：TG CDN 国内直连不通，统一走官方站的代理接口（/api/cover）。
 * 接口下发的 cover 已是服务端加密 token（客户端见不到 TG CDN 明文地址），
 * 拼 ?t= 即可。取图失败后置空，整个图片消息消失——不留灰块。
 */
const coverUrl = computed(() => {
  const raw = primary.value?.cover;
  if (!raw || coverFailed.value) return "";
  return `${API_BASE}/cover?t=${encodeURIComponent(raw)}`;
});

function onCoverError() {
  coverFailed.value = true;
}

function iconOf(it: DailyFeedItem): string {
  return PLATFORM_INFO[it.platform]?.icon || PLATFORM_INFO.others.icon;
}

function nameOf(it: DailyFeedItem): string {
  return platformNameOf(it.platform);
}

/** 提取码只在没拼进链接里时单独展示（拼进去了再显示一遍是噪音） */
function pwdOf(it: DailyFeedItem): string {
  return passcodeOf(it);
}

/** 打开统一交付弹窗（2026-12-18）：每日更新条目的 shareUrl 本身就是我们账号的
 *  分享链接，不走 /api/transfer，但桌面二维码、手机「在 X 中打开」、官方口令
 *  复制、保存提醒与埋点全部复用搜索交付那一套（presentDelivery 直接进 ready 态）。 */
function openItem(it: DailyFeedItem | undefined): void {
  if (!it || !it.shareUrl) return;
  presentDelivery({
    key: `daily:${it.id}`,
    url: it.shareUrl,
    passcode: it.passcode,
    name: itemNameOf(it),
    driver: it.platform,
    source: "daily",
  });
}

async function copyText(it: DailyFeedItem) {
  await writeClipboard(shareItemText(it));
  copiedId.value = it.id;
  setTimeout(() => {
    if (copiedId.value === it.id) copiedId.value = null;
  }, 1600);
}

async function copyAll() {
  await writeClipboard(shareTextOf(props.items));
  copiedAll.value = true;
  setTimeout(() => {
    copiedAll.value = false;
  }, 1800);
}
</script>

<style scoped>
.chat-msg {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

/* 一条消息：头像在左，昵称 + 气泡在右（尺寸取自福利吧 .wxs-m/.wxs-av/.wxs-mb） */
.chat-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 14px 0;
}

/* 同一帖的「图消息 + 文字消息」是一件事，别按两条独立消息留 28px 空档 */
.chat-row + .chat-row {
  margin-top: 2px;
}

.chat-av {
  flex: none;
  display: block;
  width: 40px;
  height: 40px;
  border-radius: 6px;
  object-fit: cover;
  background: #d5d8dc;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

/* 没有头像图片的频道：色块 + 首字（自己站点也是这条路） */
.chat-av--text {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 17px;
  font-weight: 700;
  line-height: 1;
  user-select: none;
}

.chat-main {
  min-width: 0;
  flex: 0 1 auto;
  max-width: 620px;
}

.chat-nick {
  margin-bottom: 4px;
  font-size: 12px;
  line-height: 16px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-tag {
  margin-left: 4px;
  padding: 0 5px;
  font-size: 10px;
  font-weight: 700;
  line-height: 15px;
  color: var(--primary);
  background: var(--primary-soft-bg, rgba(15, 118, 110, 0.08));
  border-radius: 4px;
  vertical-align: 1px;
}

.chat-tag--new {
  color: #fff;
  background: var(--primary);
}

/* 图消息：窄竖版，点开看大图 */
.chat-img {
  display: block;
  width: 160px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--bg-secondary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.chat-img img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 260px;
  object-fit: cover;
}

/* 气泡：左上角小圆角指向头像，其余 12px —— 福利吧同款 */
.chat-bub {
  display: inline-block;
  max-width: 100%;
  box-sizing: border-box;
  padding: 9px 13px;
  border: 1px solid rgba(0, 0, 0, 0.045);
  border-radius: 4px 12px 12px 12px;
  background: #fff;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.65;
  word-break: break-word;
  overflow-wrap: anywhere;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  user-select: text;
}

/* 一条帖子里的一个资源块：标题 + 链接行，块之间留 10px 好分开 */
.bub-item + .bub-item {
  margin-top: 10px;
}

.bub-title {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  color: var(--text-primary);
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

/* 整条消息只有一个资源时，标题当主标题放大一号 */
.bub-title--lead {
  font-size: 15px;
}

.bub-title:hover {
  color: var(--primary);
}

.bub-desc {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--text-secondary);
  white-space: pre-wrap;
}

/* 链接行用 flex：窄屏时「复制」不会孤零零被挤到下一行，URL 自己换行 */
.bub-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 4px;
  margin: 4px 0 0;
  font-size: 13.5px;
  line-height: 1.7;
}

.bub-ico {
  flex: none;
  align-self: center;
}

.bub-plat {
  flex: none;
  color: var(--text-secondary);
}

/* 桌面：平台名后跟「获取」主按钮与「复制口令」（2026-12-18 替换原裸 URL 外链），
   「获取」点开统一交付弹窗，不再直接跳分享页 */
.bub-get {
  flex: none;
  margin-left: 2px;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  background: var(--primary, #0f766e);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
  vertical-align: 1px;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.15s;
}

.bub-get:hover {
  opacity: 0.88;
}

.bub-pwd {
  flex: none;
  color: var(--text-secondary);
}

.chat-bub .bub-copy {
  display: inline-block;
  flex: none;
  margin-left: 6px;
  padding: 0 9px;
  border: 0;
  border-radius: 10px;
  background: #eef1f6;
  color: #3e5a9e;
  font-size: 12px;
  line-height: 20px;
  vertical-align: 1px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s, color 0.15s;
}

.chat-bub .bub-copy:hover {
  background: #e2e7f0;
}

/* 复制成功：绿底白字 */
.chat-bub .bub-copy--ok,
.chat-bub .bub-copy--ok:hover {
  background: #27ae60;
  color: #fff;
}

.bub-all {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-light);
}

/* 暗色：白气泡换成深色，链接/按钮同步提亮 */
:global(.dark) .chat-bub {
  background: #1b222c;
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: none;
}

:global(.dark) .chat-bub .bub-copy {
  background: rgba(255, 255, 255, 0.08);
  color: #9dc1f5;
}

:global(.dark) .chat-bub .bub-copy:hover {
  background: rgba(255, 255, 255, 0.14);
}

:global(.dark) .chat-av {
  background: #332d25;
  box-shadow: none;
}

@media (max-width: 640px) {
  .chat-av {
    width: 36px;
    height: 36px;
  }

  .chat-av--text {
    font-size: 15px;
  }

  .chat-main {
    max-width: calc(100% - 46px);
  }

  .chat-img {
    width: 140px;
  }

  /* 窄屏：「复制口令」贴右，「获取」紧跟平台名，不再需要旧 URL 换行那套 */
  .chat-bub .bub-copy {
    order: 2;
    margin-left: auto;
  }

  .bub-pwd {
    order: 1;
  }

  .chat-bub {
    font-size: 13.5px;
    padding: 8px 11px;
  }

  .bub-title {
    font-size: 14px;
  }
}
</style>
