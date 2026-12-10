import { describe, expect, it } from 'vitest'

import {
  categoryToCreateInput,
  categoryToUpdateInput,
  emptyCategoryForm,
} from '@/features/master-data/categories/category'
import {
  materialToCreateInput,
  materialToUpdateInput,
  emptyMaterialForm,
} from '@/features/master-data/materials/material'
import { skuToCreateInput, skuToUpdateInput, emptySkuForm } from '@/features/master-data/skus/sku'
import { unitToCreateInput, emptyUnitForm } from '@/features/master-data/units/unit'
import {
  batchToCreateInput,
  batchToUpdateInput,
  emptyBatchForm,
} from '@/features/inventory/batches/batch'
import {
  warehouseToCreateInput,
  warehouseToUpdateInput,
  emptyWarehouseForm,
} from '@/features/master-data/warehouses/warehouse'

describe('主数据创建/更新入参转换', () => {
  it('创建时省略空的可选字段', () => {
    const category = categoryToCreateInput(emptyCategoryForm())
    expect(category).not.toHaveProperty('parent_id')
    expect(category).not.toHaveProperty('remark')

    const material = materialToCreateInput({
      ...emptyMaterialForm(),
      category_id: 1,
      base_unit_id: 2,
    })
    expect(material).not.toHaveProperty('remark')

    const sku = skuToCreateInput({
      ...emptySkuForm(1, 2),
      code: 'SKU-1',
      name: '钢板',
    })
    expect(sku).not.toHaveProperty('remark')

    const warehouse = warehouseToCreateInput(emptyWarehouseForm())
    expect(warehouse).not.toHaveProperty('location')
    expect(warehouse).not.toHaveProperty('remark')
  })

  it('更新时把空的可选字段显式写成 null', () => {
    expect(categoryToUpdateInput(emptyCategoryForm())).toMatchObject({
      parent_id: null,
      remark: null,
    })
    expect(
      materialToUpdateInput({
        ...emptyMaterialForm(),
        category_id: 1,
        base_unit_id: 2,
      }),
    ).toMatchObject({ remark: null })
    expect(skuToUpdateInput({ ...emptySkuForm(1, 2), code: 'SKU-1', name: '钢板' })).toMatchObject({
      remark: null,
    })
    expect(warehouseToUpdateInput(emptyWarehouseForm())).toMatchObject({
      location: null,
      contact_name: null,
      contact_phone: null,
      remark: null,
    })
  })

  it('批次新增不带默认状态，编辑保留状态', () => {
    const create = batchToCreateInput({ ...emptyBatchForm(), sku_id: 1, batch_no: 'B-1' })
    expect(create).not.toHaveProperty('status')

    const update = batchToUpdateInput({ ...emptyBatchForm(), status: 'inactive' })
    expect(update.status).toBe('inactive')
  })

  it('必填数字缺失时由转换器给出明确错误', () => {
    expect(() => unitToCreateInput(emptyUnitForm())).toThrow('精度不能为空')
    expect(() => materialToCreateInput({ ...emptyMaterialForm(), base_unit_id: 1 })).toThrow(
      '分类不能为空',
    )
  })
})
