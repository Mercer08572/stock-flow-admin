<script setup lang="ts">
import { Plus, RefreshCw } from '@lucide/vue'
import { NButton, NFormItem, NInput, NSelect } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import DataTable from '@/components/common/DataTable.vue'
import FilterBar from '@/components/common/FilterBar.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import ReferenceSelect from '@/components/common/ReferenceSelect.vue'
import type {
  ReferenceSelectOption,
  ReferenceSelectQuery,
} from '@/components/common/reference-select'
import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { useEntityActions } from '@/features/master-data/lib/entity-actions'
import { useEntityQuery } from '@/features/master-data/lib/entity-query'
import { clearMasterDataCaches } from '@/features/master-data/lib/master-data-cache'
import { loadReferenceOptions } from '@/features/master-data/lib/reference-cache'
import { searchReferenceOptions } from '@/features/master-data/lib/reference-search'
import { statusOptions, toNaiveSelectOptions } from '@/features/master-data/lib/reference-labels'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import {
  createMaterial,
  emptyMaterialFilters,
  emptyMaterialForm,
  listMaterials,
  loadMaterialForm,
  materialColumns,
  materialFields,
  removeMaterial,
  updateMaterial,
  type MaterialFilters,
} from '@/features/master-data/materials/material'

import type { Material } from '@/types/api'

const router = useRouter()
const filters = reactive<MaterialFilters>(emptyMaterialFilters())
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
} = useEntityQuery<Material>({
  load: (offset) => listMaterials(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete } = useEntityActions<Material>({
  title: '物料',
  remove: removeMaterial,
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const categoryOptions = ref<ReferenceSelectOption<number>[]>([])

function searchCategoryOptions(query: ReferenceSelectQuery) {
  return searchReferenceOptions('categories', query)
}

const columns = computed(() => [
  ...materialColumns(),
  actionColumn<Material>({
    onEdit: openEdit,
    onDelete: confirmDelete,
    onDetail: openDetail,
  }),
])

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: Material) {
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: Material) {
  void router.push(`/master-data/materials/${row.id}`)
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
  Object.assign(filters, emptyMaterialFilters())
  void reloadFromStart()
}

onMounted(() => {
  void reload()
  void loadReferenceOptions('categories')
    .then((options) => {
      categoryOptions.value = options
    })
    .catch(() => {
      categoryOptions.value = []
    })
})
</script>

<template>
  <main class="page">
    <PageHeader title="物料" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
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
        <NFormItem label="分类">
          <ReferenceSelect
            v-model:value="filters.categoryId"
            :options="categoryOptions"
            :remote="searchCategoryOptions"
            clearable
            placeholder="全部分类"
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
        export-file-name="物料"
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

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="materialFields"
      :empty-form="emptyMaterialForm"
      :load="loadMaterialForm"
      :create="createMaterial"
      :update="updateMaterial"
      title="物料"
      :mode="formMode"
      :entity-id="editingId"
      @saved="onSaved"
    />
  </main>
</template>
