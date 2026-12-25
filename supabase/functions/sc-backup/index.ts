// Einstieg der Edge Function sc-backup; die Logik liegt in handler.ts (testbar ohne Supabase und ohne R2).
import { makeBackupDeps } from './deps.ts'
import { handleBackup } from './handler.ts'

const deps = makeBackupDeps()

Deno.serve((req) => handleBackup(req, deps))
