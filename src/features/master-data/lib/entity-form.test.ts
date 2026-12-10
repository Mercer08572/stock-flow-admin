import { describe, expect, it } from 'vitest'

import {
  findMissingRequired,
  mergeReferenceOptions,
  referenceSources,
  requireNumber,
  resolveFieldOptions,
  type FieldConfig,
} from './entity-form'

import type { Reference } from '@/types/api'

interface EchoForm {
  category_id: number | null
  base_unit_id: number | null
  category?: Reference
  base_unit?: Reference
}

const echoFields: readonly FieldConfig<EchoForm>[] = [
  {
    key: 'category_id',
    label: '分类',
    type: 'select',
    optionsSource: 'categories',
    referenceField: 'category',
  },
  {
    key: 'base_unit_id',
    label: '基础单位',
    type: 'select',
    optionsSource: 'units',
    referenceField: 'base_unit',
  },
]

interface SkuForm {
  name: string
  unit_id: number | null
  unit?: Reference
}

describe('findMissingRequired', () => {
  it('只检查必填字段，空字符串与 null 都算缺失', () => {
    const fields: readonly FieldConfig<{ code: string; remark: string }>[] = [
      { key: 'code', label: '编码', type: 'text', required: true },
      { key: 'remark', label: '备注', type: 'textarea' },
    ]

    expect(findMissingRequired(fields, { code: '', remark: '' })?.key).toBe('code')
    expect(findMissingRequired(fields, { code: 'M-01', remark: '' })).toBeUndefined()
  })
})

describe('referenceSources', () => {
  it('按字段声明去重收集数据源', () => {
    expect(referenceSources(echoFields)).toEqual(['categories', 'units'])
  })
})

describe('mergeReferenceOptions', () => {
  it('把候选列表里没有的已选值补成选项，并标记停用', () => {
    const merged = mergeReferenceOptions(
      echoFields,
      { categories: [{ label: 'CAT-01 - 新分类', value: 1 }] },
      {
        category_id: 87,
        base_unit_id: null,
        category: { id: 87, code: 'CAT-87', name: '老分类', status: 'inactive', deleted: false },
      },
    )

    expect(merged.categories).toEqual([
      {
        label: 'CAT-87 - 老分类（已停用）',
        value: 87,
        code: 'CAT-87',
        name: '老分类（已停用）',
      },
      { label: 'CAT-01 - 新分类', value: 1 },
    ])
  })

  it('快照已经在候选里时保持原顺序、不重复', () => {
    const existing = [
      { label: 'CAT-87 - 老分类', value: 87, code: 'CAT-87', name: '老分类' },
      { label: 'CAT-01 - 新分类', value: 1 },
    ]
    const merged = mergeReferenceOptions(
      echoFields,
      { categories: existing },
      {
        category_id: 87,
        base_unit_id: null,
        category: { id: 87, code: 'CAT-87', name: '老分类', status: 'active', deleted: false },
      },
    )

    expect(merged.categories).toBe(existing)
  })

  it('不修改传入的候选数组', () => {
    const optionsBySource = { categories: [{ label: 'CAT-01 - 新分类', value: 1 }] }
    mergeReferenceOptions(echoFields, optionsBySource, {
      category_id: 87,
      base_unit_id: null,
      category: { id: 87, code: 'CAT-87', name: '老分类', status: 'active', deleted: false },
    })

    expect(optionsBySource.categories).toHaveLength(1)
  })

  it('没有表单快照时原样返回', () => {
    const optionsBySource = { categories: [{ label: 'CAT-01 - 新分类', value: 1 }] }
    expect(mergeReferenceOptions(echoFields, optionsBySource, null)).toBe(optionsBySource)
  })
})

describe('resolveFieldOptions', () => {
  it('引用型字段仍使用 optionsBySource 的候选', () => {
    const fields = resolveFieldOptions(echoFields, {
      units: [{ label: 'KG - 千克', value: 1 }],
    })

    expect(fields.find((field) => field.key === 'base_unit_id')?.options).toEqual([
      { label: 'KG - 千克', value: 1 },
    ])
  })

  it('本地 options 里没有当前引用时补上详情快照', () => {
    const localFields: readonly FieldConfig<SkuForm>[] = [
      {
        key: 'unit_id',
        label: '单位',
        type: 'select',
        referenceField: 'unit',
        options: [{ label: 'KG - 千克', value: 1 }],
      },
    ]

    const fields = resolveFieldOptions(
      localFields,
      {},
      {
        name: '钢板',
        unit_id: 9,
        unit: { id: 9, code: 'OLD', name: '旧单位', deleted: false, status: 'active' },
      },
    )

    expect(fields[0]?.options).toEqual([
      { label: 'OLD - 旧单位', value: 9, code: 'OLD', name: '旧单位' },
      { label: 'KG - 千克', value: 1 },
    ])
  })
})

describe('requireNumber', () => {
  it('缺失时抛出明确错误，存在时原样返回', () => {
    expect(requireNumber(3, '精度')).toBe(3)
    expect(() => requireNumber(null, '精度')).toThrow('精度不能为空')
  })
})
