import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import '@/i18n'
import { HPCBOMPanel } from './HPCBOMPanel'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useHPCInputStore } from '@/store/hpcInputStore'
import { useHPCResultStore } from '@/store/hpcResultStore'

const renderPanel = () => render(<TooltipProvider><HPCBOMPanel /></TooltipProvider>)

describe('HPCBOMPanel', () => {
  beforeEach(() => useHPCInputStore.getState().resetInput())

  it('default input: 8 leafs to order, 16 target spines', () => {
    renderPanel()
    expect(screen.getByTestId('compute-leafs-toOrder').textContent).toBe('8')
    expect(screen.getByTestId('compute-spines-target').textContent).toBe('16')
  })

  it('quoteNodes 0 hides the frontend section', () => {
    act(() => useHPCInputStore.getState().setInput({ quoteNodes: 0 }))
    renderPanel()
    expect(screen.queryByTestId('hpc-frontend')).toBeNull()
  })

  it('default input shows the frontend section', () => {
    renderPanel()
    expect(screen.getByTestId('hpc-frontend')).toBeTruthy()
  })

  it('HPC_RECABLING_REQUIRED renders amber (warning), not red', () => {
    renderPanel()
    act(() =>
      useHPCResultStore.setState({
        advisories: [{ code: 'HPC_RECABLING_REQUIRED', fabric: 'compute', spinesThisPhase: 8, targetSpines: 16 }],
      })
    )
    const alert = screen.getByTestId('hpc-advisories').querySelector('[role="alert"]') as HTMLElement
    expect(alert.className).toContain('38_92%_50%')
    expect(alert.className).not.toContain('destructive')
    expect(within(alert).getByText(/8/)).toBeTruthy()
  })

  it('HPC_NODE_COUNT_EXCEEDS_TARGET renders red (destructive)', () => {
    renderPanel()
    act(() =>
      useHPCResultStore.setState({
        violations: [{ code: 'HPC_NODE_COUNT_EXCEEDS_TARGET', targetNodes: 10, deployedNodes: 8, quoteNodes: 5 }],
      })
    )
    const alert = screen.getByTestId('hpc-violations').querySelector('[role="alert"]') as HTMLElement
    expect(alert.className).toContain('destructive')
  })
})
