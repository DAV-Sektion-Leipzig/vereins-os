// Deno-Tests sc-backup (nachtrag-abzuege.md): Datenbank, R2 und Uhr simuliert; kein echter Key, keine echten Daten (R14).
import { assert, assertEquals } from 'jsr:@std/assert@1'
import { BUDGET_MS, handleBackup, MAX_TABLE_CHARS, runBackup, TEST_FILE } from './handler.ts'
import { LIST_NAMES } from './listen.ts'
import { makeR2, parseStorageKey, r2Url, sanitizeStorage } from './r2.ts'
import type { BackupDeps, BackupResult, ManifestFile, PutResult, Signer, StorageKey, StorageTarget } from './types.ts'

const ACCESS = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6'
const SECRET = '0f'.repeat(32)
const KEY = `${ACCESS}:${SECRET}`
const RUN = '00000000-0000-4000-8000-00000000b001'
const CONN = '00000000-0000-4000-8000-000000000c03'
const TARGET: StorageTarget = { account_id: '0a'.repeat(16), bucket: 'abzuege-test' }
const HEADER = '"datei";"zeilen";"abzug_vom";"gestartet_am";"stand_migrationen"\n'

// Erfundene Inhalte, wie sie sc_backup_table_csv liefert (Sonderzeichen, NULL, leerer Text)
const TABLES: Record<string, { content: string; row_count: number }> = {
  ea_persons: { content: '"id";"last_name";"note"\n"1";"Müller; ""Gäste""";\n"2";"Zeile 1\nZeile 2";""\n', row_count: 2 },
  gr_groups: { content: '"id";"name"\n', row_count: 0 },
}

function fake(options: {
  secret?: string
  user?: string | null
  key?: string | null
  tables?: string[]
  startError?: string
  tableError?: string
  finishError?: boolean
  prepareError?: string
  puts?: Record<string, PutResult>
  /** Millisekunden, die jede gelesene Tabelle „dauert“ */
  tableMs?: number
  bigTable?: string
  /** Diese Liste scheitert im eigenen Aufruf */
  listError?: string
  /** Millisekunden, die jede Liste „dauert“ */
  listMs?: number
} = {}) {
  const uploads: { path: string; text: string; bytes: Uint8Array; contentType: string }[] = []
  const targets: { target: StorageTarget; key: StorageKey }[] = []
  const finished: BackupResult[] = []
  const tests: { ok: boolean; message: string | null }[] = []
  const background: Promise<void>[] = []
  const manifests: ManifestFile[][] = []
  const listCalls: { runId: string; list: string; secret: string }[] = []
  let clock = 0

  const deps: BackupDeps = {
    now: () => clock,
    background: (work) => void background.push(work),
    callList: (runId, list, secret) => {
      listCalls.push({ runId, list, secret })
      clock += options.listMs ?? 10
      if (options.listError === list) return Promise.reject(new Error('Erika Beispiel'))
      return Promise.resolve({ sheets: [{ name: 'Blatt', rows: 3 }], bytes: 100 })
    },
    storage: (target, key) => {
      targets.push({ target, key })
      return {
        put: (path, bytes, contentType) => {
          const answer = options.puts?.[path] ?? { ok: true }
          if (answer.ok) uploads.push({ path, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes), bytes, contentType })
          return Promise.resolve(answer)
        },
      }
    },
    db: {
      callerUserId: (jwt) => Promise.resolve(jwt === 'bad' ? null : (options.user === undefined ? 'user-1' : options.user)),
      checkDispatchSecret: (s) => Promise.resolve(s === (options.secret ?? 'geheim')),
      start: () =>
        options.startError
          ? Promise.reject(new Error(options.startError))
          : Promise.resolve({ connection_id: CONN, backup_date: '2027-01-04', ...TARGET, tables: options.tables ?? Object.keys(TABLES) }),
      connectionKey: () => Promise.resolve(options.key === undefined ? KEY : options.key),
      tableCsv: (_run, table) => {
        clock += options.tableMs ?? 10
        if (options.tableError === table) return Promise.reject(new Error('duplicate key value violates … (Erika Beispiel)'))
        if (options.bigTable === table) return Promise.resolve({ content: 'x'.repeat(MAX_TABLE_CHARS + 1), row_count: 1 })
        return Promise.resolve(TABLES[table] ?? { content: '"id"\n', row_count: 0 })
      },
      listParts: (_run, list) =>
        list === 'gruppen'
          ? Promise.resolve([
            { sheet: 'Gruppen', content: [['g1', '2', 'Testgruppe', 'Klettern', null, null, 5]] },
            { sheet: 'Trainingszeiten', content: [] },
            { sheet: 'Trainer und Helfer', content: [] },
            { sheet: '@Referat', content: ['Klettern'] },
          ])
          : Promise.reject(new Error('invalid input: Erika Beispiel')),
      manifest: (_run, files) => {
        manifests.push([...files])
        return Promise.resolve(HEADER + files.map((f) => `"${f.file}";"${f.rows}";"2027-01-04";"2027-01-04T01:30:00Z";"20270104000200"\n`).join(''))
      },
      finish: (_run, result) => {
        if (options.finishError) return Promise.reject(new Error('offline'))
        finished.push(result)
        return Promise.resolve()
      },
      testPrepare: () => (options.prepareError ? Promise.reject(new Error(options.prepareError)) : Promise.resolve(TARGET)),
      testReport: (_c, _u, ok, message) => {
        tests.push({ ok, message })
        return Promise.resolve()
      },
    },
  }
  return { deps, uploads, targets, finished, tests, background, manifests, listCalls }
}

function dispatchRequest(body: unknown = { run_id: RUN }, secret = 'geheim') {
  return new Request('http://localhost/sc-backup', {
    method: 'POST',
    headers: { 'x-sc-dispatch-secret': secret, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function testRequest(body: unknown, jwt: string | null = 'jwt') {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (jwt) headers.authorization = `Bearer ${jwt}`
  return new Request('http://localhost/sc-backup', { method: 'POST', headers, body: JSON.stringify(body) })
}

// Abzug ----------------------------------------------------------------------------------------------------------------

Deno.test('Abzug: antwortet sofort und arbeitet im Hintergrund weiter', async () => {
  const f = fake()
  const res = await handleBackup(dispatchRequest(), f.deps)
  assertEquals(res.status, 202)
  assertEquals(await res.json(), { accepted: true })
  assertEquals(f.background.length, 1)
  await f.background[0]
  assertEquals(f.finished, [{ ok: true, files: 2, rows: 2, bytes: f.uploads.filter((u) => u.path.includes('/tabellen/')).reduce((n, u) => n + u.bytes.length, 0) }])
})

Deno.test('Abzug: je Tabelle eine Datei unter JJJJ-MM-TT/tabellen/, inhalt.csv zuerst leer und zuletzt gefüllt', async () => {
  const f = fake()
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.uploads.map((u) => u.path), [
    '2027-01-04/inhalt.csv',
    '2027-01-04/tabellen/ea_persons.csv',
    '2027-01-04/tabellen/gr_groups.csv',
    '2027-01-04/inhalt.csv',
    '2027-01-04/inhalt.csv',
  ])
  assertEquals(f.uploads[0].text, '\uFEFF' + HEADER)
  const tables = [{ file: 'tabellen/ea_persons.csv', rows: 2 }, { file: 'tabellen/gr_groups.csv', rows: 0 }]
  assertEquals(f.manifests, [[], tables, [...tables, ...LIST_NAMES.map((l) => ({ file: `listen/${l}.xlsx, Blatt Blatt`, rows: 3 }))]])
  assert(f.uploads[3].text.includes('"tabellen/ea_persons.csv";"2"'))
  assertEquals(f.targets, [{ target: TARGET, key: { accessKeyId: ACCESS, secretAccessKey: SECRET } }])
})

Deno.test('CSV: UTF-8 mit BOM, Inhalt unverändert (Umlaute, Semikolon, Anführungszeichen, Zeilenumbruch, NULL)', async () => {
  const f = fake()
  await runBackup(f.deps, RUN, 'geheim')
  const file = f.uploads[1]
  assertEquals([...file.bytes.slice(0, 3)], [0xef, 0xbb, 0xbf])
  assertEquals(file.text, '\uFEFF' + TABLES.ea_persons.content)
  assertEquals(new TextDecoder().decode(file.bytes.slice(3)), TABLES.ea_persons.content)
  assertEquals(file.contentType, 'text/csv; charset=utf-8')
  // "Müller" belegt in UTF-8 ein Byte mehr als Zeichen
  assert(file.bytes.length > TABLES.ea_persons.content.length + 3)
})

Deno.test('Abzug: Fehler beim Hochladen einer Tabelle → fehlgeschlagen, inhalt.csv bleibt leer', async () => {
  const f = fake({ puts: { '2027-01-04/tabellen/gr_groups.csv': { ok: false, message: 'HTTP 403 AccessDenied' } } })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Hochladen fehlgeschlagen: 2027-01-04/tabellen/gr_groups.csv (HTTP 403 AccessDenied)' }])
  assertEquals(f.uploads.filter((u) => u.path.endsWith('inhalt.csv')).map((u) => u.text), ['\uFEFF' + HEADER])
})

Deno.test('Abzug: kann inhalt.csv nicht geleert werden, wird keine Tabelle gelesen', async () => {
  const f = fake({ puts: { '2027-01-04/inhalt.csv': { ok: false, message: 'HTTP 404 NoSuchBucket' } } })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.uploads.length, 0)
  assertEquals(f.finished, [{ ok: false, error: 'Hochladen fehlgeschlagen: 2027-01-04/inhalt.csv (HTTP 404 NoSuchBucket)' }])
})

Deno.test('Abzug: Fehlertext der Datenbank kommt nicht ins Protokoll (könnte Daten enthalten)', async () => {
  const f = fake({ tableError: 'ea_persons' })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Lesen der Tabelle ea_persons fehlgeschlagen' }])
})

Deno.test('Abzug: Fehlercode der Datenbank bleibt lesbar', async () => {
  const f = fake({ startError: 'SC_BACKUP_STATE' })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Start des Abzugs fehlgeschlagen (SC_BACKUP_STATE)' }])
  assertEquals(f.uploads.length, 0)
})

Deno.test('Abzug: ohne gültige Zugangsdaten kein Hochladen', async () => {
  for (const key of [null, 'ohne-doppelpunkt', `${ACCESS}:zu kurz`]) {
    const f = fake({ key })
    await runBackup(f.deps, RUN, 'geheim')
    assertEquals(f.finished, [{ ok: false, error: 'Zugangsdaten des Speichers fehlen oder sind ungültig' }])
    assertEquals(f.targets.length, 0)
  }
})

Deno.test('Abzug: Zeitlimit → fehlgeschlagen mit Stand', async () => {
  const f = fake({ tables: ['ea_persons', 'gr_groups', 'ad_rates'], tableMs: BUDGET_MS })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Zeitlimit erreicht nach 2 von 3 Tabellen' }])
})

Deno.test('Abzug: zu große Tabelle → fehlgeschlagen', async () => {
  const f = fake({ bigTable: 'ea_persons' })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Tabelle ea_persons ist zu groß für einen Abzug in einem Stück' }])
})

Deno.test('Abzug: Tabellenname mit Pfadzeichen wird nicht verwendet', async () => {
  const f = fake({ tables: ['../ea_persons'] })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Ungültiger Tabellenname' }])
  assertEquals(f.uploads.map((u) => u.path), ['2027-01-04/inhalt.csv'])
})

Deno.test('Abzug: lässt sich der Abschluss nicht melden, wirft die Funktion trotzdem nicht', async () => {
  const f = fake({ finishError: true })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [])
})

Deno.test('Abzug: falsches Geheimnis → 403, nichts passiert', async () => {
  const f = fake()
  const res = await handleBackup(dispatchRequest({ run_id: RUN }, 'falsch'), f.deps)
  assertEquals(res.status, 403)
  assertEquals(await res.json(), { code: 'SC_FORBIDDEN' })
  assertEquals(f.background.length, 0)
})

Deno.test('Abzug: ohne Lauf-ID → 400', async () => {
  const f = fake()
  const res = await handleBackup(dispatchRequest({ run_id: 'x' }), f.deps)
  assertEquals(res.status, 400)
  assertEquals(f.background.length, 0)
})

Deno.test('Abzug: mit JWT statt Geheimnis lässt sich kein Abzug auslösen', async () => {
  const f = fake()
  const res = await handleBackup(testRequest({ run_id: RUN }), f.deps)
  assertEquals(res.status, 400)
  assertEquals(f.background.length, 0)
  assertEquals(f.uploads.length, 0)
})

Deno.test('ohne Geheimnis und ohne JWT → 401; GET → 400', async () => {
  const f = fake()
  assertEquals((await handleBackup(testRequest({ action: 'test', connection_id: CONN }, null), f.deps)).status, 401)
  assertEquals((await handleBackup(new Request('http://localhost/sc-backup'), f.deps)).status, 400)
})

// Verbindung testen ----------------------------------------------------------------------------------------------------

Deno.test('Test: schreibt eine Datei ohne Daten und meldet Erfolg', async () => {
  const f = fake()
  const res = await handleBackup(testRequest({ action: 'test', connection_id: CONN }), f.deps)
  assertEquals(res.status, 200)
  assertEquals(await res.json(), { ok: true, message: null })
  assertEquals(f.uploads.map((u) => u.path), [TEST_FILE])
  assertEquals(f.targets[0].target, TARGET)
  assertEquals(f.tests, [{ ok: true, message: null }])
})

Deno.test('Test: Fehler von R2 wird gemeldet und gespeichert', async () => {
  const f = fake({ puts: { [TEST_FILE]: { ok: false, message: 'HTTP 403 AccessDenied' } } })
  const res = await handleBackup(testRequest({ action: 'test', connection_id: CONN }), f.deps)
  assertEquals(await res.json(), { ok: false, message: 'HTTP 403 AccessDenied' })
  assertEquals(f.tests, [{ ok: false, message: 'HTTP 403 AccessDenied' }])
})

Deno.test('Test: ohne Recht → 403 (prüft die Datenbank), ungültiges JWT → 401', async () => {
  const forbidden = fake({ prepareError: 'SC_FORBIDDEN' })
  const res = await handleBackup(testRequest({ action: 'test', connection_id: CONN }), forbidden.deps)
  assertEquals(res.status, 403)
  assertEquals(forbidden.uploads.length, 0)
  assertEquals(forbidden.tests.length, 0)
  assertEquals((await handleBackup(testRequest({ action: 'test', connection_id: CONN }, 'bad'), fake().deps)).status, 401)
})

Deno.test('Test: andere Art von Anbindung → 422', async () => {
  const f = fake({ prepareError: 'SC_KIND_FIXED' })
  const res = await handleBackup(testRequest({ action: 'test', connection_id: CONN }), f.deps)
  assertEquals(res.status, 422)
  assertEquals(await res.json(), { code: 'SC_KIND_FIXED' })
})

// R2 -------------------------------------------------------------------------------------------------------------------

type R2Answer = { status: number; body?: string } | 'timeout' | 'offline'

function fakeFetch(answers: R2Answer[]) {
  const requests: { url: string; method: string; headers: Headers; body: Uint8Array }[] = []
  const fetchFn: typeof fetch = async (input) => {
    const req = input as Request
    requests.push({ url: req.url, method: req.method, headers: req.headers, body: new Uint8Array(await req.arrayBuffer()) })
    const answer = answers.shift() ?? { status: 200 }
    if (answer === 'timeout') throw new DOMException('timeout', 'TimeoutError')
    if (answer === 'offline') throw new TypeError('network')
    return new Response(answer.body ?? '', { status: answer.status })
  }
  return { fetchFn, requests }
}

const STORAGE_KEY: StorageKey = { accessKeyId: ACCESS, secretAccessKey: SECRET }
/** Attrappe für die Signatur; die echte (aws4fetch) verdrahtet deps.ts. */
const sign: Signer = (url, init) => Promise.resolve(new Request(url, { ...init, body: init.body as BodyInit, headers: { ...init.headers, authorization: 'signiert' } }))

Deno.test('R2: PUT an den Endpunkt im Rechtsraum EU, mit Prüfsumme des Inhalts für die Signatur', async () => {
  const { fetchFn, requests } = fakeFetch([{ status: 200 }])
  const body = new TextEncoder().encode('\uFEFF"id"\n"1"\n')
  const result = await makeR2(fetchFn, sign, TARGET, STORAGE_KEY, 0).put('2027-01-04/tabellen/ea_persons.csv', body, 'text/csv; charset=utf-8')
  assertEquals(result, { ok: true })
  assertEquals(requests.length, 1)
  const req = requests[0]
  assertEquals(req.method, 'PUT')
  assertEquals(req.url, `https://${TARGET.account_id}.eu.r2.cloudflarestorage.com/abzuege-test/2027-01-04/tabellen/ea_persons.csv`)
  assertEquals(req.body, body)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', body))
  assertEquals(req.headers.get('x-amz-content-sha256'), [...digest].map((b) => b.toString(16).padStart(2, '0')).join(''))
  assertEquals(req.headers.get('authorization'), 'signiert')
  assertEquals(req.headers.get('content-type'), 'text/csv; charset=utf-8')
})

Deno.test('R2: Fehler → Status und Fehlercode, nie der Text der Antwort oder Zugangsdaten', async () => {
  const xml = `<?xml version="1.0"?><Error><Code>AccessDenied</Code><Message>Access Denied for ${ACCESS} ${SECRET}</Message></Error>`
  const { fetchFn, requests } = fakeFetch([{ status: 403, body: xml }])
  const result = await makeR2(fetchFn, sign, TARGET, STORAGE_KEY, 0).put('a.csv', new Uint8Array([1]), 'text/csv')
  assertEquals(result, { ok: false, message: 'HTTP 403 AccessDenied' })
  assertEquals(requests.length, 1)
})

Deno.test('R2: 5xx, 429, Zeitüberschreitung und Netzfehler werden bis zu dreimal versucht', async () => {
  const ok = fakeFetch([{ status: 503 }, 'timeout', { status: 200 }])
  assertEquals(await makeR2(ok.fetchFn, sign, TARGET, STORAGE_KEY, 0).put('a.csv', new Uint8Array([1]), 'text/csv'), { ok: true })
  assertEquals(ok.requests.length, 3)

  const down = fakeFetch(['offline', 'offline', 'offline', { status: 200 }])
  assertEquals(await makeR2(down.fetchFn, sign, TARGET, STORAGE_KEY, 0).put('a.csv', new Uint8Array([1]), 'text/csv'), {
    ok: false,
    message: 'Speicher nicht erreichbar',
  })
  assertEquals(down.requests.length, 3)

  const slow = fakeFetch([{ status: 429 }, { status: 429 }, 'timeout'])
  assertEquals(await makeR2(slow.fetchFn, sign, TARGET, STORAGE_KEY, 0).put('a.csv', new Uint8Array([1]), 'text/csv'), {
    ok: false,
    message: 'Zeitüberschreitung',
  })
})

Deno.test('R2: Adresse, Zugangsdaten lesen, Meldung bereinigen', () => {
  assertEquals(r2Url(TARGET, 'ordner/datei mit leer.csv'), `https://${TARGET.account_id}.eu.r2.cloudflarestorage.com/abzuege-test/ordner/datei%20mit%20leer.csv`)
  assertEquals(parseStorageKey(KEY), STORAGE_KEY)
  assertEquals(parseStorageKey(null), null)
  assertEquals(parseStorageKey('xkeysib-kein-speicher-key'), null)
  assertEquals(sanitizeStorage(`Fehler  mit ${SECRET}\n und ${ACCESS}`, STORAGE_KEY), 'Fehler mit *** und ***')
  assertEquals(sanitizeStorage('x'.repeat(400), STORAGE_KEY).length, 300)
})

// Listen für den Notbetrieb (nachtrag-listen.md) --------------------------------------------------------------------------

Deno.test('Listen: nach den Tabellen je Datei ein eigener Aufruf mit dem Geheimnis des Abzugs (R42)', async () => {
  const f = fake()
  await handleBackup(dispatchRequest(), f.deps)
  await f.background[0]
  assertEquals(f.listCalls, ['aktive', 'gruppen', 'teilnehmer', 'anwesenheiten', 'materialausleihe']
    .map((list) => ({ runId: RUN, list, secret: 'geheim' })))
  // Zahlen des Laufs zählen nur die Tabellen
  assertEquals(f.finished.map((r) => r.ok && r.files), [2])
})

Deno.test('Listen: scheitert eine, bleiben Tabellen und übrige Listen gültig; der Lauf nennt sie ohne Personendaten (AK5)', async () => {
  const f = fake({ listError: 'gruppen' })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.finished, [{ ok: false, error: 'Alle Tabellen sind gesichert, aber diese Listen für den Notbetrieb fehlen: gruppen.xlsx' }])
  assertEquals(f.listCalls.length, LIST_NAMES.length)
  const last = f.manifests.at(-1)!.map((m) => m.file)
  assert(last.includes('tabellen/ea_persons.csv') && last.some((n) => n.startsWith('listen/teilnehmer.xlsx')))
  assert(!last.some((n) => n.startsWith('listen/gruppen.xlsx')))
})

Deno.test('Listen: nach dem Zeitlimit kein weiterer Aufruf, der Lauf meldet die fehlenden', async () => {
  const f = fake({ listMs: BUDGET_MS })
  await runBackup(f.deps, RUN, 'geheim')
  assert(f.listCalls.length < LIST_NAMES.length)
  assert(!f.finished[0].ok && f.finished[0].error.includes('materialausleihe.xlsx'))
})

Deno.test('Listen: ohne vollständige Tabellen keine Listen', async () => {
  const f = fake({ tableError: 'ea_persons' })
  await runBackup(f.deps, RUN, 'geheim')
  assertEquals(f.listCalls, [])
})

Deno.test('Liste: Aufruf legt die Excel-Datei unter listen/ ab und meldet nur Zahlen', async () => {
  const f = fake()
  const res = await handleBackup(dispatchRequest({ run_id: RUN, list: 'gruppen' }), f.deps)
  assertEquals(res.status, 200)
  const body = await res.json()
  assertEquals(body.sheets, [{ name: 'Gruppen', rows: 1 }, { name: 'Trainingszeiten', rows: 0 }, { name: 'Trainer und Helfer', rows: 0 }])
  assertEquals(f.uploads.map((u) => u.path), ['2027-01-04/listen/gruppen.xlsx'])
  assertEquals([...f.uploads[0].bytes.slice(0, 2)], [0x50, 0x4b])
  assertEquals(body.bytes, f.uploads[0].bytes.length)
  assertEquals(f.finished, [])
})

Deno.test('Liste: falsches Geheimnis, unbekannter Name und Fehler schreiben nichts (AK6)', async () => {
  const f = fake()
  assertEquals((await handleBackup(dispatchRequest({ run_id: RUN, list: 'gruppen' }, 'falsch'), f.deps)).status, 403)
  assertEquals((await handleBackup(dispatchRequest({ run_id: RUN, list: '../ea_persons' }), f.deps)).status, 400)
  const failed = await handleBackup(dispatchRequest({ run_id: RUN, list: 'aktive' }), f.deps)
  assertEquals([failed.status, await failed.json()], [500, { code: 'SC_UNEXPECTED' }])
  assertEquals(f.uploads, [])
  const full = fake({ puts: { '2027-01-04/listen/gruppen.xlsx': { ok: false, message: 'HTTP 500' } } })
  assertEquals((await handleBackup(dispatchRequest({ run_id: RUN, list: 'gruppen' }), full.deps)).status, 500)
})
