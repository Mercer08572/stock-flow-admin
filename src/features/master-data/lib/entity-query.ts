/**
 * 主数据列表的查询状态：加载 / 错误 / 分页。
 *
 * 不负责删除、停用或抽屉；那些由页面和 `useEntityActions` 处理。
 * `load` 由页面闭包提供，因此筛选条件属于页面，不需要再引入一份通用配置。
 */

import { computed, ref, shallowRef } from 'vue'

import { getErrorDetail, type ErrorDetail } from '@/api/error'

import type { ListResult } from '@/types/api'

export interface UseEntityQueryOptions<T> {
  /** `offset` 为 0 基；响应必须带 `total` 用于分页 */
  load: (offset: number) => Promise<ListResult<T>>
  /** 每页条数，缺省取后端 `MaxListLimit` */
  pageSize?: number
}

export function useEntityQuery<T>(options: UseEntityQueryOptions<T>) {
  const rows = shallowRef<T[]>([])
  const loading = ref(false)
  const errorDetail = ref<ErrorDetail | null>(null)
  const offset = ref(0)
  const total = ref(0)
  const pageSize = options.pageSize ?? 100
  const page = computed(() => Math.floor(offset.value / pageSize) + 1)
  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

  let requestSeq = 0

  async function loadCurrentPage() {
    const seq = ++requestSeq
    loading.value = true
    errorDetail.value = null

    try {
      const result = await options.load(offset.value)
      if (seq !== requestSeq) return
      total.value = result.total
      rows.value = result.items

      // 删除当前页最后一条后可能越界：回退到最后一个有数据的页
      if (rows.value.length === 0 && offset.value > 0) {
        const lastOffset =
          result.total > 0 ? Math.max(0, Math.ceil(result.total / pageSize) - 1) * pageSize : 0
        if (offset.value > lastOffset) {
          offset.value = lastOffset
          await loadCurrentPage()
        }
      }
    } catch (error) {
      if (seq !== requestSeq) return
      total.value = 0
      rows.value = []
      errorDetail.value = getErrorDetail(error)
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  async function reload() {
    await loadCurrentPage()
  }

  /** 筛选条件变化后回到第一页并重新加载 */
  async function reloadFromStart() {
    offset.value = 0
    await loadCurrentPage()
  }

  async function goToPage(targetPage: number) {
    if (loading.value) return
    const nextOffset = Math.max(0, (targetPage - 1) * pageSize)
    if (nextOffset === offset.value) return
    offset.value = nextOffset
    await loadCurrentPage()
  }

  return {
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
  }
}
