/**
 * 主数据列表的写操作：删除 / 停用确认。
 *
 * 抽屉开关、编辑中的行由页面自己持有；这里只处理“二次确认 + 单个写请求”。
 */

import { ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'

import { getErrorMessage } from '@/api/error'

export interface UseEntityActionsOptions<T extends { id: number }> {
  /** 资源名，用于提示文案（如「物料已删除」） */
  title: string
  remove: (id: number) => Promise<unknown>
  disable?: ((id: number) => Promise<unknown>) | undefined
  disableHint?: string | undefined
  /** 删除 / 停用确认框里展示的行标识；缺省用 code + name */
  labelOf?: ((row: T) => string) | undefined
  /** 写操作成功后的刷新逻辑；页面在这里清理引用缓存并重新取数 */
  onChanged: () => Promise<void> | void
}

export function useEntityActions<T extends { id: number }>(options: UseEntityActionsOptions<T>) {
  const busyId = ref<number | null>(null)
  const message = useMessage()
  const dialog = useDialog()

  function labelOf(row: T) {
    return options.labelOf ? options.labelOf(row) : rowLabel(row)
  }

  function confirmDelete(row: T) {
    dialog.warning({
      title: `删除${options.title}`,
      content: `确认删除「${labelOf(row)}」吗？删除后不可恢复。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: () => deleteRow(row),
    })
  }

  async function deleteRow(row: T) {
    if (busyId.value !== null) return

    busyId.value = row.id
    try {
      await options.remove(row.id)
      message.success(`${options.title}已删除`)
      await options.onChanged()
    } catch (error) {
      message.error(getErrorMessage(error))
    } finally {
      busyId.value = null
    }
  }

  function confirmDisable(row: T) {
    if (!options.disable) return

    dialog.warning({
      title: `停用${options.title}`,
      content: `确认停用「${labelOf(row)}」吗？${options.disableHint ?? ''}`,
      positiveText: '确认停用',
      negativeText: '取消',
      onPositiveClick: () => disableRow(row),
    })
  }

  async function disableRow(row: T) {
    if (busyId.value !== null) return

    busyId.value = row.id
    try {
      await options.disable?.(row.id)
      message.success(`${options.title}已停用`)
      await options.onChanged()
    } catch (error) {
      message.error(getErrorMessage(error))
    } finally {
      busyId.value = null
    }
  }

  return { busyId, confirmDelete, confirmDisable }
}

function rowLabel(row: { id: number; code?: string; name?: string }) {
  return `${row.code ?? ''} ${row.name ?? ''}`.trim() || `#${row.id}`
}
