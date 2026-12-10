import { api } from './client'

import type {
  CreateCategoryInput,
  EntityStatus,
  ListResult,
  MaterialCategory,
  UpdateCategoryInput,
} from '@/types/api'

export interface CategoryListQuery {
  status?: EntityStatus
  parent_id?: number
  /** 按编码或名称模糊搜索 */
  q?: string
  limit?: number
  offset?: number
}

export const categoriesApi = {
  list: (query: CategoryListQuery) =>
    api.get<ListResult<MaterialCategory>>('/material-categories', query),
  get: (id: number) => api.get<MaterialCategory>(`/material-categories/${id}`),
  create: (body: CreateCategoryInput) => api.post<MaterialCategory>('/material-categories', body),
  update: (id: number, body: UpdateCategoryInput) =>
    api.put<MaterialCategory>(`/material-categories/${id}`, body),
  remove: (id: number) => api.delete<void>(`/material-categories/${id}`),
}
