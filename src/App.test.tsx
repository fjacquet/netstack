/** Profiles, forms and the PDF button as the user meets them, in the whole app. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { HashRouter } from 'react-router-dom'
import '@/i18n'
import App from './App'
import { saveProfile } from '@/domain/profiles/profileService'
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults'
import { useInputStore } from '@/store/inputStore'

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
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('could not be saved'))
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

  it('two fields changed in quick succession are both kept', async () => {
    open('#/input')
    fireEvent.change(screen.getByTestId('rack-server-0'), { target: { value: '9' } })
    fireEvent.change(screen.getByTestId('rack-pitch-mm'), { target: { value: '800' } })
    await waitFor(() => expect(useInputStore.getState().input.rackPitchMm).toBe(800))
    expect(useInputStore.getState().input.racks[0]).toEqual({ serverCount: 9 })
  })
})
