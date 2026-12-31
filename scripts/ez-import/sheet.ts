// Forms-Excel der Anwesenheiten 2025 und 2026 lesen (spec.md EZ v0.9 Abschnitt 7a; T32). Erstes Tabellenblatt, Kopfzeile in
// Zeile 1, Spalten über die Überschriften. Meldungen nennen Zeile, ID, Spalte und Grund, nie den Inhalt einer Zelle;
// die E-Mail-Adresse wird nicht gelesen (C-1).
import type { Cell, Workbook, Worksheet } from 'exceljs'
import { cellDate, cellText, shape } from '../gr-import/sheet.ts'

export type Finding = { row: number; forms_id?: string | null; message: string }

export type EventKind = 'training' | 'day_trip' | 'multi_day_trip' | 'training_trip' | 'competition' | 'training_camp'

/** Zeile in der Form, die ez_import_events erwartet */
export type ImportRow = {
  row: number
  forms_id: string | null
  kind: EventKind
  group: string | null
  date: string | null
  start_date: string | null
  end_date: string | null
  start_time: string | null
  day_category: 'under_8h' | 'at_least_8h' | null
  hours: number | null
  location: string | null
  title: string | null
  organizer: string | null
  trainers: string[]
  children: string[]
  remark: string | null
}

export type ParseResult = { rows: ImportRow[]; formatErrors: Finding[]; warnings: Finding[] }

/** Überschriften der Forms-Excel (Q3); Vergleich ohne Groß-/Kleinschreibung, Leer- und Satzzeichen */
export const HEADERS = {
  id: 'ID',
  kind: 'Art',
  group: 'Gruppe',
  date: 'Datum',
  location: 'Ort',
  duration: 'Dauer',
  start_time: 'Beginn',
  start_date: 'Startdatum',
  end_date: 'Enddatum',
  title: 'Bezeichnung',
  organizer: 'Organisator',
  children: 'TN_Kinder',
  trainers: 'TN_Trainer:innen',
  remark: 'Bemerkungen',
} as const

type Key = keyof typeof HEADERS

export const normalizeHeader = (text: string) => text.toLowerCase().replace(/[^a-z0-9äöüß]/g, '')

const KINDS: [RegExp, EventKind][] = [
  [/^training$/, 'training'],
  [/^tagesausflug$/, 'day_trip'],
  [/^mehrtagesfahrt$/, 'multi_day_trip'],
  // auch „Ausbildungsfahrt (mehrtägig)“; mehrtägig wird sie über das Enddatum
  [/^ausbildungsfahrt(\s*\(.*\))?$/, 'training_trip'],
  [/^wettkampf/, 'competition'],
  [/^trainingslager$/, 'training_camp'],
]

export function eventKind(value: string | null): EventKind | null {
  const text = (value ?? '').trim().toLowerCase()
  return KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? null
}

/** Spalten über die Kopfzeile; fehlende Überschriften als Liste */
export function resolveColumns(ws: Worksheet): { columns: Partial<Record<Key, number>>; missing: string[] } {
  const found = new Map<string, number>()
  ws.getRow(1).eachCell((cell, col) => {
    const text = cellText(cell.value)
    if (text && !found.has(normalizeHeader(text))) found.set(normalizeHeader(text), col)
  })
  const columns: Partial<Record<Key, number>> = {}
  const missing: string[] = []
  for (const [key, header] of Object.entries(HEADERS) as [Key, string][]) {
    const col = found.get(normalizeHeader(header))
    if (col === undefined) missing.push(header)
    else columns[key] = col
  }
  return { columns, missing }
}

/** Datum als JJJJ-MM-TT; zusätzlich zu cellDate mit Uhrzeit dahinter und in der Form M/T/JJJJ (Forms-Export) */
export function formsDate(value: Cell['value']): string | null | undefined {
  const direct = cellDate(value)
  if (direct !== undefined) return direct
  const text = (cellText(value) ?? '').replace(/[ T]\d{1,2}:\d{2}(:\d{2})?$/, '').trim()
  const again = cellDate(text)
  if (again !== undefined) return again
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text)
  if (!us) return undefined
  const iso = `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`
  const d = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : undefined
}

/** Uhrzeit als HH:MM aus Excel-Zeit (Datum bzw. Bruchteil eines Tages) oder Text „16:00“, „16.00“, „16 Uhr“ */
export function formsTime(value: Cell['value']): string | null | undefined {
  if (value === null || value === undefined) return null
  const pad = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  if (value instanceof Date) return pad(value.getUTCHours(), value.getUTCMinutes())
  if (typeof value === 'number') {
    if (value < 0 || value >= 1) return undefined
    const minutes = Math.round(value * 1440)
    return pad(Math.floor(minutes / 60) % 24, minutes % 60)
  }
  const text = cellText(value)
  if (text === null) return null
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(?:uhr)?$/i.exec(text)
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return undefined
  return pad(Number(m[1]), Number(m[2] ?? 0))
}

/** Grobe Angabe im Formular, z. B. „vor 16:00 Uhr“: keine Uhrzeit für die Abfahrt */
export function vagueTime(value: Cell['value']): string | null {
  const text = cellText(value)
  return text !== null && /^(vor|nach|ab|gegen)\s+\d{1,2}(?:[:.]\d{2})?\s*(uhr)?$/i.test(text) ? text : null
}

/** Dauer (Q4c): „Mindestens 8 Stunden“, „Weniger als 8 Stunden“ oder Stunden als Zahl („1,5“, „2,00“) */
export function formsDuration(
  value: Cell['value'],
): { day_category: ImportRow['day_category']; hours: number | null } | null | undefined {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return value > 0 && value < 24 ? { day_category: null, hours: value } : undefined
  const text = (cellText(value) ?? '').toLowerCase()
  if (text === '') return null
  if (/^mindestens\s*8/.test(text)) return { day_category: 'at_least_8h', hours: null }
  if (/^weniger\s*als\s*8/.test(text)) return { day_category: 'under_8h', hours: null }
  const number = /^(\d{1,2})(?:[,.](\d{1,2}))?$/.exec(text)
  if (!number) return undefined
  const hours = Number(`${number[1]}.${number[2] ?? '0'}`)
  return hours > 0 && hours < 24 ? { day_category: null, hours } : undefined
}

/** Namensliste (Q4d): ["Anna","Ben"] oder mit Komma bzw. Semikolon getrennt */
export function nameList(value: Cell['value']): string[] {
  const text = cellText(value)
  if (text === null) return []
  if (text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter((x) => x !== '')
    } catch {
      // weiter mit der einfachen Trennung
    }
  }
  return text
    .replace(/^\[|\]$/g, '')
    .split(/[,;]/)
    .map((x) => x.trim().replace(/^["']|["']$/g, '').trim())
    .filter((x) => x !== '')
}

function rowIsEmpty(ws: Worksheet, rowNumber: number): boolean {
  let empty = true
  ws.getRow(rowNumber).eachCell((cell) => {
    if (cellText(cell.value) !== null) empty = false
  })
  return empty
}

/** Jahre, die übernommen werden (Product Owner 31.12.2026); andere Jahre sind vermutlich Tippfehler */
const YEARS = ['2025', '2026']

/** settledUntil: Einsätze danach werden im Vereins OS abgerechnet, dort zählt die Uhrzeit der Abfahrt */
export function parseWorkbook(wb: Workbook, settledUntil = '2026-11-30'): ParseResult {
  const formatErrors: Finding[] = []
  const warnings: Finding[] = []
  const rows: ImportRow[] = []
  const ws = wb.worksheets[0]
  if (!ws) return { rows, formatErrors: [{ row: 0, message: 'Die Datei hat kein Tabellenblatt.' }], warnings }

  const { columns, missing } = resolveColumns(ws)
  if (missing.length > 0) {
    formatErrors.push({ row: 1, message: `Spaltenkopf fehlt: ${missing.join(', ')}` })
    return { rows, formatErrors, warnings }
  }
  const col = columns as Record<Key, number>
  const letter = (key: Key) => ws.getColumn(col[key]).letter
  /** ID → erste Zeile; eine zweite Zeile mit derselben ID würde die Datenbank ohne Meldung als „schon importiert“ überspringen */
  const firstRowOfId = new Map<string, number>()

  for (let n = 2; n <= ws.rowCount; n++) {
    if (rowIsEmpty(ws, n)) continue
    const r = ws.getRow(n)
    const value = (key: Key) => r.getCell(col[key]).value
    const text = (key: Key) => cellText(value(key))
    const formsId = text('id')
    const errors: string[] = []

    if (formsId) {
      const first = firstRowOfId.get(formsId)
      if (first === undefined) firstRowOfId.set(formsId, n)
      else errors.push(`ID steht schon in Zeile ${first}, bitte eine eigene ID vergeben`)
    }

    const kind = eventKind(text('kind'))
    if (!kind) errors.push(`Art (Spalte ${letter('kind')}) unbekannt (Form ${shape(value('kind'))})`)

    const dates: Partial<Record<'date' | 'start_date' | 'end_date', string | null>> = {}
    for (const key of ['date', 'start_date', 'end_date'] as const) {
      const d = formsDate(value(key))
      if (d === undefined) errors.push(`${HEADERS[key]} (Spalte ${letter(key)}) nicht lesbar (Form ${shape(value(key))})`)
      else dates[key] = d
    }

    const start = dates.start_date ?? dates.date ?? null
    if (start && !YEARS.includes(start.slice(0, 4))) {
      errors.push(`Datum liegt nicht in ${YEARS.join(' oder ')}`)
    }

    let remark = text('remark')
    let startTime = formsTime(value('start_time'))
    const vague = startTime === undefined ? vagueTime(value('start_time')) : null
    if (vague) {
      startTime = null
      remark = [remark, `Beginn laut Forms: ${vague}.`].filter(Boolean).join(' ')
      if (start && start > settledUntil) {
        warnings.push({ row: n, forms_id: formsId, message: `Beginn „${vague}“ ist keine genaue Uhrzeit, steht in der Bemerkung. Uhrzeit für die Abrechnung nachtragen` })
      }
    } else if (startTime === undefined) {
      warnings.push({ row: n, forms_id: formsId, message: `Beginn (Spalte ${letter('start_time')}) nicht lesbar (Form ${shape(value('start_time'))}), bleibt leer` })
      startTime = null
    }

    let duration = formsDuration(value('duration'))
    if (duration === undefined) {
      warnings.push({ row: n, forms_id: formsId, message: `Dauer (Spalte ${letter('duration')}) nicht lesbar (Form ${shape(value('duration'))})` })
      duration = null
    }

    if (errors.length > 0 || !kind) {
      formatErrors.push({ row: n, forms_id: formsId, message: errors.join('; ') })
      continue
    }
    rows.push({
      row: n,
      forms_id: formsId,
      kind,
      group: text('group'),
      date: dates.date ?? null,
      start_date: dates.start_date ?? null,
      end_date: dates.end_date ?? null,
      start_time: startTime,
      day_category: duration?.day_category ?? null,
      hours: duration?.hours ?? null,
      location: text('location'),
      title: text('title'),
      organizer: text('organizer'),
      trainers: nameList(value('trainers')),
      children: nameList(value('children')),
      remark,
    })
  }
  return { rows, formatErrors, warnings }
}
