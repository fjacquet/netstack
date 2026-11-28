import type { ConvergedBOM } from '@/domain/schemas/converged-bom'

export type ConvergedOnlyViolation = Extract<
  ConvergedBOM['violations'][number],
  { code: 'RACK_CAPACITY_EXCEEDED' }
>

/** Rack-capacity violations in the converged BOM; they supersede a child entry for the same rack. */
export function convergedOnlyViolations(bom: ConvergedBOM): ConvergedOnlyViolation[] {
  return bom.violations.filter(
    (v): v is ConvergedOnlyViolation => v.code === 'RACK_CAPACITY_EXCEEDED',
  )
}

/** Child violations minus rack entries superseded by a converged entry (same rackNumber). */
export function withoutSuperseded<T extends { code: string }>(vs: readonly T[], bom: ConvergedBOM): T[] {
  const racks = new Set(convergedOnlyViolations(bom).map((v) => v.rackNumber))
  return vs.filter(
    (v) => !(v.code === 'RACK_CAPACITY_EXCEEDED' && 'rackNumber' in v && racks.has(v.rackNumber as number)),
  )
}
