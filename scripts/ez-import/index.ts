// Import der Anwesenheiten 2026 aus der Forms-Excel (spec.md EZ v0.8 Abschnitt 7a; T32). Aufruf siehe run.ts.
// Der Secret Key wird verdeckt abgefragt, lebt nur im Arbeitsspeicher und wird nie geloggt oder gespeichert; kein Lesen
// aus process.env oder Dateien.
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import ExcelJS from 'exceljs'
import { RpcError } from '../gr-import/run.ts'
import type { ImportResult } from './report.ts'
import { main, type Io } from './run.ts'
import { parseWorkbook } from './sheet.ts'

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
  async parse(path, settledUntil) {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(path)
    return parseWorkbook(wb, settledUntil)
  },
  readText: (path) => readFile(path, 'utf8'),
  writeFile: (path, content) => writeFile(path, content, 'utf8'),
  ask,
  askHidden,
  log: (message) => console.log(message),
  connect(url, key) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    return async (rows, mapping, settledUntil, dryRun) => {
      const { data, error } = await client.rpc('ez_import_events', {
        p_rows: rows, p_mapping: mapping, p_settled_until: settledUntil, p_dry_run: dryRun,
      })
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
