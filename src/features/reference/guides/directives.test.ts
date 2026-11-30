import { describe, expect, it } from 'vitest'
import { CABLE_CATALOG } from '@/domain/catalog/cables'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { FC_OPTICS_CATALOG, FC_SWITCH_CATALOG } from '@/domain/catalog/brocade'
import { HPC_NIC_CATALOG, HPC_REACH_M, HPC_SWITCH_CATALOG } from '@/domain/catalog/hpc'
import { FC_FAN_IN_MAX } from '@/domain/engine/fc-sizing'
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults'
import { parseDirective, resolveToken, substituteTokens, whenLines } from './directives'
import { FAMILIES } from './families'
import { RAIL_PRESETS } from '@/domain/catalog/hpc-rail-presets'

describe('parseDirective', () => {
  it('parses a valid directive', () => {
    expect(parseDirective('models ethernet-leaf')).toEqual({ kind: 'models', family: 'ethernet-leaf' })
    expect(parseDirective('reach hpc')).toEqual({ kind: 'reach', family: 'hpc' })
  })
  it('throws on unknown kind, family or kind/family mismatch', () => {
    expect(() => parseDirective('foo x')).toThrow()
    expect(() => parseDirective('models nope')).toThrow()
    expect(() => parseDirective('models hpc')).toThrow()
    expect(() => parseDirective('reach ethernet-leaf')).toThrow()
    expect(() => parseDirective('specs constructor')).toThrow()
  })
})

describe('tokens', () => {
  it('resolves reach tokens from the catalogs', () => {
    expect(resolveToken('reach:DAC:25')).toBe(`${CABLE_CATALOG.DAC.maxDistanceBySpeed[25]} m`)
    expect(resolveToken('reach:fc:FC-32G-SW-SFP28')).toBe(`${FC_OPTICS_CATALOG['FC-32G-SW-SFP28'].maxDistanceM} m`)
    expect(resolveToken('reach:hpc:dac:200')).toBe(`${HPC_REACH_M[200].dac} m`)
    expect(resolveToken('reach:AOC:25')).toBe(`${CABLE_CATALOG.AOC.maxDistanceBySpeed[25]} m`)
  })
  it('formats distances from 1000 m as km', () => {
    expect(resolveToken('reach:fiber:25')).toBe('10 km')
  })
  it('resolves the default spine port count', () => {
    expect(resolveToken('eth:spinePorts')).toBe(String(SWITCH_CATALOG[DEFAULT_ETH_INPUT.spineModel].downlinkPorts))
  })
  it('resolves the FC fan-in limit from the engine', () => {
    expect(resolveToken('fc:fanInMax')).toBe(String(FC_FAN_IN_MAX))
    expect(() => resolveToken('fc:nope')).toThrow()
  })
  it('throws on unknown tokens', () => {
    expect(() => resolveToken('reach:nope')).toThrow()
    expect(() => resolveToken('reach:constructor:25')).toThrow()
    expect(() => resolveToken('reach:fc:constructor')).toThrow()
    expect(() => resolveToken('reach:DAC:7')).toThrow()
    expect(() => substituteTokens('x {{reach:nope:1}}')).toThrow()
  })
  it('substitutes inside text', () => {
    expect(substituteTokens('up to {{reach:DAC:100}}')).toBe('up to 5 m')
  })
})

describe('whenLines', () => {
  it('reads the list right after the block and stops at the first other line', () => {
    const md = '```netstack\nmodels x\n```\n\n- **A-1**: first\n- **B 2**: second\n\nText\n- **C**: no\n'
    const after = md.indexOf('```\n', 4) + 4
    expect(whenLines(md, after)).toEqual({ 'A-1': 'first', 'B 2': 'second' })
  })
})

describe('families', () => {
  it('models ethernet-leaf figures equal the catalog', () => {
    const e = FAMILIES['ethernet-leaf'].entries()
    const s = SWITCH_CATALOG['S5248F-ON']
    expect(e.find((x) => x.id === 'S5248F-ON')?.figures[0].value).toBe(`${s.downlinkPorts}×${s.downlinkSpeedGbE}G`)
    expect(e.map((x) => x.id).sort()).toEqual(Object.values(SWITCH_CATALOG).filter((m) => m.role === 'leaf').map((m) => m.modelId).sort())
  })
  it('every catalog switch and NIC is in at least one non-reach family', () => {
    const ids = new Set(Object.values(FAMILIES).filter((f) => f.kind !== 'reach').flatMap((f) => f.entries().map((x) => x.id)))
    for (const id of [...Object.keys(SWITCH_CATALOG), ...Object.keys(FC_SWITCH_CATALOG), ...Object.keys(HPC_SWITCH_CATALOG), ...Object.keys(HPC_NIC_CATALOG)]) {
      expect(ids.has(id), id).toBe(true)
    }
  })
  it('hpc-rail-presets rows equal the presets source', () => {
    const rows = FAMILIES['hpc-rail-presets'].entries()
    expect(rows.map((r) => r.id)).toEqual(Object.values(RAIL_PRESETS).map((p) => p.label))
    for (const [r, p] of rows.map((r, i) => [r, Object.values(RAIL_PRESETS)[i]] as const)) {
      expect(r.figures[0].value).toBe(`${p.fields.linkSpeedGbps}G`)
      expect(r.figures[1].value).toBe(String(p.fields.planes))
      expect(r.figures[2].value).toContain(p.fields.leafModel)
      expect(r.more?.map((m) => m.value)).toEqual([String(p.fields.nicsPerNode), p.fields.nodeLeafMedium])
    }
  })
  it('keeps 2-4 key figures per model entry', () => {
    for (const f of Object.values(FAMILIES).filter((f) => f.kind === 'models')) {
      for (const e of f.entries()) expect(e.figures.length, e.id).toBeGreaterThanOrEqual(2)
      for (const e of f.entries()) expect(e.figures.length, e.id).toBeLessThanOrEqual(4)
    }
  })
})
