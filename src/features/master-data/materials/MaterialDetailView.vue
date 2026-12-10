<script setup lang="ts">
/**
 * 物料详情页：物料基本信息 + 该物料下的 SKU 子表。
 *
 * 子表只按 `material_id` 取数；就地新增/编辑 SKU 复用类型化的抽屉，
 * 但抽屉不再构造动态载荷，具体输入转换在 `skus/sku.ts` 中完成。
 */

import { ChevronLeft, Pencil, Plus, RefreshCw } from '@lucide/vue'
import { NButton } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getErrorDetail, type ErrorDetail } from '@/api/error'
import AsyncState from '@/components/common/AsyncState.vue'
import DataTable from '@/components/common/DataTable.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { referenceLabel } from '@/components/common/reference-display'
import StatusTag from '@/components/common/StatusTag.vue'
import { useShellTabTitle } from '@/components/layout/shell-tab-title'
import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { useEntityActions } from '@/features/master-data/lib/entity-actions'
import { useEntityQuery } from '@/features/master-data/lib/entity-query'
import { clearMasterDataCaches } from '@/features/master-data/lib/master-data-cache'
import { actionColumn } from '@/features/master-data/lib/row-actions'
import { useUnitCatalog } from '@/features/master-data/lib/unit-catalog'
import MaterialConversionsPanel from '@/features/master-data/materials/MaterialConversionsPanel.vue'
import { useMaterialUnitOptions } from '@/features/master-data/materials/material-conversion'
import {
  emptyMaterialForm,
  getMaterial,
  loadMaterialForm,
  materialEditFields,
  updateMaterial,
} from '@/features/master-data/materials/material'
import {
  createSku,
  emptySkuForm,
  listSkusForMaterial,
  loadSkuForm,
  removeSku,
  skuDetailColumns,
  skuFieldsForMaterial,
  updateSku,
  type SkuForm,
} from '@/features/master-data/skus/sku'

import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type { Material, SKU } from '@/types/api'

/** 后端 `MaxListLimit`：子表按页加载，页大小不超过 100 */
const SKU_PAGE_SIZE = 100

const route = useRoute()
const router = useRouter()
const materialId = Number(route.params.id)

const material = ref<Material | null>(null)
const materialLoading = ref(false)
const materialError = ref<ErrorDetail | null>(null)

// 单位目录同时服务于换算区块与新增 SKU 的单位下拉，因此在这一层加载并显式刷新
const { units, loading: unitsLoading, ensure: ensureUnits, reload: reloadUnits } = useUnitCatalog()
// SKU 单位候选 = 基础单位 ∪ 已建立换算的单位；换算由本页加载，换完换算后刷新
const materialUnits = useMaterialUnitOptions()
const editingUnitId = ref<number | null>(null)

const materialDrawerOpen = ref(false)
const skuFormOpen = ref(false)
const skuFormMode = ref<'create' | 'edit'>('create')
const skuEditingId = ref<number | null>(null)

const { rows, loading, errorDetail, total, page, pageSize, reload, goToPage } = useEntityQuery<SKU>(
  {
    load: (offset) => listSkusForMaterial(materialId, offset),
    pageSize: SKU_PAGE_SIZE,
  },
)

async function refreshSkus() {
  clearMasterDataCaches()
  await reload()
}

const { confirmDelete } = useEntityActions<SKU>({
  title: 'SKU',
  remove: removeSku,
  onChanged: refreshSkus,
})

/** 物料、单位目录与换算到位后重算 SKU 字段：单位候选只列基础单位与已建立换算的单位 */
const fields = computed<readonly FieldConfig<SkuForm>[]>(() => {
  if (!material.value) return []

  const next = skuFieldsForMaterial(
    materialId,
    material.value.base_unit_id,
    units.value,
    materialUnits.conversions.value,
    editingUnitId.value ?? undefined,
  )
  return next.map((field) =>
    field.key === 'unit_id'
      ? { ...field, disabled: materialUnits.loading.value || unitsLoading.value }
      : field,
  )
})

const columns = computed(() => [
  ...skuDetailColumns(),
  actionColumn<SKU>({ onEdit: openSkuEdit, onDelete: confirmDelete }),
])

const materialTitle = computed(() =>
  material.value ? `物料 ${material.value.code} - ${material.value.name}` : '物料详情',
)

/**
 * 数据到达后把标签文案换成「物料 编码 - 名称」。
 *
 * 详情路由的 meta 标题固定是「物料详情」，打开多个物料详情后标签条上无法区分；
 * 物料还没取到（或取失败）时传 null，标签保持 meta 标题。
 */
useShellTabTitle(() => (material.value ? materialTitle.value : null))

const editFields = computed(() =>
  material.value ? materialEditFields(material.value.base_unit_id) : [],
)

/** 换算改动后单位可用集合会变，SKU 表单与换算区块都要拿到最新数据 */
async function onConversionsChanged() {
  await Promise.all([reloadUnits(), materialUnits.load(materialId)])
}

/** 编辑预填后记下当前单位，避免它不在“基础单位 ∪ 换算单位”里时回显成数字 ID */
function onSkuLoaded(form: SkuForm) {
  editingUnitId.value = form.unit_id
}

function openSkuCreate() {
  editingUnitId.value = null
  skuFormMode.value = 'create'
  skuEditingId.value = null
  skuFormOpen.value = true
}

function openSkuEdit(row: SKU) {
  editingUnitId.value = null
  skuFormMode.value = 'edit'
  skuEditingId.value = row.id
  skuFormOpen.value = true
}

async function onSkuSaved() {
  skuFormOpen.value = false
  clearMasterDataCaches()
  await reload()
}

function onMaterialSaved() {
  materialDrawerOpen.value = false
  clearMasterDataCaches()
  void loadMaterial()
}

async function loadMaterial() {
  materialLoading.value = true
  materialError.value = null
  try {
    material.value = await getMaterial(materialId)
  } catch (error) {
    material.value = null
    materialError.value = getErrorDetail(error)
  } finally {
    materialLoading.value = false
  }
}

function backToList() {
  void router.push('/master-data/materials')
}

onMounted(() => {
  void loadMaterial()
  void reload()
  void ensureUnits()
  void materialUnits.load(materialId)
})
</script>

<template>
  <main class="page">
    <PageHeader :title="materialTitle" description="该物料下的 SKU">
      <template #actions>
        <NButton @click="backToList">
          <template #icon><ChevronLeft :size="16" /></template>
          返回列表
        </NButton>
        <NButton :disabled="!material" @click="materialDrawerOpen = true">
          <template #icon><Pencil :size="16" /></template>
          编辑物料
        </NButton>
        <NButton type="primary" :disabled="!material" @click="openSkuCreate">
          <template #icon><Plus :size="16" /></template>
          新增 SKU
        </NButton>
        <NButton :loading="loading" @click="reload">
          <template #icon><RefreshCw :size="16" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <section class="panel">
      <AsyncState
        :loading="materialLoading"
        :error="materialError?.message ?? ''"
        :error-trace-id="materialError?.traceId ?? ''"
        @retry="loadMaterial"
      >
        <dl v-if="material" class="material-facts">
          <div class="material-fact">
            <dt>编码</dt>
            <dd>{{ material.code }}</dd>
          </div>
          <div class="material-fact">
            <dt>名称</dt>
            <dd>{{ material.name }}</dd>
          </div>
          <div class="material-fact">
            <dt>分类</dt>
            <dd>{{ referenceLabel(material.category, material.category_id) }}</dd>
          </div>
          <div class="material-fact">
            <dt>基础单位</dt>
            <dd>{{ referenceLabel(material.base_unit, material.base_unit_id) }}</dd>
          </div>
          <div class="material-fact">
            <dt>状态</dt>
            <dd>
              <StatusTag :status="material.status" />
            </dd>
          </div>
          <div class="material-fact material-fact--wide">
            <dt>备注</dt>
            <dd>{{ material.remark || '-' }}</dd>
          </div>
        </dl>
      </AsyncState>
    </section>

    <MaterialConversionsPanel
      v-if="material"
      :material-id="materialId"
      :base-unit-id="material.base_unit_id"
      :base-unit="material.base_unit"
      :units="units"
      @changed="onConversionsChanged"
    />

    <section class="panel">
      <div class="panel-head">
        <h2>SKU（共 {{ total }} 条）</h2>
        <p>单位必须与基础单位可公度且已建立换算；库存按 SKU 分别记录，不做跨 SKU 自动合并。</p>
      </div>
      <DataTable
        :columns="columns"
        :rows="rows"
        :loading="loading"
        :error="errorDetail?.message ?? ''"
        :error-trace-id="errorDetail?.traceId ?? ''"
        empty-text="该物料下暂无 SKU"
        export-file-name="SKU"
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
      v-model:show="materialDrawerOpen"
      :fields="editFields"
      :empty-form="emptyMaterialForm"
      :load="loadMaterialForm"
      :update="updateMaterial"
      title="物料"
      mode="edit"
      :entity-id="materialId"
      @saved="onMaterialSaved"
    />

    <EntityFormDrawer
      v-model:show="skuFormOpen"
      :fields="fields"
      :empty-form="() => emptySkuForm(materialId)"
      :load="loadSkuForm"
      :create="createSku"
      :update="updateSku"
      title="SKU"
      :mode="skuFormMode"
      :entity-id="skuEditingId"
      @saved="onSkuSaved"
      @loaded="onSkuLoaded"
    />
  </main>
</template>

<style scoped>
/**
 * 基础信息用「标签 / 取值」成对展示。
 *
 * 之前是一行 flex 直接铺开（`编码：xxx 名称：yyy …`），标签与取值混在一条流里，
 * 值一长就分不清哪个值属于哪个字段。改成网格后每对独占一格，窄屏自动回落成单列。
 */
.material-facts {
  display: grid;
  gap: 14px 24px;
  margin: 0;
  padding: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
}

.material-fact {
  min-width: 0;
}

.material-fact--wide {
  grid-column: 1 / -1;
}

.material-fact dt {
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.6;
}

.material-fact dd {
  margin: 2px 0 0;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 550;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .material-facts {
    gap: 12px;
    padding: 14px 16px;
  }
}

.panel-head {
  padding: 14px 16px 10px;
}

.panel-head h2 {
  margin: 0;
  color: var(--color-text);
  font-size: 15px;
  font-weight: 650;
}

.panel-head p {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}
</style>
