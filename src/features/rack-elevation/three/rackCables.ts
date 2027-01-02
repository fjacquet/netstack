/**
 * Cables behind the racks, one entry per cable end that leaves a device: to another device of the
 * same rack, or up to the overhead tray. Quantities come from the BOM, never from the drawing.
 */
import type { NetworkBOM } from '@/domain/schemas/bom'
import type { FCNetworkBOM } from '@/domain/schemas/fc-bom'
import type { FabricBOM, HPCBOM } from '@/domain/schemas/hpc-bom'
import type { ThreeTierBOM } from '@/domain/schemas/three-tier-bom'
import type { RackDevice } from '../types'

export const CABLE_COLORS = {
  data: '#4f8cff',
  oob: '#2fbf82',
  vlt: '#b06bff',
  uplink: '#22c7e0',
  fc: '#ff9a3d',
  fabric: '#ff5d8f',
} as const
export type CableKind = keyof typeof CABLE_COLORS
export type Cable = { kind: CableKind; from: RackDevice; to: RackDevice | 'up' }

type Racks = { devices: RackDevice[] }[]

/** `total` cable ends shared out evenly over devices, all going up. */
const spreadUp = (kind: CableKind, total: number, over: RackDevice[]): Cable[] =>
  over.length === 0 ? [] : Array.from({ length: total }, (_, i) => ({ kind, from: over[i % over.length], to: 'up' }))

const role = (racks: Racks, ...roles: RackDevice['role'][]) =>
  racks.flatMap((r) => r.devices).filter((d) => roles.includes(d.role))

/** Server, management and leaf-pair cables inside each server rack. */
function serverRackCables(racks: Racks, leafRole: 'leaf' | 'access', frontend: number, backend: number): Cable[] {
  return racks.flatMap(({ devices }) => {
    const leafs = devices.filter((d) => d.role === leafRole)
    const servers = devices.filter((d) => d.role === 'server')
    const oob = devices.find((d) => d.role === 'oob')
    if (leafs.length < 2 || !oob) return []
    return [
      ...servers.flatMap((from, s) => [
        ...Array.from({ length: frontend }, (_, p): Cable => ({ kind: 'data', from, to: leafs[(s * frontend + p) % leafs.length] })),
        ...Array.from({ length: backend }, (): Cable => ({ kind: 'oob', from, to: oob })),
      ]),
      ...leafs.map((from): Cable => ({ kind: 'oob', from, to: oob })),
      ...Array.from({ length: 2 }, (): Cable => ({ kind: 'vlt', from: leafs[0], to: leafs[1] })),
    ]
  })
}

export const closCables = (bom: NetworkBOM, racks: Racks): Cable[] => [
  ...serverRackCables(racks, 'leaf', bom.input.portsPerServerFrontend, bom.input.portsPerServerBackend),
  ...spreadUp('uplink', bom.leafSpineCables, role(racks, 'leaf')),
  ...spreadUp('uplink', bom.borderLeafCables, role(racks, 'border')),
  ...spreadUp('uplink', bom.leafSpineCables + bom.borderLeafCables, role(racks, 'spine')),
]

export const threeTierCables = (bom: ThreeTierBOM, racks: Racks): Cable[] => [
  ...serverRackCables(racks, 'access', bom.input.portsPerServerFrontend, bom.input.portsPerServerBackend),
  ...spreadUp('uplink', bom.accessAggrCables, role(racks, 'access')),
  ...spreadUp('uplink', bom.borderLeafCables, role(racks, 'border')),
  ...spreadUp('uplink', bom.accessAggrCables + bom.aggrCoreCables, role(racks, 'aggregation')),
  ...spreadUp('uplink', bom.aggrCoreCables + bom.borderLeafCables, role(racks, 'core')),
]

/** Host links end on the FC switches when they share the rack; storage arrays are always elsewhere. */
export function fcCables(bom: FCNetworkBOM, racks: Racks): Cable[] {
  const servers = role(racks, 'server')
  const sameRack = racks.length > 0 && racks[0].devices.some((d) => d.role === 'fc-switch')
  const perServer = servers.length > 0 ? bom.hostPortsPerFabric / servers.length : 0
  return (['fc-switch', 'fc-switch-b'] as const).flatMap((fabric) => {
    const switches = role(racks, fabric)
    if (switches.length === 0) return []
    const hosts = servers.flatMap((from, s) =>
      Array.from({ length: perServer }, (_, p): Cable => ({ kind: 'fc', from, to: sameRack ? switches[(s * perServer + p) % switches.length] : 'up' })))
    const isl = sameRack
      ? Array.from({ length: bom.islPortsPerFabric }, (_, i): Cable => ({ kind: 'fc', from: switches[i % switches.length], to: switches[(i + 1) % switches.length] }))
      : spreadUp('fc', 2 * bom.islPortsPerFabric, switches)
    return [...hosts, ...isl, ...spreadUp('fc', bom.storagePortsPerFabric + (sameRack ? 0 : bom.hostPortsPerFabric), switches)]
  })
}

/** InfiniBand or Ethernet fabric links of this phase: node end, and both ends between switch tiers. */
export function hpcCables(bom: HPCBOM, racks: Racks): Cable[] {
  const ofFabric = (f: FabricBOM, r: RackDevice['role']) => role(racks, r).filter((d) => d.id.startsWith(`hpc-${f.fabric}-`))
  return [
    ...(bom.frontendBom ? closCables(bom.frontendBom, racks.filter((r) => r.devices.some((d) => d.role === 'oob'))) : []),
    ...[bom.compute, bom.storage].flatMap((f) => {
      if (!f) return []
      const links = (tier: string) => f.toOrder.cabling.find((t) => t.tier === tier)?.links ?? 0
      const aggregations = ofFabric(f, 'aggregation')
      const spines = ofFabric(f, 'spine')
      return [
        ...spreadUp('fabric', links('node-leaf'), role(racks, 'server')),
        ...spreadUp('fabric', links('node-leaf') + links('leaf-upper'), ofFabric(f, 'leaf')),
        ...spreadUp('fabric', links('leaf-upper') + links('aggregation-spine'), aggregations),
        ...spreadUp('fabric', aggregations.length > 0 ? links('aggregation-spine') : links('leaf-upper') + 2 * links('global'), spines),
      ]
    }),
  ]
}
