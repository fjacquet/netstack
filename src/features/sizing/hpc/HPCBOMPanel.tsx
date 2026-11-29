/**
 * HPC cluster BOM panel: per-fabric switch (to order / existing / target) and cabling tables,
 * the Ethernet frontend & OOB BOM (reused via ClosBOMContent), then HPC violations (red) and advisories (amber).
 */
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { AlertCircle, AlertTriangle, BarChart3 } from 'lucide-react'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClosBOMContent } from '../BOMPanel'
import type { ConstraintViolation } from '@/domain/schemas/bom'
import { HPCAdvisorySchema, HPCConstraintViolationSchema } from '@/domain/schemas/hpc-bom'
import type { FabricBOM, HPCAdvisory, HPCBOM, HPCConstraintViolation } from '@/domain/schemas/hpc-bom'

type AnyViolation = HPCBOM['violations'][number]
type AnyAdvisory = HPCBOM['advisories'][number]

const optionCodes = (options: readonly { shape: { code: { value: string } } }[]) =>
  new Set(options.map((o) => o.shape.code.value))
const HPC_VIOLATION_CODES = optionCodes(HPCConstraintViolationSchema.options)
const HPC_ADVISORY_CODES = optionCodes(HPCAdvisorySchema.options)

const isHPCViolation = (v: AnyViolation): v is HPCConstraintViolation => HPC_VIOLATION_CODES.has(v.code)
const isHPCAdvisory = (a: AnyAdvisory): a is HPCAdvisory => HPC_ADVISORY_CODES.has(a.code)

const TECH_KEYS = { infiniband: 'hpc.techInfiniband', ethernet: 'hpc.techEthernet' } as const

const sectionLabel = 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground'

function ViolationAlert({ v }: { v: HPCConstraintViolation }) {
  const { t } = useTranslation()
  const body = ((): string => {
    switch (v.code) {
      case 'HPC_NODE_COUNT_EXCEEDS_TARGET':
        return t('hpc.bom.violationNodeCount', { targetNodes: v.targetNodes, deployedNodes: v.deployedNodes, quoteNodes: v.quoteNodes })
      case 'HPC_SWITCH_TECH_MISMATCH':
        return t('hpc.bom.violationTechMismatch', { fabric: t(`hpc.bom.fabric.${v.fabric}`), modelId: v.modelId, tech: t(TECH_KEYS[v.tech]) })
      case 'HPC_SPEED_UNSUPPORTED':
        return t('hpc.bom.violationSpeed', { fabric: t(`hpc.bom.fabric.${v.fabric}`), modelId: v.modelId, speedGbps: v.speedGbps })
      case 'HPC_FABRIC_CAPACITY_EXCEEDED':
        return t('hpc.bom.violationCapacity', { fabric: t(`hpc.bom.fabric.${v.fabric}`), endpoints: v.endpoints, maxEndpoints: v.maxEndpoints })
    }
  })()
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>{t(`hpc.bom.violationTitle.${v.code}`)}</AlertTitle>
      <AlertDescription>{body}</AlertDescription>
    </Alert>
  )
}

function AdvisoryItem({ a }: { a: HPCAdvisory }) {
  const { t } = useTranslation()
  const body = ((): string => {
    switch (a.code) {
      case 'HPC_RECABLING_REQUIRED':
        return t('hpc.bom.advisoryRecabling', { fabric: t(`hpc.bom.fabric.${a.fabric}`), spinesThisPhase: a.spinesThisPhase, targetSpines: a.targetSpines })
      case 'HPC_REACH_EXCEEDED':
        return t('hpc.bom.advisoryReach', {
          fabric: t(`hpc.bom.fabric.${a.fabric}`), tier: t(`hpc.bom.tier.${a.tier}`),
          medium: t(`hpc.bom.medium.${a.medium}`), distanceM: a.distanceM, maxReachM: a.maxReachM,
        })
      case 'HPC_UNVERIFIED_CATALOG':
        return t('hpc.bom.advisoryUnverified', { modelId: a.modelId })
      case 'HPC_SPINE_ROUNDING':
        return t('hpc.bom.advisorySpineRounding', {
          fabric: t(`hpc.bom.fabric.${a.fabric}`), requiredSpines: a.requiredSpines,
          roundedSpines: a.roundedSpines, uplinksPerLeaf: a.uplinksPerLeaf,
        })
    }
  })()
  return (
    <Alert variant="warning" role="alert">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{t(`hpc.bom.advisoryTitle.${a.code}`)}</AlertTitle>
      <AlertDescription>{body}</AlertDescription>
    </Alert>
  )
}

function FabricSection({ fabric }: { fabric: FabricBOM }) {
  const { t } = useTranslation()
  const id = fabric.fabric
  const rows = [
    { key: 'leafs', show: true },
    { key: 'aggregations', show: fabric.levels === 3 },
    { key: 'spines', show: true },
    { key: 'ufmAppliances', show: [fabric.target, fabric.existing, fabric.toOrder].some((c) => c.ufmAppliances > 0) },
  ] as const
  return (
    <Card data-testid={`hpc-fabric-${id}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-lg font-semibold">
          {t(`hpc.bom.fabric.${id}`)}
          <span className="rounded-md border px-2 py-0.5 text-sm font-normal">
            {t('hpc.bom.levelsBadge', { levels: fabric.levels, tech: t(TECH_KEYS[fabric.tech]), speedGbps: fabric.speedGbps })}
          </span>
          <span className="rounded-md border px-2 py-0.5 text-sm font-normal">
            {t('hpc.bom.ratioBadge', { ratio: fabric.oversubscriptionRatio.toFixed(1) })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <p className={sectionLabel}>{t('hpc.bom.switchesHeading')}</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t('bom.colRole')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colToOrder')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colExisting')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colTarget')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.filter((r) => r.show).map(({ key }) => (
                <TableRow key={key}>
                  <TableCell>{t(`hpc.bom.role.${key}`)}</TableCell>
                  <TableCell data-testid={`${id}-${key}-toOrder`}>{fabric.toOrder[key]}</TableCell>
                  <TableCell data-testid={`${id}-${key}-existing`}>{fabric.existing[key]}</TableCell>
                  <TableCell data-testid={`${id}-${key}-target`}>{fabric.target[key]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div>
          <p className={sectionLabel}>{t('hpc.bom.cablingHeading')}</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t('hpc.bom.colTier')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colMedium')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colLinks')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colCables')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colSwitchOptics')}</TableHead>
                <TableHead scope="col">{t('hpc.bom.colNicOptics')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fabric.toOrder.cabling.map((c) => (
                <TableRow key={c.tier}>
                  <TableCell>{t(`hpc.bom.tier.${c.tier}`)}</TableCell>
                  <TableCell>{t(`hpc.bom.medium.${c.medium}`)}</TableCell>
                  <TableCell>{c.links}</TableCell>
                  <TableCell>{c.cables}</TableCell>
                  <TableCell>{c.switchTransceivers}</TableCell>
                  <TableCell>{c.nicTransceivers}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

export function HPCBOMPanel() {
  const { t } = useTranslation()
  const { bom, violations, advisories } = useHPCResultStore(
    useShallow((s) => ({ bom: s.bom, violations: s.violations, advisories: s.advisories }))
  )

  if (!bom) {
    return (
      <Card>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <BarChart3 className="mb-3 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-medium">{t('bom.emptyHeading')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{t('bom.emptyBody')}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const hpcViolations = violations.filter(isHPCViolation)
  const ethViolations = violations.filter((v): v is ConstraintViolation => !isHPCViolation(v))
  const hpcAdvisories = advisories.filter(isHPCAdvisory)

  return (
    <div className="space-y-6">
      {bom.compute && <FabricSection fabric={bom.compute} />}
      {bom.storage && <FabricSection fabric={bom.storage} />}
      {bom.frontendBom && (
        <section data-testid="hpc-frontend" aria-label={t('hpc.frontend')}>
          <ClosBOMContent bom={bom.frontendBom} violations={ethViolations} existingSpinesDeployed={false} />
        </section>
      )}
      {hpcViolations.length > 0 && (
        <div data-testid="hpc-violations">
          <p className={sectionLabel}>{t('bom.alertsHeading')}</p>
          <div className="space-y-2">
            {hpcViolations.map((v, i) => <ViolationAlert key={`${v.code}-${i}`} v={v} />)}
          </div>
        </div>
      )}
      {hpcAdvisories.length > 0 && (
        <div data-testid="hpc-advisories">
          <p className={sectionLabel}>{t('bom.advisoriesHeading')}</p>
          <div className="space-y-2">
            {hpcAdvisories.map((a, i) => <AdvisoryItem key={`${a.code}-${i}`} a={a} />)}
          </div>
        </div>
      )}
    </div>
  )
}
