import { api } from './client'

import type {
  CreateWarehouseInput,
  EntityStatus,
  ListResult,
  UpdateWarehouseInput,
  Warehouse,
} from '@/types/api'

export interface WarehouseListQuery {
  status?: EntityStatus
  type?: Warehouse['type']
  /** 按编码或名称模糊搜索 */
  q?: string
  limit?: number
  offset?: number
}

export const warehousesApi = {
  list: (query: WarehouseListQuery) => api.get<ListResult<Warehouse>>('/warehouses', query),
  get: (id: number) => api.get<Warehouse>(`/warehouses/${id}`),
  create: (body: CreateWarehouseInput) => api.post<Warehouse>('/warehouses', body),
  update: (id: number, body: UpdateWarehouseInput) => api.put<Warehouse>(`/warehouses/${id}`, body),
  remove: (id: number) => api.delete<void>(`/warehouses/${id}`),
  /** 停用：状态置为 inactive，不做库存引用检查（与 DELETE 不同，没有 409） */
  disable: (id: number) => api.put<Warehouse>(`/warehouses/${id}/disable`),
}
