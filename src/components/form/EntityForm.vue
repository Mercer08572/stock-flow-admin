<script setup lang="ts" generic="TForm extends object">
import { NForm, NFormItem } from 'naive-ui'

import FieldControl from '@/components/form/FieldControl.vue'
import type {
  ReferenceSelectPage,
  ReferenceSelectQuery,
} from '@/components/common/reference-select'
import { searchReferenceOptions } from '@/features/master-data/lib/reference-search'
import type { FieldConfig, FormValue } from '@/features/master-data/lib/entity-form'

const props = withDefaults(
  defineProps<{
    fields: readonly FieldConfig<TForm>[]
    modelValue: TForm
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: TForm] }>()

function valueOf(key: Extract<keyof TForm, string>): FormValue {
  const value = props.modelValue[key]
  return typeof value === 'string' || typeof value === 'number' ? value : null
}

function setValue(field: FieldConfig<TForm>, value: FormValue): void {
  emit('update:modelValue', { ...props.modelValue, [field.key]: value } as TForm)
  field.onChange?.(value)
}

function remoteFor(
  field: FieldConfig<TForm>,
): ((query: ReferenceSelectQuery) => Promise<ReferenceSelectPage<string | number>>) | null {
  const source = field.optionsSource
  if (!source) return null
  return (query) => searchReferenceOptions(source, query)
}
</script>

<template>
  <NForm :show-label="true" label-placement="top" :show-feedback="false">
    <NFormItem v-for="field in fields" :key="field.key" :label="field.label">
      <FieldControl
        :field="field"
        :model-value="valueOf(field.key)"
        :disabled="disabled"
        :remote="remoteFor(field)"
        @update:model-value="setValue(field, $event)"
      />
    </NFormItem>
  </NForm>
</template>
