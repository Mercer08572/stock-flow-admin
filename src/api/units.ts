import { api } from './client'

import type { CreateUnitInput, EntityStatus, ListResult, Unit, UpdateUnitInput } from '@/types/api'

export interface UnitListQuery {
  status?: EntityStatus
  unit_type?: Unit['unit_type']
  /** 按编码或名称模糊搜索 */
  q?: string
  limit?: number
  offset?: number
}

export const unitsApi = {
  list: (query: UnitListQuery) => api.get<ListResult<Unit>>('/units', query),
  get: (id: number) => api.get<Unit>(`/units/${id}`),
  create: (body: CreateUnitInput) => api.post<Unit>('/units', body),
  update: (id: number, body: UpdateUnitInput) => api.put<Unit>(`/units/${id}`, body),
  remove: (id: number) => api.delete<void>(`/units/${id}`),
}
