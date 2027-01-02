import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { useConvergedResultStore } from '@/store/convergedResultStore'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buildConvergedNetworkRacks, buildConvergedServerRack } from './utils/buildConvergedRackDevices'
import { RackFrame } from './RackFrame'
import { RackCapacityBadge } from './RackCapacityBadge'
import { RackStage } from './RackStage'
import { RackViewToggle } from './RackViewToggle'
import { convergedRacks } from './three/rackRow'
import type { RackDevice } from './types'

/**
 * ConvergedRackElevationTab -- rack elevation for converged mode.
 *
 * Server racks hold the leaf or access pair, OOB and servers, plus the FC switches when there is
 * only one server rack. Network racks hold the other Ethernet switches, then the FC switches (CONV-09).
 */
export function ConvergedRackElevationTab() {
  const { t } = useTranslation()

  const bom = useConvergedResultStore(useShallow((s) => s.bom))

  const [selectedRack, setSelectedRack] = useState('0')
  const [devices, setDevices] = useState<RackDevice[]>([])

  // When rack count changes (BOM update), reset to first rack
  useEffect(() => {
    if (!bom) {
      setDevices([])
      setSelectedRack('0')
    }
  }, [bom?.ethernetBom?.racks, bom?.threeTierBom?.racks]) // eslint-disable-line react-hooks/exhaustive-deps

  // Rebuild devices whenever BOM or selectedRack changes
  useEffect(() => {
    if (!bom) {
      setDevices([])
      return
    }
    // Guard: need at least one Ethernet BOM variant
    if (!bom.ethernetBom && !bom.threeTierBom) {
      setDevices([])
      return
    }
    if (selectedRack.startsWith('net-')) {
      setDevices(buildConvergedNetworkRacks(bom)[Number(selectedRack.slice('net-'.length))] ?? [])
    } else {
      const rackIdx = Number(selectedRack)
      setDevices(buildConvergedServerRack(bom, rackIdx < bom.input.racks.length ? rackIdx : 0))
    }
  }, [bom, selectedRack])

  function handleRackChange(value: string) {
    setSelectedRack(value)
  }

  function handleReorder(updated: RackDevice[]) {
    setDevices(updated)
  }

  // Empty state -- no BOM computed yet
  if (!bom || (!bom.ethernetBom && !bom.threeTierBom)) {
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

  const rackUnits = parseInt(bom.input.rackSize)
  const serverRackCount = bom.input.racks.length
  const networkRackCount = bom.networkRacks

  // Compute used U and overflow for the selected rack
  const usedU = devices.reduce((sum, d) => sum + d.uHeight, 0)
  const overflow = usedU > rackUnits

  return (
    <div className="flex h-full flex-col">
      {/* Rack selector bar */}
      <div className="h-12 flex items-center gap-2 px-4 border-b">
        <span className="text-sm font-medium shrink-0">{t('rack.selectorLabel')}:</span>
        <Select
          value={selectedRack}
          onValueChange={handleRackChange}
          aria-label="Select rack to view"
        >
          <SelectTrigger className="w-56 h-9" aria-label="Select rack to view">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {/* Server racks */}
            <SelectGroup>
              <SelectLabel>{t('rack.serverRacks', { defaultValue: 'Server Racks' })}</SelectLabel>
              {Array.from({ length: serverRackCount }, (_, i) => (
                <SelectItem key={`srv-${i}`} value={String(i)}>
                  {t('rack.serverRack', { n: i + 1 })}
                </SelectItem>
              ))}
            </SelectGroup>

            {/* Network racks: Ethernet switches, then FC switches */}
            {networkRackCount > 0 && (
              <SelectGroup>
                <SelectLabel>{t('rack.networkRacks', { defaultValue: 'Network Racks' })}</SelectLabel>
                {Array.from({ length: networkRackCount }, (_, i) => (
                  <SelectItem key={`net-${i}`} value={`net-${i}`}>
                    {t('rack.networkRack', { n: i + 1 })}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
          </SelectContent>
        </Select>
        <RackCapacityBadge usedU={usedU} totalU={rackUnits} />
        <RackViewToggle />
      </div>

      {/* Rack frame with scroll */}
      <RackStage design={bom} racks={() => convergedRacks(bom)} selected={selectedRack} onSelect={handleRackChange}>
        <RackFrame devices={devices} rackUnits={rackUnits} onReorder={handleReorder} overflow={overflow} />
      </RackStage>
    </div>
  )
}
