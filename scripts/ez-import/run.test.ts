import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RpcError } from '../gr-import/run.ts'
import type { ImportResult } from './report.ts'
import { EXIT, insideRepo, main, parseArgs, UNKNOWN_RESULT_MESSAGE, type Io, type Rpc } from './run.ts'
import type { ParseResult } from './sheet.ts'

const URL_TEST = 'https://abcdefghijklmnopqrst.supabase.co'
const KEY = 'sb_secret_nur-im-test'
const FILE = '/daten/forms.xlsx'
const parsedClean: ParseResult = { rows: [], formatErrors: [], warnings: [] }
const clean: ImportResult = { errors: [], warnings: [], counts: { events: 2 }, written: false }

function fakeIo(answers: string[], rpc: Rpc, options: { parsed?: ParseResult; texts?: Record<string, string> } = {}) {
  const files: Record<string, string> = {}
  const logs: string[] = []
  const calls: { dryRun: boolean; settledUntil: string; mapping: unknown }[] = []
  const io: Io = {
    parse: async () => options.parsed ?? parsedClean,
    readText: async (path) => {
      const text = options.texts?.[path]
      if (text === undefined) throw new Error('fehlt')
      return text
    },
    writeFile: async (path, content) => {
      files[path] = content
    },
    ask: async () => answers.shift() ?? '',
    askHidden: async () => KEY,
    log: (m) => logs.push(m),
    connect: (url, key) => {
      assert.equal(url, URL_TEST)
      assert.equal(key, KEY)
      return async (rows, mapping, settledUntil, dryRun) => {
        calls.push({ dryRun, settledUntil, mapping })
        return rpc(rows, mapping, settledUntil, dryRun)
      }
    },
    now: () => new Date('2026-12-26T12:00:00Z'),
    repoRoot: '/repo',
  }
  return { io, files, logs, calls }
}

test('Aufruf: Stichtag 30.11.2026 als Standard, sonst aus --abgerechnet-bis', () => {
  assert.deepEqual(parseArgs(['--file', FILE, '--dry-run']), { file: FILE, mappingFile: null, mode: 'dry-run', settledUntil: '2026-11-30' })
  assert.deepEqual(parseArgs(['--file', FILE, '--run', '--zuordnung', '/daten/z.csv', '--abgerechnet-bis', '31.12.2026']),
    { file: FILE, mappingFile: '/daten/z.csv', mode: 'run', settledUntil: '2026-12-31' })
  assert.match(String(parseArgs(['--file', FILE, '--dry-run', '--abgerechnet-bis', '31.11.2026'])), /nicht lesbar/)
  assert.match(String(parseArgs(['--file', FILE])), /^Aufruf/)
})

test('Dateien im Repository: nur die Beispieldatei erlaubt', () => {
  assert.equal(insideRepo('/repo/scripts/ez-import/beispiel.xlsx', '/repo'), false)
  assert.equal(insideRepo('/repo/forms.xlsx', '/repo'), true)
  assert.equal(insideRepo('/daten/forms.xlsx', '/repo'), false)
})

test('Probelauf schreibt den Prüfbericht und ruft nur den Probelauf auf', async () => {
  const { io, files, calls, logs } = fakeIo([URL_TEST], async () => clean)
  assert.equal(await main(['--file', FILE, '--dry-run'], io), EXIT.ok)
  assert.deepEqual(calls.map((c) => [c.dryRun, c.settledUntil]), [[true, '2026-11-30']])
  assert.match(files['/daten/forms.pruefbericht.md'], /Außerhalb abgerechnet bis: 30\.11\.2026/)
  assert.match(logs.at(-1) ?? '', /0 Fehler, 0 Warnungen/)
  assert.ok(!Object.values(files).join().includes(KEY))
})

test('Zuordnungstabelle im Repository oder fehlerhaft', async () => {
  const inRepo = fakeIo([URL_TEST], async () => clean)
  assert.equal(await main(['--file', FILE, '--dry-run', '--zuordnung', '/repo/z.csv'], inRepo.io), EXIT.usage)
  const bad = fakeIo([URL_TEST], async () => clean, { texts: { '/daten/z.csv': 'Art;Gruppe;Forms;Vereins OS\nKind;;Anna;x\n' } })
  assert.equal(await main(['--file', FILE, '--dry-run', '--zuordnung', '/daten/z.csv'], bad.io), EXIT.findings)
  assert.match(bad.files['/daten/forms.pruefbericht.md'], /Zuordnungstabelle, Zeile 2: Gruppe fehlt/)
})

test('Lauf: Bestätigung, Probelauf, dann Lauf', async () => {
  const { io, calls, files } = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], async (_r, _m, _s, dryRun) => ({ ...clean, written: !dryRun }), {
    texts: { '/daten/z.csv': 'Art;Gruppe;Forms;Vereins OS\nGruppe;;Kader;Kader\n' },
  })
  assert.equal(await main(['--file', FILE, '--run', '--zuordnung', '/daten/z.csv'], io), EXIT.ok)
  assert.deepEqual(calls.map((c) => c.dryRun), [true, false])
  assert.deepEqual((calls[0].mapping as { groups: unknown }).groups, { kader: 'Kader' })
  assert.match(files['/daten/forms.abschlussbericht.md'], /Lauf – geschrieben/)
})

test('Lauf: falsche Projekt-Ref, Fehler im Probelauf, unbekanntes Ergebnis', async () => {
  const wrongRef = fakeIo([URL_TEST, 'falsch'], async () => clean)
  assert.equal(await main(['--file', FILE, '--run'], wrongRef.io), EXIT.findings)
  assert.equal(wrongRef.calls.length, 0)

  const withErrors = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], async () => ({ ...clean, errors: [{ row: 2, message: 'x' }] }))
  assert.equal(await main(['--file', FILE, '--run'], withErrors.io), EXIT.findings)
  assert.deepEqual(withErrors.calls.map((c) => c.dryRun), [true])

  const timeout = fakeIo([URL_TEST, 'abcdefghijklmnopqrst'], async (_r, _m, _s, dryRun) => {
    if (dryRun) return clean
    throw new RpcError('fetch failed')
  })
  assert.equal(await main(['--file', FILE, '--run'], timeout.io), EXIT.findings)
  assert.ok(timeout.logs.at(-1)?.includes(UNKNOWN_RESULT_MESSAGE))
})
