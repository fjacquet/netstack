import { describe, it, expect, vi } from 'vitest'
import { calculateHPCBOM } from '@/domain/engine/hpc-sizing'
import { DEFAULT_HPC_INPUT } from '@/domain/schemas/defaults'

vi.mock('@react-pdf/renderer', () => ({
  pdf: () => ({ toBlob: () => Promise.resolve(new Blob(['test'], { type: 'application/pdf' })) }),
  Document: ({ children }: { children: unknown }) => children,
  Page: ({ children }: { children: unknown }) => children,
  View: ({ children }: { children: unknown }) => children,
  Text: ({ children }: { children: unknown }) => children,
  Image: () => null,
  StyleSheet: { create: (s: unknown) => s },
  Font: { register: () => {} },
}))

describe('generateHPCPdfBlob', () => {
  it('returns a PDF Blob', async () => {
    const { generateHPCPdfBlob } = await import('./exportHPCPdf')
    const blob = await generateHPCPdfBlob(calculateHPCBOM(DEFAULT_HPC_INPUT))
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('application/pdf')
  })
})
