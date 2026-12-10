<script setup lang="ts">
import { NButton, NDrawer, NDrawerContent } from 'naive-ui'

import AsyncState from './AsyncState.vue'

const props = withDefaults(
  defineProps<{
    show: boolean
    title: string
    width?: number
    loading?: boolean
    error?: string
    errorTraceId?: string
    saving?: boolean
    saveDisabled?: boolean
    saveLabel?: string
    showFooter?: boolean
  }>(),
  {
    width: 460,
    loading: false,
    error: '',
    errorTraceId: '',
    saving: false,
    saveDisabled: false,
    saveLabel: '保存',
    showFooter: true,
  },
)

const emit = defineEmits<{
  'update:show': [show: boolean]
  save: []
  retry: []
}>()

function close() {
  if (!props.saving) emit('update:show', false)
}
</script>

<template>
  <NDrawer
    :show="show"
    :width="width"
    placement="right"
    :mask-closable="!saving"
    @update:show="emit('update:show', $event)"
  >
    <NDrawerContent :title="title" closable>
      <AsyncState
        :loading="loading"
        :error="error"
        :error-trace-id="errorTraceId"
        @retry="emit('retry')"
      >
        <slot />
      </AsyncState>

      <template v-if="showFooter" #footer>
        <div class="drawer-shell__footer">
          <slot name="footer">
            <NButton :disabled="saving" @click="close">取消</NButton>
            <NButton
              type="primary"
              :loading="saving"
              :disabled="loading || Boolean(error) || saveDisabled"
              @click="emit('save')"
            >
              {{ saveLabel }}
            </NButton>
          </slot>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.drawer-shell__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
