import { describe, it, expect, beforeEach } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@/i18n/index'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useConvergedInputStore } from '@/store/convergedInputStore'
import '@/store/convergedResultStore'
import { ConvergedRackElevationTab } from './ConvergedRackElevationTab'

const racks = (n: number) => Array.from({ length: n }, () => ({ serverCount: 4 }))

describe('ConvergedRackElevationTab', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => {}
    Element.prototype.hasPointerCapture = () => false
    useConvergedInputStore.getState().resetInput()
  })

  it('lists shared network racks only, and survives losing the selected one', () => {
    useConvergedInputStore.getState().setInput({ racks: racks(3), hbaPortsPerServer: 2, rackSize: '24U', fcSwitchModel: 'X7-8' })
    render(<TooltipProvider><ConvergedRackElevationTab /></TooltipProvider>)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
    const options = screen.getAllByRole('option').map((o) => o.textContent)
    expect(options).toHaveLength(5) // 3 server racks + 2 network racks
    expect(options.some((o) => /FC/.test(o ?? ''))).toBe(false)

    fireEvent.keyDown(screen.getAllByRole('option')[4], { key: 'Enter' })
    expect(screen.getByText(/Fabric B - X7-8/)).toBeInTheDocument()
    act(() => useConvergedInputStore.getState().setInput({ racks: racks(1) }))
    expect(screen.queryByText(/Fabric B - X7-8/)).not.toBeInTheDocument()
  })
})
