import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n'
import ReferencePage from './ReferencePage'

describe('ReferencePage', () => {
  it('renders the hardware doc first, keeps the other mounted but hidden, and switches on tab click', async () => {
    render(<ReferencePage />)
    expect(screen.getByRole('heading', { level: 1, name: /HPC \/ AI Hardware Catalog/ })).toBeTruthy()
    const connectors = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true })
    expect(connectors.closest('[role="tabpanel"]')?.getAttribute('hidden')).toBe('until-found')
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Connectors, optics, cables' }), { button: 0 })
    expect(connectors.closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(false)
  })

  it('switches tab on beforematch and labels table regions', () => {
    render(<ReferencePage />)
    const panel = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true }).closest('[role="tabpanel"]')!
    panel.dispatchEvent(new Event('beforematch'))
    return screen.findByRole('tab', { selected: true, name: 'Connectors, optics, cables' }).then(() => {
      expect(document.querySelector('[role="region"][tabindex="0"]')?.getAttribute('aria-label')).toBe('Reference catalogs')
    })
  })
})
