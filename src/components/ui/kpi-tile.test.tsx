import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Network } from 'lucide-react'
import { KpiTile } from './kpi-tile'

describe('KpiTile', () => {
  it('renders value, label and a role gradient icon wrapper', () => {
    render(<KpiTile role="spine" icon={Network} value={12} label="Spines" />)
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('Spines')).toBeInTheDocument()
    expect(screen.getByTestId('kpi-icon').className).toContain('role-gradient-spine')
  })
})
