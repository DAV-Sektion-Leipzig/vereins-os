// Zuordnungstabelle für den Import der Anwesenheiten (spec.md EZ v0.8 Abschnitt 7a): CSV mit „;“, Kopfzeile
// „Art;Gruppe;Forms;Vereins OS“. Liegt lokal neben der Excel, nie im Repository (sie kann Namen enthalten).
import type { Finding } from './sheet.ts'

export type Mapping = {
  groups: Record<string, string>
  locations: Record<string, string>
  /** Schlüssel „<Forms-Gruppe>|<Vorname>“, klein geschrieben */
  children: Record<string, string>
  /** Schlüssel Vor- und Nachname, klein geschrieben, Leerzeichen zusammengefasst */
  persons: Record<string, string>
  /** Gruppen ohne eigene Teilnehmer:innen: Kinder werden in allen Gruppen gesucht */
  open_groups: string[]
}

/** Werte der Spalte „Gruppe“, klein geschrieben (Product Owner 31.12.2026) */
export const OPEN_GROUPS = ['kader', 'ohne feste gruppe']

export const emptyMapping = (): Mapping => ({ groups: {}, locations: {}, children: {}, persons: {}, open_groups: [...OPEN_GROUPS] })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const key = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')

export function parseMapping(content: string): { mapping: Mapping; errors: Finding[] } {
  const mapping = emptyMapping()
  const errors: Finding[] = []
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/)
  const error = (line: number, message: string) => errors.push({ row: 0, message: `Zuordnungstabelle, Zeile ${line}: ${message}` })

  const header = (lines[0] ?? '').split(';').map((x) => x.trim().toLowerCase())
  if (header[0] !== 'art' || header.length < 4) {
    error(1, 'Kopfzeile „Art;Gruppe;Forms;Vereins OS“ fehlt')
    return { mapping, errors }
  }
  lines.slice(1).forEach((line, i) => {
    const n = i + 2
    if (line.trim() === '') return
    const [art = '', group = '', forms = '', target = ''] = line.split(';').map((x) => x.trim())
    if (forms === '' || target === '') {
      error(n, '„Forms“ oder „Vereins OS“ leer')
      return
    }
    switch (art.toLowerCase()) {
      case 'gruppe':
        mapping.groups[key(forms)] = target
        break
      case 'ort':
        mapping.locations[key(forms)] = target
        break
      case 'kind':
        if (group === '') error(n, 'Gruppe fehlt')
        else if (!UUID.test(target)) error(n, 'Person-ID ungültig')
        else mapping.children[`${key(group)}|${key(forms)}`] = target.toLowerCase()
        break
      case 'person':
        if (!UUID.test(target)) error(n, 'Person-ID ungültig')
        else mapping.persons[key(forms)] = target.toLowerCase()
        break
      default:
        error(n, 'Art unbekannt (Gruppe, Ort, Kind oder Person)')
    }
  })
  return { mapping, errors }
}
