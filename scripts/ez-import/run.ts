// Ablauf des Imports der Anwesenheiten 2025 und 2026 (spec.md EZ v0.9 Abschnitt 7a; T32). Bedienung und Schutz wie das
// Importskript der Gruppen (scripts/gr-import/run.ts). Ein- und Ausgabe sowie der RPC-Aufruf kommen von außen, damit sich
// der Ablauf ohne Datenbank testen lässt.
import { isAbsolute, relative, resolve } from 'node:path'
import { EXIT, projectRef, RpcError } from '../gr-import/run.ts'
import { buildReport, type ImportResult } from './report.ts'
import type { ImportRow, ParseResult } from './sheet.ts'
import { emptyMapping, parseMapping, type Mapping } from './zuordnung.ts'

export { EXIT }

export type Rpc = (rows: ImportRow[], mapping: Mapping, settledUntil: string, dryRun: boolean) => Promise<ImportResult>

export type Io = {
  parse: (path: string, settledUntil: string) => Promise<ParseResult>
  readText: (path: string) => Promise<string>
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

export type Args = { file: string; mappingFile: string | null; mode: 'dry-run' | 'run'; settledUntil: string }

/** Stichtag „außerhalb abgerechnet“ (C-4, Product Owner 26.12.2026) */
export const DEFAULT_SETTLED_UNTIL = '2026-11-30'

export const UNKNOWN_RESULT_MESSAGE =
  'Ergebnis unbekannt – bitte in der Anwesenheitserfassung prüfen, ob die Einsätze angelegt sind. Ein erneuter Lauf überspringt importierte Zeilen.'

const USAGE =
  'Aufruf: npm run ez:import -- --file <pfad> --dry-run|--run [--zuordnung <csv>] [--abgerechnet-bis TT.MM.JJJJ]'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'unbekannter Fehler')

function toIso(value: string): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value)
  if (!m) return null
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const d = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null
}

export function parseArgs(argv: string[]): Args | string {
  const value = (flag: string) => {
    const i = argv.indexOf(flag)
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined
  }
  const dry = argv.includes('--dry-run')
  const run = argv.includes('--run')
  const file = value('--file')
  if (!file || dry === run) return USAGE
  const until = value('--abgerechnet-bis')
  const settledUntil = until ? toIso(until) : DEFAULT_SETTLED_UNTIL
  if (!settledUntil) return `Datum ${until} nicht lesbar (TT.MM.JJJJ).`
  return { file, mappingFile: value('--zuordnung') ?? null, mode: dry ? 'dry-run' : 'run', settledUntil }
}

/** Fiktive Beispieldatei, mit der der Admin gegen TEST probt */
export const EXAMPLE_FILE = 'scripts/ez-import/beispiel.xlsx'

/** Echte Dateien (Excel, Zuordnungstabelle) dürfen nicht im Repository liegen; erlaubt ist nur die Beispieldatei */
export function insideRepo(file: string, repoRoot: string): boolean {
  const rel = relative(resolve(repoRoot), resolve(file))
  const inside = rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
  return inside && rel.split('\\').join('/') !== EXAMPLE_FILE
}

function reportPath(file: string, kind: 'pruefbericht' | 'abschlussbericht') {
  return `${file.replace(/\.xlsx$/i, '')}.${kind}.md`
}

export async function main(argv: string[], io: Io): Promise<number> {
  const args = parseArgs(argv)
  if (typeof args === 'string') {
    io.log(args)
    return EXIT.usage
  }
  if (insideRepo(args.file, io.repoRoot) || (args.mappingFile && insideRepo(args.mappingFile, io.repoRoot))) {
    io.log('Die Datei darf nicht im Repository liegen.')
    return EXIT.usage
  }

  let parsed: ParseResult
  try {
    parsed = await io.parse(args.file, args.settledUntil)
  } catch {
    io.log(`Datei ${args.file} nicht lesbar.`)
    return EXIT.findings
  }
  let mapping = emptyMapping()
  const mappingErrors = []
  if (args.mappingFile) {
    let content: string
    try {
      content = await io.readText(args.mappingFile)
    } catch {
      io.log(`Zuordnungstabelle ${args.mappingFile} nicht lesbar.`)
      return EXIT.findings
    }
    const result = parseMapping(content)
    mapping = result.mapping
    mappingErrors.push(...result.errors)
  }
  const formatErrors = [...mappingErrors, ...parsed.formatErrors]

  const url = (await io.ask('Projekt-URL: ')).trim()
  const ref = projectRef(url)
  if (!ref) {
    io.log('Projekt-URL ungültig (erwartet https://<ref>.supabase.co).')
    return EXIT.usage
  }
  const key = (await io.askHidden('Secret Key: ')).trim()
  if (!key) {
    io.log('Schlüssel fehlt.')
    return EXIT.usage
  }
  if (args.mode === 'run') {
    const confirm = (await io.ask(`Lauf gegen ${ref} – zum Bestätigen Projekt-Ref eingeben: `)).trim()
    if (confirm !== ref) {
      io.log('Projekt-Ref stimmt nicht. Lauf abgebrochen.')
      return EXIT.findings
    }
  }

  const rpc = io.connect(url, key)
  const report = (mode: Args['mode'], result: ImportResult | null) =>
    buildReport({
      file: args.file, mappingFile: args.mappingFile, projectRef: ref, settledUntil: args.settledUntil, at: io.now(), mode,
      formatErrors, formatWarnings: parsed.warnings, result,
    })

  let dry: ImportResult
  try {
    dry = await rpc(parsed.rows, mapping, args.settledUntil, true)
  } catch (error) {
    io.log(`Aufruf fehlgeschlagen: ${messageOf(error)}`)
    return EXIT.findings
  }
  const errorCount = formatErrors.length + dry.errors.length
  const warningCount = parsed.warnings.length + dry.warnings.length
  const dryPath = reportPath(args.file, 'pruefbericht')
  await io.writeFile(dryPath, report('dry-run', dry))

  if (args.mode === 'dry-run') {
    io.log(`Prüfbericht: ${dryPath} (${errorCount} Fehler, ${warningCount} Warnungen)`)
    return errorCount > 0 ? EXIT.findings : EXIT.ok
  }
  if (errorCount > 0) {
    io.log(`Probelauf hat Fehler. Lauf abgebrochen. Prüfbericht: ${dryPath}`)
    return EXIT.findings
  }

  let result: ImportResult
  try {
    result = await rpc(parsed.rows, mapping, args.settledUntil, false)
  } catch (error) {
    if (error instanceof RpcError && error.code) io.log(`Aufruf fehlgeschlagen, nichts geschrieben: ${error.message}`)
    else io.log(`Aufruf fehlgeschlagen: ${messageOf(error)}. ${UNKNOWN_RESULT_MESSAGE}`)
    return EXIT.findings
  }
  const runPath = reportPath(args.file, 'abschlussbericht')
  await io.writeFile(runPath, report('run', result))
  io.log(`Abschlussbericht: ${runPath} (${result.written ? 'geschrieben' : 'nichts geschrieben'})`)
  return result.written ? EXIT.ok : EXIT.findings
}
