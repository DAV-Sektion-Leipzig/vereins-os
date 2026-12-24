// Zugriff auf EA (US-EA-01, spec T10): lesen in irgendeiner Reichweite ist Voraussetzung.
// Die Datenbank prüft beim Lesen und Schreiben erneut (RLS); das Frontend blendet nur aus.
import { redirect, useRouteLoaderData } from 'react-router-dom'
import { hasAnyLevel, hasLevel, requireSession, rpcIds } from '@/lib/rights'

export type EaAccess = {
  /** Geschäftsstelle und Admin: EA = verwalten (Reichweite alle). */
  canManage: boolean
  /** EA ≥ bearbeiten mit Reichweite alle. */
  canEditAll: boolean
  /** Referate, in denen der Nutzer EA ≥ bearbeiten hat (Referent:in). */
  myReferate: string[]
}

/** Ohne EA ≥ lesen → /kein-zugriff, bevor Personendaten abgefragt werden (US-EA-01 AK4). */
export async function loadEaAccess(): Promise<EaAccess> {
  await requireSession()
  if (!(await hasAnyLevel('EA', 'read'))) throw redirect('/kein-zugriff')
  const [canManage, canEditAll, myReferate] = await Promise.all([
    hasLevel('EA', 'manage'),
    hasLevel('EA', 'edit'),
    rpcIds('ad_my_referate', { p_module: 'EA', p_min: 'edit' }),
  ])
  return { canManage, canEditAll, myReferate }
}

/** Für Seiten nur mit verwalten (Gremien, Stammdaten, Arten): sonst → /kein-zugriff (US-EA-01 AK5). */
export async function requireEaManage() {
  if (!(await hasLevel('EA', 'manage'))) throw redirect('/kein-zugriff')
  return null
}

export function useEaAccess(): EaAccess {
  return (useRouteLoaderData('ea') as EaAccess | undefined) ?? { canManage: false, canEditAll: false, myReferate: [] }
}
