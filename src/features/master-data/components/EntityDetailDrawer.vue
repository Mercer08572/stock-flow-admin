<script setup lang="ts">
import DrawerShell from '@/components/common/DrawerShell.vue'
import DescriptionList from '@/components/common/DescriptionList.vue'
import type { DescriptionItem } from '@/components/common/description-list'

withDefaults(
  defineProps<{
    show: boolean
    title: string
    items: readonly DescriptionItem[]
    width?: number
  }>(),
  { width: 460 },
)

const emit = defineEmits<{ 'update:show': [show: boolean] }>()
</script>

<template>
  <DrawerShell
    :show="show"
    :title="title"
    :width="width"
    :show-footer="false"
    @update:show="emit('update:show', $event)"
  >
    <DescriptionList :items="items" />
  </DrawerShell>
</template>
