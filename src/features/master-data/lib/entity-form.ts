/**
 * 主数据表单的字段描述与引用型选项解析。
 *
 * 这里只保留与具体数据源无关的机制：字段声明、必填校验、引用候选项。
 * 表单模型、空表单、实体预填和请求体构造由各资源目录的 `*.ts` 负责，
 * 因此 `EntityFormDrawer` 不需要再构造 `Record<string, unknown>` 载荷。
 */

import { referenceLabel, referenceName } from '@/components/common/reference-display'

import type { Reference } from '@/types/api'

export type FieldType = 'text' | 'number' | 'textarea' | 'select' | 'date'

/** 表单控件可保存的值；数值与日期未填写时用 `null` */
export type FormValue = string | number | null

export interface FieldOption {
  label: string
  /** 枚举用字符串；引用型下拉（分类 / 单位 / 物料）用数字 ID */
  value: string | number
  /** 引用型下拉的编码与名称，供两行展示；静态枚举没有这两个字段 */
  code?: string
  name?: string
}

/** 引用型下拉的取数来源，与 `lib/reference-cache.ts` 的加载函数一一对应 */
export type ReferenceKey = 'categories' | 'units' | 'materials' | 'skus'

/**
 * 单个字段的声明。
 *
 * `TForm` 让字段 key 与表单模型绑定：页面传入错误 key 时在类型层就能发现。
 * 默认值用于不关心具体表单的通用工具。
 */
export interface FieldConfig<TForm extends object = Record<string, FormValue>> {
  key: Extract<keyof TForm, string>
  label: string
  type: FieldType
  required?: boolean
  placeholder?: string
  min?: number
  max?: number
  /** 静态选项（枚举） */
  options?: readonly FieldOption[]
  /** 动态选项来源；与 `options` 二选一 */
  optionsSource?: ReferenceKey | undefined
  /**
   * 详情响应里对应的内联引用快照字段名（如 `category`、`base_unit`）。
   *
   * 编辑时用它兜底回显：候选选项只含启用记录、且只有一页，引用的主数据可能在
   * 超出候选的一页、已停用或已软删除，`NSelect` 找不到 label 就会把值显示成数字 ID。
   */
  referenceField?: Extract<keyof TForm, string>
  /** 锁定字段：值仍随表单提交，但用户不可编辑（如详情页里的「物料」） */
  disabled?: boolean
  /**
   * 锁定字段的固定值（新增模式下使用）。
   * 例如「在物料 12 的详情页新增 SKU」时 material_id 恒为 12。
   */
  lockedValue?: FormValue
  /** 值变化时的回调；用于「选了物料后要重新取该物料的单位换算」这类联动 */
  onChange?: (value: FormValue) => void
}

export function findMissingRequired<TForm extends object>(
  fields: readonly FieldConfig<TForm>[],
  form: TForm,
): FieldConfig<TForm> | undefined {
  return fields.find((field) => {
    if (!field.required) return false
    const value = form[field.key]
    return value === null || value === undefined || value === ''
  })
}

/** 一组字段需要的引用型数据源（去重，按首次出现顺序） */
export function referenceSources<TForm extends object>(
  fields: readonly FieldConfig<TForm>[],
): ReferenceKey[] {
  const keys = fields
    .map((field) => field.optionsSource)
    .filter((key): key is ReferenceKey => key !== undefined)

  return [...new Set(keys)]
}

/**
 * 把详情接口内联的引用快照补进候选选项。
 *
 * 候选选项只含启用记录、且只有一页；编辑时引用的主数据可能在超出候选的一页、
 * 已停用或已软删除，`NSelect` 找不到 label 就会把值显示成数字 ID。
 * 详情响应本来就带 `category` / `base_unit` 等快照，用它补一条即可，不需要额外请求。
 *
 * 返回新对象、新数组：`optionsBySource` 里可能是 `reference-cache` 的缓存数组，
 * 原地 push 会污染缓存，影响下一次打开表单。
 */
export function mergeReferenceOptions<TForm extends object>(
  fields: readonly FieldConfig<TForm>[],
  optionsBySource: Record<string, FieldOption[]>,
  form: TForm | null,
): Record<string, FieldOption[]> {
  if (!form) return optionsBySource

  const merged: Record<string, FieldOption[]> = {}

  for (const field of fields) {
    const source = field.optionsSource
    const snapshotKey = field.referenceField
    if (!source || !snapshotKey) continue

    const snapshot = form[snapshotKey]
    if (!isReferenceSnapshot(snapshot)) continue

    const current = merged[source] ?? optionsBySource[source] ?? []
    if (current.some((option) => option.value === snapshot.id)) {
      merged[source] = current
      continue
    }

    merged[source] = [referenceOption(snapshot), ...current]
  }

  if (Object.keys(merged).length === 0) return optionsBySource
  return { ...optionsBySource, ...merged }
}

/** 快照 → 选项：标签与列表列共用「编码 - 名称（已停用/已删除）」的约定 */
function referenceOption(reference: Reference): FieldOption {
  return {
    label: referenceLabel(reference, reference.id),
    value: reference.id,
    code: reference.code,
    name: referenceName(reference, reference.id),
  }
}

function isReferenceSnapshot(value: unknown): value is Reference {
  if (typeof value !== 'object' || value === null) return false

  const candidate = value as Partial<Reference>
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.code === 'string' &&
    typeof candidate.name === 'string'
  )
}

/**
 * 把加载到的选项合并进字段。
 *
 * 必须**先加载选项、再预填表单**：`NSelect` 只显示存在于选项表里的值，
 * 顺序反了会看到「表单有值但下拉是空的」。
 *
 * `form` 用于编辑回显：页面自己提供 `options` 的字段（如物料详情里的 SKU 单位）
 * 不经过 `optionsBySource`，但它的当前值仍可能不在候选里；此时把详情内联的引用快照
 * 补进该字段的本地选项，避免 NSelect 退化成数字 ID。
 */
export function resolveFieldOptions<TForm extends object>(
  fields: readonly FieldConfig<TForm>[],
  optionsBySource: Record<string, FieldOption[]>,
  form?: TForm | null,
): FieldConfig<TForm>[] {
  return fields.map((field) => {
    const sourceOptions = field.optionsSource ? optionsBySource[field.optionsSource] : undefined
    const base = sourceOptions ?? field.options
    const snapshot = field.referenceField && form ? form[field.referenceField] : undefined

    if (!isReferenceSnapshot(snapshot)) {
      if (base === undefined || base === field.options) return field
      return { ...field, options: base }
    }

    if (!base) return { ...field, options: [referenceOption(snapshot)] }
    if (base.some((option) => option.value === snapshot.id)) {
      return base === field.options ? field : { ...field, options: base }
    }
    return { ...field, options: [referenceOption(snapshot), ...base] }
  })
}

/** 必填数字字段在进入请求体前的类型收口；缺失时由抽屉的必填校验先拦下 */
export function requireNumber(value: number | null, label: string): number {
  if (value === null) throw new Error(`${label}不能为空`)
  return value
}
