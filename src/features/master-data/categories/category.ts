/**
 * 物料分类的列表列、筛选条件、表单模型与 API 绑定。
 */

import { categoriesApi, type CategoryListQuery } from '@/api/categories'
import { statusColumn, timeColumn } from '@/features/master-data/lib/columns'
import { statusOptions } from '@/features/master-data/lib/reference-labels'

import type { DataTableColumn } from '@/components/common/data-table'
import type { FieldConfig } from '@/features/master-data/lib/entity-form'
import type {
  CreateCategoryInput,
  EntityStatus,
  ListResult,
  MaterialCategory,
  UpdateCategoryInput,
} from '@/types/api'

export interface CategoryFilters {
  keyword: string
  status: EntityStatus | null
  parentId: number | null
}

export function emptyCategoryFilters(): CategoryFilters {
  return { keyword: '', status: null, parentId: null }
}

export function buildCategoryQuery(
  filters: CategoryFilters,
  offset: number,
  limit = 100,
): CategoryListQuery {
  const keyword = filters.keyword.trim()
  return {
    ...(keyword === '' ? {} : { q: keyword }),
    ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.parentId === null ? {} : { parent_id: filters.parentId }),
    limit,
    offset: Math.max(0, offset),
  }
}

export function listCategories(
  filters: CategoryFilters,
  offset: number,
): Promise<ListResult<MaterialCategory>> {
  return categoriesApi.list(buildCategoryQuery(filters, offset))
}

export interface CategoryForm {
  code: string
  name: string
  status: EntityStatus
  parent_id: number | null
  remark: string
}

export function emptyCategoryForm(): CategoryForm {
  return { code: '', name: '', status: 'active', parent_id: null, remark: '' }
}

export function categoryToForm(category: MaterialCategory): CategoryForm {
  return {
    code: category.code,
    name: category.name,
    status: category.status,
    parent_id: category.parent_id ?? null,
    remark: category.remark ?? '',
  }
}

export function categoryToCreateInput(form: CategoryForm): CreateCategoryInput {
  const remark = form.remark.trim()
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    status: form.status,
    ...(form.parent_id === null ? {} : { parent_id: form.parent_id }),
    ...(remark === '' ? {} : { remark }),
  }
}

export function categoryToUpdateInput(form: CategoryForm): UpdateCategoryInput {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    status: form.status,
    parent_id: form.parent_id,
    remark: form.remark.trim() || null,
  }
}

export async function loadCategoryForm(id: number): Promise<CategoryForm> {
  return categoryToForm(await categoriesApi.get(id))
}

export function createCategory(form: CategoryForm): Promise<MaterialCategory> {
  return categoriesApi.create(categoryToCreateInput(form))
}

export function updateCategory(id: number, form: CategoryForm): Promise<MaterialCategory> {
  return categoriesApi.update(id, categoryToUpdateInput(form))
}

export function removeCategory(id: number): Promise<void> {
  return categoriesApi.remove(id)
}

const commonFields: readonly FieldConfig<CategoryForm>[] = [
  { key: 'code', label: '编码', type: 'text', required: true, placeholder: '请输入编码' },
  { key: 'name', label: '名称', type: 'text', required: true, placeholder: '请输入名称' },
  { key: 'status', label: '状态', type: 'select', required: true, options: [...statusOptions] },
]

export const categoryFields: readonly FieldConfig<CategoryForm>[] = [
  ...commonFields,
  { key: 'parent_id', label: '上级 ID', type: 'number', min: 1, placeholder: '可选' },
  { key: 'remark', label: '备注', type: 'textarea', placeholder: '可选' },
]

export const categoryColumns: readonly DataTableColumn<MaterialCategory>[] = [
  { key: 'code', title: '编码', width: 140 },
  { key: 'name', title: '名称', width: 180 },
  { key: 'parent_id', title: '上级 ID', width: 110 },
  { key: 'remark', title: '备注', width: 180 },
  statusColumn,
  timeColumn,
]
