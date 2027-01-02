import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { CABLE_CATALOG } from '@/domain/catalog/cables'
import { FC_OPTICS_CATALOG, FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import { HPC_NIC_CATALOG, HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import { coresToOrder, spinesToOrder } from '@/domain/engine/to-order'
import type { NetworkBOM } from '@/domain/schemas/bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'
import type { ConvergedBOM } from '@/domain/schemas/converged-bom'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'

/** One line of the PDF Sources appendix. `sourceUrl` is null when the catalog entry has none (JSON override). */
export type SourceRow = { model: string; vendor: string; role: string; verified: boolean; sourceUrl: string | null }

const HPC_VENDORS = { nvidia: 'NVIDIA', dell: 'Dell', broadcom: 'Broadcom' } as const

interface Sourced { sourceUrl: string; verified: boolean }

function row(model: string, vendor: string, role: string, spec: Sourced): SourceRow {
  return { model, vendor, role, verified: spec.verified && spec.sourceUrl !== '', sourceUrl: spec.sourceUrl || null }
}

/** One row per model: the same model in two roles gives "Leaf, Spine". */
function mergeRoles(rows: SourceRow[]): SourceRow[] {
  const byModel = new Map<string, SourceRow>()
  for (const r of rows) {
    const seen = byModel.get(r.model)
    if (!seen) byModel.set(r.model, { ...r })
    else if (!seen.role.split(', ').includes(r.role)) seen.role += `, ${r.role}`
  }
  return [...byModel.values()]
}

type EthModel = keyof typeof SWITCH_CATALOG

function dell(model: EthModel, role: string, count: number): SourceRow[] {
  return count > 0 ? [row(model, 'Dell', role, SWITCH_CATALOG[model])] : []
}

function cableRow(type: keyof typeof CABLE_CATALOG): SourceRow {
  const label = type === 'fiber' ? 'Fiber' : type
  return row(`${label} (generic)`, '—', 'Cable', CABLE_CATALOG[type])
}

function borderRows(model: EthModel | 'none', count: number): SourceRow[] {
  return model === 'none' ? [] : dell(model, 'Border leaf', count)
}

export function ethernetSwitchRows(bom: NetworkBOM): SourceRow[] {
  const i = bom.input
  return mergeRoles([
    ...dell(i.leafModel, 'Leaf', bom.leafSwitches),
    ...dell(i.spineModel, 'Spine', spinesToOrder(bom)),
    ...dell('S3248T-ON', 'OOB', bom.oobSwitches),
    ...borderRows(i.borderLeafModel, bom.borderLeafSwitches),
  ])
}

export function ethernetSourceRows(bom: NetworkBOM): SourceRow[] {
  return [...ethernetSwitchRows(bom), cableRow(bom.input.cableType)]
}

export function threeTierSourceRows(bom: ThreeTierBOM): SourceRow[] {
  const i = bom.input
  return [
    ...mergeRoles([
      ...dell(i.accessModel, 'Access', bom.accessSwitches),
      ...dell(i.aggregationModel, 'Aggregation', bom.aggregationSwitches),
      ...dell(i.coreModel, 'Core', coresToOrder(bom)),
      ...dell('S3248T-ON', 'OOB', bom.oobSwitches),
      ...borderRows(i.borderLeafModel, bom.borderLeafSwitches),
    ]),
    cableRow(i.cableType),
  ]
}

export function fcSourceRows(bom: FCNetworkBOM): SourceRow[] {
  const model = bom.input.fcSwitchModel
  const sw = FC_SWITCH_CATALOG[model]
  const rows = [row(model, 'Broadcom (Brocade)', 'FC switch', sw)]
  if (bom.fcOpticsCount > 0) {
    const [id, optic] =
      Object.entries(FC_OPTICS_CATALOG).find(([, o]) => o.speedGbps === sw.speedGbps) ?? []
    if (id && optic) rows.push(row(id, 'Broadcom (Brocade)', 'FC optic', optic))
  }
  return rows
}

export function convergedSourceRows(bom: ConvergedBOM): SourceRow[] {
  return [
    ...(bom.ethernetBom ? ethernetSourceRows(bom.ethernetBom) : []),
    ...(bom.threeTierBom ? threeTierSourceRows(bom.threeTierBom) : []),
    ...(bom.fcBom ? fcSourceRows(bom.fcBom) : []),
  ]
}

export function hpcSourceRows(bom: HPCBOM): SourceRow[] {
  const fabrics = [bom.compute, bom.storage].flatMap((f) => (f ? [f] : []))
  const switches = mergeRoles(
    fabrics.flatMap((f) => {
      const tag = f.fabric === 'compute' ? 'Compute' : 'Storage'
      return [f.leafModel, f.spineModel].map((m, n) => {
        const s = HPC_SWITCH_CATALOG[m]
        return row(m, HPC_VENDORS[s.vendor], `${tag} ${n === 0 ? 'leaf' : 'spine'}`, s)
      })
    }),
  )
  const nics = mergeRoles(
    [bom.input.compute, bom.input.storage].flatMap((f) => {
      if (!f) return []
      const n = HPC_NIC_CATALOG[f.nicModel]
      return [row(f.nicModel, HPC_VENDORS[n.vendor], 'NIC', n)]
    }),
  )
  // A Dell model used both in a fabric and in the frontend gets one row with both roles
  return mergeRoles([...switches, ...nics, ...(bom.frontendBom ? ethernetSwitchRows(bom.frontendBom) : [])])
}
