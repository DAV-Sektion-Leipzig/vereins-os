// Ablauf des Rückimports der Listen aus dem Notbetrieb (nachtrag-listen.md Teil B, US-SC-29 und US-SC-30). Bedienung und Schutz
// wie die Importe der Altdaten (scripts/gr-import/run.ts). Ein- und Ausgabe und der Aufruf der Datenbank kommen von außen.
import { isAbsolute, join, relative, resolve } from 'node:path'
import type { Workbook } from 'exceljs'
import { IMPORTED_LISTS, type ListName } from '../../supabase/functions/sc-backup/listen.ts'
import { EXIT, projectRef, RpcError } from '../gr-import/run.ts'
import { checkTogether, columnsFor, compareList, contactPersons, type Finding, type ImportRow } from './compare.ts'
import { buildReport, type ImportResult } from './report.ts'

export { EXIT }
export type Columns = ReturnType<typeof columnsFor>
export type Rpc = (email: string, columns: Columns, rows: ImportRow[], dryRun: boolean) => Promise<ImportResult>

export type Io = {
  exists: (path: string) => Promise<boolean>
  readWorkbook: (path: string) => Promise<Workbook>
  writeFile: (path: string, content: string) => Promise<void>
  ask: (question: string) => Promise<string>
  /** Eingabe ohne Anzeige (Secret Key) */
  askHidden: (question: string) => Promise<string>
  log: (message: string) => void
  /** Client mit Projekt-URL und Schlüssel; der Schlüssel verlässt diese Funktion nicht */
  connect: (url: string, key: string) => Rpc
  now: () => Date
  repoRoot: string
}

export type Args = { original: string; copy: string; mode: 'dry-run' | 'run' }

const USAGE = 'Aufruf: npm run sc:listen -- --abzug <Ordner aus dem Abzug> --kopie <Ordner mit den Arbeitskopien> --dry-run|--run'

export const UNKNOWN_RESULT_MESSAGE =
  'Ergebnis unbekannt – starte den Probelauf noch einmal: Was schon eingespielt ist, steht dort unter „schon im Vereins OS“.'

export function parseArgs(argv: string[]): Args | string {
  const value = (flag: string) => {
    const next = argv[argv.indexOf(flag) + 1]
    return argv.includes(flag) && next && !next.startsWith('--') ? next : undefined
  }
  const original = value('--abzug')
  const copy = value('--kopie')
  const dry = argv.includes('--dry-run')
  if (!original || !copy || dry === argv.includes('--run')) return USAGE
  if (resolve(original) === resolve(copy)) return 'Der Ordner aus dem Abzug und der Ordner mit den Arbeitskopien müssen verschieden sein.'
  return { original, copy, mode: dry ? 'dry-run' : 'run' }
}

export function insideRepo(path: string, repoRoot: string): boolean {
  const rel = relative(resolve(repoRoot), resolve(path))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

export async function main(argv: string[], io: Io): Promise<number> {
  const args = parseArgs(argv)
  if (typeof args === 'string') {
    io.log(args)
    return EXIT.usage
  }
  if (insideRepo(args.original, io.repoRoot) || insideRepo(args.copy, io.repoRoot)) {
    io.log('Die Dateien dürfen nicht im Repository liegen.')
    return EXIT.usage
  }

  const lists: ListName[] = []
  const rows: ImportRow[] = []
  const errors: Finding[] = []
  const hints: Finding[] = []
  let contacts = new Map<string, string>()
  for (const list of IMPORTED_LISTS) {
    const file = `${list}.xlsx`
    if (!(await io.exists(join(args.copy, file)))) continue
    let original: Workbook
    let copy: Workbook
    try {
      original = await io.readWorkbook(join(args.original, file))
      copy = await io.readWorkbook(join(args.copy, file))
    } catch {
      io.log(`${file} ist in einem der beiden Ordner nicht lesbar. Aus dem Abzug und als Arbeitskopie braucht es denselben Dateinamen.`)
      return EXIT.findings
    }
    lists.push(list)
    const result = compareList(list, original, copy)
    rows.push(...result.rows)
    errors.push(...result.errors)
    hints.push(...result.hints)
    if (list === 'teilnehmer') contacts = contactPersons(original)
  }
  if (lists.length === 0) {
    io.log(`Im Ordner mit den Arbeitskopien liegt keine der Dateien ${IMPORTED_LISTS.map((l) => `${l}.xlsx`).join(', ')}.`)
    return EXIT.findings
  }
  errors.push(...checkTogether(rows, (id) => contacts.get(id) ?? null))

  let ref: string | null = null
  const files = lists.map((l) => `${l}.xlsx`)
  const write = async (mode: Args['mode'], result: ImportResult | null) => {
    const path = join(args.copy, `listen.${mode === 'run' ? 'abschlussbericht' : 'pruefbericht'}.md`)
    await io.writeFile(path, buildReport({ files, projectRef: ref, at: io.now(), mode, errors, hints, result }))
    return path
  }
  if (errors.length > 0) {
    io.log(`Prüfbericht: ${await write('dry-run', null)} (${errors.length} Fehler in den Dateien, nichts geschrieben)`)
    return EXIT.findings
  }
  if (rows.length === 0) {
    io.log(`Keine Änderungen gefunden. Prüfbericht: ${await write('dry-run', { errors: [], skipped: [], hints: [], counts: {}, written: false })}`)
    return EXIT.ok
  }

  const url = (await io.ask('Projekt-URL: ')).trim()
  ref = projectRef(url)
  if (!ref) {
    io.log('Projekt-URL ungültig (erwartet https://<ref>.supabase.co).')
    return EXIT.usage
  }
  const email = (await io.ask('Login-Adresse eines Zugangs mit den Rechten der Geschäftsstelle: ')).trim()
  const key = (await io.askHidden('Secret Key: ')).trim()
  if (!email || !key) {
    io.log('Login-Adresse oder Schlüssel fehlt.')
    return EXIT.usage
  }

  const rpc = io.connect(url, key)
  const call = async (dryRun: boolean): Promise<ImportResult | null> => {
    try {
      return await rpc(email, columnsFor(lists), rows, dryRun)
    } catch (error) {
      const code = error instanceof RpcError ? error.code : undefined
      const message = error instanceof Error ? error.message : 'unbekannter Fehler'
      if (message === 'SC_IMPORT_USER') io.log('Zu dieser Login-Adresse gibt es keinen aktiven Zugang, der alle betroffenen Bereiche verwalten darf (Ehrenamt, Gruppen, Anwesenheiten). Nichts geschrieben.')
      else io.log(`Aufruf fehlgeschlagen: ${message}. ${dryRun || code ? 'Nichts geschrieben.' : UNKNOWN_RESULT_MESSAGE}`)
      return null
    }
  }

  const dry = await call(true)
  if (!dry) return EXIT.findings
  const dryPath = await write('dry-run', dry)
  io.log(`Prüfbericht: ${dryPath} (${dry.errors.length} Fehler, ${dry.skipped.length} nicht übernommen, ${hints.length + dry.hints.length} Hinweise)`)
  if (dry.errors.length > 0) {
    if (args.mode === 'run') io.log('Der Probelauf hat Fehler. Nichts geschrieben.')
    return EXIT.findings
  }
  if (args.mode === 'dry-run') return EXIT.ok

  // Erst nach dem Probelauf bestätigen: Der Bericht ist dann lesbar
  const confirm = (await io.ask(`Lies den Prüfbericht. Zum Einspielen in ${ref} die Projekt-Ref eingeben: `)).trim()
  if (confirm !== ref) {
    io.log('Projekt-Ref stimmt nicht. Lauf abgebrochen, nichts geschrieben.')
    return EXIT.findings
  }
  const result = await call(false)
  if (!result) return EXIT.findings
  io.log(`Abschlussbericht: ${await write('run', result)} (${result.written ? 'geschrieben' : 'nichts geschrieben'})`)
  return result.written ? EXIT.ok : EXIT.findings
}
