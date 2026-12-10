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
  unitTypeOptions,
} from '@/features/master-data/lib/reference-labels'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import {
  createUnit,
  emptyUnitFilters,
  emptyUnitForm,
  listUnits,
  loadUnitForm,
  removeUnit,
  unitColumns,
  unitFields,
  unitTypeLabel,
  updateUnit,
  type UnitFilters,
} from '@/features/master-data/units/unit'

import type { DescriptionItem } from '@/components/common/description-list'
import type { Unit } from '@/types/api'

const filters = reactive<UnitFilters>(emptyUnitFilters())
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
} = useEntityQuery<Unit>({
  load: (offset) => listUnits(filters, offset),
})

async function refresh() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete } = useEntityActions<Unit>({
  title: '计量单位',
  remove: removeUnit,
  onChanged: refresh,
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const detailOpen = ref(false)
const detailRow = ref<Unit | null>(null)

const columns = computed(() => [
  ...unitColumns,
  actionColumn<Unit>({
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
    { label: '符号', value: row.symbol },
    { label: '类型', value: unitTypeLabel(row.unit_type) },
    { label: '精度', value: String(row.precision) },
    { label: '状态', value: statusLabel(row.status) },
    { label: '更新时间', value: formatDateTime(row.updated_at) },
  ]
})

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  formOpen.value = true
}

function openEdit(row: Unit) {
  formMode.value = 'edit'
  editingId.value = row.id
  formOpen.value = true
}

function openDetail(row: Unit) {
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
  Object.assign(filters, emptyUnitFilters())
  void reloadFromStart()
}

onMounted(() => {
  void reload()
})
</script>

<template>
  <main class="page">
    <PageHeader title="计量单位" :description="`共 ${total} 条 · 第 ${page} / ${pageCount} 页`">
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
            v-model:value="filters.unitType"
            :options="toNaiveSelectOptions(unitTypeOptions)"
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
        export-file-name="计量单位"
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

    <EntityDetailDrawer v-model:show="detailOpen" title="计量单位详情" :items="detailItems" />

    <EntityFormDrawer
      v-model:show="formOpen"
      :fields="unitFields"
      :empty-form="emptyUnitForm"
      :load="loadUnitForm"
      :create="createUnit"
      :update="updateUnit"
      title="计量单位"
      :mode="formMode"
      :entity-id="editingId"
      @saved="onSaved"
    />
  </main>
</template>
