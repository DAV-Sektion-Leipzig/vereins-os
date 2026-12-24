// Seitenweise Listen: Adresse mit einer Seitenzahl, die es nicht (mehr) gibt.
import { redirect } from 'react-router-dom'

/**
 * Leitet auf Seite 1 mit denselben Filtern um, wenn `?seite=` hinter dem Ende der Liste liegt (alter Link, inzwischen
 * weniger Einträge). Die Schnittstelle meldet das als Fehler PGRST103, es ist aber keine Störung.
 */
export function redirectBeyondLastPage(url: URL, page: number, result: { data: unknown[] | null; error: { code?: string } | null }) {
  if (page <= 1) return
  if (result.error ? result.error.code !== 'PGRST103' : (result.data?.length ?? 0) > 0) return
  const params = new URLSearchParams(url.search)
  params.delete('seite')
  const query = params.toString()
  throw redirect(query ? `${url.pathname}?${query}` : url.pathname)
}
