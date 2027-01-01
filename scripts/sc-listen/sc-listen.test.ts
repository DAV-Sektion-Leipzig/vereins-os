// Rückimport der Listen (nachtrag-listen.md Teil B): Vergleich, Bericht und Ablauf mit Dateien, die sc-backup selbst schreibt.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import ExcelJS from 'exceljs'
import { type ListName, listSheets } from '../../supabase/functions/sc-backup/listen.ts'
import { RpcError } from '../gr-import/run.ts'
import { checkTogether, columnsFor, compareList, contactPersons, readValue } from './compare.ts'
import { buildReport, type ImportResult, messageFor } from './report.ts'
import { EXIT, type Io, main, parseArgs, type Rpc, UNKNOWN_RESULT_MESSAGE } from './run.ts'

type Cells = Record<string, string | number | Date | null>
const ID = (n: number) => `aa000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const STATUS = '28.12.2026, 02:10 Uhr'

function book(list: ListName, sheets: Record<string, Cells[]>, status = STATUS): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  const notes = wb.addWorksheet('Hinweise')
  notes.addRow([`Liste ${list}`])
  notes.addRow([`Stand der Daten: ${status}`])
  for (const { name, columns } of listSheets(list)) {
    const ws = wb.addWorksheet(name)
    ws.addRow(columns.map((c) => c.head))
    for (const row of sheets[name] ?? []) {
      assert.deepEqual(Object.keys(row).filter((k) => !columns.some((c) => c.head === k)), [], 'Spalte im Test unbekannt')
      ws.addRow(columns.map((c) => row[c.head] ?? null))
    }
  }
  return wb
}
const column = (list: ListName, sheet: string, head: string) => listSheets(list).find((s) => s.name === sheet)!.columns.find((c) => c.head === head)!
const person: Cells = { Kennung: ID(1), Nachname: 'Test', Vorname: 'Toni', PLZ: '04109', Ort: 'Leipzig' }

test('Nur der Unterschied zählt; unveränderte Dateien ergeben nichts', () => {
  assert.deepEqual(compareList('aktive', book('aktive', { Aktive: [person] }), book('aktive', { Aktive: [person] })), { rows: [], errors: [], hints: [] })
  const { rows, errors } = compareList('aktive', book('aktive', { Aktive: [person] }), book('aktive', { Aktive: [{ ...person, Ort: ' Halle ', PLZ: 4109 }] }))
  assert.deepEqual(errors, [])
  assert.equal(rows.length, 1)
  assert.deepEqual([rows[0].id, rows[0].old, rows[0].new], [ID(1), { Ort: 'Leipzig' }, { Ort: 'Halle' }])
})

test('Dateien aus verschiedenen Abzügen: Abbruch (AK5)', () => {
  const result = compareList('aktive', book('aktive', { Aktive: [person] }, '21.12.2026, 02:10 Uhr'), book('aktive', { Aktive: [] }))
  assert.match(result.errors[0].message, /nicht aus demselben Abzug/)
  assert.deepEqual([result.rows, result.hints], [[], []])
})

test('Fehlende Zeile und graue Spalte sind Hinweise (AK3, R50)', () => {
  const original = book('aktive', { Aktive: [person, { ...person, Kennung: ID(2) }] })
  const { rows, errors, hints } = compareList('aktive', original, book('aktive', { Aktive: [{ ...person, Gruppen: 'Neu' }] }))
  assert.deepEqual([rows, errors], [[], []])
  assert.deepEqual(hints.map((h) => [h.row, h.column]), [[2, 'Gruppen'], [3, undefined]])
})

test('Ungültige Werte: Blatt, Zeile, Spalte und Grund, nie der Wert (AK4)', () => {
  const copy = book('aktive', { Aktive: [{ ...person, Geburtsdatum: '31.02.2000', Ehrenamtsstatus: 'geheimwert' }, { Kennung: 'abc', Nachname: 'X' }, { ...person }, { Kennung: ID(9) }] })
  const { errors } = compareList('aktive', book('aktive', { Aktive: [person] }), copy)
  assert.deepEqual(errors.map((e) => [e.sheet, e.row, e.column]), [['Aktive', 2, 'Ehrenamtsstatus'], ['Aktive', 2, 'Geburtsdatum'], ['Aktive', 3, 'Kennung'], ['Aktive', 4, 'Kennung'], ['Aktive', 5, 'Kennung']])
  assert.doesNotMatch(JSON.stringify(errors), /geheimwert|31\.02|abc/)
})

test('Werte: Datum, Uhrzeit, Betrag, IBAN, Auswahl', () => {
  assert.equal(readValue(new Date('2026-12-31T00:00:00Z'), column('aktive', 'Aktive', 'Geburtsdatum')), '2026-12-31')
  const begin = column('gruppen', 'Trainingszeiten', 'Beginn')
  assert.deepEqual([0.75, '17:30', '7.05 Uhr', new Date('1899-12-30T17:30:00Z'), '25:00', null].map((v) => readValue(v, begin)),
    ['18:00:00', '17:30:00', '07:05:00', '17:30:00', undefined, null])
  const amount = column('teilnehmer', 'Verträge', 'Monatsbeitrag in Euro')
  assert.deepEqual([25.5, '25,50 €', '1.250,00', 'viel'].map((v) => readValue(v, amount)), [25.5, 25.5, 1250, undefined])
  assert.equal(readValue('de89 3704 0044 0532 0130 00', column('teilnehmer', 'Verträge', 'IBAN')), 'DE89370400440532013000')
  assert.equal(readValue('AKTIV', column('aktive', 'Aktive', 'Ehrenamtsstatus')), 'aktiv')
  assert.equal(readValue({ error: '#N/A' }, column('aktive', 'Aktive', 'Ort')), undefined)
})

test('Neue Zeilen: vorläufige Kennung, gleiche Zeilen bleiben unterscheidbar, Verweis muss Kennung sein', () => {
  const fn = { Person: 'NEU-1', Funktion: 'Trainer:in' }
  const { rows, errors } = compareList('aktive', book('aktive', {}), book('aktive', {
    Aktive: [{ Kennung: 'neu-1', Nachname: 'Neu', Vorname: 'Nils' }], Funktionen: [fn, fn, { ...fn, Person: 'Nils Neu' }] }))
  assert.equal(rows[0].ref, 'NEU-1')
  assert.notEqual(rows[1].hash, rows[2].hash)
  assert.deepEqual(errors.map((e) => [e.row, e.column]), [[4, 'Person']])
})

test('Kontaktperson mehrerer Kinder: Angaben müssen gleich sein (R53)', () => {
  const contact = (n: number, phone: string | null, id: string | null = ID(n)): Cells =>
    ({ Kennung: id, 'Teilnehmer:in': ID(10 + n), Kontaktperson: ID(50), Nachname: 'Test', Vorname: 'Mama', 'Telefon mobil': phone })
  const original = book('teilnehmer', { Kontakte: [contact(1, '1'), contact(2, '1')] })
  const one = compareList('teilnehmer', original, book('teilnehmer', { Kontakte: [contact(1, '2'), contact(2, '1')] }))
  assert.deepEqual(one.errors.map((e) => [e.row, e.column]), [[3, 'Telefon mobil']])
  const both = compareList('teilnehmer', original, book('teilnehmer', { Kontakte: [contact(1, '2'), contact(2, '2'), contact(3, null, null)] }))
  assert.deepEqual(both.errors, [])
  assert.equal(contactPersons(original).get(ID(1)), ID(50))
})

test('Über alle Dateien: NEU-Kennung doppelt vergeben, Person widersprüchlich geändert (R52)', () => {
  const row = (sheet: string, id: string | null, ref: string | null, values: Record<string, string>) =>
    ({ sheet, row: 2, source: 's', id, ref, hash: 'h', old: {}, new: values })
  const found = checkTogether([row('Aktive', null, 'NEU-1', {}), row('Teilnehmer', null, 'NEU-1', {}), row('Teilnahmen', null, 'NEU-1', {}),
    row('Aktive', ID(1), null, { Ort: 'A' }), row('Kontakte', ID(7), null, { Ort: 'B' })], () => ID(1))
  assert.deepEqual(found.map((f) => [f.sheet, f.column]), [['Teilnehmer', 'Kennung'], ['Kontakte', 'Ort']])
})

const nothing: ImportResult = { errors: [], skipped: [], hints: [], counts: { Aktive: { new: 0, changed: 1, known: 0 } }, written: false }

test('Bericht: Zahlen je Blatt, Meldungen auf Deutsch, Spalte auch bei Meldungen der Module', () => {
  const report = buildReport({ files: ['teilnehmer.xlsx'], projectRef: 'ref', at: new Date('2026-12-31T12:00:00Z'), mode: 'dry-run', errors: [], hints: [], result: {
    ...nothing, errors: [{ sheet: 'Verträge', row: 7, code: 'GR_IBAN_INVALID' }], skipped: [{ sheet: 'Aktive', row: 3, column: 'Ort', code: 'SC_IMPORT_CONFLICT' }] } })
  assert.match(report, /\| Aktive \| 0 \| 1 \| 0 \|/)
  assert.match(report, /Blatt „Verträge“, Zeile 7, Spalte „IBAN“: .*IBAN/)
  assert.match(report, /Zeile 3, Spalte „Ort“: Konflikt: Dieser Wert wurde in der Liste geändert und seit dem Abzug auch im Vereins OS/)
  assert.match(messageFor({ sheet: 'x', row: 1, code: 'SC_IMPORT_DB', detail: '22P02' }), /22P02/)
})

const REF = 'abcdefghijklmnopqrst'
const ARGS = ['--abzug', '/daten/abzug', '--kopie', '/daten/kopie']
function fakeIo(rpc: Rpc, confirm = REF, changed = true) {
  const files: Record<string, string> = {}
  const logs: string[] = []
  const calls: boolean[] = []
  const answers = [`https://${REF}.supabase.co`, 'gs@dav-leipzig.de', confirm]
  const io: Io = {
    exists: async (p) => p === '/daten/kopie/aktive.xlsx',
    readWorkbook: async (p) => book('aktive', { Aktive: [p.includes('kopie') && changed ? { ...person, Ort: 'Halle' } : person] }),
    writeFile: async (p, c) => { files[p] = c },
    ask: async () => answers.shift() ?? '',
    askHidden: async () => 'sb_secret_nur-im-test',
    log: (m) => { logs.push(m) },
    connect: () => async (email, columns, rows, dryRun) => {
      calls.push(dryRun)
      assert.deepEqual(columns, columnsFor(['aktive']))
      return rpc(email, columns, rows, dryRun)
    },
    now: () => new Date('2026-12-31T12:00:00Z'),
    repoRoot: '/repo',
  }
  return { io, files, logs, calls }
}
const PRUEF = '/daten/kopie/listen.pruefbericht.md'

test('Probelauf schreibt nur den Prüfbericht', async () => {
  const f = fakeIo(async () => nothing)
  assert.equal(await main([...ARGS, '--dry-run'], f.io), EXIT.ok)
  assert.deepEqual([Object.keys(f.files), f.calls], [[PRUEF], [true]])
  assert.doesNotMatch(JSON.stringify([f.files, f.logs]), /sb_secret/)
})

test('Lauf: erst Probelauf, dann Bestätigung, dann Schreiben mit Abschlussbericht', async () => {
  const f = fakeIo(async (_e, _c, _r, dry) => ({ ...nothing, written: !dry }))
  assert.equal(await main([...ARGS, '--run'], f.io), EXIT.ok)
  assert.deepEqual(f.calls, [true, false])
  assert.match(f.files['/daten/kopie/listen.abschlussbericht.md'], /Lauf – geschrieben/)
  const wrong = fakeIo(async () => nothing, 'falsch')
  assert.equal(await main([...ARGS, '--run'], wrong.io), EXIT.findings)
  assert.deepEqual(wrong.calls, [true])
})

test('Fehler im Probelauf: kein Schreiben; ohne Änderungen keine Verbindung', async () => {
  const f = fakeIo(async () => ({ ...nothing, errors: [{ sheet: 'Aktive', row: 2, code: 'EA_VALID_RANGE' }] }))
  assert.equal(await main([...ARGS, '--run'], f.io), EXIT.findings)
  assert.deepEqual(f.calls, [true])
  const same = fakeIo(async () => nothing, REF, false)
  assert.equal(await main([...ARGS, '--run'], same.io), EXIT.ok)
  assert.deepEqual(same.calls, [])
})

test('Abbruch der Verbindung beim Schreiben: Ergebnis unbekannt; falscher Zugang wird erklärt', async () => {
  const f = fakeIo(async (_e, _c, _r, dry) => { if (dry) return nothing; throw new Error('fetch failed') })
  assert.equal(await main([...ARGS, '--run'], f.io), EXIT.findings)
  assert.ok(f.logs.at(-1)!.includes(UNKNOWN_RESULT_MESSAGE))
  const user = fakeIo(async () => { throw new RpcError('SC_IMPORT_USER', 'P0001') })
  assert.equal(await main([...ARGS, '--dry-run'], user.io), EXIT.findings)
  assert.match(user.logs.at(-1)!, /Login-Adresse/)
})

test('Aufruf: beide Ordner nötig, verschieden und außerhalb des Repositorys', async () => {
  assert.match(String(parseArgs(['--abzug', '/a', '--dry-run'])), /^Aufruf/)
  assert.match(String(parseArgs([...ARGS, '--dry-run', '--run'])), /^Aufruf/)
  assert.match(String(parseArgs(['--abzug', '/a', '--kopie', '/a/', '--run'])), /verschieden/)
  const f = fakeIo(async () => nothing)
  assert.equal(await main(['--abzug', '/repo/x', '--kopie', '/daten/kopie', '--dry-run'], f.io), EXIT.usage)
})
