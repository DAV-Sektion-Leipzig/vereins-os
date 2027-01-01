// Prüf- und Abschlussbericht des Rückimports der Listen (nachtrag-listen.md Teil B, R54): Blatt, Zeile, Spalte und Grund,
// keine Namen, keine IBAN, keine gesundheitlichen Angaben. Bleibt neben der Arbeitskopie (.gitignore).
import { ezError } from '../../src/features/ez/errors.ts'
import { MESSAGES } from '../../src/lib/errors.ts'
import type { Finding } from './compare.ts'

/** Meldung aus sc_list_import */
export type DbFinding = { sheet: string; row: number; column?: string; code: string; detail?: string }
export type ImportResult = {
  errors: DbFinding[]
  skipped: DbFinding[]
  hints: DbFinding[]
  counts: Record<string, { new: number; changed: number; known: number }>
  written: boolean
}

const OWN: Record<string, string> = {
  SC_IMPORT_REQUIRED: 'Angabe fehlt.',
  SC_IMPORT_EMPTY: 'Diese Angabe lässt sich über die Liste nicht leeren. Ändere sie im Vereins OS.',
  SC_IMPORT_LOCKED: 'Diese Angabe lässt sich hier nicht ändern. Beende den Eintrag mit einem Datum und füge eine neue Zeile an, oder ändere ihn im Vereins OS.',
  SC_IMPORT_UNKNOWN: 'Diesen Wert gibt es im Vereins OS nicht, oder er ist nicht mehr aktiv.',
  SC_IMPORT_REF: 'Der Eintrag zu dieser Kennung fehlt, oder seine Zeile hat einen Fehler.',
  SC_IMPORT_NO_MEMBERSHIP: 'Zu dieser neuen Person fehlt eine Zeile im Blatt „Teilnahmen“ mit derselben vorläufigen Kennung.',
  SC_IMPORT_PERSON_DIFFERS: 'Die Angaben passen nicht zur vorhandenen Kontaktperson. Lass sie leer oder trage dieselben Angaben ein.',
  SC_IMPORT_DUPLICATE: 'Eine Person mit diesem Namen gibt es schon. Prüfe, ob es dieselbe ist. Sonst wird sie doppelt angelegt.',
  SC_IMPORT_NO_FIELD: 'Diese Angabe gibt es im Vereins OS nur bei Funktionen ohne Gruppe. Sie bleibt nur in der Liste stehen.',
  SC_IMPORT_ROW_CHANGED: 'Diese neue Zeile ist schon eingespielt und wurde danach geändert. Ändere den Eintrag im Vereins OS.',
  SC_IMPORT_DIFFERS: 'Im Vereins OS steht danach etwas anderes als in der Liste. Bitte dort prüfen.',
  SC_IMPORT_CONFLICT: 'Konflikt: Dieser Wert wurde in der Liste geändert und seit dem Abzug auch im Vereins OS, mit unterschiedlichem Ergebnis. Der Wert im Vereins OS bleibt. Vergleiche beide und ändere ihn bei Bedarf im Vereins OS.',
  SC_IMPORT_GONE: 'Konflikt: Der Eintrag wurde in der Liste geändert, seit dem Abzug aber im Vereins OS gelöscht. Brauchst du ihn noch, lege ihn dort neu an.',
  // Meldungen der Module, die sonst auf die Oberfläche verweisen
  EA_FIELD_UNKNOWN: 'Eine ausgefüllte Angabe gibt es bei dieser Art nicht (Lizenz oder Qualifikation).',
  EA_FIELD_CHOICE: 'Der Wert steht nicht in der Auswahlliste.',
  EZ_DUPLICATE_EVENT: 'Für diese Gruppe ist an diesem Tag schon ein Einsatz dieser Art erfasst. Ist es derselbe, nimm ihn aus der Liste.',
  EZ_FIELD_LOCKED: 'Einsatzart und Gruppe lassen sich nicht ändern.',
  EZ_STATUS_NOT_ALLOWED: 'Der Stand „eingetragen“ gilt nur für Kurse, Touren und Arbeitseinsätze.',
  EZ_KIND_NOT_ALLOWED: 'Weitere Gruppen gibt es nur bei einer Wettkampfbetreuung.',
  GR_FORBIDDEN: 'Die Person gehört zu keiner Gruppe mehr. Ändere sie im Vereins OS.',
  GR_CONTRACT_REQUIRED: 'Zu dieser neuen Teilnahme fehlt der Vertrag. Beide Zeilen brauchen dieselbe vorläufige Kennung.',
  GR_CONTRACT_EXISTS: 'Zu dieser Teilnahme läuft schon ein Vertrag. Beende ihn zuerst.',
  GR_TRAINING_TIME_WEEKDAY_EXISTS: 'Für diesen Wochentag gibt es im Zeitraum schon eine Trainingszeit. Trage dort zuerst „gültig bis“ ein.',
}

/** Spalte zu Meldungen der Module, die nur eine Spalte betreffen können */
const COLUMN: Record<string, string> = {
  GR_IBAN_INVALID: 'IBAN', GR_MANDATE_FORMAT: 'Mandatsreferenz', GR_MANDATE_TAKEN: 'Mandatsreferenz', GR_AMOUNT_INVALID: 'Monatsbeitrag in Euro',
  GR_HOLDER_INVALID: 'Vertragsinhaber:in', GR_GROUP_NAME_TAKEN: 'Name', GR_GROUP_NUMBER_TAKEN: 'Gruppennummer', GR_LEFT_BEFORE_JOINED: 'Austritt',
  GR_CONTRACT_END_BEFORE_START: 'Vertragsende', GR_HEALTH_NOTE_INVALID: 'Gesundheitliche Einschränkungen', GR_VALID_TO_BEFORE_FROM: 'bis',
  EA_STATUS_DATE: 'Status seit', EZ_REMARK_LENGTH: 'Bemerkung', EZ_TITLE_LENGTH: 'Titel', EZ_LOCATION_INACTIVE: 'Ort',
  EZ_ORGANIZER_NOT_ACTIVE: 'Organisator:in', EZ_REMUNERATION_INACTIVE: 'Vergütung', EZ_STATUS_NOT_ALLOWED: 'Stand', EZ_ROLE_NOT_ALLOWED: 'Rolle',
}

export function messageFor({ code, detail }: DbFinding): string {
  if (code in OWN) return OWN[code]
  const text = ezError({ message: code === 'SC_IMPORT_DB' ? (detail ?? '') : code, details: detail ?? '' }).text
  return text === MESSAGES.unexpected ? `Zeile nicht übernommen (${detail ?? code}).` : text
}

const place = (f: { sheet: string; row: number; column?: string }) =>
  `Blatt „${f.sheet}“${f.row > 0 ? `, Zeile ${f.row}` : ''}${f.column ? `, Spalte „${f.column}“` : ''}`

const toFinding = (f: DbFinding): Finding => ({ sheet: f.sheet, row: f.row, column: f.column ?? COLUMN[f.code], message: messageFor(f) })

function section(heading: string, items: Finding[]): string[] {
  const sorted = [...items].sort((a, b) => a.sheet.localeCompare(b.sheet, 'de') || a.row - b.row)
  return [`## ${heading} (${items.length})`, '', ...(items.length === 0 ? ['_keine_'] : sorted.map((f) => `- ${place(f)}: ${f.message}`)), '']
}

export type ReportInput = {
  files: string[]
  projectRef: string | null
  at: Date
  mode: 'dry-run' | 'run'
  errors: Finding[]
  hints: Finding[]
  result: ImportResult | null
}

export function buildReport({ files, projectRef, at, mode, errors, hints, result }: ReportInput): string {
  const counts = Object.entries(result?.counts ?? {})
  return [
    `# ${mode === 'run' ? 'Abschlussbericht' : 'Prüfbericht'} Listen aus dem Notbetrieb`,
    '',
    `- Dateien: ${files.join(', ')}`,
    `- Projekt: ${projectRef ?? 'noch nicht verbunden'}`,
    `- Zeitpunkt: ${at.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
    `- Art: ${mode === 'run' ? 'Lauf' : 'Probelauf'} – ${result?.written ? 'geschrieben' : 'nichts geschrieben'}`,
    '',
    '## Änderungen',
    '',
    ...(result
      ? counts.length === 0
        ? ['_keine_']
        : ['| Blatt | neu | geändert | schon im Vereins OS |', '|---|---|---|---|', ...counts.map(([sheet, c]) => `| ${sheet} | ${c.new} | ${c.changed} | ${c.known} |`)]
      : ['Die Prüfung im Vereins OS folgt, wenn die Fehler unten behoben sind.']),
    '',
    ...section('Fehler', [...errors, ...(result?.errors ?? []).map(toFinding)]),
    ...section('Nicht übernommen', (result?.skipped ?? []).map(toFinding)),
    ...section('Hinweise', [...hints, ...(result?.hints ?? []).map(toFinding)]),
  ].join('\n')
}
