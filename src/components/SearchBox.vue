<template>
  <section class="search">
    <!-- 网盘类别片选（对齐官方站 2026-11-13）：平铺展示替代原下拉框——下拉入口
         点击率低，片选直接可见、单点即选；有关键词时点片选立即触发搜索。
         全部网盘 = 空类别；片选行超宽时横向滚动（移动端不换行） -->
    <div class="cat-chips" role="group" aria-label="按网盘类别搜索">
      <button
        type="button"
        :class="['cat-chip', { active: !cat }]"
        :aria-pressed="!cat"
        @click="pickCat('')">
        全部网盘
      </button>
      <button
        v-for="c in SEARCH_CATS"
        :key="c.value"
        type="button"
        :class="['cat-chip', { active: cat === c.value }]"
        :aria-pressed="cat === c.value"
        @click="pickCat(c.value)">
        {{ c.label }}
      </button>
    </div>

    <div class="search-box" :class="{ focused: isFocused, loading }">
      <input
        ref="inputEl"
        :value="modelValue"
        :placeholder="placeholder"
        name="kw"
        aria-label="搜索关键词"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        class="search-input"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @focus="isFocused = true"
        @blur="isFocused = false"
        @keyup.enter="handleSearch" />

      <div class="search-actions">
        <button
          v-if="searched"
          class="action-btn reset"
          type="button"
          aria-label="重置搜索"
          title="重置搜索"
          @click="$emit('update:modelValue', ''); $emit('reset')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
            <path d="M3 3v5h5"></path>
          </svg>
          <span class="btn-text">重置</span>
        </button>

        <button
          v-else-if="modelValue && !loading"
          class="action-btn ghost"
          type="button"
          aria-label="清空关键词"
          title="清空"
          @click="$emit('update:modelValue', ''); $emit('reset')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <button
          v-if="loading && !paused"
          class="action-btn pause"
          type="button"
          aria-label="暂停搜索"
          title="暂停搜索"
          @click="$emit('pause')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="6" y="4" width="4" height="16" rx="1"></rect>
            <rect x="14" y="4" width="4" height="16" rx="1"></rect>
          </svg>
          <span class="btn-text">暂停</span>
        </button>

        <button
          v-if="loading && paused"
          class="action-btn resume"
          type="button"
          aria-label="继续搜索"
          title="继续搜索"
          @click="$emit('continue')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 3l14 9-14 9V3z"></path>
          </svg>
          <span class="btn-text">继续</span>
        </button>

        <div v-if="loading && !paused" class="loading-spinner"></div>

        <button
          v-else-if="!loading"
          class="action-btn primary"
          type="button"
          :disabled="!modelValue"
          aria-label="开始搜索"
          @click="handleSearch">
          <span class="btn-text">搜索</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 12h14M12 5l7 7-7 7"></path>
          </svg>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { SEARCH_CATS } from "../config/platforms";

const props = defineProps<{
  modelValue: string;
  loading: boolean;
  paused: boolean;
  placeholder: string;
  searched: boolean;
  /** 当前选中类别（空 = 全部网盘） */
  cat?: string;
}>();

const emit = defineEmits([
  "update:modelValue",
  "update:cat",
  "search",
  "reset",
  "pause",
  "continue",
]);

const isFocused = ref(false);
const inputEl = ref<HTMLInputElement | null>(null);

/** 片选类别（对齐官方站 2026-11-13）：有关键词时点片选立即搜索——单点即所见
 * 即所得，不需要再按一次「搜索」；无关键词只切换选中态（等输入后正常搜索） */
function pickCat(c: string) {
  if (props.cat === c && !props.modelValue.trim()) return;
  emit("update:cat", c);
  if (props.modelValue.trim()) {
    handleSearch();
  }
}

function onKeyDown(e: KeyboardEvent) {
  // Cmd/Ctrl + K 聚焦搜索框
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    inputEl.value?.focus();
    inputEl.value?.select();
  }
}

function handleSearch() {
  // iOS Safari：先收起键盘再触发搜索
  if (document.activeElement instanceof HTMLInputElement) {
    document.activeElement.blur();
  }
  setTimeout(() => emit("search"), 50);
}

onMounted(() => {
  document.addEventListener("keydown", onKeyDown);
  // 仅桌面端自动聚焦，避免移动端抢焦点弹键盘
  if (window.matchMedia("(pointer: fine)").matches) {
    requestAnimationFrame(() => setTimeout(() => inputEl.value?.focus(), 100));
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeyDown);
});
</script>

<style scoped>
.search {
  width: 100%;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 12px;
  --sb-pad-y: 12px;
  --sb-pad-x: 16px;
  --sb-gap: 12px;
  padding: var(--sb-pad-y) var(--sb-pad-x);
  background: var(--bg-glass);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid var(--border-medium);
  border-radius: 18px;
  box-shadow: var(--shadow-lg);
  transition: border-color var(--transition-normal), box-shadow var(--transition-normal),
    transform var(--transition-normal);
  position: relative;
  z-index: 70;
}

.search-box.focused {
  border-color: var(--primary);
  box-shadow: 0 10px 26px rgba(15, 118, 110, 0.14);
  transform: translateY(-2px);
}

.search-box.loading {
  border-color: var(--primary);
  animation: searchPulse 2.2s ease-in-out infinite;
}

@keyframes searchPulse {
  0%,
  100% {
    box-shadow: 0 8px 32px rgba(15, 118, 110, 0.22);
  }
  50% {
    box-shadow: 0 8px 40px rgba(15, 118, 110, 0.34);
  }
}

/* 网盘类别片选（搜索框上方，2026-11-13 平铺版）：
   单行横向排列，移动端超宽横向滚动（隐藏滚动条，滑动即见） */
.cat-chips {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 4px 10px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.cat-chips::-webkit-scrollbar {
  display: none;
}
.cat-chip {
  flex: 0 0 auto;
  padding: 7px 14px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--text-secondary);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  -webkit-appearance: none;
  transition: color var(--transition-fast), background-color var(--transition-fast),
    border-color var(--transition-fast), transform var(--transition-fast),
    box-shadow var(--transition-fast);
}
.cat-chip:hover {
  color: var(--text-primary);
  border-color: var(--border-medium);
  background: var(--bg-active, rgba(15, 118, 110, 0.08));
}
.cat-chip:active {
  transform: scale(0.95);
}
.cat-chip:focus-visible {
  box-shadow: 0 0 0 2px var(--primary);
}
.cat-chip.active {
  color: #fff;
  background: linear-gradient(135deg, var(--primary), #14b8a6);
  border-color: transparent;
  font-weight: 600;
  box-shadow: 0 3px 10px rgba(15, 118, 110, 0.28);
}

.search-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  min-width: 0;
  -webkit-appearance: none;
  -webkit-border-radius: 0;
  border-radius: 0;
  -webkit-text-size-adjust: 100%;
  -webkit-tap-highlight-color: transparent;
}
.search-input::placeholder {
  color: var(--text-tertiary);
  font-weight: 400;
}

.search-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  -webkit-appearance: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  transition: background-color var(--transition-fast), color var(--transition-fast),
    border-color var(--transition-fast), transform var(--transition-fast),
    box-shadow var(--transition-fast);
}
.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
.action-btn svg {
  stroke: currentColor;
  flex-shrink: 0;
}

.action-btn.primary {
  background: linear-gradient(135deg, var(--primary), #14b8a6);
  color: white;
  box-shadow: 0 4px 12px rgba(15, 118, 110, 0.3);
}
.action-btn.primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 18px rgba(15, 118, 110, 0.36);
}

.action-btn.ghost {
  background: var(--bg-input);
  color: var(--text-secondary);
  border: 1px solid var(--border-light);
  padding: 8px;
}
.action-btn.ghost:hover {
  background: var(--bg-primary);
  border-color: var(--border-medium);
  color: var(--text-primary);
}

.action-btn.pause {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: white;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
}
.action-btn.pause:hover:not(:disabled) {
  transform: translateY(-1px);
}

.action-btn.resume {
  background: linear-gradient(135deg, #10b981, #34d399);
  color: white;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
}
.action-btn.resume:hover:not(:disabled) {
  transform: translateY(-1px);
}

.action-btn.reset {
  background: linear-gradient(135deg, #ef4444, #f87171);
  color: white;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
}
.action-btn.reset:hover:not(:disabled) {
  transform: translateY(-1px);
}

.loading-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(99, 102, 241, 0.2);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  flex-shrink: 0;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .search-box {
    --sb-pad-y: 10px;
    --sb-pad-x: 12px;
    --sb-gap: 8px;
    gap: var(--sb-gap);
  }
  .search-input {
    font-size: 15px;
  }
  .search-actions {
    gap: 6px;
  }
  .action-btn {
    padding: 8px 10px;
    font-size: 13px;
  }
  .action-btn.primary .btn-text,
  .action-btn.pause .btn-text,
  .action-btn.resume .btn-text,
  .action-btn.reset .btn-text {
    display: none;
  }
  .action-btn.ghost,
  .action-btn.pause,
  .action-btn.resume,
  .action-btn.reset {
    padding: 8px;
  }
  .cat-trigger {
    width: 76px;
    font-size: 13px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .search-box,
  .action-btn {
    transition: none;
  }
  .search-box.loading,
  .loading-spinner {
    animation: none;
  }
}
</style>
