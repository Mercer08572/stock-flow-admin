/**
 * 仓库的列表列、筛选条件、表单模型与 API 绑定。
 *
 * 仓库是唯一带「停用」动作的资源，停用确认仍由页面通过 `useEntityActions` 触发。
 */

import { warehousesApi, type WarehouseListQuery } from '@/api/warehouses'
import { statusColumn, timeColumn } from '@/features/master-data/lib/columns'
import { statusOptions, warehouseTypeOptions } from '@/features/master-data/lib/reference-labels'

import type { DataTableColumn } from '@/components/common/data-table'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type {
  CreateWarehouseInput,
  EntityStatus,
  ListResult,
  UpdateWarehouseInput,
  Warehouse,
} from '@/types/api'

export interface WarehouseFilters {
  keyword: string
  status: EntityStatus | null
  type: Warehouse['type'] | null
}

export function emptyWarehouseFilters(): WarehouseFilters {
  return { keyword: '', status: null, type: null }
}

export function buildWarehouseQuery(
  filters: WarehouseFilters,
  offset: number,
  limit = 100,
): WarehouseListQuery {
  const keyword = filters.keyword.trim()
  return {
    ...(keyword === '' ? {} : { q: keyword }),
    ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.type === null ? {} : { type: filters.type }),
    limit,
    offset: Math.max(0, offset),
  }
}

export function listWarehouses(
  filters: WarehouseFilters,
  offset: number,
): Promise<ListResult<Warehouse>> {
  return warehousesApi.list(buildWarehouseQuery(filters, offset))
}

export interface WarehouseForm {
  code: string
  name: string
  status: EntityStatus
  type: Warehouse['type']
  location: string
  contact_name: string
  contact_phone: string
  remark: string
}

export function emptyWarehouseForm(): WarehouseForm {
  return {
    code: '',
    name: '',
    status: 'active',
    type: 'normal',
    location: '',
    contact_name: '',
    contact_phone: '',
    remark: '',
  }
}

export function warehouseToForm(warehouse: Warehouse): WarehouseForm {
  return {
    code: warehouse.code,
    name: warehouse.name,
    status: warehouse.status,
    type: warehouse.type,
    location: warehouse.location ?? '',
    contact_name: warehouse.contact_name ?? '',
    contact_phone: warehouse.contact_phone ?? '',
    remark: warehouse.remark ?? '',
  }
}

export function warehouseToCreateInput(form: WarehouseForm): CreateWarehouseInput {
  const location = form.location.trim()
  const contactName = form.contact_name.trim()
  const contactPhone = form.contact_phone.trim()
  const remark = form.remark.trim()
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    type: form.type,
    status: form.status,
    ...(location === '' ? {} : { location }),
    ...(contactName === '' ? {} : { contact_name: contactName }),
    ...(contactPhone === '' ? {} : { contact_phone: contactPhone }),
    ...(remark === '' ? {} : { remark }),
  }
}

export function warehouseToUpdateInput(form: WarehouseForm): UpdateWarehouseInput {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    type: form.type,
    status: form.status,
    location: form.location.trim() || null,
    contact_name: form.contact_name.trim() || null,
    contact_phone: form.contact_phone.trim() || null,
    remark: form.remark.trim() || null,
  }
}

export async function loadWarehouseForm(id: number): Promise<WarehouseForm> {
  return warehouseToForm(await warehousesApi.get(id))
}

export function createWarehouse(form: WarehouseForm): Promise<Warehouse> {
  return warehousesApi.create(warehouseToCreateInput(form))
}

export function updateWarehouse(id: number, form: WarehouseForm): Promise<Warehouse> {
  return warehousesApi.update(id, warehouseToUpdateInput(form))
}

export function removeWarehouse(id: number): Promise<void> {
  return warehousesApi.remove(id)
}

export function disableWarehouse(id: number): Promise<Warehouse> {
  return warehousesApi.disable(id)
}

export function warehouseTypeLabel(type: Warehouse['type']): string {
  return type === 'normal' ? '普通仓' : type === 'virtual' ? '虚拟仓' : '-'
}

/** 停用确认框里的补充说明（与软删除不同，停用不做引用检查） */
export const warehouseDisableHint = '停用后该仓库不再用于新的库存操作。'

const commonFields: readonly FieldConfig<WarehouseForm>[] = [
  { key: 'code', label: '编码', type: 'text', required: true, placeholder: '请输入编码' },
  { key: 'name', label: '名称', type: 'text', required: true, placeholder: '请输入名称' },
  { key: 'status', label: '状态', type: 'select', required: true, options: [...statusOptions] },
]

export const warehouseFields: readonly FieldConfig<WarehouseForm>[] = [
  ...commonFields,
  {
    key: 'type',
    label: '类型',
    type: 'select',
    required: true,
    options: warehouseTypeOptions,
  },
  { key: 'location', label: '位置', type: 'text', placeholder: '可选' },
  { key: 'contact_name', label: '联系人', type: 'text', placeholder: '可选' },
  { key: 'contact_phone', label: '联系电话', type: 'text', placeholder: '可选' },
  { key: 'remark', label: '备注', type: 'textarea', placeholder: '可选' },
]

export const warehouseColumns: readonly DataTableColumn<Warehouse>[] = [
  { key: 'code', title: '编码', width: 140 },
  { key: 'name', title: '名称', width: 180 },
  {
    key: 'type',
    title: '类型',
    width: 110,
    render: (row) => warehouseTypeLabel(row.type),
  },
  { key: 'location', title: '位置', width: 160 },
  statusColumn,
  timeColumn,
]
