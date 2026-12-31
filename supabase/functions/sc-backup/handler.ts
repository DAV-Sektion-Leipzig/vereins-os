// sc-backup (nachtrag-abzuege.md, Betriebskonzept BK-R1 bis BK-R8): schreibt den Abzug als CSV nach Cloudflare R2,
// dazu die Listen für den Notbetrieb als Excel (nachtrag-listen.md, BK-R9 bis BK-R11).
// Drei Wege, kein offener Endpunkt:
//  - Abzug: POST { run_id } mit Header x-sc-dispatch-secret. Den Lauf legt die Datenbank an (sc_backup_dispatch oder
//    sc_backup_request nach Rechteprüfung); die Funktion antwortet sofort und arbeitet im Hintergrund weiter.
//  - Liste: POST { run_id, list } mit demselben Geheimnis. Der Abzug ruft sich dafür selbst auf, je Datei einmal, damit
//    sich Rechenzeit und Speicher nicht addieren (R42). Antwort: Zahl der Zeilen je Blatt, kein Inhalt.
//  - „Verbindung testen“: POST { action: 'test', connection_id } mit Bearer-JWT; das Recht prüft die Datenbank.
// Die Inhalte der Tabellen und die Zugangsdaten verlassen diese Funktion nur in Richtung R2: nie in Logs, Antworten,
// Fehlertexten oder im Protokoll.
import { corsHeaders } from '../_shared/cors.ts'
import { bearerToken, FunctionError, isUuid, json, readJsonBody, scErrorResponse } from '../_shared/responses.ts'
import { buildList, isListName, LIST_NAMES, type ListName } from './listen.ts'
import { parseStorageKey } from './r2.ts'
import type { BackupDeps, BackupRun, ListResult, ManifestFile, Storage } from './types.ts'

const CSV = 'text/csv; charset=utf-8'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const BOM = [0xef, 0xbb, 0xbf]
/** Unter dem Zeitlimit der Edge Functions (150 s im kostenfreien Plan, 400 s im Pro-Plan). */
export const BUDGET_MS = 120_000
/** Schutz für den Arbeitsspeicher (256 MB): größere Tabellen brauchen einen anderen Weg (nachtrag-abzuege.md A28). */
export const MAX_TABLE_CHARS = 50_000_000
export const TEST_FILE = 'verbindungstest.txt'

class BackupError extends Error {}

/** Fehlertext für Protokoll und E-Mail: nur eigene Texte und Fehlercodes (SC_…), nie der Text einer fremden Meldung. */
function reason(error: unknown): string {
  if (error instanceof BackupError) return error.message
  const code = error instanceof Error ? error.message : ''
  return /^SC_[A-Z_]{1,60}$/.test(code) ? `Datenbank meldet ${code}` : 'Unerwarteter Fehler'
}

async function step<T>(label: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof BackupError) throw error
    const code = error instanceof Error && /^SC_[A-Z_]{1,60}$/.test(error.message) ? ` (${error.message})` : ''
    throw new BackupError(`${label} fehlgeschlagen${code}`)
  }
}

/** UTF-8 mit BOM, damit Excel Umlaute richtig liest. */
function csvBytes(content: string): Uint8Array {
  const text = new TextEncoder().encode(content)
  const bytes = new Uint8Array(BOM.length + text.length)
  bytes.set(BOM)
  bytes.set(text, BOM.length)
  return bytes
}

async function upload(storage: Storage, path: string, bytes: Uint8Array, contentType: string): Promise<number> {
  const result = await storage.put(path, bytes, contentType)
  if (!result.ok) throw new BackupError(`Hochladen fehlgeschlagen: ${path} (${result.message})`)
  return bytes.length
}
const uploadCsv = (storage: Storage, path: string, content: string) => upload(storage, path, csvBytes(content), CSV)

async function openRun(deps: BackupDeps, runId: string): Promise<{ run: BackupRun; storage: Storage }> {
  const run = await step('Start des Abzugs', () => deps.db.start(runId))
  const key = parseStorageKey(await step('Lesen der Zugangsdaten', () => deps.db.connectionKey(run.connection_id)))
  if (!key) throw new BackupError('Zugangsdaten des Speichers fehlen oder sind ungültig')
  return { run, storage: deps.storage({ account_id: run.account_id, bucket: run.bucket }, key) }
}

/** Eine Liste für den Notbetrieb unter JJJJ-MM-TT/listen/ ablegen (US-SC-26). */
export async function runList(deps: BackupDeps, runId: string, list: ListName): Promise<ListResult> {
  try {
    const { run, storage } = await openRun(deps, runId)
    const parts = await step('Lesen der Daten', () => deps.db.listParts(runId, list))
    const { bytes, sheets } = await step('Erzeugen der Datei', () => buildList(list, parts, new Date(deps.now())))
    await upload(storage, `${run.backup_date}/listen/${list}.xlsx`, bytes, XLSX)
    return { sheets, bytes: bytes.length }
  } catch (error) {
    console.error(`sc-backup: Liste ${list}: ${reason(error)}`)
    throw error
  }
}

/**
 * Ein Abzug: je Tabelle eine Datei unter JJJJ-MM-TT/tabellen/, zuletzt inhalt.csv. Wirft nie; das Ergebnis steht im Lauf.
 * Kein stilles Teilergebnis: inhalt.csv wird zuerst geleert und erst nach der letzten Tabelle gefüllt. Ein Ordner mit
 * leerer inhalt.csv ist unvollständig, auch wenn ein früherer Abzug desselben Tages gelungen war.
 * Danach die Listen für den Notbetrieb (R42). Scheitert eine, sind die Tabellen trotzdem gültig und stehen in inhalt.csv;
 * der Lauf gilt als fehlgeschlagen und nennt die fehlenden Listen, damit es auffällt.
 */
export async function runBackup(deps: BackupDeps, runId: string, secret: string): Promise<void> {
  const started = deps.now()
  try {
    const { run, storage } = await openRun(deps, runId)
    const manifestPath = `${run.backup_date}/inhalt.csv`

    await uploadCsv(storage, manifestPath, await step('Erzeugen von inhalt.csv', () => deps.db.manifest(runId, [])))

    const files: ManifestFile[] = []
    let rows = 0
    let bytes = 0
    for (const table of run.tables) {
      if (deps.now() - started > BUDGET_MS) {
        throw new BackupError(`Zeitlimit erreicht nach ${files.length} von ${run.tables.length} Tabellen`)
      }
      if (!/^[a-z][a-z0-9_]{1,62}$/.test(table)) throw new BackupError('Ungültiger Tabellenname')
      const path = `tabellen/${table}.csv`
      const csv = await step(`Lesen der Tabelle ${table}`, () => deps.db.tableCsv(runId, table))
      if (csv.content.length > MAX_TABLE_CHARS) throw new BackupError(`Tabelle ${table} ist zu groß für einen Abzug in einem Stück`)
      bytes += await uploadCsv(storage, `${run.backup_date}/${path}`, csv.content)
      rows += csv.row_count
      files.push({ file: path, rows: csv.row_count })
    }

    // Schon hier füllen: Bricht der Aufruf bei den Listen ab, sind die Tabellen trotzdem als vollständig erkennbar.
    await uploadCsv(storage, manifestPath, await step('Erzeugen von inhalt.csv', () => deps.db.manifest(runId, files)))

    const tableCount = files.length
    const missing: string[] = []
    for (const list of LIST_NAMES) {
      try {
        if (deps.now() - started > BUDGET_MS) throw new BackupError('Zeitlimit')
        const { sheets } = await deps.callList(runId, list, secret)
        for (const sheet of sheets) files.push({ file: `listen/${list}.xlsx, Blatt ${sheet.name}`, rows: sheet.rows })
      } catch {
        // Der Grund steht im Protokoll des Aufrufs der Liste, hier zählt nur, welche fehlt
        missing.push(`${list}.xlsx`)
      }
    }
    await uploadCsv(storage, manifestPath, await step('Erzeugen von inhalt.csv', () => deps.db.manifest(runId, files)))
    if (missing.length) throw new BackupError(`Alle Tabellen sind gesichert, aber diese Listen für den Notbetrieb fehlen: ${missing.join(', ')}`)
    await deps.db.finish(runId, { ok: true, files: tableCount, rows, bytes })
  } catch (error) {
    try {
      await deps.db.finish(runId, { ok: false, error: reason(error) })
    } catch {
      // Die Datenbank schließt den Lauf nach 15 Minuten selbst (sc_backup_watch).
      console.error('sc-backup: Abschluss nicht gemeldet')
    }
  }
}

/** Schreibrecht im Bucket prüfen: kleine Textdatei ohne Daten. Sie bleibt liegen, bis die Löschregel sie entfernt. */
async function testConnection(req: Request, deps: BackupDeps): Promise<{ ok: boolean; message: string | null }> {
  const jwt = bearerToken(req)
  const userId = await deps.db.callerUserId(jwt)
  if (!userId) throw new FunctionError(401, 'SC_UNAUTHENTICATED')
  const body = await readJsonBody(req)
  if (body.action !== 'test' || !isUuid(body.connection_id)) throw new FunctionError(400, 'SC_BAD_REQUEST')
  const connectionId = body.connection_id

  const target = await deps.db.testPrepare(connectionId, userId)
  const key = parseStorageKey(await deps.db.connectionKey(connectionId))
  let message: string | null = null
  if (!key) message = 'Zugangsdaten des Speichers fehlen oder sind ungültig'
  else {
    const text = new TextEncoder().encode('Verbindungstest des Vereins OS. Diese Datei enthält keine Daten.\n')
    const result = await deps.storage(target, key).put(TEST_FILE, text, 'text/plain; charset=utf-8')
    if (!result.ok) message = result.message
  }
  await deps.db.testReport(connectionId, userId, message === null, message)
  return { ok: message === null, message }
}

export async function handleBackup(req: Request, deps: BackupDeps): Promise<Response> {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })

  try {
    if (req.method !== 'POST') throw new FunctionError(400, 'SC_BAD_REQUEST')

    const secret = req.headers.get('x-sc-dispatch-secret')
    if (secret !== null) {
      if (!(await deps.db.checkDispatchSecret(secret))) throw new FunctionError(403, 'SC_FORBIDDEN')
      const body = await readJsonBody(req)
      if (!isUuid(body.run_id)) throw new FunctionError(400, 'SC_BAD_REQUEST')
      if (body.list !== undefined) {
        if (!isListName(body.list)) throw new FunctionError(400, 'SC_BAD_REQUEST')
        return json(200, await runList(deps, body.run_id, body.list), origin)
      }
      deps.background(runBackup(deps, body.run_id, secret))
      return json(202, { accepted: true }, origin)
    }
    return json(200, await testConnection(req, deps), origin)
  } catch (error) {
    return scErrorResponse('sc-backup', error, origin)
  }
}
