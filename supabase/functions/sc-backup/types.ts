// Abhängigkeiten der Edge Function sc-backup (nachtrag-abzuege.md Abschnitt 7). index.ts verdrahtet Supabase und R2,
// die Tests Attrappen.
import type { ListName, ListPart, ListSheet } from './listen.ts'

/** Angaben zum laufenden Abzug aus sc_backup_start. */
export type BackupRun = {
  connection_id: string
  /** Tag des Abzugs (JJJJ-MM-TT) = Ordner im Speicher. */
  backup_date: string
  account_id: string
  bucket: string
  tables: string[]
}

export type TableCsv = { content: string; row_count: number }

export type ManifestFile = { file: string; rows: number }

/** Ergebnis einer Liste für den Notbetrieb: Zeilen je Blatt und Größe der Datei. */
export type ListResult = { sheets: ListSheet[]; bytes: number }

export type StorageTarget = { account_id: string; bucket: string }

/** Zugangsdaten des Speichers; liegen zusammen im Vault-Eintrag der Anbindung. */
export type StorageKey = { accessKeyId: string; secretAccessKey: string }

/** Ergebnis eines Hochladens; message ohne Zugangsdaten und ohne Inhalt. */
export type PutResult = { ok: true } | { ok: false; message: string }

/** Signiert eine Anfrage an R2 mit den Zugangsdaten (AWS Signature V4). */
export type Signer = (url: string, init: { method: string; headers: Record<string, string>; body: Uint8Array }) => Promise<Request>

export type Storage = {
  put(path: string, body: Uint8Array, contentType: string): Promise<PutResult>
}

export type BackupResult =
  | { ok: true; files: number; rows: number; bytes: number }
  | { ok: false; error: string }

export interface BackupDb {
  /** Nutzer-ID aus dem JWT des Aufrufers; null, wenn das JWT ungültig ist. */
  callerUserId(jwt: string): Promise<string | null>
  checkDispatchSecret(secret: string): Promise<boolean>
  /** Wirft Error mit dem Fehlercode (SC_BACKUP_STATE), wenn der Lauf nicht (mehr) läuft. */
  start(runId: string): Promise<BackupRun>
  connectionKey(connectionId: string): Promise<string | null>
  tableCsv(runId: string, table: string): Promise<TableCsv>
  listParts(runId: string, list: ListName): Promise<ListPart[]>
  manifest(runId: string, files: ManifestFile[]): Promise<string>
  finish(runId: string, result: BackupResult): Promise<void>
  /** Wirft Error mit dem Fehlercode (SC_FORBIDDEN, SC_CONNECTION_UNKNOWN, SC_KIND_FIXED, SC_KEY_MISSING). */
  testPrepare(connectionId: string, userId: string): Promise<StorageTarget>
  testReport(connectionId: string, userId: string, ok: boolean, message: string | null): Promise<void>
}

export type BackupDeps = {
  db: BackupDb
  storage: (target: StorageTarget, key: StorageKey) => Storage
  /** Arbeit nach der Antwort weiterlaufen lassen (EdgeRuntime.waitUntil). */
  background: (work: Promise<void>) => void
  now: () => number
  /** Liste in einem eigenen Aufruf dieser Funktion erzeugen (R42): eigene Rechenzeit und eigener Speicher. */
  callList: (runId: string, list: ListName, secret: string) => Promise<ListResult>
}
