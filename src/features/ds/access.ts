// Zugriff auf das Dashboard (spec.md DS v0.2 Abschnitt 3): „DS lesen“ in irgendeiner Reichweite ist Voraussetzung;
// Budgetpflege nur mit dem Kennzeichen „darf Budget pflegen“. Die Datenbank prüft beim Lesen und Schreiben erneut.
import { redirect, useRouteLoaderData } from 'react-router-dom'
import { loadActiveReferate } from '@/lib/referate'
import { hasAnyLevel, hasLevel, requireSession, rpcBool, rpcIds } from '@/lib/rights'

export type Referat = { id: string; name: string }

export type DsAccess = {
  /** DS lesen mit Reichweite „alle“ oder Budgetpflege: alle Einzelbuchungen, nicht zugeordnete Buchungen, Prüfung. */
  scopeAll: boolean
  /** Kennzeichen „darf Budget pflegen“. */
  maintain: boolean
  /** Referate aus Reichweite „Referat“ (Sicht „Mein Referat“). */
  myReferate: Referat[]
  /** Alle aktiven Referate (Namen für Sichtwahl und Gesamtbudgets). */
  referate: Referat[]
}

/** Ohne DS ≥ lesen → /kein-zugriff, bevor Daten abgefragt werden. */
export async function loadDsAccess(): Promise<DsAccess> {
  await requireSession()
  if (!(await hasAnyLevel('DS', 'read'))) throw redirect('/kein-zugriff')
  const [scopeAll, maintain, ids, all] = await Promise.all([
    hasLevel('DS', 'read'),
    rpcBool('ad_has_budget_maintain'),
    rpcIds('ad_my_referate', { p_module: 'DS', p_min: 'read' }),
    loadActiveReferate(),
  ])
  return {
    scopeAll: scopeAll || maintain,
    maintain,
    myReferate: all.filter((r) => ids.includes(r.id)),
    referate: all,
  }
}

/** /dashboard/budget/pflege nur mit Budgetpflege. */
export async function requireBudgetMaintain(): Promise<DsAccess> {
  const access = await loadDsAccess()
  if (!access.maintain) throw redirect('/kein-zugriff')
  return access
}

export function useDsAccess(): DsAccess {
  return (
    (useRouteLoaderData('ds') as DsAccess | undefined) ?? { scopeAll: false, maintain: false, myReferate: [], referate: [] }
  )
}

/** Sicht: Referat (id) oder „verein“. */
export type View = { kind: 'referat'; referatId: string } | { kind: 'verein' }

/** Referate, zwischen denen die Sichtwahl wechselt: mit Reichweite „alle“ jedes, sonst die eigenen. */
export function viewReferate(access: DsAccess): Referat[] {
  return access.scopeAll ? access.referate : access.myReferate
}

/** Sicht aus der Adresse; ohne gültige Angabe das eigene Referat, sonst „Verein“ (US-DS-07). */
export function parseView(value: string | null, access: DsAccess): View {
  if (value === 'verein') return { kind: 'verein' }
  const referat = viewReferate(access).find((r) => r.id === value) ?? access.myReferate[0]
  return referat ? { kind: 'referat', referatId: referat.id } : { kind: 'verein' }
}

/** Referat der Seiten Budget und Gruppen: aus der Adresse, sonst das eigene, sonst das erste wählbare; null = keins. */
export function referatFor(sicht: string | null, access: DsAccess): string | null {
  const view = parseView(sicht, access)
  return view.kind === 'referat' ? view.referatId : (access.myReferate[0] ?? viewReferate(access)[0])?.id ?? null
}
