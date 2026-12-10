<script setup lang="ts">
import { Plus, RefreshCw } from '@lucide/vue'
import { NButton, NFormItem, NInput, NSelect } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import DataTable from '@/components/common/DataTable.vue'
import { formatDateTime } from '@/components/common/data-table'
import FilterBar from '@/components/common/FilterBar.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EntityDetailDrawer from '@/features/master-data/components/EntityDetailDrawer.vue'
import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { useEntityActions } from '@/features/master-data/lib/entity-actions'
import { useEntityQuery } from '@/features/master-data/lib/entity-query'
import { clearMasterDataCaches } from '@/features/master-data/lib/master-data-cache'
import {
  statusLabel,
  statusOptions,
  toNaiveSelectOptions,
  warehouseTypeOptions,
} from '@/features/master-data/lib/reference-labels'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import {
  createWarehouse,
  disableWarehouse,
  emptyWarehouseFilters,
  emptyWarehouseForm,
  listWarehouses,
  loadWarehouseForm,
  removeWarehouse,
  updateWarehouse,
  warehouseColumns,
  warehouseDisableHint,
  warehouseFields,
  warehouseTypeLabel,
  type WarehouseFilters,
} from '@/features/master-data/warehouses/warehouse'

import type { DescriptionItem } from '@/components/common/description-list'
import type { Warehouse } from '@/types/api'

const filters = reactive<WarehouseFilters>(emptyWarehouseFilters())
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
} = useEntityQuery<Warehouse>({
  load: (offset) => listWarehouses(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete, confirmDisable } = useEntityActions<Warehouse>({
  title: '仓库',
  remove: removeWarehouse,
  disable: disableWarehouse,
  disableHint: warehouseDisableHint,
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const detailOpen = ref(false)
const detailRow = ref<Warehouse | null>(null)

const columns = computed(() => [
  ...warehouseColumns,
  actionColumn<Warehouse>({
    onEdit: openEdit,
    onDelete: confirmDelete,
    onDisable: confirmDisable,
    onDetail: openDetail,
  }),
])

const detailItems = computed<readonly DescriptionItem[]>(() => {
  const row = detailRow.value
  if (!row) return []
  return [
    { label: '编码', value: row.code },
    { label: '名称', value: row.name },
    { label: '类型', value: warehouseTypeLabel(row.type) },
    { label: '位置', value: row.location ?? '-' },
    { label: '联系人', value: row.contact_name ?? '-' },
    { label: '联系电话', value: row.contact_phone ?? '-' },
    { label: '状态', value: statusLabel(row.status) },
    { label: '备注', value: row.remark ?? '-' },
    { label: '更新时间', value: formatDateTime(row.updated_at) },
  ]
})

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: Warehouse) {
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: Warehouse) {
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
  Object.assign(filters, emptyWarehouseFilters())
  void reloadFromStart()
}

onMounted(() => {
  void reload()
})
</script>

<template>
  <main class="page">
    <PageHeader title="仓库" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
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
        <NFormItem label="类型">
          <NSelect
            v-model:value="filters.type"
            :options="toNaiveSelectOptions(warehouseTypeOptions)"
            clearable
            placeholder="全部类型"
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
        export-file-name="仓库"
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

    <EntityDetailDrawer v-model:show="detailOpen" title="仓库详情" :items="detailItems" />

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="warehouseFields"
      :empty-form="emptyWarehouseForm"
      :load="loadWarehouseForm"
      :create="createWarehouse"
      :update="updateWarehouse"
      title="仓库"
      :mode="formMode"
      :entity-id="editingId"
      @saved="onSaved"
    />
  </main>
</template>
