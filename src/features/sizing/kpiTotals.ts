import type { NetworkBOM } from '@/domain/schemas/bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'

// Plain sums of the BOM cable fields.
export const closCables = (b: NetworkBOM) => b.leafSpineCables + b.serverLeafCables + b.serverOobCables + b.vltCables + b.borderLeafCables
export const threeTierCables = (b: ThreeTierBOM) =>
  b.serverAccessCables + b.accessAggrCables + b.aggrCoreCables + b.serverOobCables + b.vltCables + b.borderLeafCables
