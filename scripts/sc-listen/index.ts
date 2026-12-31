// Rückimport der Listen aus dem Notbetrieb (nachtrag-listen.md Teil B). Aufruf siehe run.ts.
// Der Secret Key wird verdeckt abgefragt, lebt nur im Arbeitsspeicher und wird nie geloggt oder gespeichert; kein Lesen
// aus process.env oder Dateien.
import { access, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import ExcelJS from 'exceljs'
import { RpcError } from '../gr-import/run.ts'
import type { ImportResult } from './report.ts'
import { main, type Io } from './run.ts'

let muted = false
const output = new Writable({
  write(chunk, _encoding, callback) {
    if (!muted) process.stdout.write(chunk)
    callback()
  },
})
const rl = createInterface({ input: process.stdin, output, terminal: true })

function ask(question: string): Promise<string> {
  return new Promise((done) => rl.question(question, done))
}

async function askHidden(question: string): Promise<string> {
  process.stdout.write(question)
  muted = true
  try {
    return await ask('')
  } finally {
    muted = false
    process.stdout.write('\n')
  }
}

const io: Io = {
  exists: (path) => access(path).then(() => true, () => false),
  async readWorkbook(path) {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(path)
    return wb
  },
  writeFile: (path, content) => writeFile(path, content, 'utf8'),
  ask,
  askHidden,
  log: (message) => console.log(message),
  connect(url, key) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    return async (email, columns, rows, dryRun) => {
      const { data, error } = await client.rpc('sc_list_import', { p_email: email, p_columns: columns, p_rows: rows, p_dry_run: dryRun })
      // nur Meldung und Fehlercode weitergeben, keine Header oder Konfiguration
      if (error) throw new RpcError(error.message, error.code || undefined)
      return data as ImportResult
    }
  },
  now: () => new Date(),
  repoRoot: resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'),
}

main(process.argv.slice(2), io)
  .then((code) => {
    rl.close()
    process.exitCode = code
  })
  .catch((error: unknown) => {
    rl.close()
    console.error(error instanceof Error ? error.message : 'Unbekannter Fehler.')
    process.exitCode = 1
  })
