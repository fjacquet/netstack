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
})
