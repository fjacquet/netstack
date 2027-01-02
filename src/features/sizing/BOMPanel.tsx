import type { TFunction } from 'i18next'
import { spinePortsUsed } from '@/domain/engine/ports-used'
import { coresToOrder, spinesToOrder } from '@/domain/engine/to-order'
import { isLinkViolation, LinkAlert } from './LinkAlert'
import { MAX_SKU_M } from '@/domain/engine/cable-length'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { cva } from 'class-variance-authority'
import { BarChart3, AlertCircle, AlertTriangle, Network, Server, Cable, Layers, Boxes } from 'lucide-react'
import { useResultStore } from '@/store/resultStore'
import { useInputStore } from '@/store/inputStore'
import { SWITCH_CATALOG } from '@/domain/catalog/hardware'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { ConstraintViolation, NetworkBOM } from '@/domain/schemas/bom'
import type { ThreeTierBOM, ThreeTierConstraintViolation } from '@/domain/schemas/three-tier-bom'
import { AdvisoryAlert } from './AdvisoryAlert'
import { KpiRow, KpiTile, RoleDot } from '@/components/ui/kpi-tile'
import { closCables, threeTierCables } from './kpiTotals'

// -- Oversubscription badge variants --

const oversubBadgeVariants = cva(
  'inline-flex items-center rounded-md px-2 py-0.5 text-sm font-semibold transition-colors duration-150',
  {
    variants: {
      severity: {
        optimal: 'bg-[hsl(142_76%_36%)] text-white dark:bg-[hsl(142_69%_58%)] dark:text-black',
        acceptable: 'bg-[hsl(38_92%_50%)] text-white dark:bg-[hsl(38_95%_64%)] dark:text-black',
        critical: 'bg-destructive text-destructive-foreground',
      },
    },
  }
)

function getSeverity(ratio: number): 'optimal' | 'acceptable' | 'critical' {
  if (ratio <= 3) return 'optimal'
  if (ratio <= 6) return 'acceptable'
  return 'critical'
}

function getThreeTierSeverity(ratio: number): 'optimal' | 'acceptable' | 'critical' {
  if (ratio <= 3) return 'optimal'
  if (ratio <= 5) return 'acceptable'
  return 'critical'
}

function formatOversub(ratio: number): string {
  return `${ratio.toFixed(1)}:1`
}

// -- Port utilization helpers --

/** Cable length cell: lengths beyond the stock ladder must be measured on site. */
const lengthLabel = (m: number, t: TFunction): string => (m > MAX_SKU_M ? t('bom.lengthCustom', { m, max: MAX_SKU_M }) : `${m}m`)

function getProgressColor(pct: number): string {
  if (pct < 80) return 'bg-[hsl(142_76%_36%)] dark:bg-[hsl(142_69%_58%)]'
  if (pct < 100) return 'bg-[hsl(38_92%_50%)] dark:bg-[hsl(38_95%_64%)]'
  return 'bg-destructive'
}

// -- Violation rendering (Clos) --

function ViolationAlert({ v }: { v: ConstraintViolation }) {
  const { t } = useTranslation()

  if (v.code === 'LEAF_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert" key={v.code}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationLeafPortTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationLeafPortBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'UPLINK_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert" key={v.code}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationUplinkTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationUplinkBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'OOB_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert" key={v.code}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationOobTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationOobBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'SPINE_CAPACITY_EXCEEDED') {
    return (
      <Alert variant="destructive" role="alert" key={v.code}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationSpineTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationSpineBody', { leafCount: v.leafCount, maxLeafs: v.maxLeafs })}
        </AlertDescription>
      </Alert>
    )
  }

  if (isLinkViolation(v)) return <LinkAlert v={v} />

  if (v.code === 'RACK_CAPACITY_EXCEEDED') {
    return (
      <Alert variant="destructive" role="alert" key={`${v.code}-${v.rackNumber}`}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationRackCapacityTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationRackCapacityBody', {
            rackN: v.rackNumber,
            used: v.usedU,
            total: v.totalU,
          })}
        </AlertDescription>
      </Alert>
    )
  }

  return null
}

// -- Violation rendering (Three-Tier) --

function ThreeTierViolationAlert({ v }: { v: ThreeTierConstraintViolation }) {
  const { t } = useTranslation()

  if (v.code === 'AGGREGATION_CAPACITY_EXCEEDED') {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationSpineTitle')}</AlertTitle>
        <AlertDescription>
          Aggregation tier capacity exceeded: {v.accessUplinks} access uplinks but only {v.aggrDownlinks} aggregation downlinks available.
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'CORE_CAPACITY_EXCEEDED') {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationSpineTitle')}</AlertTitle>
        <AlertDescription>
          Core tier capacity exceeded: {v.aggrUplinks} aggregation uplinks but only {v.coreDownlinks} core downlinks available.
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'ACCESS_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationLeafPortTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationLeafPortBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'UPLINK_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert" key={v.code}>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationUplinkTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationUplinkBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (v.code === 'OOB_PORT_SATURATION') {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationOobTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationOobBody', { required: v.required, available: v.available })}
        </AlertDescription>
      </Alert>
    )
  }

  if (isLinkViolation(v)) return <LinkAlert v={v} />

  if (v.code === 'RACK_CAPACITY_EXCEEDED') {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t('bom.violationRackCapacityTitle')}</AlertTitle>
        <AlertDescription>
          {t('bom.violationRackCapacityBody', {
            rackN: v.rackNumber,
            used: v.usedU,
            total: v.totalU,
          })}
        </AlertDescription>
      </Alert>
    )
  }

  return null
}

// -- OversubBadge component (reused for three-tier) --

function OversubBadge({ label, ratio, severityFn }: { label: string; ratio: number; severityFn: (r: number) => 'optimal' | 'acceptable' | 'critical' }) {
  const severity = severityFn(ratio)
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold">{formatOversub(ratio)}</span>
      <span className={oversubBadgeVariants({ severity })}>
        {severity === 'optimal' ? 'Optimal' : severity === 'acceptable' ? 'Acceptable' : 'Critical'}
      </span>
    </div>
  )
}

// -- Three-Tier BOM content --

function ThreeTierBOMContent({ bom, violations, existingCoreDeployed }: { bom: ThreeTierBOM; violations: ThreeTierConstraintViolation[]; existingCoreDeployed: boolean }) {
  const { t } = useTranslation()
  const cables = threeTierCables(bom)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-semibold">{t('bom.heading')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <KpiRow>
            <KpiTile tone="leaf" icon={Network} value={bom.accessSwitches} label={t('kpi.access')} />
            <KpiTile tone="spine" icon={Layers} value={bom.aggregationSwitches} label={t('kpi.aggregation')} />
            <KpiTile tone="spine" icon={Layers} value={coresToOrder(bom)} label={t('kpi.core')} />
            <KpiTile tone="cable" icon={Cable} value={cables} label={t('kpi.cables')} />
            <KpiTile tone="server" icon={Boxes} value={bom.racks} label={t('kpi.racks')} />
          </KpiRow>

          {/* -- Section A: Oversubscription Ratios -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.oversubHeading')}
            </p>
            <div className="space-y-1">
              <OversubBadge
                label={t('threeTier.accessToAggrOversub')}
                ratio={bom.accessToAggrOversubscription}
                severityFn={getThreeTierSeverity}
              />
              <OversubBadge
                label={t('threeTier.aggrToCoreOversub')}
                ratio={bom.aggrToCoreOversubscription}
                severityFn={getThreeTierSeverity}
              />
            </div>
          </div>

          {/* -- Section B: Switches Table -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.switchesHeading')}
            </p>
            <Table>
              <TableCaption className="sr-only">{t('bom.switchesHeading')}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('bom.colRole')}</TableHead>
                  <TableHead scope="col">{t('bom.colModel')}</TableHead>
                  <TableHead scope="col">{t('bom.colQty')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell><RoleDot tone="leaf" />{t('threeTier.accessSwitches')}</TableCell>
                  <TableCell className="font-mono">{bom.input.accessModel}</TableCell>
                  <TableCell>{bom.accessSwitches}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell><RoleDot tone="spine" />{t('threeTier.aggregationSwitches')}</TableCell>
                  <TableCell className="font-mono">{bom.input.aggregationModel}</TableCell>
                  <TableCell>{bom.aggregationSwitches}</TableCell>
                </TableRow>
                <TableRow className={existingCoreDeployed ? 'opacity-60' : ''}>
                  <TableCell><RoleDot tone="spine" />{t('threeTier.coreSwitches')}</TableCell>
                  <TableCell className="font-mono">{bom.input.coreModel}</TableCell>
                  <TableCell>
                    {coresToOrder(bom)}
                    {existingCoreDeployed && (
                      <span className="ml-1 text-xs text-muted-foreground" data-testid="existing-core-label">{t('infra.existingLabel')}</span>
                    )}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell><RoleDot tone="oob" />{t('threeTier.oobSwitches')}</TableCell>
                  <TableCell className="font-mono">S3248T-ON</TableCell>
                  <TableCell>{bom.oobSwitches}</TableCell>
                </TableRow>
                {bom.borderLeafSwitches > 0 && (
                  <TableRow>
                    <TableCell><RoleDot tone="leaf" />{t('threeTier.borderLeafSwitches')}</TableCell>
                    <TableCell className="font-mono">{bom.input.borderLeafModel}</TableCell>
                    <TableCell>{bom.borderLeafSwitches}</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* -- Section C: Cables Table -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.cablesHeading', { type: bom.input.cableType })}
            </p>
            <Table>
              <TableCaption className="sr-only">
                {t('bom.cablesHeading', { type: bom.input.cableType })}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('bom.colCableType')}</TableHead>
                  <TableHead scope="col">{t('bom.colQty')}</TableHead>
                  <TableHead scope="col">{t('bom.colCableLength')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>{t('threeTier.serverAccessCables')}</TableCell>
                  <TableCell>{bom.serverAccessCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.serverAccessSkuM, t) : '—'}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>{t('threeTier.accessAggrCables')}</TableCell>
                  <TableCell>{bom.accessAggrCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.accessAggregationSkuM, t) : '—'}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>{t('threeTier.aggrCoreCables')}</TableCell>
                  <TableCell>{bom.aggrCoreCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.aggregationCoreSkuM, t) : '—'}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Server-OOB</TableCell>
                  <TableCell>{bom.serverOobCables}</TableCell>
                  <TableCell>—</TableCell>
                </TableRow>
                {bom.borderLeafCables > 0 && (
                  <TableRow>
                    <TableCell>{t('bom.borderLeafCables')}</TableCell>
                    <TableCell>{bom.borderLeafCables}</TableCell>
                    <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.accessAggregationSkuM, t) : '—'}</TableCell>
                  </TableRow>
                )}
                <TableRow>
                  <TableCell>{t('threeTier.vltCables')}</TableCell>
                  <TableCell>{bom.vltCables}</TableCell>
                  <TableCell>—</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          {/* -- Section D: Optics Table (if any) -- */}
          {(bom.sfp28Count > 0 || bom.qsfp28Count > 0 || bom.qsfp56ddCount > 0) && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Optics
              </p>
              <Table>
                <TableCaption className="sr-only">Optics</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t('bom.colCableType')}</TableHead>
                    <TableHead scope="col">{t('bom.colQty')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bom.sfp28Count > 0 && (
                    <TableRow>
                      <TableCell>{t('bom.sfp28Transceiver')}</TableCell>
                      <TableCell>{bom.sfp28Count}</TableCell>
                    </TableRow>
                  )}
                  {bom.qsfp28Count > 0 && (
                    <TableRow>
                      <TableCell>{t('bom.qsfp28Transceiver')}</TableCell>
                      <TableCell>{bom.qsfp28Count}</TableCell>
                    </TableRow>
                  )}
                  {bom.qsfp56ddCount > 0 && (
                    <TableRow>
                      <TableCell>QSFP56-DD Transceiver</TableCell>
                      <TableCell>{bom.qsfp56ddCount}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {/* -- Section E: Rack Summary -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('rack.heading')}
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">{t('sizing.rackCount')}</span>
              <span className="font-semibold">{bom.racks}</span>
              <span className="text-muted-foreground">{t('threeTier.networkRacks')}</span>
              <span className="font-semibold">{bom.networkRacks}</span>
              <span className="text-muted-foreground">{t('sizing.switchPositioning')}</span>
              <span className="font-semibold">{bom.switchPositioning}</span>
              {bom.recommendedCableLengthM > 0 && (
                <>
                  <span className="text-muted-foreground">{t('bom.cableLengthAdvisory', { maxLength: bom.recommendedCableLengthM, positioning: bom.switchPositioning })}</span>
                </>
              )}
            </div>
          </div>

          {/* -- Section F: Violations -- */}
          {violations.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('bom.alertsHeading')}
              </p>
              <div className="space-y-2">
                {violations.map((v, i) => (
                  <ThreeTierViolationAlert key={'rackNumber' in v ? `${v.code}-${v.rackNumber}` : `${v.code}-${i}`} v={v} />
                ))}
              </div>
            </div>
          )}

          {/* -- Section G: Advisories -- */}
          {(bom.advisories ?? []).length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('bom.advisoriesHeading')}
              </p>
              <div className="space-y-2">
                {(bom.advisories ?? []).map((a, i) => (
                  <AdvisoryAlert key={`${a.code}-${i}`} a={a} />
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/** Prop-driven Clos BOM rendering, shared with the HPC panel (frontend & OOB). */
export function ClosBOMContent({ bom, violations, existingSpinesDeployed }: { bom: NetworkBOM; violations: ConstraintViolation[]; existingSpinesDeployed: boolean }) {
  const { t } = useTranslation()
  // -- Oversubscription ratio --
  const ratio = bom.oversubscriptionRatio
  const ratioFormatted = `${ratio.toFixed(1)}:1`
  const severity = getSeverity(ratio)
  const cables = closCables(bom)

  // -- Port utilization data --
  // RACK-03: Use worst-case rack (max serverCount) for port utilization display
  const maxServersPerRack = bom.input.racks.length > 0
    ? Math.max(...bom.input.racks.map(r => r.serverCount))
    : 0
  // Same per-switch load as the engine's LEAF_PORT_SATURATION check (dual-homed pair)
  const leafUsed = Math.ceil((maxServersPerRack * bom.input.portsPerServerFrontend) / 2)
  const leafAvailable = SWITCH_CATALOG[bom.input.leafModel].downlinkPorts
  const leafPct = Math.round((leafUsed / leafAvailable) * 100)

  const spineUsed = spinePortsUsed(bom)
  const spineAvailable = SWITCH_CATALOG['S5232F-ON'].downlinkPorts
  const spinePct = Math.round((spineUsed / spineAvailable) * 100)

  const oobUsed = maxServersPerRack * bom.input.portsPerServerBackend + 2
  const oobAvailable = SWITCH_CATALOG['S3248T-ON'].downlinkPorts
  const oobPct = Math.round((oobUsed / oobAvailable) * 100)

  // -- Cable category labels (fiber differs by speed: LC for 25G, MPO for 100G) --
  const cableCategory25G =
    bom.input.cableType === 'DAC'
      ? t('bom.cableCategoryDac')
      : bom.input.cableType === 'AOC'
        ? t('bom.cableCategoryAoc')
        : t('bom.cableCategoryFiberLc')
  const cableCategory100G =
    bom.input.cableType === 'DAC'
      ? t('bom.cableCategoryDac')
      : bom.input.cableType === 'AOC'
        ? t('bom.cableCategoryAoc')
        : t('bom.cableCategoryFiberMpo')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-semibold">{t('bom.heading')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <KpiRow>
            <KpiTile tone="leaf" icon={Network} value={bom.leafSwitches} label={t('kpi.leafs')} />
            <KpiTile tone="spine" icon={Layers} value={spinesToOrder(bom)} label={t('kpi.spines')} />
            <KpiTile tone="oob" icon={Server} value={bom.oobSwitches} label={t('kpi.oob')} />
            <KpiTile tone="cable" icon={Cable} value={cables} label={t('kpi.cables')} />
            <KpiTile tone="server" icon={Boxes} value={bom.racks} label={t('kpi.racks')} />
          </KpiRow>

          {/* -- Section A: Oversubscription Metric -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.oversubHeading')}
            </p>
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold">{ratioFormatted}</span>
              <span
                data-testid="oversub-badge"
                data-severity={severity}
                className={oversubBadgeVariants({ severity })}
                aria-label={t('bom.oversubAriaLabel', { value: ratioFormatted, status: severity })}
              >
                {severity === 'optimal'
                  ? t('bom.oversubOptimal')
                  : severity === 'acceptable'
                    ? t('bom.oversubAcceptable')
                    : t('bom.oversubCritical')}
              </span>
            </div>
            {/* Threshold legend chips */}
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span
                className={
                  severity === 'optimal'
                    ? 'rounded-md bg-[hsl(142_76%_36%)] px-2 py-0.5 text-white dark:bg-[hsl(142_69%_58%)] dark:text-black'
                    : 'rounded-md border px-2 py-0.5 text-muted-foreground'
                }
              >
                {t('bom.oversubOptimal')} {t('bom.oversubOptimalValue')}
              </span>
              <span
                className={
                  severity === 'acceptable'
                    ? 'rounded-md bg-[hsl(38_92%_50%)] px-2 py-0.5 text-white dark:bg-[hsl(38_95%_64%)] dark:text-black'
                    : 'rounded-md border px-2 py-0.5 text-muted-foreground'
                }
              >
                {t('bom.oversubAcceptable')} {t('bom.oversubAcceptableValue')}
              </span>
              <span
                className={
                  severity === 'critical'
                    ? 'rounded-md bg-destructive px-2 py-0.5 text-destructive-foreground'
                    : 'rounded-md border px-2 py-0.5 text-muted-foreground'
                }
              >
                {t('bom.oversubCritical')} {t('bom.oversubCriticalValue')}
              </span>
            </div>
          </div>

          {/* -- Section B: Switches Table -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.switchesHeading')}
            </p>
            <Table>
              <TableCaption className="sr-only">{t('bom.switchesHeading')}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('bom.colModel')}</TableHead>
                  <TableHead scope="col">{t('bom.colRole')}</TableHead>
                  <TableHead scope="col">{t('bom.colQty')}</TableHead>
                  <TableHead scope="col">{t('bom.colUtilization')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Leaf row */}
                <TableRow>
                  <TableCell className="font-mono"><RoleDot tone="leaf" />{bom.input.leafModel}</TableCell>
                  <TableCell>{t('bom.roleLeaf')}</TableCell>
                  <TableCell>{bom.leafSwitches}</TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Progress
                          value={leafPct}
                          indicatorClassName={getProgressColor(leafPct)}
                          className="h-2 w-24"
                          aria-valuenow={leafPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={t('bom.portUtilizationAriaLabel', {
                            model: bom.input.leafModel,
                            pct: leafPct,
                          })}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        {t('bom.portUtilizationTooltip', {
                          used: leafUsed,
                          available: leafAvailable,
                          pct: leafPct,
                        })}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
                {/* Spine row */}
                <TableRow className={existingSpinesDeployed ? 'opacity-60' : ''}>
                  <TableCell className="font-mono"><RoleDot tone="spine" />S5232F-ON</TableCell>
                  <TableCell>{t('bom.roleSpine')}</TableCell>
                  <TableCell>
                    {spinesToOrder(bom)}
                    {existingSpinesDeployed && (
                      <span className="ml-1 text-xs text-muted-foreground" data-testid="existing-spines-label">{t('infra.existingLabel')}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Progress
                          value={spinePct}
                          indicatorClassName={getProgressColor(spinePct)}
                          className="h-2 w-24"
                          aria-valuenow={spinePct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={t('bom.portUtilizationAriaLabel', {
                            model: 'S5232F-ON',
                            pct: spinePct,
                          })}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        {t('bom.portUtilizationTooltip', {
                          used: spineUsed,
                          available: spineAvailable,
                          pct: spinePct,
                        })}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
                {/* OOB row */}
                <TableRow>
                  <TableCell className="font-mono"><RoleDot tone="oob" />S3248T-ON</TableCell>
                  <TableCell>{t('bom.roleOob')}</TableCell>
                  <TableCell>{bom.oobSwitches}</TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Progress
                          value={oobPct}
                          indicatorClassName={getProgressColor(oobPct)}
                          className="h-2 w-24"
                          aria-valuenow={oobPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={t('bom.portUtilizationAriaLabel', {
                            model: 'S3248T-ON',
                            pct: oobPct,
                          })}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        {t('bom.portUtilizationTooltip', {
                          used: oobUsed,
                          available: oobAvailable,
                          pct: oobPct,
                        })}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
                {/* Border Leaf row (only if border leafs configured) */}
                {bom.borderLeafSwitches > 0 && (
                  <TableRow>
                    <TableCell className="font-mono">{bom.input.borderLeafModel}</TableCell>
                    <TableCell>{t('bom.roleBorderLeaf')}</TableCell>
                    <TableCell>{bom.borderLeafSwitches}</TableCell>
                    <TableCell />
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* -- Section C: Cables Table -- */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('bom.cablesHeading', { type: bom.input.cableType })}
            </p>
            <Table>
              <TableCaption className="sr-only">
                {t('bom.cablesHeading', { type: bom.input.cableType })}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('bom.colCableType')}</TableHead>
                  <TableHead scope="col">{t('bom.colCableCategory')}</TableHead>
                  <TableHead scope="col">{t('bom.colQty')}</TableHead>
                  <TableHead scope="col">{t('bom.colCableLength')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Leaf-Spine</TableCell>
                  <TableCell>{cableCategory100G}</TableCell>
                  <TableCell>{bom.leafSpineCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.leafSpineSkuM, t) : '—'}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Server-Leaf</TableCell>
                  <TableCell>{cableCategory25G}</TableCell>
                  <TableCell>{bom.serverLeafCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.serverLeafSkuM, t) : '—'}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Server-OOB</TableCell>
                  <TableCell>1G RJ45</TableCell>
                  <TableCell>{bom.serverOobCables}</TableCell>
                  <TableCell>—</TableCell>
                </TableRow>
                {bom.borderLeafCables > 0 && (
                  <TableRow>
                    <TableCell>{t('bom.borderLeafCables')}</TableCell>
                    <TableCell>{cableCategory100G}</TableCell>
                    <TableCell>{bom.borderLeafCables}</TableCell>
                    <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.leafSpineSkuM, t) : '—'}</TableCell>
                  </TableRow>
                )}
                <TableRow>
                  <TableCell>VLT Interconnect</TableCell>
                  <TableCell>QSFP28-DD</TableCell>
                  <TableCell>{bom.vltCables}</TableCell>
                  <TableCell>{bom.cableSchedule ? lengthLabel(bom.cableSchedule.vltSkuM, t) : '—'}</TableCell>
                </TableRow>
                {bom.sfp28Count > 0 && (
                  <TableRow>
                    <TableCell>{t('bom.sfp28Transceiver')}</TableCell>
                    <TableCell>SFP28 LC (25G)</TableCell>
                    <TableCell>{bom.sfp28Count}</TableCell>
                    <TableCell>—</TableCell>
                  </TableRow>
                )}
                {bom.qsfp28Count > 0 && (
                  <TableRow>
                    <TableCell>{t('bom.qsfp28Transceiver')}</TableCell>
                    <TableCell>QSFP28 MPO (100G)</TableCell>
                    <TableCell>{bom.qsfp28Count}</TableCell>
                    <TableCell>—</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            {bom.recommendedCableLengthM > 0 && (
              <p className="text-xs text-muted-foreground mt-2">
                {t('bom.cableLengthAdvisory', {
                  maxLength: bom.recommendedCableLengthM,
                  positioning: bom.switchPositioning,
                })}
              </p>
            )}
          </div>

          {/* -- Section D: Violations -- */}
          {violations.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('bom.alertsHeading')}
              </p>
              <div className="space-y-2">
                {violations.map((v) => (
                  <ViolationAlert key={'rackNumber' in v ? `${v.code}-${v.rackNumber}` : v.code} v={v} />
                ))}
              </div>
            </div>
          )}

          {/* -- Section E: Advisories -- */}
          {(bom.advisories ?? []).length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('bom.advisoriesHeading')}
              </p>
              <div className="space-y-2">
                {(bom.advisories ?? []).map((a, i) => (
                  <AdvisoryAlert key={`${a.code}-${i}`} a={a} />
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// -- BOMPanel component --

export function BOMPanel() {
  const { t } = useTranslation()
  const { bom, threeTierBom, violations } = useResultStore(
    useShallow((s) => ({ bom: s.bom, threeTierBom: s.threeTierBom, violations: s.violations }))
  )
  const { topology, existingSpinesDeployed, existingCoreDeployed } = useInputStore(
    useShallow((s) => ({
      topology: s.input.topology,
      existingSpinesDeployed: s.input.existingSpinesDeployed,
      existingCoreDeployed: s.input.existingCoreDeployed,
    }))
  )

  // -- Three-Tier rendering --
  if (topology === 'three-tier') {
    if (!threeTierBom) {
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
    return <ThreeTierBOMContent bom={threeTierBom} violations={violations as ThreeTierConstraintViolation[]} existingCoreDeployed={existingCoreDeployed} />
  }

  // -- Clos (leaf-spine) rendering --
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

  return <ClosBOMContent bom={bom} violations={violations as ConstraintViolation[]} existingSpinesDeployed={existingSpinesDeployed} />
}
