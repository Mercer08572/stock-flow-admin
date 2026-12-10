<script setup lang="ts">
import type { DescriptionItem } from './description-list'

defineProps<{ items: readonly DescriptionItem[] }>()
</script>

<template>
  <dl class="description-list">
    <div v-for="item in items" :key="item.label" class="description-list__item">
      <dt>{{ item.label }}</dt>
      <dd>{{ item.value || '-' }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.description-list {
  display: grid;
  gap: 14px 24px;
  margin: 0;
  padding: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
}

.description-list__item {
  min-width: 0;
}

.description-list dt {
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.6;
}

.description-list dd {
  margin: 2px 0 0;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 550;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .description-list {
    gap: 12px;
    padding: 14px 16px;
  }
}
</style>
