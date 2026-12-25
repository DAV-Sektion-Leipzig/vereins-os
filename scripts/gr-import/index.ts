// Importskript der Teilnehmer:innen (US-GR-16 v0.10; T048). Aufruf siehe run.ts.
// Der Secret Key wird verdeckt abgefragt, lebt nur im Arbeitsspeicher und wird nie geloggt oder gespeichert
// (spec.md GR v0.7 Abschnitt 7, Entscheidung O1); kein Lesen aus process.env oder Dateien.
import { writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import ExcelJS from 'exceljs'
import type { ImportResult } from './report.ts'
import { main, RpcError, type Io } from './run.ts'
import { parseWorkbook, type ImportSheet } from './sheet.ts'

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
  async parse(path, options) {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(path)
    return parseWorkbook(wb, options)
  },
  writeFile: (path, content) => writeFile(path, content, 'utf8'),
  ask,
  askHidden,
  log: (message) => console.log(message),
  connect(url, key) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    return async (sheets: ImportSheet[], importDate: string, dryRun: boolean) => {
      const { data, error } = await client.rpc('gr_import_participants', {
        p_sheets: sheets, p_import_date: importDate, p_dry_run: dryRun,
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
