import { mount } from '@vue/test-utils'
import { NConfigProvider } from 'naive-ui'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import EntityFormDrawer from '@/features/master-data/components/EntityFormDrawer.vue'
import { naiveTestPlugin } from '@/test/naive'

import type { FieldConfig } from '@/features/master-data/lib/entity-form'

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
  }
})

interface TestForm {
  name: string
}

function mountDrawer(fields: Ref<FieldConfig<TestForm>[]>) {
  const Host = defineComponent({
    setup() {
      return () =>
        h(EntityFormDrawer<TestForm>, {
          show: true,
          fields: fields.value,
          title: '物料',
          mode: 'create',
          emptyForm: () => ({ name: '' }),
          load: () => Promise.resolve({ name: '' }),
          create: () => Promise.resolve(),
        })
    },
  })

  return mount(NConfigProvider, {
    global: { plugins: [naiveTestPlugin] },
    slots: { default: () => h(Host) },
  })
}

describe('EntityFormDrawer 字段变化', () => {
  it('只更新候选，不清空用户已填的表单值', async () => {
    const fields = ref<FieldConfig<TestForm>[]>([{ key: 'name', label: '名称', type: 'text' }])
    const wrapper = mountDrawer(fields)

    await vi.waitFor(() => expect(wrapper.find('input').exists()).toBe(true))
    await wrapper.find('input').setValue('钢板')

    fields.value = [{ key: 'name', label: '名称', type: 'text', placeholder: '请输入名称' }]
    await nextTick()

    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('钢板')
  })
})
