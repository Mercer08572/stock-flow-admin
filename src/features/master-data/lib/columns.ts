/**
 * 主数据列表的共享展示列。
 *
 * 只放跨资源一致的只读列；筛选条件由各页面自己的 `FilterBar` 负责，
 * 因此这里不再提供列头筛选——表格是服务端分页的，列头本地筛选只会筛当前页。
 */

import { h } from 'vue'

import StatusTag from '@/components/common/StatusTag.vue'
import { formatDateTime, type DataTableColumn } from '@/components/common/data-table'

import type { BaseEntity } from '@/types/api'

/** `status` 列的展示在 5 个资源里完全一致 */
export const statusColumn: DataTableColumn<BaseEntity> = {
  key: 'status',
  title: '状态',
  width: 100,
  render: (row) => h(StatusTag, { status: String(row.status ?? '') }),
}

/** `updated_at` 列的格式化在 5 个资源里完全一致 */
export const timeColumn: DataTableColumn<BaseEntity> = {
  key: 'updated_at',
  title: '更新时间',
  width: 170,
  render: (row) => formatDateTime(row.updated_at),
}
