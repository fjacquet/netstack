import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import i18n from '@/i18n'
import ReferencePage from './ReferencePage'

const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent)

describe('ReferencePage', () => {
  it('lists the guides of each mode', () => {
    const eth = render(<ReferencePage mode="ethernet" />)
    expect(tabs()).toEqual(['Ethernet guide', 'Ethernet cables and optics'])
    eth.unmount()
    const fc = render(<ReferencePage mode="fc" />)
    expect(tabs()).toEqual(['FC guide', 'FC optics'])
    fc.unmount()
    render(<ReferencePage mode="converged" />)
    expect(tabs()).toEqual(['Ethernet guide', 'FC guide', 'Ethernet cables and optics', 'FC optics'])
  })

  it('shows the first guide with its four sections as cards', () => {
    render(<ReferencePage mode="ethernet" />)
    expect(screen.getByRole('heading', { level: 1, name: /Ethernet/ })).toBeTruthy()
    for (const h of ['In brief', 'Which model to choose?', 'Cables and optics: what, when', 'Full specifications']) {
      expect(screen.getByRole('heading', { level: 2, name: h })).toBeTruthy()
    }
    expect(screen.getAllByTestId('guide-card').length).toBeGreaterThan(0)
  })

  it('renders no noise marks, paths or links', () => {
    for (const mode of ['ethernet', 'fc', 'converged'] as const) {
      const { container, unmount } = render(<ReferencePage mode={mode} />)
      expect(container.textContent).not.toMatch(/✅|⚠️|❌|src\/|https?:|ADR/)
      unmount()
    }
  })

  it('keeps the other panel mounted but hidden, and switches on tab click', () => {
    render(<ReferencePage mode="ethernet" />)
    const cables = screen.getByRole('heading', { level: 1, name: /cables/i, hidden: true })
    const panel = cables.closest('[role="tabpanel"]')!
    expect(panel.getAttribute('hidden')).toBe('until-found')
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Ethernet cables and optics' }), { button: 0 })
    expect(panel.hasAttribute('hidden')).toBe(false)
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Ethernet guide' }), { button: 0 })
    expect(panel.getAttribute('hidden')).toBe('until-found')
  })

  it('switches tab on beforematch and labels table regions uniquely', async () => {
    render(<ReferencePage mode="ethernet" />)
    const panel = screen.getByRole('heading', { level: 1, name: /cables/i, hidden: true }).closest('[role="tabpanel"]')!
    panel.dispatchEvent(new Event('beforematch'))
    await screen.findByRole('tab', { selected: true, name: 'Ethernet cables and optics' })
    const names = [...document.querySelectorAll('[role="region"][tabindex="0"]')].map((r) => r.getAttribute('aria-label'))
    expect(names.length).toBeGreaterThan(1)
    expect(names.every(Boolean)).toBe(true)
    expect(new Set(names).size).toBe(names.length)
  })

  it('wraps tables in a glass card', () => {
    render(<ReferencePage mode="ethernet" />)
    const region = document.querySelector('[role="region"][tabindex="0"]')!
    expect(region.className).toContain('backdrop-blur-md')
    expect(region.className).toContain('bg-card/70')
  })

  it('resets to the first guide when the mode changes', () => {
    const { rerender } = render(<ReferencePage mode="converged" />)
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'FC optics' }), { button: 0 })
    rerender(<ReferencePage mode="ethernet" />)
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Ethernet guide')
  })

  it('re-renders in the new language, falling back to English until that locale has content', async () => {
    render(<ReferencePage mode="ethernet" />)
    await i18n.changeLanguage('fr')
    try {
      // Task 4 switches this to the French heading; until then the en content is the fallback
      expect(screen.getByRole('heading', { level: 2, name: 'In brief' })).toBeTruthy()
      expect(tabs()[0]).not.toBe('Ethernet guide')
    } finally {
      await i18n.changeLanguage('en')
      cleanup()
    }
  })
})
