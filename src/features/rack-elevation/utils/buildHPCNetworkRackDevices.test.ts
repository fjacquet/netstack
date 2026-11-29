import { describe, expect, it } from 'vitest'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import type { FabricBOM, HPCBOM } from '@/domain/schemas/hpc-bom'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { buildHPCNetworkRackDevices } from './buildHPCNetworkRackDevices'

const usedU = (rack: { uHeight: number }[]) => rack.reduce((s, d) => s + d.uHeight, 0)

describe('buildHPCNetworkRackDevices', () => {
  it('packs default input (8 leafs + 16 spines) into one 42U rack', () => {
    const racks = buildHPCNetworkRackDevices(calculateHPCBOM(DEFAULT_HPC_INPUT), 42)
    expect(racks).toHaveLength(1)
    expect(racks[0]).toHaveLength(24)
    expect(usedU(racks[0])).toBe(24)
  })

  it('opens a second rack for 12 x 4U Q3400-RA (never splits a device)', () => {
    const base = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const compute: FabricBOM = {
      ...base.compute!,
      toOrder: { ...base.compute!.toOrder, leafs: 12, aggregations: 0, spines: 0, ufmAppliances: 0 },
    }
    const input = { ...base.input, compute: { ...base.input.compute, leafModel: 'Q3400-RA' as const } }
    const bom: HPCBOM = { ...base, input, compute, storage: null }
    const racks = buildHPCNetworkRackDevices(bom, 42)
    expect(racks.map((r) => r.length)).toEqual([10, 2])
    expect(racks.every((r) => usedU(r) <= 42)).toBe(true)
  })

  it('returns [] when nothing is to be ordered', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, quoteNodes: 0, deployedNodes: DEFAULT_HPC_INPUT.targetNodes })
    expect(buildHPCNetworkRackDevices(bom, 42)).toEqual([])
  })

  it('emits aggregations (spine model) and UFM devices for a 3-level fabric', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 3000, quoteNodes: 3000 })
    const devices = buildHPCNetworkRackDevices(bom, 1000).flat()
    const by = (role: string) => devices.filter((d) => d.role === role)
    expect(by('aggregation')).toHaveLength(bom.compute!.toOrder.aggregations)
    expect(by('aggregation')[0].model).toBe(bom.input.compute.spineModel)
    expect(by('ufm')).toHaveLength(bom.compute!.toOrder.ufmAppliances)
    expect(by('ufm').every((d) => d.uHeight === 1)).toBe(true)
  })

  it('forces UFM appliances with forceUfm', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, compute: { ...DEFAULT_HPC_INPUT.compute, forceUfm: true } })
    const ufm = buildHPCNetworkRackDevices(bom, 42).flat().filter((d) => d.role === 'ufm')
    expect(ufm).toHaveLength(bom.compute!.toOrder.ufmAppliances)
    expect(ufm.length).toBeGreaterThan(0)
  })

  it('places the storage fabric after the compute fabric', () => {
    const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, storage: DEFAULT_HPC_INPUT.compute })
    const ids = buildHPCNetworkRackDevices(bom, 1000).flat().map((d) => d.id)
    const last = (f: string) => ids.map((id) => id.startsWith(`hpc-${f}-`)).lastIndexOf(true)
    expect(ids.some((id) => id.startsWith('hpc-storage-'))).toBe(true)
    expect(last('compute')).toBeLessThan(ids.findIndex((id) => id.startsWith('hpc-storage-')))
  })

  it('packs mixed heights without overflowing or overlapping', () => {
    const base = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const input = { ...base.input, compute: { ...base.input.compute, leafModel: 'Q3400-RA' as const } }
    const compute: FabricBOM = { ...base.compute!, toOrder: { ...base.compute!.toOrder, leafs: 5, spines: 30 } }
    const racks = buildHPCNetworkRackDevices({ ...base, input, compute, storage: null }, 42)
    expect(racks.length).toBeGreaterThan(1)
    racks.forEach((r) => {
      expect(usedU(r)).toBeLessThanOrEqual(42)
      const slots = r.flatMap((d) => Array.from({ length: d.uHeight }, (_, i) => d.uSlot + i))
      expect(new Set(slots).size).toBe(slots.length)
    })
  })
})
