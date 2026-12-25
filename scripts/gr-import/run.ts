// Ablauf des Importskripts der Teilnehmer:innen (GR spec.md v0.7 Abschnitt 7, contracts/import-script.md; T048).
// Ein- und Ausgabe sowie der RPC-Aufruf kommen von außen, damit sich der Ablauf ohne Datenbank testen lässt.
import { isAbsolute, relative, resolve } from 'node:path'
import type { ImportSheet, ParseResult } from './sheet.ts'
import { buildReport, type ImportResult } from './report.ts'

export type Rpc = (sheets: ImportSheet[], importDate: string, dryRun: boolean) => Promise<ImportResult>

/**
 * Fehlerantwort der Datenbank bzw. von PostgREST. `code` ist der Fehlercode der Antwort (SQLSTATE oder PGRST…);
 * fehlt er, kam keine auswertbare Antwort an (Netzwerk, Timeout, Gateway) und das Ergebnis ist unbekannt.
 */
export class RpcError extends Error {
  readonly code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'RpcError'
    this.code = code
  }
}

export const UNKNOWN_RESULT_MESSAGE =
  'Ergebnis unbekannt – bitte im Modul Gruppen prüfen, ob die Teilnehmer:innen angelegt sind. Ein erneuter Lauf überspringt vorhandene Teilnahmen.'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'unbekannter Fehler')

export type Io = {
  /** Excel lesen und zerlegen */
  parse: (path: string, options: { sheets: string[]; skip: string[]; firstRow: number }) => Promise<ParseResult>
  writeFile: (path: string, content: string) => Promise<void>
  ask: (question: string) => Promise<string>
  /** Eingabe ohne Anzeige (Secret Key) */
  askHidden: (question: string) => Promise<string>
  log: (message: string) => void
  /** Client mit Projekt-URL und Schlüssel; der Schlüssel verlässt diese Funktion nicht */
  connect: (url: string, key: string) => Rpc
  now: () => Date
  /** Wurzel des Repositorys: Die Excel darf dort nicht liegen (AK5) */
  repoRoot: string
}

export type Args = {
  file: string; mode: 'dry-run' | 'run'; importDate: string; sheets: string[]; skip: string[]; firstRow: number
}

const USAGE =
  'Aufruf: npm run gr:import -- --file <pfad> --dry-run|--run [--import-date TT.MM.JJJJ] [--blatt "<Name>" …] [--ohne-blatt "<Name>" …] [--erste-zeile 4]'

/** Exitcodes: 0 Probelauf ohne Fehler bzw. Lauf geschrieben; 1 Befunde oder Abbruch; 2 falscher Aufruf. */
export const EXIT = { ok: 0, findings: 1, usage: 2 } as const

function toIso(value: string): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value)
  if (!m) return null
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

/** Heute in Europe/Berlin als JJJJ-MM-TT */
export function berlinToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(now)
}

export function parseArgs(argv: string[], now: Date): Args | string {
  const values = (flag: string) => argv.flatMap((a, i) => (a === flag && i + 1 < argv.length ? [argv[i + 1]] : []))
  const dry = argv.includes('--dry-run')
  const run = argv.includes('--run')
  const file = values('--file')[0]
  if (!file || dry === run) return USAGE
  const dateArg = values('--import-date')[0]
  const importDate = dateArg ? toIso(dateArg) : berlinToday(now)
  if (!importDate) return `Datum ${dateArg} nicht lesbar (TT.MM.JJJJ).`
  const firstRowArg = values('--erste-zeile')[0]
  const firstRow = firstRowArg ? Number(firstRowArg) : 4
  if (!Number.isInteger(firstRow) || firstRow < 2) return `Erste Zeile ${firstRowArg} ungültig (ganze Zahl ab 2).`
  return { file, mode: dry ? 'dry-run' : 'run', importDate, sheets: values('--blatt'), skip: values('--ohne-blatt'), firstRow }
}

/** Project Ref aus https://<ref>.supabase.co */
export function projectRef(url: string): string | null {
  const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(url.trim())
  return m ? m[1] : null
}

/** Fiktive Beispieldateien im Repository, mit denen der Admin gegen TEST probt (spec.md 7) */
export const EXAMPLE_FILES = ['scripts/gr-import/beispiel.xlsx', 'scripts/gr-import/beispiel-fehler.xlsx']

/** Echte Dateien dürfen nicht im Repository liegen (AK5); erlaubt sind nur die Beispieldateien */
export function insideRepo(file: string, repoRoot: string): boolean {
  const rel = relative(resolve(repoRoot), resolve(file))
  const inside = rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
  return inside && !EXAMPLE_FILES.includes(rel.split('\\').join('/'))
}

function reportPath(file: string, kind: 'pruefbericht' | 'abschlussbericht') {
  return `${file.replace(/\.xlsx$/i, '')}.${kind}.md`
}

export async function main(argv: string[], io: Io): Promise<number> {
  const args = parseArgs(argv, io.now())
  if (typeof args === 'string') {
    io.log(args)
    return EXIT.usage
  }
  if (insideRepo(args.file, io.repoRoot)) {
    io.log('Die Datei darf nicht im Repository liegen.')
    return EXIT.usage
  }

  let parsed: ParseResult
  try {
    parsed = await io.parse(args.file, { sheets: args.sheets, skip: args.skip, firstRow: args.firstRow })
  } catch {
    io.log(`Datei ${args.file} nicht lesbar.`)
    return EXIT.findings
  }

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
      file: args.file, projectRef: ref, importDate: args.importDate, sheets: args.sheets, skip: args.skip, at: io.now(), mode,
      formatErrors: parsed.formatErrors, formatWarnings: parsed.warnings, result,
    })

  let dry: ImportResult
  try {
    dry = await rpc(parsed.sheets, args.importDate, true)
  } catch (error) {
    io.log(`Aufruf fehlgeschlagen: ${messageOf(error)}`)
    return EXIT.findings
  }
  const errorCount = parsed.formatErrors.length + dry.errors.length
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
    result = await rpc(parsed.sheets, args.importDate, false)
  } catch (error) {
    if (error instanceof RpcError && error.code) {
      // Die Datenbank hat mit einem Fehler geantwortet: Die Transaktion des RPC-Aufrufs ist zurückgerollt.
      io.log(`Aufruf fehlgeschlagen, nichts geschrieben: ${error.message}`)
    } else {
      // Keine auswertbare Antwort (z. B. Netzwerk-Timeout): Die Transaktion kann trotzdem durchgelaufen sein.
      io.log(`Aufruf fehlgeschlagen: ${messageOf(error)}. ${UNKNOWN_RESULT_MESSAGE}`)
    }
    return EXIT.findings
  }
  const runPath = reportPath(args.file, 'abschlussbericht')
  await io.writeFile(runPath, report('run', result))
  io.log(`Abschlussbericht: ${runPath} (${result.written ? 'geschrieben' : 'nichts geschrieben'})`)
  return result.written ? EXIT.ok : EXIT.findings
}
