import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import '@/i18n'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ConvergedBOMPanel } from './ConvergedBOMPanel'
import { useConvergedResultStore } from '@/store/convergedResultStore'
import { useConvergedInputStore } from '@/store/convergedInputStore'
import { closCables } from '../kpiTotals'

describe('ConvergedBOMPanel KPI row', () => {
  it('reads tile labels and values from the converged BOM', () => {
    render(<TooltipProvider><ConvergedBOMPanel /></TooltipProvider>)
    const bom = useConvergedResultStore.getState().bom
    expect(bom?.ethernetBom).toBeTruthy()
    const eth = bom!.ethernetBom!
    const tiles = screen.getAllByTestId('kpi-tile')
    const byLabel = (key: string) => within(tiles.find((t) => t.textContent?.includes(key))!)
    const ethSwitches = eth.leafSwitches + eth.spineSwitches + eth.oobSwitches + eth.borderLeafSwitches
    expect(byLabel('Ethernet switches').getByText(String(ethSwitches))).toBeInTheDocument()
    expect(byLabel('FC switches').getByText(String((bom!.fcBom?.fabricASwitches ?? 0) + (bom!.fcBom?.fabricBSwitches ?? 0)))).toBeInTheDocument()
    expect(byLabel('Ethernet cables').getByText(String(closCables(eth)))).toBeInTheDocument()
    expect(byLabel('Network racks').getByText(String(bom!.networkRacks))).toBeInTheDocument()
  })
})

describe('ConvergedBOMPanel with owned switches', () => {
  it.each(['leaf-spine', 'three-tier'] as const)('%s: owned tier is ordered 0 times and labelled', (topology) => {
    act(() => useConvergedInputStore.getState().setInput({ topology, existingSpinesDeployed: true, existingCoreDeployed: true }))
    render(<TooltipProvider><ConvergedBOMPanel /></TooltipProvider>)
    const label = screen.getByText('(existing)')
    expect(label.closest('td')).toHaveTextContent(/^0/)
    act(() => useConvergedInputStore.getState().resetInput())
  })
})
