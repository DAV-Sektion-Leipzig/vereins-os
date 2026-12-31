// Modulversionen aus versionen.json. Getrennt von version.ts, damit die öffentliche Seite /ausleihe die Liste der
// Änderungen nicht mitlädt.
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
