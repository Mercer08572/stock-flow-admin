<script setup lang="ts" generic="TForm extends object">
import { NDatePicker, NInput, NInputNumber } from 'naive-ui'

import ReferenceSelect from '@/components/common/ReferenceSelect.vue'
import type {
  ReferenceSelectPage,
  ReferenceSelectQuery,
} from '@/components/common/reference-select'

import type { FieldConfig, FormValue } from '@/features/master-data/lib/entity-form'

const props = withDefaults(
  defineProps<{
    field: FieldConfig<TForm>
    modelValue: FormValue
    disabled?: boolean
    remote?: ((query: ReferenceSelectQuery) => Promise<ReferenceSelectPage<string | number>>) | null
  }>(),
  { disabled: false, remote: null },
)

const emit = defineEmits<{ 'update:modelValue': [value: FormValue] }>()

function textValue(): string | null {
  return typeof props.modelValue === 'string' ? props.modelValue : null
}

function numberValue(): number | null {
  return typeof props.modelValue === 'number' ? props.modelValue : null
}

function selectValue(): string | number | null {
  return typeof props.modelValue === 'string' || typeof props.modelValue === 'number'
    ? props.modelValue
    : null
}

function numberProps() {
  return {
    ...(props.field.min === undefined ? {} : { min: props.field.min }),
    ...(props.field.max === undefined ? {} : { max: props.field.max }),
  }
}
</script>

<template>
  <NInput
    v-if="field.type === 'text'"
    :value="textValue()"
    :disabled="disabled || field.disabled === true"
    :placeholder="field.placeholder ?? ''"
    @update:value="emit('update:modelValue', $event)"
  />
  <NInputNumber
    v-else-if="field.type === 'number'"
    :value="numberValue()"
    class="form-control"
    v-bind="numberProps()"
    :disabled="disabled || field.disabled === true"
    :placeholder="field.placeholder ?? ''"
    @update:value="emit('update:modelValue', $event)"
  />
  <ReferenceSelect
    v-else-if="field.type === 'select'"
    :value="selectValue()"
    :options="field.options ?? []"
    :remote="remote"
    :disabled="disabled || field.disabled === true"
    filterable
    :placeholder="`请选择${field.label}`"
    @update:value="emit('update:modelValue', $event)"
  />
  <NDatePicker
    v-else-if="field.type === 'date'"
    :formatted-value="textValue()"
    class="form-control"
    value-format="yyyy-MM-dd"
    type="date"
    clearable
    :disabled="disabled || field.disabled === true"
    :placeholder="field.placeholder ?? ''"
    @update:formatted-value="emit('update:modelValue', $event)"
  />
  <NInput
    v-else
    :value="textValue()"
    type="textarea"
    :disabled="disabled || field.disabled === true"
    :placeholder="field.placeholder ?? ''"
    :autosize="{ minRows: 3, maxRows: 6 }"
    @update:value="emit('update:modelValue', $event)"
  />
</template>

<style scoped>
.form-control {
  width: 100%;
}
</style>
