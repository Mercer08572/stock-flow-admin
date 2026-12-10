<script setup lang="ts">
import { Plus, RefreshCw } from '@lucide/vue'
import { NButton, NFormItem, NInput, NSelect } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import DataTable from '@/components/common/DataTable.vue'
import { formatDateTime } from '@/components/common/data-table'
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
import {
  categoryColumns,
  categoryFields,
  createCategory,
  emptyCategoryFilters,
  emptyCategoryForm,
  listCategories,
  loadCategoryForm,
  removeCategory,
  updateCategory,
  type CategoryFilters,
} from '@/features/master-data/categories/category'

import type { DescriptionItem } from '@/components/common/description-list'
import type { MaterialCategory } from '@/types/api'

const filters = reactive<CategoryFilters>(emptyCategoryFilters())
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
} = useEntityQuery<MaterialCategory>({
  load: (offset) => listCategories(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete } = useEntityActions<MaterialCategory>({
  title: '物料分类',
  remove: removeCategory,
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const detailOpen = ref(false)
const detailRow = ref<MaterialCategory | null>(null)

const parentOptions = ref<ReferenceSelectOption<number>[]>([])

function searchParentOptions(query: ReferenceSelectQuery) {
  return searchReferenceOptions('categories', query)
}

const columns = computed(() => [
  ...categoryColumns,
  actionColumn<MaterialCategory>({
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
    { label: '状态', value: statusLabel(row.status) },
    { label: '上级 ID', value: row.parent_id === undefined ? '-' : String(row.parent_id) },
    { label: '备注', value: row.remark ?? '-' },
    { label: '更新时间', value: formatDateTime(row.updated_at) },
  ]
})

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: MaterialCategory) {
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: MaterialCategory) {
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
  Object.assign(filters, emptyCategoryFilters())
  void reloadFromStart()
}

onMounted(() => {
  void reload()
  void loadReferenceOptions('categories')
    .then((options) => {
      parentOptions.value = options
    })
    .catch(() => {
      parentOptions.value = []
    })
})
</script>

<template>
  <main class="page">
    <PageHeader title="物料分类" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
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
        <NFormItem label="上级分类">
          <ReferenceSelect
            v-model:value="filters.parentId"
            :options="parentOptions"
            :remote="searchParentOptions"
            clearable
            placeholder="全部上级分类"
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
        export-file-name="物料分类"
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

    <EntityDetailDrawer v-model:show="detailOpen" title="物料分类详情" :items="detailItems" />

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="categoryFields"
      :empty-form="emptyCategoryForm"
      :load="loadCategoryForm"
      :create="createCategory"
      :update="updateCategory"
      title="物料分类"
      :mode="formMode"
      :entity-id="editingId"
      @saved="onSaved"
    />
  </main>
</template>
