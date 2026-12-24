// Routenschutz und eigene Person. Die Rechte prüft die Datenbank; das Frontend leitet nur um
// (spec.md AD Abschnitt 6, contracts/routes.md).
import { redirect } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

export type ModuleCode = 'AD' | 'SC' | 'EA' | 'GR' | 'EZ' | 'TK' | 'MA' | 'FI' | 'OA' | 'PM' | 'GS' | 'AM' | 'DS'
export type Level = 'none' | 'read' | 'edit' | 'manage'
export type AccessStatus = 'none' | 'invited' | 'active' | 'locked'
export type Scope = 'all' | 'referat'

export type Me = {
  person_id: string
  first_name: string
  preferred_name: string | null
  last_name: string
  access_status: AccessStatus
}

export const LEVELS: Level[] = ['none', 'read', 'edit', 'manage']

export const LEVEL_LABELS: Record<Level, string> = {
  none: 'kein Zugriff',
  read: 'lesen',
  edit: 'bearbeiten',
  manage: 'verwalten',
}

export const SCOPES: Scope[] = ['all', 'referat']

export const SCOPE_LABELS: Record<Scope, string> = {
  all: 'alle',
  referat: 'Referat',
}

/** Ohne Sitzung → /login (US-AD-02 AK5). */
export async function requireSession() {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw redirect('/login')
  return data.session
}

/** Rechteprüfung nicht möglich (Netz, Server): kein „nein“, sondern ein Fehler; die Fehlerseite bietet „Neu laden“ an. */
export class RightsCheckError extends Error {
  constructor(name: string) {
    super(`Rechteprüfung ${name} fehlgeschlagen`)
    this.name = 'RightsCheckError'
  }
}

// Eigene Rechte kurz merken: Rahmen und Seite eines Moduls fragen dieselben Rechte ab, ebenso jeder Filterklick. Es geht nur
// um die Anzeige; beim Lesen und Schreiben prüft die Datenbank jedes Mal neu. Fehler werden nicht gemerkt.
const REMEMBER_MS = 30_000
const remembered = new Map<string, { until: number; answer: Promise<unknown> }>()

/** Gemerkte Rechte verwerfen: bei An- und Abmeldung und auf der Startseite (US-AD-05 AK4). */
export function forgetRights(): void {
  remembered.clear()
}

supabase.auth.onAuthStateChange((event) => {
  if (event !== 'TOKEN_REFRESHED') forgetRights()
})

async function askRights(name: string, args: Record<string, unknown>): Promise<unknown> {
  const key = `${name} ${JSON.stringify(args)}`
  const known = remembered.get(key)
  if (known && known.until > Date.now()) return known.answer
  const answer = (async () => {
    const { data, error } = await supabase.rpc(name, args)
    if (error) throw new RightsCheckError(name)
    return data as unknown
  })()
  const entry = { until: Date.now() + REMEMBER_MS, answer }
  remembered.set(key, entry)
  answer.catch(() => {
    if (remembered.get(key) === entry) remembered.delete(key)
  })
  return answer
}

/**
 * Ja/Nein-Funktion der Datenbank zu den eigenen Rechten, 30 Sekunden gemerkt. Wirft bei einem Fehler, damit eine Störung
 * nicht als fehlendes Recht erscheint.
 */
export async function rpcBool(name: string, args: Record<string, unknown> = {}): Promise<boolean> {
  return (await askRights(name, args)) === true
}

/** Liste von IDs aus einer Rechtefunktion, z. B. ad_my_referate. Wirft bei einem Fehler wie rpcBool. */
export async function rpcIds(name: string, args: Record<string, unknown>): Promise<string[]> {
  const data = await askRights(name, args)
  return Array.isArray(data) ? (data as string[]) : []
}

/** Ohne Stufe → /kein-zugriff, bevor Daten geladen werden (US-AD-05 AK3). */
export async function requireLevel(module: ModuleCode, min: Level) {
  await requireSession()
  if (!(await hasLevel(module, min))) throw redirect('/kein-zugriff')
}

/** Prüft eine Stufe ohne Umleitung, z. B. für Schreibknöpfe. Die Datenbank prüft beim Schreiben erneut. */
export async function hasLevel(module: ModuleCode, min: Level): Promise<boolean> {
  return rpcBool('ad_has_level', { p_module: module, p_min: min })
}

/** Recht in irgendeiner Reichweite (alle oder Referat), z. B. für Navigation und /ea (spec.md AD Abschnitt 6). */
export async function hasAnyLevel(module: ModuleCode, min: Level): Promise<boolean> {
  return rpcBool('ad_has_any_level', { p_module: module, p_min: min })
}

/**
 * Zugang zu den Seiten Eigenschafts- und Qualifikationsarten (US-EA-15, T051): unter /ad mit AD ≥ lesen,
 * unter /ea mit EA = verwalten; sonst /kein-zugriff, bevor Daten geladen werden.
 */
export type TypesGate = 'AD' | 'EA'

export async function requireTypesAccess(gate: TypesGate) {
  if (gate === 'AD') return requireLevel('AD', 'read')
  await requireSession()
  if (!(await hasLevel('EA', 'manage'))) throw redirect('/kein-zugriff')
}

/** Qualifikationsarten pflegen: Admin oder Geschäftsstelle (AD ≥ bearbeiten oder EA = verwalten). */
export async function canEditQualificationTypes(): Promise<boolean> {
  return rpcBool('ad_can_edit_qualification_types')
}

/** Eigene Person und eigener Zugang (ad_me); null ohne Zugang. */
export async function loadMe(): Promise<Me | null> {
  const { data, error } = await supabase.rpc('ad_me')
  if (error || !Array.isArray(data) || data.length === 0) return null
  return data[0] as Me
}
