import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import type { NetworkBOM } from '@/domain/schemas/bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'

// Display-only aggregates over figures the BOM already exposes; max power is qty x catalog maxPowerW.
type Model = keyof typeof SWITCH_CATALOG
const watts = (model: string, qty: number) => (model in SWITCH_CATALOG ? SWITCH_CATALOG[model as Model].maxPowerW * qty : 0)

export function closTotals(bom: NetworkBOM) {
  return {
    cables: bom.leafSpineCables + bom.serverLeafCables + bom.serverOobCables + bom.vltCables,
    powerW:
      watts(bom.input.leafModel, bom.leafSwitches) +
      watts('S5232F-ON', bom.spineSwitches) +
      watts('S3248T-ON', bom.oobSwitches) +
      watts(bom.input.borderLeafModel, bom.borderLeafSwitches),
  }
}

export function threeTierTotals(bom: ThreeTierBOM) {
  return {
    cables: bom.serverAccessCables + bom.accessAggrCables + bom.aggrCoreCables + bom.serverOobCables + bom.vltCables,
    powerW:
      watts(bom.input.accessModel, bom.accessSwitches) +
      watts(bom.input.aggregationModel, bom.aggregationSwitches) +
      watts(bom.input.coreModel, bom.coreSwitches) +
      watts('S3248T-ON', bom.oobSwitches) +
      watts(bom.input.borderLeafModel, bom.borderLeafSwitches),
  }
}
