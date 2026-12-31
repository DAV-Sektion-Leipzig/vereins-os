// Prüf- bzw. Abschlussbericht des Imports der Anwesenheiten (spec.md EZ v0.8 Abschnitt 7a). Bleibt lokal neben der
// Excel (.gitignore). Namen nur in Meldungen der Datenbank, wo eine Zuordnung fehlt, mehrdeutig ist oder eine ehemalige
// Teilnehmer:in angelegt wird; keine E-Mail-Adressen. Der Secret Key wird nie übergeben.
import type { Finding } from './sheet.ts'

export type ImportResult = {
  errors: Finding[]
  warnings: Finding[]
  counts: Record<string, number>
  written: boolean
}

export type ReportInput = {
  file: string
  mappingFile: string | null
  projectRef: string
  settledUntil: string
  at: Date
  mode: 'dry-run' | 'run'
  formatErrors: Finding[]
  formatWarnings: Finding[]
  result: ImportResult | null
}

const COUNT_LABELS: [string, string][] = [
  ['rows', 'Zeilen an die Datenbank'],
  ['events', 'Einsätze neu'],
  ['settled_outside', 'davon „außerhalb abgerechnet“ (gesperrt)'],
  ['merged', 'Zeilen zu einem vorhandenen Einsatz zusammengeführt'],
  ['skipped_imported', 'Zeilen übersprungen (schon importiert)'],
  ['skipped_existing', 'Zeilen übersprungen (Einsatz schon im Vereins OS erfasst)'],
  ['attendances', 'Anwesenheiten neu'],
  ['former_persons', 'Ehemalige Teilnehmer:innen neu (Nachname „(ehemalig)“)'],
]

const byRow = (a: Finding, b: Finding) => a.row - b.row || a.message.localeCompare(b.message, 'de')

export function formatFinding(f: Finding): string {
  if (f.row <= 0) return f.message
  return `Zeile ${f.row}${f.forms_id ? ` (ID ${f.forms_id})` : ''}: ${f.message}`
}

function list(items: Finding[]): string {
  return items.length === 0 ? '_keine_' : [...items].sort(byRow).map((f) => `- ${formatFinding(f)}`).join('\n')
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

export function buildReport(input: ReportInput): string {
  const { result } = input
  const errors = [...input.formatErrors, ...(result?.errors ?? [])]
  const warnings = [...input.formatWarnings, ...(result?.warnings ?? [])]
  const counts = result?.counts ?? {}
  return [
    `# ${input.mode === 'run' ? 'Abschlussbericht' : 'Prüfbericht'} Import der Anwesenheiten`,
    '',
    `- Datei: ${input.file}`,
    `- Zuordnungstabelle: ${input.mappingFile ?? 'keine'}`,
    `- Projekt: ${input.projectRef}`,
    `- Außerhalb abgerechnet bis: ${formatDate(input.settledUntil)}`,
    `- Zeitpunkt: ${input.at.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
    `- Art: ${input.mode === 'run' ? 'Lauf' : 'Probelauf'}${result ? (result.written ? ' – geschrieben' : ' – nichts geschrieben') : ''}`,
    '',
    `## Fehler (${errors.length})`,
    '',
    list(errors),
    '',
    `## Warnungen (${warnings.length})`,
    '',
    list(warnings),
    '',
    '## Zusammenfassung',
    '',
    ...COUNT_LABELS.map(([k, label]) => `- ${label}: ${counts[k] ?? 0}`),
    '',
  ].join('\n')
}
