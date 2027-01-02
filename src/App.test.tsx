/** Profiles, forms and the PDF button as the user meets them, in the whole app. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { HashRouter } from 'react-router-dom'
import '@/i18n'
import App from './App'
import { saveProfile } from '@/domain/profiles/profileService'
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_FC_INPUT } from '@/domain/schemas/defaults'
import { useConvergedInputStore } from '@/store/convergedInputStore'
import { useFCInputStore } from '@/store/fcInputStore'
import { useInputStore } from '@/store/inputStore'

Element.prototype.scrollIntoView = vi.fn()

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ offlineReady: [false, () => {}], needRefresh: [false, () => {}], updateServiceWorker: () => {} }),
}))
vi.mock('@/features/export/exportPdf', () => ({ generatePdfBlob: () => Promise.reject(new Error('no')) }))

const open = (hash: string) => {
  window.location.hash = hash
  return render(<HashRouter><App /></HashRouter>)
}
const openProfiles = (container: HTMLElement) =>
  fireEvent.click(container.querySelector('.lucide-folder-open')?.closest('button') as HTMLElement)
const loadFirst = () => fireEvent.click(screen.getByRole('button', { name: 'Load' }))

describe('the app', () => {
  beforeEach(() => {
    localStorage.clear()
    act(() => useInputStore.getState().resetInput())
  })
  afterEach(() => vi.restoreAllMocks())

  it('loading a profile with the form open refreshes the form, so a later click cannot undo it', () => {
    saveProfile({ name: 'P', mode: 'ethernet', inputState: { ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 7 }], leafModel: 'S5224F-ON', rackSize: '24U' } })
    const { container } = open('#/input')
    expect(screen.getByTestId('rack-count')).toHaveValue(3)
    openProfiles(container)
    loadFirst()
    expect(screen.getByTestId('rack-count')).toHaveValue(1)
    fireEvent.click(screen.getByTestId('racks-adjacent-toggle'))
    expect(useInputStore.getState().input).toMatchObject({ leafModel: 'S5224F-ON', rackSize: '24U', racks: [{ serverCount: 7 }], racksAdjacent: false })
  })

  it('an old profile is completed from the defaults, not from the screen', () => {
    saveProfile({ name: 'old', mode: 'ethernet', inputState: { racks: [{ serverCount: 7 }] } })
    act(() => useInputStore.getState().setInput({ rackPitchMm: 1500, cableType: 'AOC' }))
    const { container } = open('#/')
    openProfiles(container)
    loadFirst()
    expect(useInputStore.getState().input).toEqual({ ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 7 }] })
  })

  it('a profile that cannot be read says so and changes nothing', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    saveProfile({ name: 'bad', mode: 'ethernet', inputState: { leafModel: 'S9999' } })
    const { container } = open('#/')
    openProfiles(container)
    loadFirst()
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('bad'))
    expect(useInputStore.getState().input).toEqual(DEFAULT_ETH_INPUT)
  })

  it('a refused save keeps the typed name and says so', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const { container } = open('#/')
    openProfiles(container)
    const name = screen.getByLabelText('Profile Name')
    expect(name).toHaveAttribute('maxlength', '100')
    fireEvent.change(name, { target: { value: 'my design' } })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('could not be stored'))
    expect(name).toHaveValue('my design')
  })

  it('a PDF that fails says so', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const { container } = open('#/')
    fireEvent.click(container.querySelector('.lucide-file-text')?.closest('button') as HTMLElement)
    await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining('PDF')))
  })

  it('a number out of range is corrected, and the field shows the value used', async () => {
    open('#/input')
    const field = screen.getByTestId('rack-server-0')
    fireEvent.change(field, { target: { value: '-5' } })
    fireEvent.blur(field)
    await waitFor(() => expect(field).toHaveValue(0))
    expect(useInputStore.getState().input.racks[0]).toEqual({ serverCount: 0 })
  })

  it('typing through several fields with Tab keeps every value', () => {
    vi.useFakeTimers()
    try {
      open('#/input')
      // 100 ms per keystroke: the pause before saving never comes while typing
      const typeIn = (id: string, text: string) => {
        const field = screen.getByTestId(id)
        for (let i = 1; i <= text.length; i++) {
          fireEvent.change(field, { target: { value: text.slice(0, i) } })
          act(() => vi.advanceTimersByTime(100))
        }
        fireEvent.blur(field)
      }
      typeIn('rack-server-0', '30')
      typeIn('rack-server-1', '400')
      typeIn('rack-server-2', '50')
      act(() => vi.advanceTimersByTime(1000))
      expect(useInputStore.getState().input.racks.map((r) => r.serverCount)).toEqual([30, 400, 50])
      expect(screen.getByTestId('rack-server-0')).toHaveValue(30)
    } finally {
      vi.useRealTimers()
    }
  })

  it('two fields changed in quick succession are both kept', async () => {
    open('#/input')
    fireEvent.change(screen.getByTestId('rack-server-0'), { target: { value: '9' } })
    fireEvent.change(screen.getByTestId('rack-pitch-mm'), { target: { value: '800' } })
    await waitFor(() => expect(useInputStore.getState().input.rackPitchMm).toBe(800))
    expect(useInputStore.getState().input.racks[0]).toEqual({ serverCount: 9 })
  })

  it('FC SAN has a rack page too', () => {
    saveProfile({ name: 'san', mode: 'fc', inputState: DEFAULT_FC_INPUT })
    const { container } = open('#/rack')
    openProfiles(container)
    loadFirst()
    expect(screen.getByRole('link', { name: 'Rack Elevation' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Rack elevation view' })).not.toHaveTextContent('OOB')
  })

  it.each([
    ['fc', DEFAULT_FC_INPUT, useFCInputStore],
    ['converged', DEFAULT_CONVERGED_INPUT, useConvergedInputStore],
  ] as const)('%s: the side of the director ports is asked for directors only, and kept in saved configurations', (mode, defaults, store) => {
    const load = (inputState: Record<string, unknown>) => {
      localStorage.removeItem('netstack-profiles')
      saveProfile({ name: 'P', mode, inputState })
      const { container, unmount } = open('#/input')
      openProfiles(container)
      loadFirst()
      return unmount
    }
    const { directorPorts: _, ...older } = defaults
    const close = load(older)
    expect(store.getState().input.directorPorts).toBe('rear')
    expect(screen.queryByTestId('director-ports-select')).not.toBeInTheDocument()
    close()

    load({ ...older, fcSwitchModel: 'X8-8', directorPorts: 'front' })
    expect(store.getState().input.directorPorts).toBe('front')
    expect(screen.getByTestId('director-ports-select')).toHaveTextContent('In front')
    fireEvent.keyDown(screen.getByTestId('director-ports-select'), { key: 'ArrowDown' })
    fireEvent.click(screen.getByRole('option', { name: 'At the back' }))
    expect(store.getState().input).toMatchObject({ fcSwitchModel: 'X8-8', directorPorts: 'rear' })
  })
})
