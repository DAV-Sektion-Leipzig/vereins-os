import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ImportResult } from './report.ts'
import { berlinToday, EXIT, insideRepo, main, parseArgs, projectRef, RpcError, UNKNOWN_RESULT_MESSAGE, type Io, type Rpc } from './run.ts'
import type { ParseResult } from './sheet.ts'

const URL_TEST = 'https://abcdefghijklmnopqrst.supabase.co'
const KEY = 'sb_secret_nur-im-test'
const REPO = '/repo'
const FILE = '/daten/bestand.xlsx'
const parsedClean: ParseResult = { sheets: [{ sheet: 'Gruppe 2', group_number: '2', group_name: 'Murmeltiere', rows: [] }], formatErrors: [], warnings: [] }
const clean: ImportResult = { errors: [], warnings: [], counts: { memberships: 1 }, written: false }

function fakeIo(answers: string[], hidden: string, rpc: Rpc, parsed: ParseResult = parsedClean) {
  const files: Record<string, string> = {}
  const logs: string[] = []
  const calls: boolean[] = []
  const parseCalls: unknown[] = []
  const io: Io = {
    parse: async (path, options) => {
      parseCalls.push({ path, options })
      return parsed
    },
    writeFile: async (path, content) => {
      files[path] = content
    },
    ask: async () => answers.shift() ?? '',
    askHidden: async () => hidden,
    log: (m) => logs.push(m),
    connect: (url, key) => {
      assert.equal(url, URL_TEST)
      assert.equal(key, KEY)
      return async (sheets, importDate, dryRun) => {
        calls.push(dryRun)
        return rpc(sheets, importDate, dryRun)
      }
    },
    now: () => new Date('2026-12-25T23:30:00Z'),
    repoRoot: REPO,
  }
  return { io, files, logs, calls, parseCalls }
}

test('Argumente: Modus, Datum, Blätter, erste Zeile', () => {
  const now = new Date('2026-12-25T23:30:00Z')
  assert.deepEqual(parseArgs(['--file', 'a.xlsx', '--dry-run'], now),
    { file: 'a.xlsx', mode: 'dry-run', importDate: '2026-12-26', sheets: [], skip: [], firstRow: 4 })
  assert.deepEqual(
    parseArgs(['--file', 'a.xlsx', '--run', '--import-date', '1.1.2027', '--blatt', 'Murmeltiere', '--blatt', 'Kletterexxen', '--erste-zeile', '5', '--ohne-blatt', 'Alpin-Gruppe'], now),
    { file: 'a.xlsx', mode: 'run', importDate: '2027-01-01', sheets: ['Murmeltiere', 'Kletterexxen'], skip: ['Alpin-Gruppe'], firstRow: 5 })
  assert.match(parseArgs(['--file', 'a.xlsx'], now) as string, /^Aufruf/)
  assert.match(parseArgs(['--file', 'a.xlsx', '--dry-run', '--run'], now) as string, /^Aufruf/)
  assert.match(parseArgs(['--file', 'a.xlsx', '--dry-run', '--import-date', '2027-01-01'], now) as string, /nicht lesbar/)
  assert.match(parseArgs(['--file', 'a.xlsx', '--dry-run', '--erste-zeile', '1'], now) as string, /ungültig/)
})

test('heute nach deutscher Zeit', () => {
  assert.equal(berlinToday(new Date('2026-12-25T23:30:00Z')), '2026-12-26')
})

test('Project Ref', () => {
  assert.equal(projectRef(URL_TEST), 'abcdefghijklmnopqrst')
  assert.equal(projectRef('http://abcdefghijklmnopqrst.supabase.co'), null)
})

test('Datei im Repository: nur die Beispieldateien erlaubt (AK5)', () => {
  assert.equal(insideRepo('/repo/daten.xlsx', REPO), true)
  assert.equal(insideRepo('/repo/scripts/gr-import/echt.xlsx', REPO), true)
  assert.equal(insideRepo('/repo/scripts/gr-import/beispiel.xlsx', REPO), false)
  assert.equal(insideRepo('/repo/scripts/gr-import/beispiel-fehler.xlsx', REPO), false)
  assert.equal(insideRepo('/daten/bestand.xlsx', REPO), false)
  assert.equal(insideRepo('/repo-kopie/bestand.xlsx', REPO), false)
})

test('Datei im Repository: Abbruch vor dem Lesen', async () => {
  const { io, logs, parseCalls } = fakeIo([], KEY, async () => clean)
  assert.equal(await main(['--file', '/repo/bestand.xlsx', '--dry-run'], io), EXIT.usage)
  assert.deepEqual(logs, ['Die Datei darf nicht im Repository liegen.'])
  assert.deepEqual(parseCalls, [])
})

test('Probelauf: ein Aufruf mit dry_run, Prüfbericht neben der Datei', async () => {
  const { io, files, logs, calls, parseCalls } = fakeIo([URL_TEST], KEY, async () => clean)
  assert.equal(await main(['--file', FILE, '--dry-run', '--blatt', 'Murmeltiere'], io), EXIT.ok)
  assert.deepEqual(calls, [true])
  assert.deepEqual(parseCalls, [{ path: FILE, options: { sheets: ['Murmeltiere'], skip: [], firstRow: 4 } }])
  assert.ok(files['/daten/bestand.pruefbericht.md'])
  assert.match(logs.at(-1) ?? '', /0 Fehler, 0 Warnungen/)
  for (const content of Object.values(files)) assert.doesNotMatch(content, new RegExp(KEY))
})

test('Schlüssel fehlt', async () => {
  const { io, logs } = fakeIo([URL_TEST], '  ', async () => clean)
  assert.equal(await main(['--file', FILE, '--dry-run'], io), EXIT.usage)
  assert.deepEqual(logs, ['Schlüssel fehlt.'])
})

test('Lauf: falsche Projekt-Ref bricht ab, ohne die Datenbank aufzurufen', async () => {
  const { io, logs, calls } = fakeIo([URL_TEST, 'falsch'], KEY, async () => clean)
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.findings)
  assert.deepEqual(calls, [])
  assert.deepEqual(logs, ['Projekt-Ref stimmt nicht. Lauf abgebrochen.'])
})

test('Lauf: Probelauf mit Fehlern verhindert das Schreiben', async () => {
  const withErrors: ImportResult = { ...clean, errors: [{ sheet: 'Murmeltiere', row: 4, message: 'IBAN ungültig.' }] }
  const { io, logs, calls } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], KEY, async () => withErrors)
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.findings)
  assert.deepEqual(calls, [true])
  assert.match(logs.at(-1) ?? '', /^Probelauf hat Fehler\. Lauf abgebrochen\./)
})

test('Lauf: Formatfehler der Datei verhindern das Schreiben', async () => {
  const parsed: ParseResult = { ...parsedClean, formatErrors: [{ sheet: 'Murmeltiere', row: 5, message: 'Geburtsdatum (Spalte D) nicht lesbar' }] }
  const { io, calls } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], KEY, async () => clean, parsed)
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.findings)
  assert.deepEqual(calls, [true])
})

test('Lauf: Probelauf, dann Lauf, Abschlussbericht', async () => {
  const { io, files, calls } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], KEY, async (_s, _d, dry) => ({ ...clean, written: !dry }))
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.ok)
  assert.deepEqual(calls, [true, false])
  assert.match(files['/daten/bestand.abschlussbericht.md'], /Lauf – geschrieben/)
})

test('Lauf: ohne auswertbare Antwort ist das Ergebnis unbekannt', async () => {
  const { io, logs } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], KEY, async (_s, _d, dry) => {
    if (dry) return clean
    throw new RpcError('fetch failed')
  })
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.findings)
  assert.match(logs.at(-1) ?? '', new RegExp(UNKNOWN_RESULT_MESSAGE.slice(0, 20)))
})

test('Lauf: Fehlerantwort der Datenbank heißt „nichts geschrieben“', async () => {
  const { io, logs } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], KEY, async (_s, _d, dry) => {
    if (dry) return clean
    throw new RpcError('GR_DATE_IN_FUTURE', 'P0001')
  })
  assert.equal(await main(['--file', FILE, '--run'], io), EXIT.findings)
  assert.equal(logs.at(-1), 'Aufruf fehlgeschlagen, nichts geschrieben: GR_DATE_IN_FUTURE')
})
