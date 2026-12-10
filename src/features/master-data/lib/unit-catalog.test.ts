import { beforeEach, describe, expect, it, vi } from 'vitest'

import { unitsApi } from '@/api/units'
import {
  clearUnitCatalog,
  commensurableUnitTypes,
  toUnitDefs,
  useUnitCatalog,
} from '@/features/master-data/lib/unit-catalog'

import type { Unit } from '@/types/api'

vi.mock('@/api/units', () => ({ unitsApi: { list: vi.fn() } }))

const unit: Unit = {
  id: 3,
  code: 'KG',
  name: '千克',
  symbol: 'kg',
  unit_type: 'weight',
  precision: 3,
  status: 'active',
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
}

describe('toUnitDefs', () => {
  it('keeps the unit type needed for commensurability checks', () => {
    expect(toUnitDefs([unit])).toEqual([
      { id: 3, code: 'KG', name: '千克', symbol: 'kg', unitType: 'weight' },
    ])
  })
})

describe('commensurableUnitTypes', () => {
  it('accepts the same type', () => {
    expect(commensurableUnitTypes('weight', 'weight')).toBe(true)
  })

  it('accepts the package and count pair in both directions', () => {
    expect(commensurableUnitTypes('package', 'count')).toBe(true)
    expect(commensurableUnitTypes('count', 'package')).toBe(true)
  })

  it('rejects the pairs that would produce meaningless sums', () => {
    // 「1 张 = 多少 kg」取决于规格，不是单位换算能表达的关系，必须挡住
    expect(commensurableUnitTypes('weight', 'count')).toBe(false)
    expect(commensurableUnitTypes('weight', 'package')).toBe(false)
    expect(commensurableUnitTypes('length', 'area')).toBe(false)
  })
})

describe('useUnitCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearUnitCatalog()
  })

  it('reload 会绕过缓存重新取数', async () => {
    vi.mocked(unitsApi.list).mockResolvedValue({
      items: [unit],
      total: 1,
      limit: 100,
      offset: 0,
    })

    const catalog = useUnitCatalog()
    await catalog.ensure()
    await catalog.ensure()
    expect(unitsApi.list).toHaveBeenCalledTimes(1)

    await catalog.reload()
    expect(unitsApi.list).toHaveBeenCalledTimes(2)
  })
})
