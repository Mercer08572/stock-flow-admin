<script setup lang="ts">
/**
 * 库存批次列表页。
 *
 * 批次是 SKU 级主数据：这里维护批号、效期、出库优先级与状态；
 * 批次库存不在这张表上，详情页按仓库聚合展示。
 */

import { Plus, RefreshCw } from '@lucide/vue'
import { useBreakpoints } from '@vueuse/core'
import { NAlert, NButton, NFormItem, NInput, NSelect } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import DataTable from '@/components/common/DataTable.vue'
import FilterBar from '@/components/common/FilterBar.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import ReferenceSelect from '@/components/common/ReferenceSelect.vue'
import type { ReferenceSelectOption } from '@/components/common/reference-select'
import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { useEntityActions } from '@/features/master-data/lib/entity-actions'
import { useEntityQuery } from '@/features/master-data/lib/entity-query'
import { clearMasterDataCaches } from '@/features/master-data/lib/master-data-cache'
import { toNaiveSelectOptions } from '@/features/master-data/lib/reference-labels'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import {
  BATCH_PAGE_SIZE,
  batchColumns,
  batchCreateFields,
  batchEditFields,
  batchStatusOptions,
  createBatch,
  disableBatch,
  emptyBatchForm,
  listBatch,
  loadBatchForm,
  removeBatch,
  updateBatch,
  type BatchFilters,
  type BatchForm,
} from '@/features/inventory/batches/batch'
import {
  REFERENCE_OPTION_PREFETCH,
  searchSkuOptions,
} from '@/features/inventory/lib/reference-options'

import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type { InventoryBatch } from '@/types/api'

const router = useRouter()

const filters = reactive<BatchFilters>({ skuId: null, status: null, keyword: '' })
const breakpoints = useBreakpoints({ mobile: 768 })
const isMobile = breakpoints.smaller('mobile')
const skuOptions = ref<ReferenceSelectOption<number>[]>([])
const optionsError = ref('')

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
} = useEntityQuery<InventoryBatch>({
  pageSize: BATCH_PAGE_SIZE,
  load: (offset) => listBatch(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete, confirmDisable } = useEntityActions<InventoryBatch>({
  title: '批次',
  remove: removeBatch,
  disable: disableBatch,
  // 批次没有 code/name：确认框必须显示批号，否则只剩一个裸 ID
  labelOf: (row) => row.batch_no,
  disableHint: '停用后不再入库、不再参与自动分配；已存在的库存仍可显式指定批次扣减。',
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)

const columns = computed(() => [
  ...batchColumns,
  {
    ...actionColumn<InventoryBatch>({
      onEdit: openEdit,
      onDelete: confirmDelete,
      onDisable: confirmDisable,
      onDetail: openDetail,
    }),
    // 列多时会横向滚动：桌面端把操作列固定在右侧，避免「看不到按钮」。
    // 320 px 下固定 208 px 会挤掉数据区，移动端保持随表滚动。
    ...(isMobile.value ? {} : { fixed: 'right' as const }),
  },
])

/** 新增与编辑的字段差异：编辑多一个状态、SKU 与批号锁定 */
const formFields = computed<readonly FieldConfig<BatchForm>[]>(() =>
  formMode.value === 'edit' ? batchEditFields : batchCreateFields,
)

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: InventoryBatch) {
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: InventoryBatch) {
  void router.push(`/inventory/batches/${row.id}`)
}

async function onSaved() {
  formOpen.value = false
  clearMasterDataCaches()
  await reload()
}

async function loadOptions() {
  optionsError.value = ''
  try {
    const result = await searchSkuOptions({
      keyword: '',
      offset: 0,
      limit: REFERENCE_OPTION_PREFETCH,
    })
    skuOptions.value = result.options
  } catch {
    skuOptions.value = []
    optionsError.value = 'SKU 选项加载失败，可直接输入关键字重试'
  }
}

function applyFilters() {
  void reloadFromStart()
}

function resetFilters() {
  filters.skuId = null
  filters.status = null
  filters.keyword = ''
  void reloadFromStart()
}

onMounted(async () => {
  await Promise.all([reload(), loadOptions()])
})
</script>

<template>
  <main class="page">
    <PageHeader title="库存批次" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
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

    <section class="batch-panel panel">
      <FilterBar :loading="loading" @search="applyFilters" @reset="resetFilters">
        <NFormItem label="SKU">
          <ReferenceSelect
            v-model:value="filters.skuId"
            class="filters__select"
            :options="skuOptions"
            :remote="searchSkuOptions"
            filterable
            clearable
            placeholder="全部 SKU"
          />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect
            v-model:value="filters.status"
            class="filters__select"
            :options="toNaiveSelectOptions(batchStatusOptions)"
            clearable
            placeholder="全部状态"
          />
        </NFormItem>
        <NFormItem label="批号">
          <NInput
            v-model:value="filters.keyword"
            class="filters__input"
            clearable
            placeholder="按批号模糊搜索"
          />
        </NFormItem>
      </FilterBar>

      <NAlert v-if="optionsError" type="warning" :show-icon="true" class="filters__warning">
        {{ optionsError }}
      </NAlert>

      <DataTable
        :columns="columns"
        :rows="rows"
        :loading="loading"
        :error="errorDetail?.message ?? ''"
        :error-trace-id="errorDetail?.traceId ?? ''"
        empty-text="暂无批次数据"
        export-file-name="库存批次"
        row-clickable
        @retry="reload"
        @row-click="openDetail"
      />

      <PaginationBar
        :total="total"
        :page="page"
        :page-size="pageSize"
        :loading="loading"
        @update:page="goToPage"
      />
    </section>

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="formFields"
      :empty-form="emptyBatchForm"
      :load="loadBatchForm"
      :create="createBatch"
      :update="updateBatch"
      title="批次"
      :mode="formMode"
      :entity-id="editingId"
      @saved="onSaved"
    />
  </main>
</template>

<style scoped>
.batch-panel {
  min-width: 0;
}

.filters__select,
.filters__input {
  width: 220px;
}

.filters__warning {
  margin: 12px 16px 0;
}

@media (max-width: 680px) {
  .filters__select,
  .filters__input {
    width: 100%;
  }
}
</style>
