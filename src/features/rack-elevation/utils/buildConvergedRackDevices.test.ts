import { describe, it, expect } from 'vitest'
import { calculateConvergedBOM } from '@/domain/engine/converged-sizing'
import { DEFAULT_CONVERGED_INPUT } from '@/domain/schemas/defaults'
import type { ConvergedSizingInput } from '@/domain/schemas/converged-input'
import { buildConvergedNetworkRacks, buildConvergedServerRack } from './buildConvergedRackDevices'

const racks = (n: number, serverCount = 16) => Array.from({ length: n }, () => ({ serverCount }))
const bomFor = (input: Partial<ConvergedSizingInput>) =>
  calculateConvergedBOM({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2, ...input })
const isFc = (d: { role: string }) => d.role.startsWith('fc-switch')

describe('converged racks', () => {
  it('one server rack: FC switches sit in it, not in a network rack', () => {
    const bom = bomFor({ racks: racks(1), fcSwitchModel: 'G720' })
    expect(buildConvergedServerRack(bom, 0).filter(isFc)).toHaveLength(2)
    expect(buildConvergedNetworkRacks(bom).flat().filter(isFc)).toHaveLength(0)
    expect(buildConvergedNetworkRacks(bom)).toHaveLength(bom.networkRacks)
  })

  it('several server racks: FC switches follow the spines in shared network racks', () => {
    const bom = bomFor({ racks: racks(3), rackSize: '24U', fcSwitchModel: 'X7-8' })
    expect(bom.networkRacks).toBe(2)
    const drawn = buildConvergedNetworkRacks(bom)
    expect(drawn.map((r) => r.map((d) => d.role))).toEqual([['spine', 'spine', 'fc-switch'], ['fc-switch-b']])
    expect(buildConvergedServerRack(bom, 0).some(isFc)).toBe(false)
  })

  it('counts racks by packing, not by total height', () => {
    const bom = bomFor({ racks: racks(8, 40), hbaPortsPerServer: 4, storageTargetPorts: 64, fcSwitchModel: 'X8-4' })
    expect(buildConvergedNetworkRacks(bom)).toHaveLength(bom.networkRacks)
  })

  it('three-tier: FC switches come after the core', () => {
    const bom = bomFor({ topology: 'three-tier' })
    expect(buildConvergedNetworkRacks(bom).flat().map((d) => d.role)).toEqual([
      'aggregation', 'aggregation', 'core', 'core', 'fc-switch', 'fc-switch-b',
    ])
  })

  it('2U leafs count in the single-rack capacity check', () => {
    const bom = bomFor({ racks: racks(1, 36), leafModel: 'S5296F-ON', fcSwitchModel: 'G720' })
    expect(bom.violations).toContainEqual({ code: 'RACK_CAPACITY_EXCEEDED', rackNumber: 1, usedU: 43, totalU: 42 })
  })

  it('an overfull single rack still shows its leafs and OOB', () => {
    const bom = bomFor({ racks: racks(1, 0), rackSize: '24U', fcSwitchModel: 'X7-8' })
    expect(bom.violations.some((v) => v.code === 'RACK_CAPACITY_EXCEEDED')).toBe(true)
    expect(Math.min(...buildConvergedServerRack(bom, 0).map((d) => d.uSlot))).toBe(1)
  })
})
