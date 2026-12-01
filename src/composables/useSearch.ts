/**
 * 搜索主流程（第三方静态站版）
 *
 * 只有一条通道：SSE 长连接 `/api/search.stream`。
 * 服务端受控并发逐批抓取，每完成一批推送一个 chunk，前端边收边渲染。
 *
 * 为什么不做「非流式回退」：官方 API 的 SSE 通道稳定可用，多留一条回退
 * 路径只会让前端多维护一套批次调度逻辑（countOnly 取批数 + 分批并发），
 * 而正常使用中永远不会触发。这里保持单通道，逻辑更少、更可读。
 *
 * 「继续搜索」：回传 skipTasks（已完成任务索引）+ initialTotal（已有结果数），
 * 服务端只跑未搜过的任务，按「已有 + 本轮新增 ≥ 目标值」自行停止。
 */
import { computed, ref } from "vue";
import { MAX_RESULTS_PER_ROUND } from "../config";
import { apiUrl, authHeaders } from "../api/client";
import { getAnonTicketSafe } from "../api/auth";
import type { MergedLinks } from "../types";
import { countMerged, mergeMergedByType } from "../utils/merge";

export interface SearchOptions {
  keyword: string;
  /** 类别搜索（空 = 全部网盘） */
  cat?: string;
  /** 服务端返回 401 时回调（登录态失效，需要重新认证） */
  onAuthRequired?: () => void;
}

interface ParsedSSEEvent {
  event: string;
  data: string;
}

/** 解析一行 SSE 事件块（event:xxx\ndata:yyy） */
function parseSSEEventBlock(raw: string): ParsedSSEEvent | null {
  const lines = raw.split("\n");
  let event = "message";
  let data = "";
  for (const line of lines) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (!data) return null;
  return { event, data };
}

export function useSearch() {
  const state = ref({
    loading: false,
    deepLoading: false,
    paused: false,
    error: "",
    searched: false,
    elapsedMs: 0,
    total: 0,
    merged: {} as MergedLinks,
    /**
     * 「首批新结果还没到」标记（对齐官方站 2026-11-25）。
     *
     * loading 承担了两件事：①整体搜索还在跑（控制「继续」按钮、耗时显示）
     * ②首批结果还没到（控制遮罩）。而 chunk 是逐批到达的（线上首批 ≈0.7s，
     * done 要等最慢的 urldb ≈2.2s），用 loading 盖遮罩会让内容明明已经渲染
     * 好了还被蒙层挡着。
     *
     * 语义：true = 屏幕上是上一轮旧结果（或骨架屏），该盖；false = 新结果已经
     * 至少到过一批，遮罩必须撤（后续 chunk 继续增量追加即可）。
     */
    awaitingFirstChunk: false,
  });

  let searchSeq = 0;
  /** 新搜索时保留旧结果展示，首批新结果到达后整体替换（丝滑搜索） */
  let freshSearch = true;
  const activeControllers: AbortController[] = [];
  const autoPausedAtLimit = ref(false);
  /** 断点续跑：已完成的内部任务索引 */
  let completedTaskGidx = new Set<number>();

  function cancelActiveRequests(): void {
    for (const controller of activeControllers) {
      try {
        controller.abort();
      } catch {}
    }
    activeControllers.length = 0;
  }

  function pauseSearch(): void {
    if (state.value.loading || state.value.deepLoading) {
      autoPausedAtLimit.value = false;
      state.value.paused = true;
      cancelActiveRequests();
    }
  }

  function resetSearch(): void {
    cancelActiveRequests();
    searchSeq++;
    autoPausedAtLimit.value = false;
    completedTaskGidx.clear();
    state.value.loading = false;
    state.value.deepLoading = false;
    state.value.paused = false;
    state.value.error = "";
    state.value.searched = false;
    state.value.elapsedMs = 0;
    state.value.total = 0;
    state.value.merged = {};
    state.value.awaitingFirstChunk = false;
  }

  /**
   * SSE 搜索：一个长连接承载整个搜索。
   *
   * @param initialMerged 「继续」时传入已有结果，避免覆盖
   * @param initialTotal  前端已有结果数，参与服务端上限判断
   * @param maxResults    本轮目标总数（首搜不传 = 服务端默认 90）
   */
  async function runStream(
    options: SearchOptions,
    mySeq: number,
    initialMerged?: MergedLinks,
    initialTotal = 0,
    maxResults?: number
  ): Promise<void> {
    const { keyword, cat, onAuthRequired } = options;

    const params: Record<string, string | number | undefined> = { kw: keyword };
    if (cat) params.cat = cat;
    // 匿名票据（对齐官方站 2026-09-24 访客准入）：建连前拿到票，走**请求头**
    // 传给服务端（2026-11-30 起不再拼在 URL 上——票进了 URL 就会被 nginx/CDN
    // 访问日志抄走）。拿不到 → 不带，服务端对无票访客按策略放行（fail-open）
    const anonTicket = await getAnonTicketSafe().catch(() => null);
    if (maxResults != null && maxResults > 0) params.maxResults = maxResults;
    // 断点续跑：回传已完成任务索引，服务端只跑未搜过的
    if (completedTaskGidx.size > 0) {
      params.skipTasks = [...completedTaskGidx].join(",");
    }
    if (initialTotal > 0) params.initialTotal = initialTotal;

    const controller = new AbortController();
    activeControllers.push(controller);

    let currentMerged: MergedLinks = initialMerged ? { ...initialMerged } : {};

    try {
      const resp = await fetch(apiUrl("/search.stream", params), {
        signal: controller.signal,
        // 跨域 + 通配 CORS，必须 omit；认证只靠 Authorization 头
        credentials: "omit",
        headers: {
          accept: "text/event-stream",
          ...authHeaders(),
          ...(anonTicket ? { "x-anon-ticket": anonTicket } : {}),
        },
      });

      if (resp.status === 401) {
        onAuthRequired?.();
        return;
      }
      if (resp.status === 429) {
        // 对齐官方站 2026-11-05 匿名收紧：未登录访客 10 次/60s + 40 次/天
        //（脚本嫌疑档再对折），登录用户仍是 30 次/60s。文案不区分登录态
        //（前端拿不到可靠登录信号），统一给「太频繁/额度用完 → 登录后可继续」
        state.value.error = "搜索太频繁或今日额度已用完，登录后可继续搜索";
        return;
      }
      if (!resp.ok) {
        state.value.error = `搜索服务暂时不可用（${resp.status}），请稍后重试`;
        return;
      }
      if (!resp.body) {
        state.value.error = "当前浏览器不支持流式搜索，请更换浏览器后重试";
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIdx = -1;
        while ((sepIdx = buffer.indexOf("\n\n")) >= 0) {
          const raw = buffer.slice(0, sepIdx);
          buffer = buffer.slice(sepIdx + 2);
          const evt = parseSSEEventBlock(raw);
          if (!evt) continue;

          // 已重置 / 已暂停 → 主动断开
          if (mySeq !== searchSeq || state.value.paused) {
            controller.abort();
            return;
          }

          if (evt.event === "chunk") {
            try {
              const payload = JSON.parse(evt.data);
              if (payload.merged) {
                currentMerged = freshSearch
                  ? payload.merged
                  : mergeMergedByType(currentMerged, payload.merged);
                freshSearch = false;
                // 首批新结果已落地（对齐官方站 2026-11-25）：立刻撤遮罩，
                // 让用户看着结果继续往上长。空 merged 同样要撤——那说明屏幕上
                // 留的是上一个关键词的旧结果，露骨架屏比盖着旧结果更诚实
                state.value.awaitingFirstChunk = false;
                state.value.merged = currentMerged;
                state.value.total = countMerged(currentMerged);
              }
            } catch {}
          } else if (evt.event === "done") {
            try {
              const payload = JSON.parse(evt.data);
              // done 的 merged 同样走合并去重，绝不直接覆盖：
              // 服务端 acc 是本次连接的累计快照，「继续」时缓存失效会导致
              // acc < 前端已有结果，直接覆盖会丢数据
              if (
                payload.merged &&
                (freshSearch || Object.keys(payload.merged).length > 0)
              ) {
                currentMerged = freshSearch
                  ? payload.merged
                  : mergeMergedByType(currentMerged, payload.merged);
                state.value.merged = currentMerged;
              }
              freshSearch = false;
              // 流已结束（2026-11-25）：无论前面有没有 chunk，遮罩都该撤了
              state.value.awaitingFirstChunk = false;
              // total 始终按前端真实数据重算，避免数字被服务端快照覆盖变小
              state.value.total = countMerged(currentMerged);

              if (Array.isArray(payload.completedIndices)) {
                for (const i of payload.completedIndices) {
                  const n = Number(i);
                  if (Number.isFinite(n)) completedTaskGidx.add(n);
                }
              }
              // 服务端已因达到上限停止剩余任务 → 展示「继续」
              if (payload.reachedLimit) {
                autoPausedAtLimit.value = true;
                state.value.paused = true;
                // 保持 loading=true，让「继续」按钮可见
              }
            } catch {}
            return;
          } else if (evt.event === "error") {
            try {
              const payload = JSON.parse(evt.data);
              state.value.error = payload.message || "搜索异常";
            } catch {}
            return;
          }
        }
      }
    } catch (error: any) {
      // 主动 abort（暂停 / 重置）不算失败
      const isAbort =
        error?.name === "AbortError" || error?.cause?.name === "AbortError";
      if (!isAbort) {
        state.value.error = "网络异常，搜索中断，请重试";
      }
    } finally {
      const idx = activeControllers.indexOf(controller);
      if (idx >= 0) activeControllers.splice(idx, 1);
      // 兜底（2026-11-25）：401 / 网络异常 / 主动 abort 等所有提前返回的路径
      // 都不能让遮罩永久盖着——否则用户会卡在「正在搜索新内容」上出不来
      state.value.awaitingFirstChunk = false;
    }
  }

  async function performSearch(options: SearchOptions): Promise<void> {
    const keyword = (options.keyword || "").trim();
    if (!keyword) {
      state.value.error = "请输入搜索关键词";
      return;
    }
    // iOS Safari：搜索前先收起键盘
    if (
      typeof window !== "undefined" &&
      document.activeElement instanceof HTMLInputElement
    ) {
      document.activeElement.blur();
      await new Promise((r) => setTimeout(r, 100));
    }

    state.value.loading = true;
    state.value.error = "";
    state.value.searched = true;
    state.value.elapsedMs = 0;
    state.value.deepLoading = false;
    // 遮罩只在「首批新结果到达前」盖（2026-11-25）：现在屏幕上是上一轮的旧
    // 结果，必须挡住；chunk 一到就撤（见 runStream 的 chunk 分支）
    state.value.awaitingFirstChunk = true;
    freshSearch = true;
    completedTaskGidx.clear();
    autoPausedAtLimit.value = false;

    const mySeq = ++searchSeq;
    const start = performance.now();

    try {
      await runStream(options, mySeq);
      if (mySeq !== searchSeq) return;
    } catch (error: any) {
      state.value.error = error?.message || "请求失败";
    } finally {
      state.value.elapsedMs = Math.round(performance.now() - start);
      // 暂停时保持 loading=true，让「继续」按钮留在原位
      if (!state.value.paused) state.value.loading = false;
      state.value.deepLoading = false;
    }
  }

  async function continueSearch(options: SearchOptions): Promise<void> {
    if (!state.value.paused || !state.value.searched) return;

    state.value.paused = false;
    state.value.deepLoading = true;
    const resumingFresh = freshSearch;
    freshSearch = false;
    // 本轮是新搜索但首批结果还没到（屏幕上是上一轮旧结果）时，
    // 不能拿旧结果当合并基底，否则两个关键词的结果会混在一张列表里
    const resumeBase = resumingFresh ? undefined : state.value.merged;
    const resumeTotal = resumingFresh ? 0 : state.value.total;
    const targetMax = resumeTotal + MAX_RESULTS_PER_ROUND;
    autoPausedAtLimit.value = false;

    try {
      await runStream(options, searchSeq, resumeBase, resumeTotal, targetMax);
    } catch {
      // 错误已在 runStream 内落库
    } finally {
      state.value.deepLoading = false;
      if (!state.value.paused) state.value.loading = false;
    }
  }

  return {
    loading: computed(() => state.value.loading),
    deepLoading: computed(() => state.value.deepLoading),
    paused: computed(() => state.value.paused),
    error: computed(() => state.value.error),
    searched: computed(() => state.value.searched),
    elapsedMs: computed(() => state.value.elapsedMs),
    total: computed(() => state.value.total),
    merged: computed(() => state.value.merged),
    hasResults: computed(() => Object.keys(state.value.merged).length > 0),
    awaitingFirstChunk: computed(() => state.value.awaitingFirstChunk),
    autoPausedAtLimit: computed(() => autoPausedAtLimit.value),
    performSearch,
    continueSearch,
    pauseSearch,
    resetSearch,
  };
}
