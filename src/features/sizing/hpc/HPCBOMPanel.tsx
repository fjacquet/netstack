/**
 * HPC cluster BOM panel: per-fabric switch (to order / existing / target) and cabling tables,
 * the Ethernet frontend & OOB BOM (reused via ClosBOMContent), then HPC violations (red) and advisories (amber).
 */
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { AlertCircle, AlertTriangle, BarChart3, Network, Layers, Cable, Share2 } from 'lucide-react'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { railCore } from '@/domain/engine/hpc/rail-groups'
import { ClosBOMContent } from '../BOMPanel'
import { KpiRow, KpiTile, RoleDot } from '@/components/ui/kpi-tile'
import { TECH_KEYS, advisoryBody, isHPCAdvisory, isHPCViolation, violationBody } from './hpcMessages'
import type { ConstraintViolation } from '@/domain/schemas/bom'
import type { FabricBOM, HPCAdvisory, HPCConstraintViolation } from '@/domain/schemas/hpc-bom'

const sectionLabel = 'mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground'

function ViolationAlert({ v }: { v: HPCConstraintViolation }) {
  const { t } = useTranslation()
  const body = violationBody(t, v)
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
  const body = advisoryBody(t, a)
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
  const countCell = (n: number) => (
    <>
      {n}
      {fabric.planes > 1 && n > 0 && (
        <span className="block text-xs text-muted-foreground">{t('hpc.bom.perPlane', { perPlane: n / fabric.planes, planes: fabric.planes })}</span>
      )}
    </>
  )
  const core = railCore(fabric)
  // 3-level rail: pod spines (stored as aggregations) and core (stored as spines)
  const coreRoleKeys: Record<string, string> = { aggregations: 'hpc.bom.roleRailSpine', spines: 'hpc.bom.roleRailCore' }
  const roleLabel = (key: string) => t((core && coreRoleKeys[key]) || `hpc.bom.role.${key}`)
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
          {fabric.planes > 1 && (
            <span className="rounded-md border px-2 py-0.5 text-sm font-normal">{t('hpc.bom.planesBadge', { planes: fabric.planes })}</span>
          )}
          {fabric.rail && (
            <span className="rounded-md border px-2 py-0.5 text-sm font-normal">
              {t('hpc.bom.railBadge', { sus: fabric.rail.targetSUs, rails: fabric.rail.railsPerPlane })}
            </span>
          )}
          {fabric.dragonfly && (
            <span className="rounded-md border px-2 py-0.5 text-sm font-normal">
              {t('hpc.bom.dragonflyBadge', {
                groups: fabric.dragonfly.groups,
                leafs: fabric.dragonfly.leafsPerGroup,
                spines: fabric.dragonfly.spinesPerGroup,
                pair: fabric.dragonfly.linksPerGroupPair,
                ratio: fabric.dragonfly.globalPortsPerGroup > 0
                  ? ((fabric.dragonfly.leafsPerGroup * fabric.down) / fabric.dragonfly.globalPortsPerGroup).toFixed(2)
                  : '—',
              })}
            </span>
          )}
          {core && (
            <span className="rounded-md border px-2 py-0.5 text-sm font-normal">
              {t('hpc.bom.railCoreBadge', { pods: core.pods, groups: core.spinesPerPod })}
            </span>
          )}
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
                  <TableCell>
                    <RoleDot role={key === 'leafs' ? 'leaf' : key === 'ufmAppliances' ? 'oob' : 'spine'} />
                    {roleLabel(key)}
                    {key !== 'ufmAppliances' && (
                      <span className="ml-2 font-mono text-xs text-muted-foreground">{key === 'leafs' ? fabric.leafModel : fabric.spineModel}</span>
                    )}
                  </TableCell>
                  <TableCell data-testid={`${id}-${key}-toOrder`}>{countCell(fabric.toOrder[key])}</TableCell>
                  <TableCell data-testid={`${id}-${key}-existing`}>{countCell(fabric.existing[key])}</TableCell>
                  <TableCell data-testid={`${id}-${key}-target`}>{countCell(fabric.target[key])}</TableCell>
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
                  <TableCell>{t(((core || fabric.dragonfly) && c.tier === 'leaf-upper') || (core && c.tier === 'aggregation-spine') ? `hpc.bom.tierRailCore.${c.tier}` : `hpc.bom.tier.${c.tier}`)}</TableCell>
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
  // To-order figures summed over the compute and storage fabrics
  const fabrics = [bom.compute, bom.storage].filter((f): f is FabricBOM => f !== null)
  const sum = (f: (x: FabricBOM) => number) => fabrics.reduce((a, x) => a + f(x), 0)
  const cabling = (k: 'links' | 'nicTransceivers') => sum((x) => x.toOrder.cabling.reduce((a, c) => a + c[k], 0))

  return (
    <div className="space-y-6">
      <KpiRow>
        <KpiTile role="leaf" icon={Network} value={sum((x) => x.toOrder.leafs)} label={t('kpi.leafSwitches')} />
        <KpiTile role="spine" icon={Layers} value={sum((x) => x.toOrder.aggregations + x.toOrder.spines)} label={t('kpi.upperSwitches')} />
        <KpiTile role="server" icon={Share2} value={cabling('nicTransceivers')} label={t('kpi.nicOptics')} />
        <KpiTile role="cable" icon={Cable} value={cabling('links')} label={t('kpi.links')} />
      </KpiRow>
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
