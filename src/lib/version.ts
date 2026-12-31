// Modulversionen, Gesamtversion und Umgebung (Testsystem oder Produktiv).
// Modulversionen stehen in versionen.json; die Gesamtversion (Jahr.Monat.Lauf) setzt der Workflow
// „Produktiv ausrollen“ (release.json, entsteht nur dort beim Bauen).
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

export * from '@/lib/umgebung'
