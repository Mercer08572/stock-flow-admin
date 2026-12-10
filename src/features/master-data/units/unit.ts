/**
 * 计量单位的列表列、筛选条件、表单模型与 API 绑定。
 */

import { unitsApi, type UnitListQuery } from '@/api/units'
import { statusColumn, timeColumn } from '@/features/master-data/lib/columns'
import { requireNumber } from '@/features/master-data/lib/entity-form'
import { statusOptions, unitTypeOptions } from '@/features/master-data/lib/reference-labels'

import type { DataTableColumn } from '@/components/common/data-table'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type {
  CreateUnitInput,
  EntityStatus,
  ListResult,
  Unit,
  UnitType,
  UpdateUnitInput,
} from '@/types/api'

export interface UnitFilters {
  keyword: string
  status: EntityStatus | null
  unitType: UnitType | null
}

export function emptyUnitFilters(): UnitFilters {
  return { keyword: '', status: null, unitType: null }
}

export function buildUnitQuery(filters: UnitFilters, offset: number, limit = 100): UnitListQuery {
  const keyword = filters.keyword.trim()
  return {
    ...(keyword === '' ? {} : { q: keyword }),
    ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.unitType === null ? {} : { unit_type: filters.unitType }),
    limit,
    offset: Math.max(0, offset),
  }
}

export function listUnits(filters: UnitFilters, offset: number): Promise<ListResult<Unit>> {
  return unitsApi.list(buildUnitQuery(filters, offset))
}

export interface UnitForm {
  code: string
  name: string
  status: EntityStatus
  symbol: string
  unit_type: UnitType
  precision: number | null
}

export function emptyUnitForm(): UnitForm {
  return {
    code: '',
    name: '',
    status: 'active',
    symbol: '',
    unit_type: 'count',
    precision: null,
  }
}

export function unitToForm(unit: Unit): UnitForm {
  return {
    code: unit.code,
    name: unit.name,
    status: unit.status,
    symbol: unit.symbol,
    unit_type: unit.unit_type,
    precision: unit.precision,
  }
}

export function unitToCreateInput(form: UnitForm): CreateUnitInput {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    symbol: form.symbol.trim(),
    unit_type: form.unit_type,
    precision: requireNumber(form.precision, '精度'),
    status: form.status,
  }
}

export function unitToUpdateInput(form: UnitForm): UpdateUnitInput {
  return unitToCreateInput(form)
}

export async function loadUnitForm(id: number): Promise<UnitForm> {
  return unitToForm(await unitsApi.get(id))
}

export function createUnit(form: UnitForm): Promise<Unit> {
  return unitsApi.create(unitToCreateInput(form))
}

export function updateUnit(id: number, form: UnitForm): Promise<Unit> {
  return unitsApi.update(id, unitToUpdateInput(form))
}

export function removeUnit(id: number): Promise<void> {
  return unitsApi.remove(id)
}

export function unitTypeLabel(type: UnitType): string {
  return unitTypeOptions.find((option) => option.value === type)?.label ?? type
}

const commonFields: readonly FieldConfig<UnitForm>[] = [
  { key: 'code', label: '编码', type: 'text', required: true, placeholder: '请输入编码' },
  { key: 'name', label: '名称', type: 'text', required: true, placeholder: '请输入名称' },
  { key: 'status', label: '状态', type: 'select', required: true, options: [...statusOptions] },
]

export const unitFields: readonly FieldConfig<UnitForm>[] = [
  ...commonFields,
  { key: 'symbol', label: '符号', type: 'text', required: true, placeholder: '请输入单位符号' },
  {
    key: 'unit_type',
    label: '类型',
    type: 'select',
    required: true,
    options: unitTypeOptions,
  },
  { key: 'precision', label: '精度', type: 'number', required: true, min: 0, max: 6 },
]

export const unitColumns: readonly DataTableColumn<Unit>[] = [
  { key: 'code', title: '编码', width: 140 },
  { key: 'name', title: '名称', width: 180 },
  { key: 'symbol', title: '符号', width: 100 },
  {
    key: 'unit_type',
    title: '类型',
    width: 120,
    render: (row) => unitTypeLabel(row.unit_type),
  },
  { key: 'precision', title: '精度', width: 90, align: 'right' },
  statusColumn,
  timeColumn,
]
