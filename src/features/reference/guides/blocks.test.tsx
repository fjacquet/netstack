import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/i18n'
import { GuideBlock } from './blocks'
import { FAMILIES } from './families'

describe('GuideBlock', () => {
  it('renders one card per model with its when text', () => {
    const entries = FAMILIES['ethernet-leaf'].entries()
    const when = Object.fromEntries(entries.map((e) => [e.id, `why ${e.id}`]))
    render(<GuideBlock directive={{ kind: 'models', family: 'ethernet-leaf' }} when={when} />)
    expect(screen.getAllByTestId('guide-card')).toHaveLength(entries.length)
    expect(screen.getByText('why S5248F-ON')).toBeTruthy()
  })
  it('renders specs as a table inside an accordion', () => {
    render(<GuideBlock directive={{ kind: 'specs', family: 'ethernet-all' }} when={{}} />)
    const trigger = screen.getByRole('button')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.click()
    return screen.findByRole('table').then((t) => expect(t.textContent).toContain('S5248F-ON'))
  })
  it('renders reach as a table', () => {
    render(<GuideBlock directive={{ kind: 'reach', family: 'ethernet' }} when={{}} />)
    expect(screen.getByRole('table').textContent).toContain('DAC')
  })
})
