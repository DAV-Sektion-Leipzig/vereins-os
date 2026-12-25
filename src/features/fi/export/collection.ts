// FT24 (US-FI-19, -21, R40–R43): Lastschriftdatei (XML) und Einzugsliste (PDF) aus demselben fi_collection_export;
// im Browser erzeugt und heruntergeladen, nichts wird gespeichert.
import { toast } from 'sonner'
import { fiRpc } from '@/features/fi/rpc'
import { buildPain008, debitProblems, type CollectionExport } from '@/features/fi/export/sepaDebit'
import { downloadBlob } from '@/lib/download'
import type { RpcResult } from '@/lib/rpc'

/** data: Personen, deren Bankverbindung sich seit der Freigabe geändert hat (R43). */
export type CollectionFilesResult = RpcResult<string[], string>

export async function downloadCollectionFiles(runId: string): Promise<CollectionFilesResult> {
  const res = await fiRpc<CollectionExport>('fi_collection_export', { p_run: runId })
  if (res.error) return { data: null, error: res.error.text }
  const data = res.data
  const problems = debitProblems(data)
  if (problems.length > 0) return { data: null, error: problems.join(' ') }
  try {
    const { buildCollectionList } = await import('@/features/fi/export/collectionList')
    const base = `Vertraege_${data.run.month.slice(0, 4)}_${data.run.month.slice(5, 7)}_Lauf${data.run.number}`
    const pdf = await buildCollectionList(data)
    downloadBlob(pdf, `Einzugsliste_${base}.pdf`)
    downloadBlob(new Blob([buildPain008(data)], { type: 'application/xml;charset=utf-8' }), `Lastschriften_${base}.xml`)
  } catch {
    return { data: null, error: 'Die Dateien konnten nicht erzeugt werden. Bitte erneut versuchen.' }
  }
  return { data: data.lines.filter((l) => l.bank_changed).map((l) => `${l.participant_first_name} ${l.participant_last_name}`), error: null }
}

/** Hinweis nach dem Download (H2.3) und Warnung bei geänderter Bankverbindung (R43). */
export function reportCollectionDownload(bankChanged: string[]) {
  toast.success(
    'Einzugsliste und Lastschriftdatei wurden heruntergeladen. Bitte die Lastschriftdatei nach dem Hochladen im Online-Banking von diesem Rechner löschen.',
    { duration: 12_000 },
  )
  if (bankChanged.length > 0) {
    toast.warning(`Bankverbindung seit der Freigabe geändert: ${bankChanged.join(', ')}. Bitte die Lastschriften prüfen.`, {
      duration: 20_000,
    })
  }
}
