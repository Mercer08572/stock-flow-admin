import { expect, test } from '@playwright/test'

import { fieldInput, mockApi, ok, fail, type StubRoute } from './support/api-mock'

const kgUnit = {
  id: 1,
  code: 'KG',
  name: '千克',
  symbol: 'kg',
  unit_type: 'weight',
  precision: 3,
  status: 'active',
  created_at: '2026-09-01T10:00:00Z',
  updated_at: '2026-09-01T10:00:00Z',
}

function unitsRoutes(overrides: Partial<Record<string, StubRoute['respond']>> = {}) {
  const routes: StubRoute[] = [
    {
      method: 'GET',
      path: '/units',
      respond: (route) =>
        route.fulfill({ json: ok({ items: [kgUnit], total: 1, limit: 100, offset: 0 }) }),
    },
    { method: 'GET', path: '/units/:id', respond: (route) => route.fulfill({ json: ok(kgUnit) }) },
    {
      method: 'PUT',
      path: '/units/:id',
      respond: (route) =>
        route.fulfill({ json: ok({ ...kgUnit, ...route.request().postDataJSON() }) }),
    },
    {
      method: 'DELETE',
      path: '/units/:id',
      respond: (route) => route.fulfill({ json: ok(null) }),
    },
  ]

  return routes.map((route) => {
    const override = overrides[`${route.method} ${route.path}`]
    return override ? { ...route, respond: override } : route
  })
}

test('shows the total and paginates a master data list', async ({ page }) => {
  const offsets: string[] = []

  await mockApi(page, [
    {
      method: 'GET',
      path: '/units',
      respond: async (route) => {
        const offset = Number(new URL(route.request().url()).searchParams.get('offset') ?? 0)
        offsets.push(String(offset))
        const items = Array.from({ length: 100 }, (_, index) => ({
          ...kgUnit,
          id: offset + index + 1,
          code: `KG-${offset + index + 1}`,
        }))
        await route.fulfill({ json: ok({ items, total: 250, limit: 100, offset }) })
      },
    },
  ])

  await page.goto('/master-data/units')

  await expect(page.getByText('共 250 条 · 第 1 / 3 页')).toBeVisible()
  await page.locator('.n-pagination-item').filter({ hasText: /^2$/ }).click()

  await expect(page.getByText('共 250 条 · 第 2 / 3 页')).toBeVisible()
  expect(offsets).toEqual(['0', '100'])
})

test('shows the pagination bar even when the list has one page', async ({ page }) => {
  await mockApi(page, unitsRoutes())

  await page.goto('/master-data/units')

  await expect(page.getByText('共 1 条 · 第 1 / 1 页')).toBeVisible()
  await expect(page.locator('.n-pagination')).toBeVisible()
})

test('edits a unit with every field prefilled and submitted', async ({ page }) => {
  const putBodies: Array<Record<string, unknown>> = []

  await mockApi(
    page,
    unitsRoutes({
      'PUT /units/:id': async (route) => {
        putBodies.push(route.request().postDataJSON() as Record<string, unknown>)
        await route.fulfill({ json: ok(kgUnit) })
      },
    }),
  )

  await page.goto('/master-data/units')
  await expect(page.getByRole('cell', { name: 'KG', exact: true })).toBeVisible()

  await page.getByRole('button', { name: '编辑' }).click()

  const drawer = page.locator('.n-drawer')
  await expect(drawer).toBeVisible()
  await expect(drawer.getByText('编辑计量单位')).toBeVisible()

  // 预填：必须来自 GET /units/:id，而不是空表单
  await expect(fieldInput(page, '编码')).toHaveValue('KG')
  await expect(fieldInput(page, '名称')).toHaveValue('千克')
  await expect(fieldInput(page, '精度')).toHaveValue('3')

  await fieldInput(page, '名称').fill('千克（改）')
  await drawer.getByRole('button', { name: '保存' }).click()

  // PUT 是全量替换：漏发 precision 会被后端写成 0，所以每个字段都必须出现
  expect(putBodies).toHaveLength(1)
  expect(putBodies[0]).toEqual({
    code: 'KG',
    name: '千克（改）',
    status: 'active',
    symbol: 'kg',
    unit_type: 'weight',
    precision: 3,
  })
})

test('requires confirmation before deleting and shows the code with the name', async ({ page }) => {
  const deleted: string[] = []

  await mockApi(
    page,
    unitsRoutes({
      'DELETE /units/:id': async (route) => {
        deleted.push(new URL(route.request().url()).pathname)
        await route.fulfill({ json: ok(null) })
      },
    }),
  )

  await page.goto('/master-data/units')
  await expect(page.getByRole('cell', { name: 'KG', exact: true })).toBeVisible()

  await page.getByRole('button', { name: '删除' }).click()

  const dialog = page.locator('.n-dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('KG')
  await expect(dialog).toContainText('千克')

  // 只打开确认框不应发出请求
  expect(deleted).toHaveLength(0)

  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(dialog).toBeHidden()
  expect(deleted).toHaveLength(0)

  await page.getByRole('button', { name: '删除' }).click()
  await page.locator('.n-dialog').getByRole('button', { name: '确认删除' }).click()

  await expect.poll(() => deleted).toEqual(['/api/v1/units/1'])
})

test('shows a readable Chinese message for a delete conflict', async ({ page }) => {
  const warehouse = {
    id: 3,
    code: 'WH-01',
    name: '主仓',
    type: 'normal',
    status: 'active',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
  }

  await mockApi(page, [
    {
      method: 'GET',
      path: '/warehouses',
      respond: (route) =>
        route.fulfill({ json: ok({ items: [warehouse], total: 1, limit: 100, offset: 0 }) }),
    },
    {
      method: 'DELETE',
      path: '/warehouses/:id',
      respond: (route) =>
        route.fulfill({
          status: 409,
          json: fail(
            409,
            1009,
            'warehouse is referenced by inventory and cannot be deleted',
            'WAREHOUSE_REFERENCED_BY_INVENTORY',
          ),
        }),
    },
  ])

  await page.goto('/master-data/warehouses')
  await page.getByRole('button', { name: '删除' }).click()
  await page.locator('.n-dialog').getByRole('button', { name: '确认删除' }).click()

  await expect(page.locator('.n-message')).toContainText('已被库存引用，无法删除')
})

test('falls back to the backend message for an unmapped error code', async ({ page }) => {
  await mockApi(
    page,
    unitsRoutes({
      'DELETE /units/:id': (route) =>
        route.fulfill({
          status: 409,
          json: fail(409, 1009, 'some future conflict', 'SOME_FUTURE_CONFLICT'),
        }),
    }),
  )

  await page.goto('/master-data/units')
  await page.getByRole('button', { name: '删除' }).click()
  await page.locator('.n-dialog').getByRole('button', { name: '确认删除' }).click()

  // 未命中的码必须回退到后端原文，而不是显示空文案或「请求失败」
  await expect(page.locator('.n-message')).toContainText('some future conflict')
})

test('disables an active warehouse only after confirmation', async ({ page }) => {
  const warehouse = {
    id: 3,
    code: 'WH-01',
    name: '主仓',
    type: 'normal',
    status: 'active',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
  }
  const disabled: string[] = []

  await mockApi(page, [
    {
      method: 'GET',
      path: '/warehouses',
      respond: (route) =>
        route.fulfill({ json: ok({ items: [warehouse], total: 1, limit: 100, offset: 0 }) }),
    },
    {
      method: 'PUT',
      path: '/warehouses/:id/disable',
      respond: async (route) => {
        disabled.push(new URL(route.request().url()).pathname)
        await route.fulfill({ json: ok({ ...warehouse, status: 'inactive' }) })
      },
    },
  ])

  await page.goto('/master-data/warehouses')
  await expect(page.getByRole('cell', { name: 'WH-01', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '正常', exact: true })).toBeVisible()

  await page.getByRole('button', { name: '停用' }).click()
  await expect(page.locator('.n-dialog')).toContainText('WH-01')
  expect(disabled).toHaveLength(0)

  await page.locator('.n-dialog').getByRole('button', { name: '确认停用' }).click()

  await expect.poll(() => disabled).toEqual(['/api/v1/warehouses/3/disable'])
})

test('searches a master data list and resets filters', async ({ page }) => {
  const requests: URL[] = []

  await mockApi(
    page,
    unitsRoutes({
      'GET /units': async (route) => {
        requests.push(new URL(route.request().url()))
        await route.fulfill({ json: ok({ items: [kgUnit], total: 1, limit: 100, offset: 0 }) })
      },
    }),
  )

  await page.goto('/master-data/units')
  await expect(page.getByRole('cell', { name: 'KG', exact: true })).toBeVisible()

  const keyword = fieldInput(page, '关键字')
  await keyword.fill('KG-1')
  await keyword.press('Enter')

  await expect.poll(() => requests.at(-1)?.searchParams.get('q')).toBe('KG-1')
  expect(requests.at(-1)?.searchParams.get('offset')).toBe('0')

  await page.getByRole('button', { name: '重置' }).click()
  await expect.poll(() => requests.at(-1)?.searchParams.get('q')).toBeNull()
})

test('opens a readonly detail drawer when a master data row is clicked', async ({ page }) => {
  await mockApi(page, unitsRoutes())

  await page.goto('/master-data/units')
  await expect(page.getByRole('cell', { name: 'KG', exact: true })).toBeVisible()

  await page.getByRole('cell', { name: 'KG', exact: true }).click()

  const drawer = page.locator('.n-drawer')
  await expect(drawer).toBeVisible()
  await expect(drawer).toContainText('计量单位详情')
  await expect(drawer).toContainText('千克')
  await expect(drawer).toContainText('重量')
})
