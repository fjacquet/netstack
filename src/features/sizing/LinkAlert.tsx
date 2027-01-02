import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { ConstraintViolation } from '@/domain/schemas/bom'

type LinkViolation = Extract<
  ConstraintViolation,
  { code: 'DAC_DISTANCE_ADVISORY' | 'AOC_DISTANCE_ADVISORY' | 'SERVER_SPEED_MISMATCH' }
>

export const isLinkViolation = (v: { code: string }): v is LinkViolation =>
  v.code === 'DAC_DISTANCE_ADVISORY' || v.code === 'AOC_DISTANCE_ADVISORY' || v.code === 'SERVER_SPEED_MISMATCH'

/** Amber alerts about cable reach and server speed, shared by the Ethernet, three-tier and converged panels. */
export function LinkAlert({ v }: { v: LinkViolation }) {
  const { t } = useTranslation()
  const { code, ...values } = v
  const key = { DAC_DISTANCE_ADVISORY: 'violationDac', AOC_DISTANCE_ADVISORY: 'violationAoc', SERVER_SPEED_MISMATCH: 'violationSpeed' }[code]
  return (
    <Alert variant="warning" role="alert">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{t(`bom.${key}Title`)}</AlertTitle>
      <AlertDescription>{t(`bom.${key}Body`, values)}</AlertDescription>
    </Alert>
  )
}
