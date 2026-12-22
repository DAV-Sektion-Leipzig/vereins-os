// Modulversionen, Gesamtversion und Umgebung (Testsystem oder Produktiv).
// Modulversionen stehen in versionen.json; die Gesamtversion (Jahr.Monat.Lauf) setzt der Workflow
// „Übergabe nach Produktiv“ (release.json, nur auf dem Branch „produktiv“).
import versionen from '../../versionen.json'
import type { ModuleCode } from '@/lib/rights'

export type Modulversion = {
  code: ModuleCode
  name: string
  version: string
  aenderungen: { version: string; datum: string; text: string }[]
}

export const MODULVERSIONEN: Modulversion[] = Object.entries(versionen.module).map(([code, m]) => ({
  code: code as ModuleCode,
  ...m,
}))

export function modulversion(code: ModuleCode): string | undefined {
  return MODULVERSIONEN.find((m) => m.code === code)?.version
}

export const BUILD = __BUILD_INFO__

// Project Ref von vereins-os-prod (kein Secret; steht in der PROD-URL und in supabase/seed.sh).
const PROD_PROJECT_REF = 'bihzvargwycqdpdxysvo'

/** Spricht dieser Build mit der Datenbank PROD? Entscheidend dafür, ob echte Daten im Spiel sind. */
export function datenbankProduktiv(url: string | undefined = import.meta.env.VITE_SUPABASE_URL): boolean {
  try {
    return new URL(url ?? '').host.split('.')[0] === PROD_PROJECT_REF
  } catch {
    return false
  }
}

/**
 * Umgebung nach der Datenbank, mit der das Frontend spricht:
 * - produktiv: Supabase PROD (Worker für Produktiv, Branch „produktiv“)
 * - test: Branch main auf workers.dev, Supabase TEST
 * - vorschau: Vorschau eines anderen Branches, Supabase TEST
 * - lokal: `npm run dev`, Supabase TEST oder lokaler Stack
 */
export type Umgebung = 'produktiv' | 'test' | 'vorschau' | 'lokal'

export function umgebung(): Umgebung {
  if (datenbankProduktiv()) return 'produktiv'
  if (import.meta.env.DEV) return 'lokal'
  if (BUILD.branch && BUILD.branch !== 'main') return 'vorschau'
  return 'test'
}

/**
 * Widerspruch in der Einrichtung, den alle sehen sollen (rotes Band), oder null.
 * Der Worker für Produktiv setzt VITE_UMGEBUNG=produktiv und baut den Branch „produktiv“ (mit release.json).
 */
export function umgebungsfehler(): string | null {
  const build = import.meta.env.VITE_UMGEBUNG === 'produktiv'
  const db = datenbankProduktiv()
  if (db && !build) return 'Dieser Stand ist nicht für Produktiv gebaut, nutzt aber die Produktiv-Datenbank.'
  if (build && !db) return 'Produktiv ist mit der Test-Datenbank verbunden.'
  if (db && !BUILD.release) return 'Produktiv ohne freigegebene Version.'
  return null
}

export const UMGEBUNG_NAME: Record<Umgebung, string> = {
  produktiv: 'Produktiv',
  test: 'Testsystem',
  vorschau: 'Vorschau',
  lokal: 'Lokal',
}

export function formatDatum(iso: string): string {
  const [j, m, t] = iso.slice(0, 10).split('-')
  return `${t}.${m}.${j}`
}
