<script setup lang="ts">
import { Plus, RefreshCw } from '@lucide/vue'
import { NButton, NFormItem, NInput, NSelect, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import { getErrorMessage } from '@/api/error'
import DataTable from '@/components/common/DataTable.vue'
import { formatDateTime } from '@/components/common/data-table'
import { referenceLabel } from '@/components/common/reference-display'
import FilterBar from '@/components/common/FilterBar.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import ReferenceSelect from '@/components/common/ReferenceSelect.vue'
import type {
  ReferenceSelectOption,
  ReferenceSelectQuery,
} from '@/components/common/reference-select'
import EntityDetailDrawer from '@/features/master-data/components/EntityDetailDrawer.vue'
import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { useEntityActions } from '@/features/master-data/lib/entity-actions'
import { useEntityQuery } from '@/features/master-data/lib/entity-query'
import { clearMasterDataCaches } from '@/features/master-data/lib/master-data-cache'
import { loadReferenceOptions } from '@/features/master-data/lib/reference-cache'
import { searchReferenceOptions } from '@/features/master-data/lib/reference-search'
import {
  statusLabel,
  statusOptions,
  toNaiveSelectOptions,
} from '@/features/master-data/lib/reference-labels'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import { useUnitCatalog } from '@/features/master-data/lib/unit-catalog'
import { loadMaterialBaseUnitId } from '@/features/master-data/materials/material'
import {
  skuUnitOptions,
  useMaterialUnitOptions,
} from '@/features/master-data/materials/material-conversion'
import {
  createSku,
  emptySkuFilters,
  emptySkuForm,
  listSkus,
  loadSkuForm,
  removeSku,
  skuColumns,
  skuFields,
  updateSku,
  type SkuFilters,
  type SkuForm,
} from '@/features/master-data/skus/sku'

import type { DescriptionItem } from '@/components/common/description-list'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type { SKU } from '@/types/api'

const message = useMessage()
const filters = reactive<SkuFilters>(emptySkuFilters())
const {
  rows,
  loading,
  errorDetail,
  total,
  page,
  pageCount,
  pageSize,
  reload,
  reloadFromStart,
  goToPage,
} = useEntityQuery<SKU>({
  load: (offset) => listSkus(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete } = useEntityActions<SKU>({
  title: 'SKU',
  remove: removeSku,
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const detailOpen = ref(false)
const detailRow = ref<SKU | null>(null)

const materialOptions = ref<ReferenceSelectOption<number>[]>([])
const { units, loading: unitsLoading, ensure: ensureUnits } = useUnitCatalog()
const materialUnits = useMaterialUnitOptions()
const materialBaseUnitId = ref<number | null>(null)
let materialSeq = 0

function searchMaterialOptions(query: ReferenceSelectQuery) {
  return searchReferenceOptions('materials', query)
}

async function selectMaterial(materialId: number | null) {
  const seq = ++materialSeq
  materialBaseUnitId.value = null

  if (materialId === null) {
    await materialUnits.load(null)
    return
  }

  const conversions = materialUnits.load(materialId)
  try {
    const baseUnitId = await loadMaterialBaseUnitId(materialId)
    if (seq !== materialSeq) return
    materialBaseUnitId.value = baseUnitId
  } catch (error) {
    if (seq === materialSeq) message.error(getErrorMessage(error))
  }
  await conversions
}

function resetMaterialContext() {
  materialSeq += 1
  materialBaseUnitId.value = null
  void materialUnits.load(null)
}

function onSkuLoaded(form: SkuForm) {
  void selectMaterial(form.material_id)
}

const fields = computed<readonly FieldConfig<SkuForm>[]>(() =>
  skuFields.map((field) => {
    if (field.key === 'material_id') {
      return {
        ...field,
        onChange: (value) => {
          void selectMaterial(typeof value === 'number' ? value : null)
        },
      }
    }

    if (field.key === 'unit_id') {
      // 单位候选由页面提供，不能再留 optionsSource：否则 EntityFormDrawer 会用全量单位覆盖它
      const next = { ...field }
      delete next.optionsSource
      return {
        ...next,
        options: skuUnitOptions(
          units.value,
          materialBaseUnitId.value,
          materialUnits.conversions.value,
        ),
        disabled:
          materialBaseUnitId.value === null || materialUnits.loading.value || unitsLoading.value,
      }
    }

    return field
  }),
)

const columns = computed(() => [
  ...skuColumns(),
  actionColumn<SKU>({
    onEdit: openEdit,
    onDelete: confirmDelete,
    onDetail: openDetail,
  }),
])

const detailItems = computed<readonly DescriptionItem[]>(() => {
  const row = detailRow.value
  if (!row) return []
  return [
    { label: '编码', value: row.code },
    { label: '名称', value: row.name },
    {
      label: '物料',
      value: referenceLabel(row.material, row.material_id),
    },
    { label: '单位', value: referenceLabel(row.unit, row.unit_id) },
    { label: '状态', value: statusLabel(row.status) },
    { label: '备注', value: row.remark ?? '-' },
    { label: '更新时间', value: formatDateTime(row.updated_at) },
  ]
})

function openCreate() {
  resetMaterialContext()
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: SKU) {
  resetMaterialContext()
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: SKU) {
  detailRow.value = row
  detailOpen.value = true
}

async function onSaved() {
  formOpen.value = false
  clearMasterDataCaches()
  await reload()
}

function applyFilters() {
  void reloadFromStart()
}

function resetFilters() {
  Object.assign(filters, emptySkuFilters())
  void reloadFromStart()
}

onMounted(() => {
  void reload()
  void ensureUnits()
  void loadReferenceOptions('materials')
    .then((options) => {
      materialOptions.value = options
    })
    .catch(() => {
      materialOptions.value = []
    })
})
</script>

<template>
  <main class="page">
    <PageHeader title="SKU" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
      <template #actions>
        <NButton type="primary" @click="openCreate">
          <template #icon><Plus :size="16" /></template>
          新增
        </NButton>
        <NButton :loading="loading" @click="reload">
          <template #icon><RefreshCw :size="16" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <section class="panel">
      <FilterBar :loading="loading" @search="applyFilters" @reset="resetFilters">
        <NFormItem label="关键字">
          <NInput v-model:value="filters.keyword" clearable placeholder="按编码或名称搜索" />
        </NFormItem>
        <NFormItem label="物料">
          <ReferenceSelect
            v-model:value="filters.materialId"
            :options="materialOptions"
            :remote="searchMaterialOptions"
            clearable
            placeholder="全部物料"
          />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect
            v-model:value="filters.status"
            :options="toNaiveSelectOptions(statusOptions)"
            clearable
            placeholder="全部状态"
          />
        </NFormItem>
      </FilterBar>

      <DataTable
        :columns="columns"
        :rows="rows"
        :loading="loading"
        :error="errorDetail?.message ?? ''"
        :error-trace-id="errorDetail?.traceId ?? ''"
        export-file-name="SKU"
        row-clickable
        @row-click="openDetail"
        @retry="reload"
      />

      <PaginationBar
        :total="total"
        :page="page"
        :page-size="pageSize"
        :loading="loading"
        @update:page="goToPage"
      />
    </section>

    <EntityDetailDrawer v-model:show="detailOpen" title="SKU 详情" :items="detailItems" />

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="fields"
      :empty-form="emptySkuForm"
      :load="loadSkuForm"
      :create="createSku"
      :update="updateSku"
      title="SKU"
      :mode="formMode"
      :entity-id="editingId"
      @loaded="onSkuLoaded"
      @saved="onSaved"
    />
  </main>
</template>
