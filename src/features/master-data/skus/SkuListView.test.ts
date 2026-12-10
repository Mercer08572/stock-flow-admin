import { mount } from '@vue/test-utils'
import { NConfigProvider } from 'naive-ui'
import { h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { conversionsApi } from '@/api/conversions'
import { materialsApi } from '@/api/materials'
import { skusApi } from '@/api/skus'
import { unitsApi } from '@/api/units'
import ReferenceSelect from '@/components/common/ReferenceSelect.vue'
import SkuListView from '@/features/master-data/skus/SkuListView.vue'
import { naiveTestPlugin } from '@/test/naive'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

vi.mock('naive-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('naive-ui')>()
  const { defineComponent: define, h: createElement } = await import('vue')

  return {
    ...actual,
    NDrawer: define({
      props: { show: Boolean },
      setup(_props, { slots }) {
        return () => createElement('div', slots.default?.())
      },
    }),
    NDrawerContent: define({
      setup(_props, { slots }) {
        return () => createElement('div', [slots.default?.(), slots.footer?.()])
      },
    }),
    useMessage: () => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
    useDialog: () => ({ warning: vi.fn() }),
  }
})

vi.mock('@/api/skus', () => ({
  skusApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))
vi.mock('@/api/materials', () => ({
  materialsApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))
vi.mock('@/api/units', () => ({ unitsApi: { list: vi.fn() } }))
vi.mock('@/api/conversions', () => ({ conversionsApi: { list: vi.fn() } }))
vi.mock('@/api/categories', () => ({ categoriesApi: { list: vi.fn() } }))

const kg = {
  id: 1,
  code: 'KG',
  name: '千克',
  symbol: 'kg',
  unit_type: 'weight' as const,
  precision: 3,
  status: 'active' as const,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
}
const pcs = {
  ...kg,
  id: 2,
  code: 'PCS',
  name: '个',
  symbol: 'pcs',
  unit_type: 'count' as const,
}
const material = {
  id: 101,
  code: 'M-001',
  name: '钢板',
  category_id: 11,
  base_unit_id: 1,
  status: 'active' as const,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
}

async function mountView() {
  const wrapper = mount(NConfigProvider, {
    global: { plugins: [naiveTestPlugin] },
    slots: { default: () => h(SkuListView) },
  })
  await vi.waitFor(() => expect(skusApi.list).toHaveBeenCalled())
  return wrapper
}

interface ReferenceSelectWrapper {
  props: (name: string) => unknown
  vm: { $emit: (event: string, ...args: unknown[]) => void }
}

function referenceSelectByPlaceholder(
  wrapper: Awaited<ReturnType<typeof mountView>>,
  placeholder: string,
) {
  return (wrapper.findAllComponents(ReferenceSelect) as unknown as ReferenceSelectWrapper[]).find(
    (component) => component.props('placeholder') === placeholder,
  )
}

describe('SkuListView 单位候选', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(skusApi.list).mockResolvedValue({ items: [], total: 0, limit: 100, offset: 0 })
    vi.mocked(materialsApi.list).mockResolvedValue({
      items: [material],
      total: 1,
      limit: 20,
      offset: 0,
    })
    vi.mocked(materialsApi.get).mockResolvedValue(material)
    vi.mocked(unitsApi.list).mockResolvedValue({
      items: [kg, pcs],
      total: 2,
      limit: 100,
      offset: 0,
    })
    vi.mocked(conversionsApi.list).mockResolvedValue({ items: [], total: 0, limit: 100, offset: 0 })
  })

  it('只提供物料基础单位与已建立换算的单位', async () => {
    const wrapper = await mountView()

    const create = wrapper.findAll('button').find((button) => button.text() === '新增')
    if (!create) throw new Error('未找到新增按钮')
    await create.trigger('click')

    await vi.waitFor(() => expect(referenceSelectByPlaceholder(wrapper, '请选择物料')).toBeTruthy())
    const materialSelect = referenceSelectByPlaceholder(wrapper, '请选择物料')
    if (!materialSelect) throw new Error('未找到物料下拉')
    materialSelect.vm.$emit('update:value', material.id)

    await vi.waitFor(() => expect(materialsApi.get).toHaveBeenCalledWith(material.id))
    await vi.waitFor(() => {
      const unitSelect = referenceSelectByPlaceholder(wrapper, '请选择单位')
      expect(unitSelect?.props('options')).toEqual([{ label: 'KG - 千克', value: kg.id }])
    })
  })
})
