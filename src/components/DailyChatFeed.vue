<template>
  <!-- 聊天式消息流（2026-11-05：照抄福利吧「微信群分享」的排版）
       跨天先出一条日期胶囊（带「复制整天」），同一天内按分钟出时间胶囊，
       每分钟只出一次——和那个站「同一分钟的多条消息只显示一次时间」一致。 -->
  <div class="chat-feed">
    <template v-for="row in rows" :key="row.key">
      <div v-if="row.kind === 'day'" class="chat-day">
        <span class="chat-day__label">{{ row.label }}</span>
        <button type="button" class="chat-day__copy" @click="copyDay(row)">
          {{ copiedDay === row.date ? "已复制整天" : "复制整天" }}
        </button>
      </div>
      <div v-else-if="row.kind === 'time'" class="chat-time">{{ row.label }}</div>
      <DailyChatMessage
        v-else
        :items="row.group.items"
        :is-new="isGroupNew(row.group)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { formatDayKey, formatDayLabel, dayStartOf } from "../composables/useDailyTime";
import { dayShareText, writeClipboard } from "../composables/useDailyShare";
import DailyChatMessage from "./DailyChatMessage.vue";
import type { DailyFeedGroup, DailyFeedItem } from "../types/daily";

const props = defineProps<{
  /** 已按消息分组、且已按时间倒序排好的列表（最新在最上，与聊天窗口一致） */
  groups: DailyFeedGroup[];
}>();

const copiedDay = ref<string | null>(null);

/**
 * 消息时间统一取「入库时间」（createdAt ?? publishedAt）。
 * 列表本来就按 created_at 排序，用原帖时间会出现「下面那条反而更新」的错乱；
 * 聊天流里时间必须单调，才像有人在持续发消息。
 */
function timeOf(it: DailyFeedItem | undefined): number {
  return it?.createdAt || it?.publishedAt || 0;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 北京时间的时分「13:05」 */
function clockOf(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts + 8 * 3600_000);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** 日期胶囊文案：今天 / 昨天 / 11月5日（跨年带年份） */
function dayLabelOf(ts: number): string {
  if (!ts) return "";
  const key = formatDayKey(ts);
  const today = formatDayKey(Date.now());
  const yesterday = formatDayKey(dayStartOf(Date.now()) - 24 * 3600_000);
  if (key === today) return "今天";
  if (key === yesterday) return "昨天";
  return formatDayLabel(ts);
}

type FeedRow =
  | { kind: "day"; key: string; date: string; label: string; items: DailyFeedItem[] }
  | { kind: "time"; key: string; label: string }
  | { kind: "msg"; key: string; group: DailyFeedGroup };

/**
 * 把消息组摊平成「日期 / 时间 / 消息」三种行。
 * 同一分钟的消息合并到同一个时间胶囊下——采集是一次一批入库的，同一秒的
 * createdAt 很常见，不合并会出现十几个一模一样的「13:05」。
 */
const rows = computed<FeedRow[]>(() => {
  const out: FeedRow[] = [];
  /**
   * 先按时间倒序（最新在上）：聊天流的时间必须单调，否则「昨天」会出现在
   * 「今天」上面（网友转存接口是按热度排的，直接用会乱成一团）。
   * 同时间的消息保持原序（Array.sort 稳定）。
   */
  const sorted = [...props.groups].sort((a, b) => timeOf(b.items[0]) - timeOf(a.items[0]));

  // 再按天归集条目：日期胶囊上的「复制整天」要拿当天**全部**资源
  const byDay = new Map<string, DailyFeedItem[]>();
  for (const g of sorted) {
    for (const it of g.items) {
      const day = formatDayKey(timeOf(it));
      const bucket = byDay.get(day);
      if (bucket) bucket.push(it);
      else byDay.set(day, [it]);
    }
  }

  let lastDay = "";
  let lastMinute = "";
  for (const g of sorted) {
    const ts = timeOf(g.items[0]);
    const day = formatDayKey(ts);
    if (day !== lastDay) {
      out.push({
        kind: "day",
        key: `day:${day}`,
        date: day,
        label: dayLabelOf(ts),
        items: byDay.get(day) || [],
      });
      lastDay = day;
      lastMinute = "";
    }
    const clock = clockOf(ts);
    if (clock !== lastMinute) {
      out.push({ kind: "time", key: `time:${day}:${clock}`, label: clock });
      lastMinute = clock;
    }
    out.push({ kind: "msg", key: g.key, group: g });
  }
  return out;
});

/** 今天入库的给个 NEW 标记（精选不算：它不随时间变化） */
const todayKey = formatDayKey(Date.now());
function isGroupNew(group: DailyFeedGroup): boolean {
  const it = group.items[0];
  if (!it || it.pinned) return false;
  return formatDayKey(timeOf(it)) === todayKey;
}

async function copyDay(row: { date: string; items: DailyFeedItem[] }) {
  await writeClipboard(dayShareText(row.date, row.items));
  copiedDay.value = row.date;
  setTimeout(() => {
    if (copiedDay.value === row.date) copiedDay.value = null;
  }, 1800);
}
</script>

<style scoped>
.chat-feed {
  display: flex;
  flex-direction: column;
  padding: 2px 4px 8px;
}

/* 居中时间胶囊（福利吧 .wxs-time：12px / rgba(0,0,0,.05) / radius 10px） */
.chat-time {
  display: table;
  margin: 16px auto 2px;
  padding: 0 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.05);
  font-size: 12px;
  line-height: 20px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}

/* 日期胶囊：时间胶囊的同款外观，多一个「复制整天」按钮 */
.chat-day {
  display: flex;
  align-items: center;
  gap: 8px;
  align-self: center;
  margin: 18px auto 0;
  padding: 0 6px 0 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.05);
  font-size: 12px;
  line-height: 20px;
  color: var(--text-secondary);
}

/* 日期胶囊后面紧跟的时分别再留一大段空白 */
.chat-day + .chat-time {
  margin-top: 8px;
}

.chat-day__label {
  font-weight: 600;
}

.chat-day__copy {
  padding: 0 6px;
  border: 0;
  border-left: 1px solid rgba(0, 0, 0, 0.1);
  background: none;
  font-size: 12px;
  line-height: 20px;
  color: var(--primary);
  cursor: pointer;
  white-space: nowrap;
}

.chat-day__copy:hover {
  text-decoration: underline;
}

:global(.dark) .chat-time,
:global(.dark) .chat-day {
  background: rgba(255, 255, 255, 0.07);
}

:global(.dark) .chat-day__copy {
  border-left-color: rgba(255, 255, 255, 0.14);
}
</style>
