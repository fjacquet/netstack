import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n'
import ReferencePage from './ReferencePage'

describe('ReferencePage', () => {
  it('renders the hardware doc first, keeps the other mounted but hidden, and switches on tab click', async () => {
    render(<ReferencePage mode="hpc" />)
    expect(screen.getByRole('heading', { level: 1, name: /HPC \/ AI Hardware Catalog/ })).toBeTruthy()
    const connectors = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true })
    expect(connectors.closest('[role="tabpanel"]')?.getAttribute('hidden')).toBe('until-found')
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Connectors, optics, cables' }), { button: 0 })
    expect(connectors.closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(false)
  })

  it('switches tab on beforematch and labels table regions', () => {
    render(<ReferencePage mode="hpc" />)
    const panel = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true }).closest('[role="tabpanel"]')!
    panel.dispatchEvent(new Event('beforematch'))
    return screen.findByRole('tab', { selected: true, name: 'Connectors, optics, cables' }).then(() => {
      const names = [...document.querySelectorAll('[role="region"][tabindex="0"]')].map((r) => r.getAttribute('aria-label'))
      expect(names.length).toBeGreaterThan(1)
      expect(names.every(Boolean)).toBe(true)
      expect(new Set(names).size).toBe(names.length)
    })
  })

  it('wraps tables in a glass card', () => {
    render(<ReferencePage mode="hpc" />)
    const region = document.querySelector('[role="region"][tabindex="0"]')!
    expect(region.className).toContain('backdrop-blur-md')
    expect(region.className).toContain('bg-card/70')
  })

  it('hides the inactive panel again when switching back', () => {
    render(<ReferencePage mode="hpc" />)
    const conn = screen.getByRole('heading', { level: 1, name: /Connectors, Optics and Cables/, hidden: true }).closest('[role="tabpanel"]')!
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Connectors, optics, cables' }), { button: 0 })
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Hardware catalog' }), { button: 0 })
    expect(conn.getAttribute('hidden')).toBe('until-found')
  })

  const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent)

  it('lists the documents of each mode', () => {
    const { unmount } = render(<ReferencePage mode="ethernet" />)
    expect(tabs()).toEqual(['Ethernet hardware'])
    expect(screen.getAllByRole('heading', { level: 1 })[0].textContent).toMatch(/Ethernet Hardware Catalog/)
    unmount()
    const fc = render(<ReferencePage mode="fc" />)
    expect(tabs()).toEqual(['FC hardware'])
    fc.unmount()
    const cv = render(<ReferencePage mode="converged" />)
    expect(tabs()).toEqual(['Ethernet hardware', 'FC hardware'])
    cv.unmount()
    render(<ReferencePage mode="hpc" />)
    expect(tabs()).toEqual(['Hardware catalog', 'Connectors, optics, cables', 'Reference architectures'])
  })

  it('resets to the first document when the mode changes', () => {
    const { rerender } = render(<ReferencePage mode="hpc" />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Reference architectures' }), { button: 0 })
    rerender(<ReferencePage mode="ethernet" />)
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Ethernet hardware')
    const panel = screen.getByRole('tabpanel')
    expect(panel.hasAttribute('hidden')).toBe(false)
  })
})
