import type { NetworkBOM } from '@/domain/schemas/bom'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { spinePortsUsed } from '@/domain/engine/ports-used'
import { packRacks, switchU } from '@/domain/engine/rack-packing'
import type { RackDevice } from '../types'

type RawDevice = Omit<RackDevice, 'uSlot'>

/**
 * Place a server rack: the switch group first (ToR/MoR/BoR), if it has one, then servers upward from U1,
 * each in the first run of free slots tall enough to hold it.
 */
export function layoutServerRack(
  switches: RawDevice[],
  rackIndex: number,
  serverCount: number,
  serverU: number,
  positioning: 'ToR' | 'MoR' | 'BoR',
  rackSizeU: number,
): RackDevice[] {
  const placed = positionDeviceGroup(switches, positioning, rackSizeU, serverU)
  const groupStart = placed[0]?.uSlot ?? Infinity
  const groupEnd = groupStart + placed.reduce((sum, d) => sum + d.uHeight, 0)

  let uSlot = 1
  const servers = Array.from({ length: serverCount }, (_, s): RackDevice => {
    if (uSlot < groupEnd && uSlot + serverU > groupStart) uSlot = groupEnd
    const server: RackDevice = {
      id: `rack-${rackIndex}-server-${s}`,
      model: '',
      role: 'server',
      label: `Server ${s + 1}`,
      uSlot,
      uHeight: serverU,
      usedPorts: 0,
      totalPorts: 0,
    }
    uSlot += serverU
    return server
  })
  return [...placed, ...servers]
}

/**
 * Build the list of rack devices for a given rack index from a NetworkBOM.
 *
 * Switch positioning is rack-level: OOB and leaves are grouped together within
 * each server rack. The group position depends on ToR/MoR/BoR selection.
 *
 * U-slot convention (matches RackFrame): U1 = physical bottom, U(rackSize) = physical top.
 * The visual renders U(rackSize) at the top of the screen and U1 at the bottom.
 *
 * The group is OOB, Leaf B, Leaf A from bottom to top, at the top, middle or bottom of the rack.
 *
 * @param bom - The computed NetworkBOM containing input parameters and counts
 * @param rackIndex - Zero-based rack index (used for device IDs and per-rack server count)
 * @returns Ordered array of RackDevice objects for this rack
 */
export function buildRackDevices(bom: NetworkBOM, rackIndex: number): RackDevice[] {
  const positioning = bom.input.switchPositioning

  const rackConfig = bom.input.racks[rackIndex]
  const serverCount = rackConfig?.serverCount ?? 0
  const uHeight = parseInt(bom.input.serverUHeight, 10)
  const rackSizeU = parseInt(bom.input.rackSize, 10)

  return layoutServerRack(serverRackSwitches(bom, rackIndex), rackIndex, serverCount, uHeight, positioning, rackSizeU)
}

/** OOB, Leaf B and Leaf A of a server rack, bottom to top. */
export function serverRackSwitches(bom: NetworkBOM, rackIndex: number): RawDevice[] {
  const { leafModel, switchPositioning: positioning } = bom.input
  const leafSpec = SWITCH_CATALOG[leafModel]
  const oobSpec = SWITCH_CATALOG['S3248T-ON']
  const serverCount = bom.input.racks[rackIndex]?.serverCount ?? 0
  return [
    {
      id: `rack-${rackIndex}-oob-0`,
      model: 'S3248T-ON',
      role: 'oob',
      label: 'OOB Management',
      uHeight: 1,
      usedPorts: serverCount * bom.input.portsPerServerBackend + 2,
      totalPorts: oobSpec.downlinkPorts,
    },
    {
      id: `rack-${rackIndex}-leaf-1`,
      model: leafModel,
      role: 'leaf',
      label: `Leaf B (${positioning})`,
      uHeight: switchU(leafModel),
      usedPorts: serverCount,
      totalPorts: leafSpec.downlinkPorts,
    },
    {
      id: `rack-${rackIndex}-leaf-0`,
      model: leafModel,
      role: 'leaf',
      label: `Leaf A (${positioning})`,
      uHeight: switchU(leafModel),
      usedPorts: serverCount,
      totalPorts: leafSpec.downlinkPorts,
    },
  ]
}

/** Pack devices into network racks and position each rack's group. */
export const layoutNetworkRacks = (
  devices: RawDevice[],
  positioning: 'ToR' | 'MoR' | 'BoR',
  rackSizeU: number,
): RackDevice[][] => packRacks(devices, rackSizeU).map((rack) => positionDeviceGroup(rack, positioning, rackSizeU))

/** Network racks of a leaf-spine design, one entry per rack. */
export const buildNetworkRackDevices = (bom: NetworkBOM): RackDevice[][] =>
  layoutNetworkRacks(networkSwitches(bom), bom.input.switchPositioning, parseInt(bom.input.rackSize, 10))

/** Spines then border leafs: the packing order the engine counts with. */
export function networkSwitches(bom: NetworkBOM): RawDevice[] {
  const spineSpec = SWITCH_CATALOG[bom.input.spineModel]
  const rawDevices: RawDevice[] = []

  for (let i = 0; i < bom.spineSwitches; i++) {
    rawDevices.push({
      id: `net-spine-${i}`,
      model: bom.input.spineModel,
      role: 'spine',
      label: `Spine ${i + 1}${bom.input.existingSpinesDeployed ? ' (existing)' : ''}`,
      uHeight: switchU(bom.input.spineModel),
      usedPorts: spinePortsUsed(bom),
      totalPorts: spineSpec.downlinkPorts,
    })
  }

  if (bom.borderLeafSwitches > 0 && bom.input.borderLeafModel !== 'none') {
    const borderSpec = SWITCH_CATALOG[bom.input.borderLeafModel]
    for (let i = 0; i < bom.borderLeafSwitches; i++) {
      rawDevices.push({
        id: `net-border-${i}`,
        model: bom.input.borderLeafModel,
        role: 'border',
        label: `Border Leaf ${i + 1}`,
        uHeight: switchU(bom.input.borderLeafModel),
        usedPorts: 0,
        totalPorts: borderSpec.downlinkPorts,
      })
    }
  }

  return rawDevices
}

/**
 * Position a group of devices within a rack according to ToR/MoR/BoR.
 * Mid-rack, the space below is a whole number of `serverU` units, so servers fill it without waste.
 * A group taller than the rack starts at U1, so its first devices stay visible.
 */
export function positionDeviceGroup(
  rawDevices: RawDevice[],
  positioning: 'ToR' | 'MoR' | 'BoR',
  rackSizeU: number,
  serverU = 1,
): RackDevice[] {
  const totalU = rawDevices.reduce((sum, d) => sum + d.uHeight, 0)

  let startSlot: number
  if (positioning === 'ToR') {
    // Group at top: last device ends at U(rackSizeU)
    startSlot = Math.max(1, rackSizeU - totalU + 1)
  } else if (positioning === 'MoR') {
    // Group centered at mid-rack
    const below = Math.max(0, Math.floor((rackSizeU - totalU) / 2))
    startSlot = Math.floor(below / serverU) * serverU + 1
  } else {
    // BoR: start from U1
    startSlot = 1
  }

  let uSlot = startSlot
  return rawDevices.map((d) => {
    const device: RackDevice = { ...d, uSlot }
    uSlot += d.uHeight
    return device
  })
}
