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
      const names = [...document.querySelectorAll('[role="region"][tabindex="0"]')].map((r) => r.getAttribute('aria-label'))
      expect(names.length).toBeGreaterThan(1)
      expect(names.every(Boolean)).toBe(true)
      expect(new Set(names).size).toBe(names.length)
    })
  })

  it('hides the inactive panel again when switching back', () => {
    render(<ReferencePage />)
    const conn = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true }).closest('[role="tabpanel"]')!
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Connectors, optics, cables' }), { button: 0 })
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Hardware catalog' }), { button: 0 })
    expect(conn.getAttribute('hidden')).toBe('until-found')
  })
})
