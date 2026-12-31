// Fiktive Beispieldatei für den Import der Anwesenheiten (spec.md EZ v0.8 Abschnitt 7a; T32), im Aufbau der Forms-Excel
// (Q3, Q4a–Q4f). Gruppe, Ort und Personen aus dem Seed (Jugendgruppe Test 1, Kletterhalle Test, Lars Lehrer, Sam Sechzehn,
// Mia Fiktiv); „Paula“ gibt es nicht und wird ehemalige Teilnehmer:in. E-Mail nur @example.test.
import ExcelJS from 'exceljs'

export const HEADER_ROW = [
  'ID', 'E-Mail', 'Art', 'Gruppe', 'Datum', 'Ort', 'Dauer', 'Beginn', 'Startdatum', 'Enddatum', 'Bezeichnung', 'Organisator',
  'TN_Kinder', 'TN_Trainer:innen', 'Bemerkungen',
]

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d))

export function exampleWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Sheet1')
  ws.addRow(HEADER_ROW)
  ws.addRow([9001, 'erfasser@example.test', 'Training', 'Jugendgruppe Test 1', utc(2026, 10, 13), 'Kletterhalle Test', '1,5', null,
    null, null, null, null, '["Mia","Paula"]', '["Lars Lehrer","Sam Sechzehn"]', 'Beispiel'])
  ws.addRow([9002, 'erfasser@example.test', 'Training', 'Jugendgruppe Test 1', '01.12.2026', 'Kletterhalle Test', 2, null,
    null, null, null, null, '["Mia"]', '["Lars Lehrer"]', null])
  ws.addRow([9003, 'erfasser@example.test', 'Tagesausflug', 'Jugendgruppe Test 1', utc(2026, 10, 17), null, 'Mindestens 8 Stunden',
    null, null, null, 'Ausflug Fels', 'Lars Lehrer', '["Mia","Paula"]', '["Lars Lehrer"]', null])
  ws.addRow([9004, 'erfasser@example.test', 'Mehrtagesfahrt', 'Jugendgruppe Test 1', null, null, null, '16:00',
    utc(2026, 11, 6), utc(2026, 11, 8), 'Hüttenwochenende', 'Lars Lehrer', '["Mia"]', '["Lars Lehrer","Sam Sechzehn"]', null])
  return wb
}
