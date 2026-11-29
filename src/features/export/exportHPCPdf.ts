import type { HPCBOM } from '@/domain/schemas/hpc-bom'
import type { DocumentProps } from '@react-pdf/renderer'
import React from 'react'

/**
 * Generates a PDF Blob from an HPCBOM.
 * Uses dynamic imports to lazy-load @react-pdf/renderer — it is NOT loaded on page startup.
 */
export async function generateHPCPdfBlob(bom: HPCBOM): Promise<Blob> {
  const [{ pdf }, { HPCNetStackDocument }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('./pdf/HPCNetStackDocument'),
  ])

  // Double-cast: pdf() expects ReactElement<DocumentProps>, our component wraps Document.
  const element = React.createElement(HPCNetStackDocument, { bom }) as unknown as React.ReactElement<DocumentProps>

  return pdf(element).toBlob()
}
