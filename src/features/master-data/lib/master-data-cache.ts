import { clearReferenceOptions } from '@/features/master-data/lib/reference-cache'
import { clearUnitCatalog } from '@/features/master-data/lib/unit-catalog'

/** 主数据写操作后作废引用候选与单位目录，避免下拉继续展示旧记录 */
export function clearMasterDataCaches(): void {
  clearReferenceOptions()
  clearUnitCatalog()
}
