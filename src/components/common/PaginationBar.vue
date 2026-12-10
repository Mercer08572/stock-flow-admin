<script setup lang="ts">
import { NPagination } from 'naive-ui'

withDefaults(
  defineProps<{
    total: number
    page: number
    pageSize: number
    loading?: boolean
  }>(),
  { loading: false },
)

const emit = defineEmits<{ 'update:page': [page: number] }>()
</script>

<template>
  <footer v-if="total > 0" class="pagination-bar">
    <span class="pagination-bar__hint">共 {{ total }} 条，每页 {{ pageSize }} 条</span>
    <NPagination
      :page="page"
      :item-count="total"
      :page-size="pageSize"
      :disabled="loading"
      show-quick-jumper
      @update:page="emit('update:page', $event)"
    >
      <template #goto>跳至</template>
    </NPagination>
  </footer>
</template>

<style scoped>
.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid var(--color-border);
}

.pagination-bar__hint {
  color: var(--color-text-muted);
  font-size: 12px;
}

.pagination-bar :deep(.n-pagination) {
  flex-wrap: wrap;
  justify-content: flex-end;
}

@media (max-width: 680px) {
  .pagination-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .pagination-bar :deep(.n-pagination) {
    justify-content: flex-start;
  }
}
</style>
