<script setup lang="ts">
import { RotateCcw, Search } from '@lucide/vue'
import { NButton, NForm } from 'naive-ui'

withDefaults(defineProps<{ loading?: boolean }>(), { loading: false })

const emit = defineEmits<{ search: []; reset: [] }>()
</script>

<template>
  <NForm inline :show-feedback="false" class="filter-bar" @submit.prevent="emit('search')">
    <div class="filter-bar__fields">
      <slot />
    </div>
    <div class="filter-bar__actions">
      <slot name="actions" />
      <NButton attr-type="submit" type="primary" :loading="loading">
        <template #icon><Search :size="16" /></template>
        查询
      </NButton>
      <NButton @click="emit('reset')">
        <template #icon><RotateCcw :size="16" /></template>
        重置
      </NButton>
    </div>
  </NForm>
</template>

<style scoped>
.filter-bar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 16px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--color-border);
}

.filter-bar__fields {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 4px 12px;
  min-width: 0;
}

.filter-bar__actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

@media (max-width: 680px) {
  .filter-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .filter-bar__fields,
  .filter-bar__actions {
    width: 100%;
  }

  .filter-bar__actions > :deep(*) {
    flex: 1;
  }
}
</style>
