import { describe, expect, it } from 'vitest'
import { applyRailPreset, type RailPresetId } from '@/domain/catalog/hpc-rail-presets'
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
    const bom: HPCBOM = { ...base, compute: { ...compute, leafModel: 'Q3400-RA' }, storage: null }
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
    const compute: FabricBOM = {
      ...base.compute!,
      leafModel: 'Q3400-RA',
      toOrder: { ...base.compute!.toOrder, leafs: 5, spines: 30 },
    }
    const racks = buildHPCNetworkRackDevices({ ...base, compute, storage: null }, 42)
    expect(racks.length).toBeGreaterThan(1)
    racks.forEach((r) => {
      expect(usedU(r)).toBeLessThanOrEqual(42)
      const slots = r.flatMap((d) => Array.from({ length: d.uHeight }, (_, i) => d.uSlot + i))
      expect(new Set(slots).size).toBe(slots.length)
    })
  })

  it('groups devices per plane with p{n} ids and starts a new rack per plane', () => {
    const base = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const compute: FabricBOM = {
      ...base.compute!,
      planes: 2,
      toOrder: { ...base.compute!.toOrder, leafs: 4, aggregations: 0, spines: 2, ufmAppliances: 0 },
    }
    const racks = buildHPCNetworkRackDevices({ ...base, compute, storage: null }, 42)
    expect(racks).toHaveLength(2)
    expect(racks[0].map((d) => d.id)).toEqual([
      'hpc-compute-p1-leaf-1',
      'hpc-compute-p1-leaf-2',
      'hpc-compute-p1-spine-1',
    ])
    expect(racks[0][0].label).toBe('compute plane 1 Leaf 1')
    expect(racks[1][0].id).toBe('hpc-compute-p2-leaf-1')
    expect(racks[1]).toHaveLength(3)
  })

  it('keeps compute racks first when compute is multi-plane and storage single-plane', () => {
    const base = calculateHPCBOM(DEFAULT_HPC_INPUT)
    const toOrder = { ...base.compute!.toOrder, leafs: 4, aggregations: 0, spines: 2, ufmAppliances: 0 }
    const compute: FabricBOM = { ...base.compute!, planes: 2, toOrder }
    const storage: FabricBOM = { ...base.compute!, fabric: 'storage', planes: 1, toOrder }
    const racks = buildHPCNetworkRackDevices({ ...base, compute, storage }, 42)
    expect(racks.map((r) => r[0].id)).toEqual([
      'hpc-compute-p1-leaf-1',
      'hpc-compute-p2-leaf-1',
      'hpc-storage-leaf-1',
    ])
  })

  it('emits UFM per plane', () => {
    const base = calculateHPCBOM({
      ...DEFAULT_HPC_INPUT,
      compute: { ...DEFAULT_HPC_INPUT.compute, nicModel: 'CX8-C8180', planes: 2, nodeLeafMedium: 'optics', forceUfm: true },
    })
    expect(base.compute!.toOrder.ufmAppliances).toBe(4)
    const ids = buildHPCNetworkRackDevices(base, 42).flat().filter((d) => d.role === 'ufm').map((d) => d.id)
    expect(ids).toHaveLength(4)
    expect(ids).toContain('hpc-compute-p1-ufm-1')
    expect(ids).toContain('hpc-compute-p2-ufm-1')
  })
})

describe('buildHPCNetworkRackDevices rail-optimized', () => {
  const build = (preset: RailPresetId, nodes: number) =>
    buildHPCNetworkRackDevices(
      calculateHPCBOM({
        ...DEFAULT_HPC_INPUT,
        targetNodes: nodes,
        quoteNodes: nodes,
        compute: applyRailPreset(DEFAULT_HPC_INPUT.compute, preset),
      }),
      42,
    )

  it('puts each SU group in its own rack, spines after', () => {
    const racks = build('dgx-h100', 64)
    expect(racks[0].map((d) => d.id)).toEqual(Array.from({ length: 8 }, (_, i) => `hpc-compute-su1-r${i + 1}`))
    expect(racks[0][0].label).toBe('compute SU 1 R1')
    expect(racks[1][0].id).toBe('hpc-compute-su2-r1')
    expect(racks[2].every((d) => d.role === 'spine')).toBe(true)
  })

  it('racks each pod spine group, then the core groups (3 levels)', () => {
    const racks = build('dgx-h100', 512)
    const ids = racks.map((r) => r.map((d) => d.id))
    const pod1 = ids.findIndex((r) => r[0] === 'hpc-compute-pod1-s1')
    expect(pod1).toBeGreaterThan(0)
    expect(ids[pod1]).toHaveLength(32)
    expect(ids[pod1 + 3][0]).toBe('hpc-compute-pod4-s1')
    expect(racks[pod1].every((d) => d.role === 'aggregation')).toBe(true)
    expect(racks[pod1][0].label).toBe('compute Pod 1 S1')
    expect(ids[pod1 + 4][0]).toBe('hpc-compute-core-g1-1')
    expect(racks[pod1 + 4][0].label).toBe('compute Core G1.1')
    expect(ids[pod1 + 4][1]).toBe('hpc-compute-core-g1-2')
    expect(racks.flat().filter((d) => d.id.includes('-core-'))).toHaveLength(64)
  })

  it('labels NVL72 groups per plane (SU 1–2, SU 3)', () => {
    const racks = build('nvl72-gb300-spx', 54)
    const ids = racks.flat().map((d) => d.id)
    expect(ids).toContain('hpc-compute-p1-su1-r1')
    expect(ids).toContain('hpc-compute-p2-su2-r1')
    expect(racks.flat().find((d) => d.id === 'hpc-compute-p1-su1-r1')!.label).toBe('compute plane 1 SU 1–2 R1')
    expect(racks.flat().find((d) => d.id === 'hpc-compute-p1-su2-r1')!.label).toBe('compute plane 1 SU 3 R1')
  })

  it('labels GB300 leafs per part when a rail has several leafs (m = 2)', () => {
    const labels = build('dgx-gb300', 144).flat().filter((d) => d.role === 'leaf').map((d) => d.label)
    expect(labels).toHaveLength(8)
    expect(labels).toContain('compute SU 1 R1.1')
    expect(labels).toContain('compute SU 1 R1.2')
    expect(new Set(labels).size).toBe(8)
  })
})

describe('buildHPCNetworkRackDevices Dragonfly+', () => {
  const bom = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 4096, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } })
  it('groups to-order devices per group', () => {
    const devices = buildHPCNetworkRackDevices(bom, 42).flat()
    const byId = new Map(devices.map((d) => [d.id, d]))
    expect(byId.get('hpc-compute-g1-l1')!.label).toBe('compute Group 1 L1')
    expect(byId.get('hpc-compute-g4-s32')!.label).toBe('compute Group 4 S32')
    expect(devices.filter((d) => d.role === 'leaf')).toHaveLength(128)
    expect(devices.filter((d) => d.role === 'spine')).toHaveLength(128)
  })
  it('numbers after existing devices', () => {
    const base = calculateHPCBOM({ ...DEFAULT_HPC_INPUT, targetNodes: 4096, quoteNodes: 1024, compute: { ...DEFAULT_HPC_INPUT.compute, dragonfly: {} } })
    const ids = buildHPCNetworkRackDevices({ ...base, compute: { ...base.compute!, existing: { ...base.compute!.existing, leafs: 32 } } }, 42).flat().map((d) => d.id)
    expect(ids).not.toContain('hpc-compute-g1-l1')
  })
})
