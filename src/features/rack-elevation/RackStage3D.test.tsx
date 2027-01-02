/** Which rack the 3D view brings to the front; the view itself is replaced by a stub. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@/i18n'
import { useRackViewStore } from '@/store/rackViewStore'
import { RackStage } from './RackStage'
import type { Rack } from './three/rackRow'

const view = vi.hoisted(() => ({ props: {} as { focused: string | null; rear: boolean; directorsFront: boolean; onPick: (key: string) => void }, broken: false }))
vi.mock('./three/Rack3DView', () => ({
  default: (props: typeof view.props) => {
    if (view.broken) throw new Error('chunk failed')
    view.props = props
    return <div data-testid="view3d" />
  },
}))

const rack = (key: string, number: number): Rack => ({ key, kind: 'server', number, rackU: 42, devices: [], cables: [] })
const stage = (selected: string, racks: Rack[], design: object, onSelect = vi.fn()) => (
  <RackStage racks={() => racks} design={design} selected={selected} onSelect={onSelect}>2D drawing</RackStage>
)

describe('3D stage', () => {
  beforeEach(() => {
    view.broken = false
    act(() => useRackViewStore.getState().setIs3D(true))
  })

  it('opens on the whole row, and the rack already selected can be brought to the front by keyboard', async () => {
    render(stage('0', [rack('0', 1)], {}))
    await screen.findByTestId('view3d')
    expect(view.props.focused).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Server Rack 1 up close' }))
    expect(view.props.focused).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'All racks' }))
    expect(view.props.focused).toBeNull()
  })

  it('follows the rack list, and tells it about a click in the scene', async () => {
    const design = {}
    const racks = [rack('0', 1), rack('1', 2)]
    const onSelect = vi.fn()
    const { rerender } = render(stage('0', racks, design, onSelect))
    await screen.findByTestId('view3d')
    rerender(stage('1', racks, design, onSelect))
    expect(view.props.focused).toBe('1')
    act(() => view.props.onPick('0'))
    expect(onSelect).toHaveBeenCalledWith('0')
  })

  it('goes back to the whole row when the selected rack no longer exists', async () => {
    const { rerender } = render(stage('0', [rack('0', 1), rack('1', 2)], {}))
    await screen.findByTestId('view3d')
    rerender(stage('1', [rack('0', 1), rack('1', 2)], {}))
    rerender(stage('1', [rack('0', 1)], {}))
    expect(view.props.focused).toBeNull()
    expect(screen.queryByRole('button', { name: 'All racks' })).not.toBeInTheDocument()
  })

  it('shows the cabled back of the racks on request', async () => {
    render(stage('0', [rack('0', 1)], {}))
    await screen.findByTestId('view3d')
    expect(view.props.rear).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Back and cables' }))
    expect(view.props.rear).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Front' }))
    expect(view.props.rear).toBe(false)
  })

  it('offers to turn the directors only when the design has some, and remembers it', async () => {
    const plain = [rack('0', 1)]
    const chassis = { id: 'fc-net-a-0', model: 'X7-8', role: 'fc-switch', label: 'Fabric A', uSlot: 1, uHeight: 14, usedPorts: 1, totalPorts: 512 } as const
    const { unmount } = render(stage('0', plain, {}))
    await screen.findByTestId('view3d')
    expect(screen.queryByRole('button', { name: /directors/ })).not.toBeInTheDocument()
    unmount()

    render(stage('0', [{ ...plain[0], devices: [chassis] }], {}))
    await screen.findByTestId('view3d')
    expect(view.props.directorsFront).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Turn directors: ports in front' }))
    expect(view.props.directorsFront).toBe(true)
    expect(useRackViewStore.getState().directorsFront).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Turn directors: ports at the back' }))
    expect(view.props.directorsFront).toBe(false)
  })

  it('a view that cannot load leaves the page usable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    view.broken = true
    render(stage('0', [rack('0', 1)], {}))
    expect(await screen.findByRole('alert')).toHaveTextContent('The 3D view could not be loaded')
    act(() => useRackViewStore.getState().setIs3D(false))
    expect(screen.getByText('2D drawing')).toBeInTheDocument()
  })
})
