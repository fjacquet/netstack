/** The PDF button hands each export the picture of the design being exported, in every mode with a diagram. */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/i18n'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider } from '@/components/theme-provider'
import type { AppMode } from '@/domain/schemas/mode'
import { useConvergedInputStore } from '@/store/convergedInputStore'
import { useInputStore } from '@/store/inputStore'
import { TopBar } from './TopBar'

const calls = vi.hoisted(() => ({ args: [] as unknown[] }))
const record = vi.hoisted(() => (...args: unknown[]) => {
  calls.args = args.slice(1)
  return Promise.resolve(new Blob())
})
vi.mock('@/features/export/exportPdf', () => ({ generatePdfBlob: record }))
vi.mock('@/features/export/exportThreeTierPdf', () => ({ generateThreeTierPdfBlob: record }))
vi.mock('@/features/export/exportConvergedPdf', () => ({ generateConvergedPdfBlob: record }))
vi.mock('@/features/export/exportFCPdf', () => ({ generateFCPdfBlob: record }))
vi.mock('@/features/topology', () => ({
  getTopologyPng: (bom: object | null, slot = 'main') =>
    bom ? `${'coreSwitches' in bom ? 'three-tier' : 'spineSwitches' in bom ? 'clos' : 'fc'}-${slot}` : undefined,
}))

async function exportPdf(mode: AppMode) {
  const { container } = render(
    <ThemeProvider><TooltipProvider><TopBar mode={mode} onModeChange={() => {}} profilesOpen={false} onToggleProfiles={() => {}} onProfileLoaded={() => {}} /></TooltipProvider></ThemeProvider>,
  )
  calls.args = []
  fireEvent.click(container.querySelector('.lucide-file-text')?.closest('button') as HTMLElement)
  await waitFor(() => expect(calls.args).not.toEqual([]))
  return calls.args
}

describe('pictures handed to the PDF', () => {
  beforeEach(() => {
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    act(() => {
      useInputStore.getState().resetInput()
      useConvergedInputStore.getState().resetInput()
    })
  })

  it('leaf-spine', async () => expect(await exportPdf('ethernet')).toEqual(['clos-main']))

  it('three-tier', async () => {
    act(() => useInputStore.getState().setInput({ topology: 'three-tier' }))
    expect(await exportPdf('ethernet')).toEqual(['three-tier-main'])
  })

  it('FC', async () => expect(await exportPdf('fc')).toEqual(['fc-A', 'fc-B']))

  it('converged three-tier with FC', async () => {
    act(() => useConvergedInputStore.getState().setInput({ topology: 'three-tier', hbaPortsPerServer: 2 }))
    expect(await exportPdf('converged')).toEqual(['three-tier-main', 'fc-A', 'fc-B'])
  })
})
