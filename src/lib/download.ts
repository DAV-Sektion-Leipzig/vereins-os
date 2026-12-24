/** Datei im Browser herunterladen; nichts wird gespeichert (spec.md FI R21). */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function downloadCsv(csv: string, fileName: string) {
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), fileName)
}
