import type { ConvergedBOM } from '@/domain/schemas/converged-bom'

export type ConvergedOnlyViolation = Extract<
  ConvergedBOM['violations'][number],
  { code: 'RACK_CAPACITY_EXCEEDED' }
>

/** Violations pushed by calculateConvergedBOM that no child BOM carries (rack capacity with FC U). */
export function convergedOnlyViolations(bom: ConvergedBOM): ConvergedOnlyViolation[] {
  const childKeys = new Set(
    [bom.ethernetBom?.violations, bom.threeTierBom?.violations, bom.fcBom?.violations]
      .flatMap((vs): readonly object[] => vs ?? [])
      .map((v) => JSON.stringify(v)),
  )
  return bom.violations.filter(
    (v): v is ConvergedOnlyViolation =>
      v.code === 'RACK_CAPACITY_EXCEEDED' && !childKeys.has(JSON.stringify(v)),
  )
}
