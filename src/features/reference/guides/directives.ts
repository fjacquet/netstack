import { CABLE_CATALOG } from '@/domain/catalog/cables'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { FC_OPTICS_CATALOG } from '@/domain/catalog/brocade'
import { HPC_REACH_M } from '@/domain/catalog/hpc'
import { FC_FAN_IN_MAX } from '@/domain/engine/fc-sizing'
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults'
import { FAMILIES, fmtDistance, type FamilyKind } from './families'

/*
 * Guide Markdown grammar
 *
 * Directive: a fenced block with info string `netstack` holding one line `<kind> <family>`.
 *   kind: models | specs | reach (a `models` family also works as `specs`).
 *
 * Inline token: {{reach:...}}, replaced by the catalog value with its unit (m, or km from 1000 m):
 *   {{reach:<DAC|AOC|fiber>:<speedGbE>}}   Ethernet cable reach in m (DAC uses maxDistanceBySpeed)
 *   {{reach:fc:<opticsId>}}                FC optic reach in m, e.g. FC-64G-SW-SFP+
 *   {{reach:hpc:<medium>:<laneGbps>}}      HPC reach in m, medium: dac | active-copper | aoc | optics
 *
 *   {{eth:spinePorts}}                    Downlink ports of the default spine model (leafs one spine can serve)
 *   {{fc:fanInMax}}                       FC host-to-storage fan-in ceiling
 *
 * "When" lines: `- **<modelId>**: <text>` right after a `models` block.
 */

export type Directive = { kind: FamilyKind; family: string }

const KINDS: readonly string[] = ['models', 'specs', 'reach']

export function parseDirective(src: string): Directive {
  const [kind, family, ...rest] = src.trim().split(/\s+/)
  const f = Object.hasOwn(FAMILIES, family) ? FAMILIES[family] : undefined
  if (rest.length || !KINDS.includes(kind) || !f) throw new Error(`Invalid netstack directive: "${src.trim()}"`)
  const ok = kind === 'specs' ? f.kind !== 'reach' : f.kind === kind
  if (!ok) throw new Error(`Family "${family}" cannot be used with kind "${kind}"`)
  return { kind: kind as FamilyKind, family }
}

export function resolveToken(token: string): string {
  const [source, a, b, c] = token.split(':')
  let v: number | undefined
  if (source === 'fc' && a === 'fanInMax') v = FC_FAN_IN_MAX
  if (source === 'eth' && a === 'spinePorts') v = SWITCH_CATALOG[DEFAULT_ETH_INPUT.spineModel].downlinkPorts
  if (source === 'reach') {
    if (a === 'fc') {
      if (Object.hasOwn(FC_OPTICS_CATALOG, b)) v = (FC_OPTICS_CATALOG as Record<string, { maxDistanceM: number }>)[b].maxDistanceM
    } else if (a === 'hpc') {
      const lanes = HPC_REACH_M as Record<string, Record<string, number>>
      if (Object.hasOwn(lanes, c) && Object.hasOwn(lanes[c], b)) v = lanes[c][b]
    } else if (Object.hasOwn(CABLE_CATALOG, a)) {
      const cable = CABLE_CATALOG[a as keyof typeof CABLE_CATALOG]
      if ((cable.speedGbE as readonly number[]).includes(Number(b))) {
        v = ('maxDistanceBySpeed' in cable ? (cable.maxDistanceBySpeed as Record<number, number>)[Number(b)] : undefined) ?? cable.maxDistanceM
      }
    }
  }
  if (v === undefined) throw new Error(`Unknown guide token: {{${token}}}`)
  return source === 'reach' ? fmtDistance(v) : String(v)
}

export const substituteTokens = (md: string): string => md.replace(/\{\{([^}]+)\}\}/g, (_, t: string) => resolveToken(t.trim()))

/** Reads the `- **<modelId>**: <text>` list that starts right after `afterIndex`. */
export function whenLines(md: string, afterIndex: number): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of md.slice(afterIndex).replace(/^\s+/, '').split('\n')) {
    const m = /^- \*\*(.+?)\*\*:\s*(.+)$/.exec(line)
    if (!m) break
    out[m[1]] = m[2].trim()
  }
  return out
}
