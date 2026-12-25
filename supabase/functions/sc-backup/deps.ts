// Supabase-Anbindung für sc-backup: Service-Client für die Funktionen mit grant an service_role, R2 über fetch.
// Signatur für R2 (AWS Signature V4) mit aws4fetch, wie in der Dokumentation von Cloudflare R2 beschrieben.
import { AwsClient } from 'npm:aws4fetch@1.0.20'
import { rpcOf, serviceClient, userIdOf } from '../_shared/supabase.ts'
import { makeR2 } from './r2.ts'
import type { BackupDeps, BackupRun, Signer, StorageKey, StorageTarget, TableCsv } from './types.ts'

/** region „auto“ und service „s3“ verlangt die Signatur; R2 wertet die Region nicht aus. */
export function r2Signer(key: StorageKey): Signer {
  const client = new AwsClient({ ...key, service: 's3', region: 'auto' })
  return (url, init) => client.sign(url, { ...init, body: init.body as BodyInit })
}

// Stellt die Laufzeit der Supabase Edge Functions bereit (Hintergrundaufgaben); lokal und in Tests fehlt es.
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined

export function makeBackupDeps(): BackupDeps {
  const service = serviceClient()
  const rpc = rpcOf(service)
  async function row<T>(name: string, args: Record<string, unknown>, missing: string): Promise<T> {
    const rows = await rpc<T[]>(name, args)
    if (!rows?.length) throw new Error(missing)
    return rows[0]
  }

  return {
    now: () => Date.now(),
    background: (work) => {
      if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work)
    },
    storage: (target, key) => makeR2((input, init) => fetch(input, init), r2Signer(key), target, key),
    db: {
      callerUserId: (jwt) => userIdOf(service, jwt),
      checkDispatchSecret: (secret) => rpc<boolean>('sc_check_dispatch_secret', { p_secret: secret }),
      start: (runId) => row<BackupRun>('sc_backup_start', { p_run: runId }, 'SC_BACKUP_STATE'),
      connectionKey: (id) => rpc<string | null>('sc_connection_key', { p_connection: id }),
      tableCsv: (runId, table) => row<TableCsv>('sc_backup_table_csv', { p_run: runId, p_table: table }, 'SC_BACKUP_STATE'),
      manifest: (runId, files) => rpc<string>('sc_backup_manifest', { p_run: runId, p_files: files }),
      finish: (runId, result) =>
        rpc<void>('sc_backup_finish', {
          p_run: runId,
          p_ok: result.ok,
          p_file_count: result.ok ? result.files : null,
          p_row_count: result.ok ? result.rows : null,
          p_byte_count: result.ok ? result.bytes : null,
          p_error: result.ok ? null : result.error,
        }),
      testPrepare: (connectionId, userId) =>
        row<StorageTarget>('sc_backup_test_prepare', { p_connection: connectionId, p_user: userId }, 'SC_CONNECTION_UNKNOWN'),
      testReport: (connectionId, userId, ok, message) =>
        rpc<void>('sc_test_report', { p_connection: connectionId, p_user: userId, p_ok: ok, p_message: message }),
    },
  }
}
