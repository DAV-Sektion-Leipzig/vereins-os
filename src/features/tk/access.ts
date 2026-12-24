// Zugriff auf die Planungshilfe (spec.md TK 3): „TK lesen“ in irgendeiner Reichweite ist Voraussetzung.
// Die Datenbank prüft beim Lesen und Schreiben erneut (RLS, Funktionen); das Frontend blendet nur aus.
import { redirect, useRouteLoaderData } from 'react-router-dom'
import { hasAnyLevel, hasLevel, requireSession, rpcIds } from '@/lib/rights'

export type TkAccess = {
  /** TK ≥ bearbeiten in irgendeiner Reichweite: „Neue Planung“, Kopieren. */
  canEditAny: boolean
  /** TK = verwalten (Geschäftsstelle): Löschen, Abschließen, CSV. */
  canManage: boolean
  /** Referate mit TK ≥ bearbeiten (Referent:in, Freigabe). */
  editReferate: string[]
  canEditAll: boolean
}

/** Ohne TK ≥ lesen → /kein-zugriff, bevor Daten abgefragt werden. */
export async function loadTkAccess(): Promise<TkAccess> {
  await requireSession()
  if (!(await hasAnyLevel('TK', 'read'))) throw redirect('/kein-zugriff')
  const [canEditAll, editReferate, canManage] = await Promise.all([
    hasLevel('TK', 'edit'),
    rpcIds('ad_my_referate', { p_module: 'TK', p_min: 'edit' }),
    hasLevel('TK', 'manage'),
  ])
  return { canEditAny: canEditAll || editReferate.length > 0, canManage, editReferate, canEditAll }
}

export async function requireTkEdit(): Promise<TkAccess> {
  const access = await loadTkAccess()
  if (!access.canEditAny) throw redirect('/kein-zugriff')
  return access
}

export function useTkAccess(): TkAccess {
  return (
    (useRouteLoaderData('tk') as TkAccess | undefined) ?? { canEditAny: false, canManage: false, editReferate: [], canEditAll: false }
  )
}
