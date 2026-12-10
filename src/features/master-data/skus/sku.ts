/**
 * SKU 的列表列、筛选条件、表单模型与 API 绑定。
 *
 * 独立的 SKU 列表页与物料详情页的 SKU 子表都使用这里的定义；
 * 页面只负责组合 DataTable / Drawer，具体输入转换留在本文件。
 */

import { skusApi, type SkuListQuery } from '@/api/skus'
import { referenceLabel } from '@/components/common/reference-display'
import { statusColumn, timeColumn } from '@/features/master-data/lib/columns'
import { requireNumber } from '@/features/master-data/lib/entity-form'
import { statusOptions } from '@/features/master-data/lib/reference-labels'
import { skuUnitOptions } from '@/features/master-data/materials/material-conversion'

import type { DataTableColumn } from '@/components/common/data-table'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type { UnitDef } from '@/features/master-data/lib/unit-catalog'
import type {
  CreateSkuInput,
  EntityStatus,
  ListResult,
  MaterialUnitConversion,
  Reference,
  SKU,
  UpdateSkuInput,
} from '@/types/api'

export interface SkuFilters {
  keyword: string
  status: EntityStatus | null
  materialId: number | null
}

export function emptySkuFilters(): SkuFilters {
  return { keyword: '', status: null, materialId: null }
}

export function buildSkuQuery(filters: SkuFilters, offset: number, limit = 100): SkuListQuery {
  const keyword = filters.keyword.trim()
  return {
    ...(keyword === '' ? {} : { q: keyword }),
    ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.materialId === null ? {} : { material_id: filters.materialId }),
    limit,
    offset: Math.max(0, offset),
  }
}

export function listSkus(filters: SkuFilters, offset: number): Promise<ListResult<SKU>> {
  return skusApi.list(buildSkuQuery(filters, offset))
}

export function listSkusForMaterial(materialId: number, offset: number): Promise<ListResult<SKU>> {
  return skusApi.list({ material_id: materialId, limit: 100, offset })
}

export interface SkuForm {
  code: string
  name: string
  status: EntityStatus
  material_id: number | null
  unit_id: number | null
  remark: string
  /** 详情内联快照；只用于编辑回显，不进入写接口 */
  material?: Reference
  unit?: Reference
}

export function emptySkuForm(
  materialId: number | null = null,
  unitId: number | null = null,
): SkuForm {
  return {
    code: '',
    name: '',
    status: 'active',
    material_id: materialId,
    unit_id: unitId,
    remark: '',
  }
}

export function skuToForm(sku: SKU): SkuForm {
  return {
    code: sku.code,
    name: sku.name,
    status: sku.status,
    material_id: sku.material_id,
    unit_id: sku.unit_id,
    remark: sku.remark ?? '',
    ...(sku.material === undefined ? {} : { material: sku.material }),
    ...(sku.unit === undefined ? {} : { unit: sku.unit }),
  }
}

export function skuToCreateInput(form: SkuForm): CreateSkuInput {
  const remark = form.remark.trim()
  return {
    material_id: requireNumber(form.material_id, '物料'),
    code: form.code.trim(),
    name: form.name.trim(),
    unit_id: requireNumber(form.unit_id, '单位'),
    status: form.status,
    ...(remark === '' ? {} : { remark }),
  }
}

export function skuToUpdateInput(form: SkuForm): UpdateSkuInput {
  return {
    material_id: requireNumber(form.material_id, '物料'),
    code: form.code.trim(),
    name: form.name.trim(),
    unit_id: requireNumber(form.unit_id, '单位'),
    status: form.status,
    remark: form.remark.trim() || null,
  }
}

export async function loadSkuForm(id: number): Promise<SkuForm> {
  return skuToForm(await skusApi.get(id))
}

export function createSku(form: SkuForm): Promise<SKU> {
  return skusApi.create(skuToCreateInput(form))
}

export function updateSku(id: number, form: SkuForm): Promise<SKU> {
  return skusApi.update(id, skuToUpdateInput(form))
}

export function removeSku(id: number): Promise<void> {
  return skusApi.remove(id)
}

const commonFields: readonly FieldConfig<SkuForm>[] = [
  { key: 'code', label: '编码', type: 'text', required: true, placeholder: '请输入编码' },
  { key: 'name', label: '名称', type: 'text', required: true, placeholder: '请输入名称' },
  { key: 'status', label: '状态', type: 'select', required: true, options: [...statusOptions] },
]

export const skuFields: readonly FieldConfig<SkuForm>[] = [
  ...commonFields,
  {
    key: 'material_id',
    label: '物料',
    type: 'select',
    required: true,
    optionsSource: 'materials',
    referenceField: 'material',
    placeholder: '请选择物料',
  },
  {
    key: 'unit_id',
    label: '单位',
    type: 'select',
    required: true,
    optionsSource: 'units',
    referenceField: 'unit',
    placeholder: '请选择单位',
  },
  { key: 'remark', label: '备注', type: 'textarea', placeholder: '可选' },
]

/**
 * 物料详情页的字段变体。
 *
 * 两处与列表页不同：
 * - `material_id` 锁定为当前物料；
 * - `unit_id` 只列基础单位与已建立换算的单位（真正的把关在后端换算校验）。
 */
export function skuFieldsForMaterial(
  materialId: number,
  baseUnitId: number,
  units: readonly UnitDef[],
  conversions: readonly MaterialUnitConversion[] = [],
  extraUnitId?: number,
): FieldConfig<SkuForm>[] {
  return skuFields.map((field) => {
    if (field.key === 'material_id') {
      return {
        key: field.key,
        label: field.label,
        type: field.type,
        disabled: true,
        lockedValue: materialId,
        ...(field.required === undefined ? {} : { required: field.required }),
      }
    }

    if (field.key === 'unit_id') {
      const next = { ...field }
      delete next.optionsSource
      return {
        ...next,
        options: skuUnitOptions(units, baseUnitId, conversions, extraUnitId),
      }
    }

    return field
  })
}

/** 列表列：物料与单位渲染「编码 - 名称」，名字来自后端内联的引用快照 */
export function skuColumns(): readonly DataTableColumn<SKU>[] {
  return [
    { key: 'code', title: '编码', width: 140 },
    { key: 'name', title: '名称', width: 180 },
    {
      key: 'material_id',
      title: '物料',
      width: 190,
      render: (row) => referenceLabel(row.material, row.material_id),
    },
    {
      key: 'unit_id',
      title: '单位',
      width: 170,
      render: (row) => referenceLabel(row.unit, row.unit_id),
    },
    statusColumn,
    timeColumn,
  ]
}

/**
 * 物料详情页子表的列：不重复「物料」列（整张表都属于同一个物料），
 * 其余列与独立 SKU 列表保持一致。
 */
export function skuDetailColumns(): readonly DataTableColumn<SKU>[] {
  return [
    { key: 'code', title: '编码', width: 140 },
    { key: 'name', title: '名称', width: 180 },
    {
      key: 'unit_id',
      title: '单位',
      width: 170,
      render: (row) => referenceLabel(row.unit, row.unit_id),
    },
    statusColumn,
    timeColumn,
  ]
}
