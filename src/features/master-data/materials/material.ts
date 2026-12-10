/**
 * 物料的列表列、筛选条件、表单模型与 API 绑定。
 *
 * 页面只组合这里导出的列、筛选构造器和类型化写函数。
 */

import { materialsApi, type MaterialListQuery } from '@/api/materials'
import { referenceLabel } from '@/components/common/reference-display'
import { statusColumn, timeColumn } from '@/features/master-data/lib/columns'
import { requireNumber } from '@/features/master-data/lib/entity-form'
import { statusOptions } from '@/features/master-data/lib/reference-labels'

import type { DataTableColumn } from '@/components/common/data-table'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type {
  CreateMaterialInput,
  EntityStatus,
  ListResult,
  Material,
  Reference,
  UpdateMaterialInput,
} from '@/types/api'

export interface MaterialFilters {
  keyword: string
  status: EntityStatus | null
  categoryId: number | null
}

export function emptyMaterialFilters(): MaterialFilters {
  return { keyword: '', status: null, categoryId: null }
}

export function buildMaterialQuery(
  filters: MaterialFilters,
  offset: number,
  limit = 100,
): MaterialListQuery {
  const keyword = filters.keyword.trim()
  return {
    ...(keyword === '' ? {} : { q: keyword }),
    ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.categoryId === null ? {} : { category_id: filters.categoryId }),
    limit,
    offset: Math.max(0, offset),
  }
}

export function listMaterials(
  filters: MaterialFilters,
  offset: number,
): Promise<ListResult<Material>> {
  return materialsApi.list(buildMaterialQuery(filters, offset))
}

export interface MaterialForm {
  code: string
  name: string
  status: EntityStatus
  category_id: number | null
  base_unit_id: number | null
  remark: string
  /** 详情内联快照；只用于编辑回显，不进入写接口 */
  category?: Reference
  base_unit?: Reference
}

export function emptyMaterialForm(): MaterialForm {
  return {
    code: '',
    name: '',
    status: 'active',
    category_id: null,
    base_unit_id: null,
    remark: '',
  }
}

export function materialToForm(material: Material): MaterialForm {
  return {
    code: material.code,
    name: material.name,
    status: material.status,
    category_id: material.category_id,
    base_unit_id: material.base_unit_id,
    remark: material.remark ?? '',
    ...(material.category === undefined ? {} : { category: material.category }),
    ...(material.base_unit === undefined ? {} : { base_unit: material.base_unit }),
  }
}

export function materialToCreateInput(form: MaterialForm): CreateMaterialInput {
  const remark = form.remark.trim()
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    category_id: requireNumber(form.category_id, '分类'),
    base_unit_id: requireNumber(form.base_unit_id, '基础单位'),
    status: form.status,
    ...(remark === '' ? {} : { remark }),
  }
}

export function materialToUpdateInput(form: MaterialForm): UpdateMaterialInput {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    category_id: requireNumber(form.category_id, '分类'),
    base_unit_id: requireNumber(form.base_unit_id, '基础单位'),
    status: form.status,
    remark: form.remark.trim() || null,
  }
}

export function getMaterial(id: number): Promise<Material> {
  return materialsApi.get(id)
}

export async function loadMaterialForm(id: number): Promise<MaterialForm> {
  return materialToForm(await materialsApi.get(id))
}

export async function loadMaterialBaseUnitId(id: number): Promise<number> {
  return (await materialsApi.get(id)).base_unit_id
}

export function createMaterial(form: MaterialForm): Promise<Material> {
  return materialsApi.create(materialToCreateInput(form))
}

export function updateMaterial(id: number, form: MaterialForm): Promise<Material> {
  return materialsApi.update(id, materialToUpdateInput(form))
}

export function removeMaterial(id: number): Promise<void> {
  return materialsApi.remove(id)
}

const commonFields: readonly FieldConfig<MaterialForm>[] = [
  { key: 'code', label: '编码', type: 'text', required: true, placeholder: '请输入编码' },
  { key: 'name', label: '名称', type: 'text', required: true, placeholder: '请输入名称' },
  { key: 'status', label: '状态', type: 'select', required: true, options: [...statusOptions] },
]

export const materialFields: readonly FieldConfig<MaterialForm>[] = [
  ...commonFields,
  {
    key: 'category_id',
    label: '分类',
    type: 'select',
    required: true,
    optionsSource: 'categories',
    referenceField: 'category',
    placeholder: '请选择分类',
  },
  {
    key: 'base_unit_id',
    label: '基础单位',
    type: 'select',
    required: true,
    optionsSource: 'units',
    referenceField: 'base_unit',
    placeholder: '请选择基础单位',
  },
  { key: 'remark', label: '备注', type: 'textarea', placeholder: '可选' },
]

/**
 * 详情页编辑物料用的字段：与新增一致，但基础单位锁定。
 *
 * 为什么要锁定而不是隐藏：`PUT /materials/:id` 是全量替换，`base_unit_id` 是非指针字段，
 * 漏发会被写成 0。锁定后它仍出现在载荷里，同时避免用户改动基础单位导致既有换算失效。
 */
export function materialEditFields(baseUnitId: number): FieldConfig<MaterialForm>[] {
  return materialFields.map((field) =>
    field.key === 'base_unit_id' ? { ...field, disabled: true, lockedValue: baseUnitId } : field,
  )
}

/** 列表列：分类与基础单位渲染「编码 - 名称」，名字来自后端内联的引用快照 */
export function materialColumns(): readonly DataTableColumn<Material>[] {
  return [
    { key: 'code', title: '编码', width: 140 },
    { key: 'name', title: '名称', width: 180 },
    {
      key: 'category_id',
      title: '分类',
      width: 190,
      render: (row) => referenceLabel(row.category, row.category_id),
    },
    {
      key: 'base_unit_id',
      title: '基础单位',
      width: 170,
      render: (row) => referenceLabel(row.base_unit, row.base_unit_id),
    },
    statusColumn,
    timeColumn,
  ]
}
