import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import '@/i18n'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { HPCRackElevationTab, resolveSelection } from './HPCRackElevationTab'

describe('resolveSelection', () => {
  it('keeps a valid choice', () => {
    expect(resolveSelection('net-1', 2, 3)).toBe('net-1')
  })
  it('falls back to the first fabric rack when there are no compute racks', () => {
    expect(resolveSelection('srv-0', 0, 2)).toBe('net-0')
  })
  it('falls back to the first compute rack when a fabric rack disappeared', () => {
    expect(resolveSelection('net-4', 2, 1)).toBe('srv-0')
  })
})

describe('HPCRackElevationTab', () => {
  it('shows the first fabric rack when frontendBom is null but switches are to be ordered', () => {
    const bom = { ...calculateHPCBOM(DEFAULT_HPC_INPUT), frontendBom: null }
    useHPCResultStore.setState({ bom })
    render(<HPCRackElevationTab />)
    expect(screen.getAllByText(/compute Leaf 1/).length).toBeGreaterThan(0)
  })
})
