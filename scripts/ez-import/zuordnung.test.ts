import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseMapping } from './zuordnung.ts'

const ID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427'

test('Zuordnungstabelle: Gruppe, Ort, Kind, Person', () => {
  const { mapping, errors } = parseMapping(
    `\uFEFFArt;Gruppe;Forms;Vereins OS\nGruppe;;Spiderkids;5a\nOrt;;Halle Nord;Kletterhalle Nord\n` +
    `Kind;Spiderkids; Anna ;${ID.toUpperCase()}\nPerson;;Max  Muster;${ID}\n\n`,
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(mapping, {
    groups: { spiderkids: '5a' },
    locations: { 'halle nord': 'Kletterhalle Nord' },
    children: { 'spiderkids|anna': ID },
    persons: { 'max muster': ID },
    open_groups: ['kader', 'ohne feste gruppe'],
  })
})

test('Zuordnungstabelle: Fehler mit Zeile, ohne Inhalt', () => {
  const { errors } = parseMapping('Art;Gruppe;Forms;Vereins OS\nKind;;Anna;x\nPerson;;Max;keine-id\nTier;;a;b\nOrt;;;\n')
  assert.deepEqual(errors.map((e) => e.message), [
    'Zuordnungstabelle, Zeile 2: Gruppe fehlt',
    'Zuordnungstabelle, Zeile 3: Person-ID ungültig',
    'Zuordnungstabelle, Zeile 4: Art unbekannt (Gruppe, Ort, Kind oder Person)',
    'Zuordnungstabelle, Zeile 5: „Forms“ oder „Vereins OS“ leer',
  ])
  assert.deepEqual(parseMapping('a,b\n').errors.map((e) => e.message), ['Zuordnungstabelle, Zeile 1: Kopfzeile „Art;Gruppe;Forms;Vereins OS“ fehlt'])
})
