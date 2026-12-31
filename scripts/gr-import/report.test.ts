import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReport, formatFinding } from './report.ts'

test('Meldung mit Blatt und Zeile', () => {
  assert.equal(formatFinding({ sheet: 'Murmeltiere', row: 4, message: 'IBAN ungültig.' }), 'Blatt „Murmeltiere“, Zeile 4: IBAN ungültig.')
  assert.equal(formatFinding({ sheet: 'Unbekannt', row: 0, message: 'Gruppe fehlt.' }), 'Blatt „Unbekannt“: Gruppe fehlt.')
})

test('Bericht: Fehler sortiert, Zähler, Hinweis zur Nacharbeit', () => {
  const report = buildReport({
    file: '/daten/bestand.xlsx', projectRef: 'abcdefghijklmnopqrst', importDate: '2026-12-26', sheets: [],
    at: new Date('2026-12-25T12:00:00Z'), mode: 'dry-run',
    formatErrors: [{ sheet: 'Murmeltiere', row: 8, message: 'Geburtsdatum (Spalte D) nicht lesbar' }],
    formatWarnings: [],
    result: {
      errors: [{ sheet: 'Murmeltiere', row: 4, message: 'IBAN ungültig.', code: 'GR_IBAN_INVALID' }],
      warnings: [{ sheet: 'Kletterexxen', row: 3, message: 'Das Kind ist schon Teilnehmer:in dieser Gruppe. Zeile übersprungen.' }],
      counts: { memberships: 2, skipped: 1, health_notes: 1 },
      written: false,
    },
  })
  assert.match(report, /^# Prüfbericht Import der Teilnehmer:innen/)
  assert.match(report, /Datum für Fotoerlaubnis und Einwilligung: 26\.12\.2026/)
  assert.match(report, /Tabellenblätter: alle\n/)
  assert.match(report, /## Fehler \(2\)\n\n- Blatt „Murmeltiere“, Zeile 4: IBAN ungültig\.\n- Blatt „Murmeltiere“, Zeile 8:/)
  assert.match(report, /## Warnungen \(1\)/)
  assert.match(report, /- Teilnahmen neu \(je mit Vertrag\): 2/)
  assert.match(report, /- Zeilen übersprungen \(schon Teilnehmer:in\): 1/)
  assert.match(report, /- Gesundheitsangaben \(Inhalt nicht im Bericht\): 1/)
  assert.match(report, /Nacharbeit: Gruppenleitung/)
})
