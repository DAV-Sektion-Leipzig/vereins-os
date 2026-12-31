import assert from 'node:assert/strict'
import { test } from 'node:test'
import ExcelJS from 'exceljs'
import { exampleWorkbook, HEADER_ROW } from './beispiel-daten.ts'
import { eventKind, formsDate, formsDuration, formsTime, nameList, parseWorkbook } from './sheet.ts'

test('Beispieldatei: vier Zeilen, ohne Fehler, ohne E-Mail', () => {
  const { rows, formatErrors, warnings } = parseWorkbook(exampleWorkbook())
  assert.deepEqual(formatErrors, [])
  assert.deepEqual(warnings, [])
  assert.equal(rows.length, 4)
  assert.deepEqual(rows[0], {
    row: 2, forms_id: '9001', kind: 'training', group: 'Jugendgruppe Test 1', date: '2026-10-13', start_date: null,
    end_date: null, start_time: null, day_category: null, hours: 1.5, location: 'Kletterhalle Test', title: null,
    organizer: null, trainers: ['Lars Lehrer', 'Sam Sechzehn'], children: ['Mia', 'Paula'], remark: 'Beispiel',
  })
  assert.equal(rows[1].date, '2026-12-01')
  assert.equal(rows[1].hours, 2)
  assert.equal(rows[2].day_category, 'at_least_8h')
  assert.deepEqual([rows[3].kind, rows[3].start_date, rows[3].end_date, rows[3].start_time], ['multi_day_trip', '2026-11-06', '2026-11-08', '16:00'])
  assert.ok(!JSON.stringify(rows).includes('@example.test'), 'E-Mail wird nicht gelesen (C-1)')
})

test('Spalten über die Kopfzeile, auch in anderer Reihenfolge; fehlender Kopf = Fehler', () => {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('x')
  ws.addRow([...HEADER_ROW].reverse())
  ws.addRow(['', '[]', '["Anna"]', '', '', '', '', '', 'Weniger als 8 Stunden', '', '05.10.2026', 'Gruppe 3', 'Tagesausflug', '', 7])
  const { rows, formatErrors } = parseWorkbook(wb)
  assert.deepEqual(formatErrors, [])
  assert.equal(rows[0].kind, 'day_trip')
  assert.equal(rows[0].day_category, 'under_8h')

  const wb2 = new ExcelJS.Workbook()
  wb2.addWorksheet('x').addRow(HEADER_ROW.filter((h) => h !== 'Gruppe' && h !== 'Ort'))
  assert.deepEqual(parseWorkbook(wb2).formatErrors, [{ row: 1, message: 'Spaltenkopf fehlt: Gruppe, Ort' }])
})

test('Fehler und Warnungen nennen nur die Form, nicht den Inhalt', () => {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('x')
  ws.addRow(HEADER_ROW)
  ws.addRow([5, '', 'Kaffeekranz', 'G', '31.02.2026', '', 'lang', 'abends', '', '', '', '', '', '', ''])
  ws.addRow([6, '', 'Training', 'G', '01.10.2026', '', 'lang', 'abends', '', '', '', '', '', '', ''])
  const { rows, formatErrors, warnings } = parseWorkbook(wb)
  assert.deepEqual(formatErrors, [{
    row: 2, forms_id: '5', message: 'Art (Spalte C) unbekannt (Form „aaaaaaaaaaa“); Datum (Spalte E) nicht lesbar (Form „99.99.9999“)',
  }])
  assert.deepEqual(warnings.map((w) => w.message), [
    'Beginn (Spalte H) nicht lesbar (Form „aaaaaa“), bleibt leer', 'Dauer (Spalte G) nicht lesbar (Form „aaaa“)',
    'Beginn (Spalte H) nicht lesbar (Form „aaaaaa“), bleibt leer', 'Dauer (Spalte G) nicht lesbar (Form „aaaa“)',
  ])
  assert.equal(rows.length, 1)
})

test('Werte der Forms-Excel', () => {
  assert.equal(eventKind('Wettkampfbetreuung'), 'competition')
  assert.equal(eventKind('wettkampf'), 'competition')
  assert.equal(eventKind('Trainingslager'), 'training_camp')
  assert.equal(eventKind('Kurs'), null)
  assert.equal(formsDate('3/12/2026'), '2026-03-12')
  assert.equal(formsDate('12.03.2026 00:00:00'), '2026-03-12')
  assert.equal(formsDate('2026-03-12'), '2026-03-12')
  assert.equal(formsDate('13/13/2026'), undefined)
  assert.equal(formsTime('16:00'), '16:00')
  assert.equal(formsTime('9.30'), '09:30')
  assert.equal(formsTime('17 Uhr'), '17:00')
  assert.equal(formsTime(0.6875), '16:30')
  assert.equal(formsTime(new Date(Date.UTC(1899, 11, 30, 18, 15))), '18:15')
  assert.equal(formsTime('25:00'), undefined)
  for (const [value, hours] of [['2', 2], ['2,00', 2], ['2,50', 2.5], ['1,5', 1.5], [2.5, 2.5]] as const) {
    assert.deepEqual(formsDuration(value), { day_category: null, hours })
  }
  assert.deepEqual(formsDuration('Mindestens 8 Stunden'), { day_category: 'at_least_8h', hours: null })
  assert.deepEqual(formsDuration('Weniger als 8 Stunden'), { day_category: 'under_8h', hours: null })
  assert.equal(formsDuration(null), null)
  assert.equal(formsDuration('ganztags'), undefined)
  assert.deepEqual(nameList('["Arthur","Benjamin","Lana","Paul"]'), ['Arthur', 'Benjamin', 'Lana', 'Paul'])
  assert.deepEqual(nameList('Max Muster, Erika Beispiel'), ['Max Muster', 'Erika Beispiel'])
  assert.deepEqual(nameList('["Anna", "Ben"'), ['Anna', 'Ben'])
  assert.deepEqual(nameList('[]'), [])
  assert.deepEqual(nameList(null), [])
})

test('Doppelte ID in der Datei = Fehler an der zweiten Zeile', () => {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('x')
  ws.addRow(HEADER_ROW)
  const line = (id: number | string | null) => [id, '', 'Training', 'G', '01.10.2026', 'Halle', 2, '', '', '', '', '', '', '', '']
  for (const id of [642, 'k642', '642', null, null]) ws.addRow(line(id))
  const { rows, formatErrors } = parseWorkbook(wb)
  assert.deepEqual(formatErrors, [{ row: 4, forms_id: '642', message: 'ID steht schon in Zeile 2, bitte eine eigene ID vergeben' }])
  assert.deepEqual(rows.map((r) => r.row), [2, 3, 5, 6])
})

test('Schreibweisen aus 2025: „Ausbildungsfahrt (mehrtägig)“, „vor 16:00 Uhr“, zweistelliges Jahr', () => {
  assert.equal(eventKind('Ausbildungsfahrt (mehrtägig)'), 'training_trip')
  assert.equal(eventKind('Ausbildungsfahrten'), null)
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('x')
  ws.addRow(HEADER_ROW)
  const line = (id: number, start: string, end: string, remark: string) =>
    [id, '', 'Ausbildungsfahrt (mehrtägig)', 'ohne feste Gruppe', start, '', '', 'vor 16:00 Uhr', start, end, '', '', '', '', remark]
  ws.addRow(line(1, '16.05.25', '18.05.25', 'Notiz'))
  ws.addRow(line(2, '04.12.2026', '06.12.2026', ''))
  ws.addRow(line(3, '16.05.24', '18.05.24', ''))
  const { rows, formatErrors, warnings } = parseWorkbook(wb)
  assert.deepEqual(rows.map((r) => [r.date, r.end_date, r.start_time, r.remark]), [
    ['2025-05-16', '2025-05-18', null, 'Notiz Beginn laut Forms: vor 16:00 Uhr.'],
    ['2026-12-04', '2026-12-06', null, 'Beginn laut Forms: vor 16:00 Uhr.'],
  ])
  assert.deepEqual(warnings.map((w) => w.row), [3], 'Hinweis nur für Einsätze, die im Vereins OS abgerechnet werden')
  assert.deepEqual(formatErrors, [{ row: 4, forms_id: '3', message: 'Datum liegt nicht in 2025 oder 2026' }])
})
