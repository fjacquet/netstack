import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertCircle } from 'lucide-react'
import { useShallow } from 'zustand/shallow'
import { useFCResultStore } from '@/store/fcResultStore'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RackFrame } from './RackFrame'
import { RackCapacityBadge } from './RackCapacityBadge'
import { RackStage } from './RackStage'
import { RackViewToggle } from './RackViewToggle'
import { rackTitle } from './rackTitle'
import { type Rack, fcRacks } from './three/rackRow'
import type { RackDevice } from './types'

const usedUnits = (devices: RackDevice[]) => devices.reduce((sum, d) => sum + d.uHeight, 0)
/** Racks named in the capacity alert; the others are counted */
const MAX_NAMED = 5

/** Rack elevation for FC SAN mode: server racks, then the network racks of both fabrics. */
export function FCRackElevationTab() {
  const { t } = useTranslation()
  const bom = useFCResultStore(useShallow((s) => s.bom))
  const racks = useMemo(() => (bom ? fcRacks(bom) : []), [bom])
  const [choice, setChoice] = useState('0')
  const [reordered, setReordered] = useState<{ rack: Rack; devices: RackDevice[] } | null>(null)

  // A smaller design may no longer have the chosen rack
  const rack = racks.find((r) => r.key === choice) ?? racks[0]

  if (!bom || !rack) {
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

  const devices = reordered?.rack === rack ? reordered.devices : rack.devices
  const usedU = usedUnits(devices)
  const tooFull = racks.filter((r) => usedUnits(r.devices) > r.rackU)

  return (
    <div className="flex h-full flex-col">
      <div className="h-12 flex items-center gap-2 px-4 border-b">
        <span className="text-sm font-medium shrink-0">{t('rack.selectorLabel')}:</span>
        <Select value={rack.key} onValueChange={setChoice}>
          <SelectTrigger className="w-56 h-9" aria-label={t('hpc.selectRack')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {racks.map((r) => (
              <SelectItem key={r.key} value={r.key}>{rackTitle(r, t)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <RackCapacityBadge usedU={usedU} totalU={rack.rackU} />
        <RackViewToggle />
      </div>
      {tooFull.length > 0 && (
        <div className="px-4 pt-3">
          <Alert variant="destructive" role="alert">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('bom.violationRackCapacityTitle')}</AlertTitle>
            <AlertDescription>
              {tooFull.slice(0, MAX_NAMED).map((r) => `${rackTitle(r, t)} (${usedUnits(r.devices)}U / ${r.rackU}U)`).join(', ')}
              {tooFull.length > MAX_NAMED && `, +${tooFull.length - MAX_NAMED}`}
            </AlertDescription>
          </Alert>
        </div>
      )}
      <RackStage design={bom} racks={() => racks} selected={rack.key} onSelect={setChoice}>
        <RackFrame devices={devices} rackUnits={rack.rackU} onReorder={(d) => setReordered({ rack, devices: d })} overflow={usedU > rack.rackU} />
      </RackStage>
    </div>
  )
}
