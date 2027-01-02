/** Hands a file to the user as a browser download. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const downloadCsv = (csv: string, filename: string): void =>
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename)
