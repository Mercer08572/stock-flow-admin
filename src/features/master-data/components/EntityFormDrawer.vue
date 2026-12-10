<script setup lang="ts" generic="TForm extends object">
/**
 * 主数据编辑抽屉：只负责加载表单、渲染字段、校验和提交。
 *
 * 具体资源通过 `emptyForm` / `load` / `create` / `update` 传入类型化的表单模型和写接口，
 * 因此这里不构造 `Record<string, unknown>` 载荷，也不认识任何具体 API。
 */

import { computed, shallowRef, watch } from 'vue'
import { useMessage } from 'naive-ui'

import { getErrorDetail, getErrorMessage, type ErrorDetail } from '@/api/error'
import DrawerShell from '@/components/common/DrawerShell.vue'
import EntityForm from '@/components/form/EntityForm.vue'
import {
  findMissingRequired,
  mergeReferenceOptions,
  referenceSources,
  resolveFieldOptions,
  type FieldConfig,
  type FieldOption,
} from '@/features/master-data/lib/entity-form'
import { loadReferenceOptions } from '@/features/master-data/lib/reference-cache'

const props = withDefaults(
  defineProps<{
    show: boolean
    fields: readonly FieldConfig<TForm>[]
    title: string
    mode: 'create' | 'edit'
    entityId?: number | null
    emptyForm: () => TForm
    load: (id: number) => Promise<TForm>
    create?: ((form: TForm) => Promise<unknown>) | null
    update?: ((id: number, form: TForm) => Promise<unknown>) | null
  }>(),
  {
    entityId: null,
    create: null,
    update: null,
  },
)

const emit = defineEmits<{
  'update:show': [show: boolean]
  saved: []
  loaded: [form: TForm]
}>()

const message = useMessage()
const form = shallowRef<TForm>(props.emptyForm())
const optionsBySource = shallowRef<Record<string, FieldOption[]>>({})
const loadingDetail = shallowRef(false)
const detailError = shallowRef<ErrorDetail | null>(null)
const saving = shallowRef(false)

const drawerTitle = computed(() => `${props.mode === 'edit' ? '编辑' : '新增'}${props.title}`)
const canSave = computed(() =>
  props.mode === 'edit' ? props.update !== null : props.create !== null,
)
const resolvedFields = computed(() =>
  resolveFieldOptions(props.fields, optionsBySource.value, form.value),
)

let loadSeq = 0

watch(
  () => [props.show, props.mode, props.entityId] as const,
  () => {
    loadSeq += 1
    if (!props.show) {
      loadingDetail.value = false
      return
    }

    detailError.value = null
    optionsBySource.value = {}
    form.value = props.emptyForm()
    void loadForm()
  },
  { immediate: true, deep: false },
)

async function loadForm() {
  const seq = ++loadSeq
  const fields = [...props.fields]
  detailError.value = null
  loadingDetail.value = true

  try {
    const options = await loadReferenceData(fields)
    if (seq !== loadSeq || !props.show) return
    optionsBySource.value = options

    if (props.mode === 'edit' && props.entityId !== null) {
      const next = await props.load(props.entityId)
      if (seq !== loadSeq || !props.show) return
      form.value = next
      optionsBySource.value = mergeReferenceOptions(fields, options, next)
      emit('loaded', next)
    }
  } catch (error) {
    if (seq === loadSeq && props.show) detailError.value = getErrorDetail(error)
  } finally {
    if (seq === loadSeq) loadingDetail.value = false
  }
}

async function loadReferenceData(
  fields: readonly FieldConfig<TForm>[],
): Promise<Record<string, FieldOption[]>> {
  const entries = await Promise.all(
    referenceSources(fields).map(async (key) => [key, await loadReferenceOptions(key)] as const),
  )
  return Object.fromEntries(entries)
}

function setForm(value: TForm) {
  form.value = value
}

async function submit() {
  const missing = findMissingRequired(props.fields, form.value)
  if (missing) {
    message.warning(`请填写${missing.label}`)
    return
  }

  const targetId = props.entityId
  saving.value = true
  try {
    if (props.mode === 'edit' && targetId !== null) {
      if (!props.update) return
      await props.update(targetId, form.value)
      message.success(`${props.title}已更新`)
    } else {
      if (!props.create) return
      await props.create(form.value)
      message.success(`${props.title}已新增`)
    }
    emit('saved')
  } catch (error) {
    message.error(getErrorMessage(error))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <DrawerShell
    :show="show"
    :title="drawerTitle"
    :loading="loadingDetail"
    :error="detailError?.message ?? ''"
    :error-trace-id="detailError?.traceId ?? ''"
    :saving="saving"
    :save-disabled="!canSave"
    @update:show="emit('update:show', $event)"
    @save="submit"
    @retry="loadForm"
  >
    <EntityForm :fields="resolvedFields" :model-value="form" @update:model-value="setForm" />
  </DrawerShell>
</template>
