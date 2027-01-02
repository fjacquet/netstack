import { beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@/i18n'
import { ThemeProvider } from '@/components/theme-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useRackViewStore } from '@/store/rackViewStore'
import { RackElevationTab } from './RackElevationTab'

describe('2D / 3D switch on the rack page', () => {
  beforeEach(() => act(() => useRackViewStore.getState().setIs3D(false)))

  it('starts in 2D; without WebGL, 3D explains itself and 2D stays one click away', async () => {
    render(<ThemeProvider><TooltipProvider><RackElevationTab /></TooltipProvider></ThemeProvider>)
    expect(screen.getByRole('button', { name: '2D' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('region', { name: 'Rack elevation view' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '3D' }))
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('This browser cannot show 3D')
    expect(screen.queryByRole('region', { name: 'Rack elevation view' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '2D' }))
    expect(screen.getByRole('region', { name: 'Rack elevation view' })).toBeInTheDocument()
  })
})
