import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReport } from './report.ts'

test('Bericht: Kopf, Meldungen nach Zeile, Zähler', () => {
  const text = buildReport({
    file: '/daten/forms.xlsx', mappingFile: null, projectRef: 'abcdefghijklmnopqrst', settledUntil: '2026-11-30',
    at: new Date('2026-12-26T12:00:00Z'), mode: 'dry-run',
    formatErrors: [{ row: 0, message: 'Zuordnungstabelle, Zeile 2: Gruppe fehlt' }],
    formatWarnings: [{ row: 7, forms_id: '12', message: 'Dauer (Spalte G) nicht lesbar (Form „aaaa“)' }],
    result: { errors: [{ row: 3, forms_id: '8', message: 'Datum fehlt.' }], warnings: [], counts: { events: 4, former_persons: 1 }, written: false },
  })
  assert.match(text, /^# Prüfbericht Import der Anwesenheiten/)
  assert.match(text, /- Zuordnungstabelle: keine/)
  assert.match(text, /## Fehler \(2\)\n\n- Zuordnungstabelle, Zeile 2: Gruppe fehlt\n- Zeile 3 \(ID 8\): Datum fehlt\./)
  assert.match(text, /- Zeile 7 \(ID 12\): Dauer/)
  assert.match(text, /- Einsätze neu: 4/)
  assert.match(text, /- Ehemalige Teilnehmer:innen neu \(Nachname „\(ehemalig\)“\): 1/)
  assert.match(text, /Probelauf – nichts geschrieben/)
})
