// Prüf- bzw. Abschlussbericht als Markdown (contracts/import-script.md „Bericht“; US-GR-16 AK1, AK7).
// Bleibt lokal neben der Excel (.gitignore). Enthält keine Namen, keine IBAN und keine Gesundheitsangaben: Meldungen nennen
// nur Blatt, Zeile, Spalte und Grund. Der Secret Key wird nie übergeben und kommt nie vor.
import type { Finding } from './sheet.ts'

export type ImportResult = {
  errors: (Finding & { code?: string })[]
  warnings: Finding[]
  counts: Record<string, number>
  written: boolean
}

export type ReportInput = {
  file: string
  projectRef: string
  importDate: string
  sheets: string[]
  skip?: string[]
  at: Date
  mode: 'dry-run' | 'run'
  formatErrors: Finding[]
  formatWarnings: Finding[]
  result: ImportResult | null
}

const COUNT_LABELS: [string, string][] = [
  ['sheets', 'Tabellenblätter'],
  ['rows', 'Zeilen an die Datenbank'],
  ['memberships', 'Teilnahmen neu (je mit Vertrag)'],
  ['contracts_review', 'davon Verträge mit Kennzeichen „prüfen“ (nicht im Einzug)'],
  ['skipped', 'Zeilen übersprungen (schon Teilnehmer:in)'],
  ['children_new', 'Kinder neu angelegt'],
  ['children_existing', 'Kinder schon vorhanden'],
  ['guardians_new', 'Erziehungsberechtigte neu angelegt'],
  ['guardians_existing', 'Erziehungsberechtigte schon vorhanden'],
  ['emergency_contacts', 'Notfallkontakte zugeordnet'],
  ['photo_consents', 'Fotoerlaubnis „ja“'],
  ['health_notes', 'Gesundheitsangaben (Inhalt nicht im Bericht)'],
]

const bySheetRow = (a: Finding, b: Finding) =>
  a.sheet.localeCompare(b.sheet, 'de') || a.row - b.row || a.message.localeCompare(b.message, 'de')

export function formatFinding(f: Finding): string {
  return f.row > 0 ? `Blatt „${f.sheet}“, Zeile ${f.row}: ${f.message}` : `Blatt „${f.sheet}“: ${f.message}`
}

function list(items: Finding[], empty: string): string {
  return items.length === 0 ? `_${empty}_` : [...items].sort(bySheetRow).map((f) => `- ${formatFinding(f)}`).join('\n')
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
    `# ${input.mode === 'run' ? 'Abschlussbericht' : 'Prüfbericht'} Import der Teilnehmer:innen`,
    '',
    `- Datei: ${input.file}`,
    `- Projekt: ${input.projectRef}`,
    `- Datum für Fotoerlaubnis und Einwilligung: ${formatDate(input.importDate)}`,
    `- Tabellenblätter: ${input.sheets.length > 0 ? input.sheets.join(', ') : 'alle'}${input.skip?.length ? ` ohne ${input.skip.join(', ')}` : ''}`,
    `- Zeitpunkt: ${input.at.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
    `- Art: ${input.mode === 'run' ? 'Lauf' : 'Probelauf'}${result ? (result.written ? ' – geschrieben' : ' – nichts geschrieben') : ''}`,
    '',
    `## Fehler (${errors.length})`,
    '',
    list(errors, 'keine'),
    '',
    `## Warnungen (${warnings.length})`,
    '',
    list(warnings, 'keine'),
    '',
    '## Zusammenfassung',
    '',
    ...COUNT_LABELS.map(([key, label]) => `- ${label}: ${counts[key] ?? 0}`),
    '',
    'Nacharbeit: Gruppenleitung, Trainer:innen und Helfer:innen trägt die Geschäftsstelle im Modul Gruppen ein (US-GR-13).',
    '',
  ].join('\n')
}
