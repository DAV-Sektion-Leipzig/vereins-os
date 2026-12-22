// Zugriff auf die Materialausleihe (spec.md MA v0.2 Abschnitt 3): MA ≥ lesen ist Voraussetzung; bearbeiten für Pflege,
// verwalten zusätzlich für Zurückholen und Löschen. Die Datenbank prüft erneut (RLS, Funktionen; R16).
import { redirect, useRouteLoaderData } from 'react-router-dom'
import { hasLevel, requireSession } from '@/lib/rights'

export type MaAccess = { canEdit: boolean; canManage: boolean }

/** Ohne MA ≥ lesen → /kein-zugriff, bevor Daten abgefragt werden. */
export async function loadMaAccess(): Promise<MaAccess> {
  await requireSession()
  if (!(await hasLevel('MA', 'read'))) throw redirect('/kein-zugriff')
  const [canEdit, canManage] = await Promise.all([hasLevel('MA', 'edit'), hasLevel('MA', 'manage')])
  return { canEdit, canManage }
}

/** Seiten zum Anlegen und Bearbeiten: ohne MA ≥ bearbeiten → /kein-zugriff. */
export async function requireMaEdit(): Promise<MaAccess> {
  const access = await loadMaAccess()
  if (!access.canEdit) throw redirect('/kein-zugriff')
  return access
}

export function useMaAccess(): MaAccess {
  return (useRouteLoaderData('ma') as MaAccess | undefined) ?? { canEdit: false, canManage: false }
}
