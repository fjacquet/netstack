import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buildRackDevices } from './utils/buildRackDevices'
import { buildHPCNetworkRackDevices } from './utils/buildHPCNetworkRackDevices'
import { RackFrame } from './RackFrame'
import { RackCapacityBadge } from './RackCapacityBadge'
import { RackStage } from './RackStage'
import { RackViewToggle } from './RackViewToggle'
import { hpcRacks } from './three/rackRow'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'
import type { RackDevice } from './types'

/** Keep the choice if it still exists, else fall back to the first available rack. */
export function resolveSelection(choice: string, computeRacks: number, fabricRacks: number): string {
  const [kind, idx] = choice.split('-')
  const valid = kind === 'srv' ? Number(idx) < computeRacks : Number(idx) < fabricRacks
  return valid ? choice : computeRacks > 0 ? 'srv-0' : 'net-0'
}

function selectedDevices(bom: HPCBOM | null, selected: string, fabricRacks: RackDevice[][]): RackDevice[] {
  const [kind, idx] = selected.split('-')
  if (kind === 'net') return fabricRacks[Number(idx)] ?? []
  return bom?.frontendBom ? buildRackDevices(bom.frontendBom, Number(idx)) : []
}

/**
 * HPCRackElevationTab -- rack elevation for HPC cluster mode.
 *
 * Compute racks (nodes + frontend ToR + OOB) come from the frontend Ethernet BOM;
 * fabric racks hold the to-order InfiniBand/Ethernet leafs, aggregations, spines and UFM.
 */
export function HPCRackElevationTab() {
  const { t } = useTranslation()
  const bom = useHPCResultStore(useShallow((s) => s.bom))
  const [choice, setChoice] = useState('srv-0')
  const [reordered, setReordered] = useState<{ bom: unknown; key: string; devices: RackDevice[] } | null>(null)

  const rackUnits = bom ? parseInt(bom.input.rackSize, 10) : 42
  const computeRacks = bom?.frontendBom?.racks ?? 0
  const fabricRacks = useMemo(() => (bom ? buildHPCNetworkRackDevices(bom, rackUnits) : []), [bom, rackUnits])
  const selected = resolveSelection(choice, computeRacks, fabricRacks.length)
  const base = selectedDevices(bom, selected, fabricRacks)
  const devices = reordered?.bom === bom && reordered.key === selected ? reordered.devices : base

  if (!bom || (computeRacks === 0 && fabricRacks.length === 0)) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="max-w-sm w-full">
          <CardHeader>
            <CardTitle className="text-lg">{t('rack.emptyHeading')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t('rack.emptyBody')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const usedU = devices.reduce((sum, d) => sum + d.uHeight, 0)

  return (
    <div className="flex h-full flex-col">
      <div className="h-12 flex items-center gap-2 px-4 border-b">
        <span className="text-sm font-medium shrink-0">{t('rack.selectorLabel')}:</span>
        <Select value={selected} onValueChange={setChoice}>
          <SelectTrigger className="w-56 h-9" aria-label={t('hpc.selectRack')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: computeRacks }, (_, i) => (
              <SelectItem key={`srv-${i}`} value={`srv-${i}`}>
                {t('rack.serverRack', { n: i + 1 })}
              </SelectItem>
            ))}
            {fabricRacks.map((_, i) => (
              <SelectItem key={`net-${i}`} value={`net-${i}`}>
                {t('hpc.fabricRack', { n: i + 1 })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <RackCapacityBadge usedU={usedU} totalU={rackUnits} />
        <RackViewToggle />
      </div>
      <RackStage design={bom} racks={() => hpcRacks(bom)} selected={selected} onSelect={setChoice}>
        <RackFrame devices={devices} rackUnits={rackUnits} onReorder={(d) => setReordered({ bom, key: selected, devices: d })} overflow={usedU > rackUnits} />
      </RackStage>
    </div>
  )
}
