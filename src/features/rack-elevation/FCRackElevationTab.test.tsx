import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/i18n'
import { calculateFCBOM } from '@/domain/engine/fc-sizing'
import { DEFAULT_FC_INPUT } from '@/domain/schemas/defaults'
import type { FCSizingInput } from '@/domain/schemas/fc-input'
import { useFCResultStore } from '@/store/fcResultStore'
import { FCRackElevationTab } from './FCRackElevationTab'

Element.prototype.scrollIntoView = vi.fn()

const show = (input: Partial<FCSizingInput> = {}) =>
  act(() => useFCResultStore.setState({ bom: calculateFCBOM({ ...DEFAULT_FC_INPUT, ...input }), violations: [] }))
const choose = (name: string) => {
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
  fireEvent.click(screen.getByRole('option', { name }))
}

describe('FCRackElevationTab', () => {
  beforeEach(() => show())

  it('shows the FC switches in the network rack', () => {
    render(<FCRackElevationTab />)
    expect(screen.queryByText(/Fabric A - G720 #1/)).not.toBeInTheDocument()
    choose('Network Rack 1')
    expect(screen.getAllByText(/Fabric A - G720 #1/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Fabric B - G720 #1/).length).toBeGreaterThan(0)
  })

  it('falls back to the first rack when the selected one disappears', () => {
    render(<FCRackElevationTab />)
    choose('Network Rack 1')
    show({ racks: [{ serverCount: 4 }] })
    expect(screen.getByRole('combobox')).toHaveTextContent('Server Rack 1')
    expect(screen.getAllByText(/Fabric A - G720 #1/).length).toBeGreaterThan(0)
  })

  it('names every rack that is too full, whichever is selected', () => {
    render(<FCRackElevationTab />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    show({ racks: [{ serverCount: 42 }, { serverCount: 43 }] })
    expect(screen.getByRole('alert')).toHaveTextContent('Server Rack 2 (43U / 42U)')
    expect(screen.getByRole('alert')).not.toHaveTextContent('Server Rack 1')
  })

  it('says so when there is no result', () => {
    act(() => useFCResultStore.setState({ bom: null, violations: [] }))
    render(<FCRackElevationTab />)
    expect(screen.getByText('No racks to display')).toBeInTheDocument()
  })
})
