// Vergleicht die Datei aus dem Abzug mit der Arbeitskopie (nachtrag-listen.md Teil B, R47, R50, R53): nur Unterschiede gehen an
// die Datenbank. Meldungen nennen Blatt, Zeile, Spalte und Grund, nie den Inhalt einer Zelle (R54).
import { createHash } from 'node:crypto'
import type { Cell, Workbook, Worksheet } from 'exceljs'
import { fixedChoices, type ListName, listSheets } from '../../supabase/functions/sc-backup/listen.ts'
import type { Column } from '../../supabase/functions/sc-backup/xlsx.ts'
import { cellDate, cellText } from '../gr-import/sheet.ts'

export type Finding = { sheet: string; row: number; column?: string; message: string }
export type Value = string | number | null
/** Zeile in der Form, die sc_list_import erwartet */
export type ImportRow = {
  sheet: string; row: number; source: string; id: string | null; ref: string | null; hash: string
  old: Record<string, Value>; new: Record<string, Value>
}
export type Comparison = { rows: ImportRow[]; errors: Finding[]; hints: Finding[] }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const NEW = /^NEU-\d+$/i
/** Wird nicht zurückgespielt, nur zum Ausdrucken */
const PRINT_ONLY = 'Leere Liste'
/** Graue Spalten, die in neuen Zeilen auf andere Einträge verweisen */
const REFERENCES = new Set(['Person', 'Teilnehmer:in', 'Kontaktperson', 'Teilnahme', 'Vertragsinhaber:in', 'Organisator:in', 'Einsatz'])
/** Als Zahl eingegeben gehen führende Nullen verloren */
const LEADING_ZERO = new Set(['Telefon mobil', 'Telefon Festnetz', 'Mitgliedsnummer', 'Lizenznummer'])
/** Rechnet das Vereins OS selbst aus */
const COMPUTED = new Set(['Vertretung'])
const PERSON_COLUMNS = ['Nachname', 'Vorname', 'Rufname', 'Geburtsdatum', 'Mitgliedsnummer', 'E-Mail', 'Telefon mobil', 'Telefon Festnetz',
  'Straße und Hausnummer', 'PLZ', 'Ort']
const CONTACT_COLUMNS = PERSON_COLUMNS.filter((c) => !['Rufname', 'Geburtsdatum', 'Mitgliedsnummer'].includes(c))

function parseNumber(value: Cell['value']): number | null | undefined {
  const text = cellText(value)
  if (text === null) return null
  const plain = typeof value === 'number' ? text : text.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  return /^-?\d+(\.\d+)?$/.test(plain) ? Number(plain) : undefined
}

function parseTime(value: Cell['value']): string | null | undefined {
  let minutes: number
  if (value instanceof Date) minutes = Math.round(((value.getTime() % 86_400_000) + 86_400_000) % 86_400_000 / 60_000)
  else if (typeof value === 'number') minutes = Math.round((value % 1) * 1440)
  else {
    const text = cellText(value)
    if (text === null) return null
    const m = /^(\d{1,2})[:.](\d{2})(?::\d{2})?(?:\s*Uhr)?$/i.exec(text)
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return undefined
    minutes = Number(m[1]) * 60 + Number(m[2])
  }
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00`
}

/** Wert in der Form der Datenbank; undefined = nicht lesbar oder nicht in der Auswahlliste */
export function readValue(value: Cell['value'], column: Column): Value | undefined {
  if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
    // Formel oder Zelle mit Fehlerwert (#NV) ist nicht dasselbe wie leer
    if ('error' in value) return undefined
    if ('result' in value) return readValue(value.result as Cell['value'], column)
    if ('formula' in value || 'sharedFormula' in value) return undefined
  }
  if (column.kind === 'date') return cellDate(value)
  if (column.kind === 'time') return parseTime(value)
  if (column.kind === 'number') return parseNumber(value)
  if (column.kind === 'money') {
    const amount = parseNumber(value)
    return typeof amount === 'number' ? Math.round(amount * 100) / 100 : amount
  }
  const text = cellText(value)?.replace(/\r\n?/g, '\n') ?? null
  if (text === null) return null
  // Als Zahl eingegeben fehlt der Postleitzahl die führende Null
  if (column.head === 'PLZ' && typeof value === 'number') return text.padStart(5, '0')
  if (column.head === 'IBAN') return text.replace(/\s/g, '').toUpperCase()
  const allowed = column.choice ? fixedChoices(column.choice) : undefined
  return allowed ? allowed.find((c) => c.toLowerCase() === text.toLowerCase()) : text
}

/** „Stand der Daten“ aus dem Blatt „Hinweise“: daran ist erkennbar, ob beide Dateien aus demselben Abzug stammen */
export function dataStatus(wb: Workbook): string | null {
  const notes = wb.getWorksheet('Hinweise')
  for (let i = 1; i <= 10; i++) {
    const text = notes ? cellText(notes.getCell(i, 1).value) : null
    if (text?.startsWith('Stand der Daten: ')) return text.slice('Stand der Daten: '.length)
  }
  return null
}
const title = (wb: Workbook) => cellText(wb.getWorksheet('Hinweise')?.getCell(1, 1).value)

type Row = { row: number; id: string | null; raw: (head: string) => Cell['value'] }

function readRows(ws: Worksheet, columns: Column[]): { rows: Row[]; missing: string[] } {
  const position = new Map<string, number>()
  ws.getRow(1).eachCell((cell, col) => {
    const head = cellText(cell.value)
    if (head && !position.has(head)) position.set(head, col)
  })
  const missing = columns.map((c) => c.head).filter((head) => !position.has(head))
  const rows: Row[] = []
  if (missing.length === 0) {
    ws.eachRow((line, row) => {
      if (row === 1) return
      const raw = (head: string) => line.getCell(position.get(head)!).value
      // Nur Leerzeichen gelten als leer; Fehlerwerte nicht
      if (columns.every((c) => readValue(raw(c.head), c) === null)) return
      rows.push({ row, id: cellText(raw(columns[0].head)), raw })
    })
  }
  return { rows, missing }
}

const sha = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

/** Eine Datei: original aus dem Abzug, copy = Arbeitskopie */
export function compareList(list: ListName, original: Workbook, copy: Workbook): Comparison {
  const rows: ImportRow[] = []
  const errors: Finding[] = []
  const hints: Finding[] = []
  const status = dataStatus(original)
  if (!status || status !== dataStatus(copy) || title(original) !== title(copy)) {
    errors.push({ sheet: 'Hinweise', row: 0, message: `${list}.xlsx: Die beiden Dateien stammen nicht aus demselben Abzug.` })
    return { rows, errors, hints }
  }
  const source = `${list}|${status}`

  for (const { name, columns } of listSheets(list)) {
    const before = original.getWorksheet(name)
    const after = copy.getWorksheet(name)
    if (!before || !after) {
      errors.push({ sheet: name, row: 0, message: `Das Blatt fehlt in der ${before ? 'Arbeitskopie' : 'Datei aus dem Abzug'}.` })
      continue
    }
    if (name === PRINT_ONLY) {
      const filled = (ws: Worksheet) => {
        let cells = 0
        ws.eachRow((line, n) => { if (n > 1) line.eachCell((cell, col) => { if (col > 5 && cellText(cell.value) !== null) cells++ }) })
        return cells
      }
      if (filled(after) > filled(before)) hints.push({ sheet: name, row: 0, message: 'Einträge hier werden nicht übernommen. Trage sie in „Einsätze“ und „Anwesenheiten“ ein.' })
      continue
    }
    const old = readRows(before, columns)
    const now = readRows(after, columns)
    const missing = [...new Set([...old.missing, ...now.missing])]
    if (missing.length > 0) {
      errors.push({ sheet: name, row: 1, message: `Diese Spalten fehlen oder heißen anders: ${missing.join(', ')}.` })
      continue
    }

    const known = new Map(old.rows.map((r) => [r.id, r]))
    const seen = new Set<string>()
    const hashes = new Map<string, number>()
    for (const r of now.rows) {
      const read = (column: Column): Value | undefined => {
        const value = readValue(r.raw(column.head), column)
        if (value === undefined) {
          errors.push({ sheet: name, row: r.row, column: column.head,
            message: column.choice ? 'Wert steht nicht in der Auswahlliste.' : 'Wert ist nicht lesbar.' })
        }
        if (LEADING_ZERO.has(column.head) && typeof r.raw(column.head) === 'number') {
          hints.push({ sheet: name, row: r.row, column: column.head, message: 'Steht als Zahl in der Datei: Prüfe, ob vorn eine Null fehlt.' })
        }
        return value
      }
      const id = r.id?.toLowerCase() ?? null
      if (id !== null && UUID.test(id)) {
        const base = known.get(id)
        if (!base) {
          errors.push({ sheet: name, row: r.row, column: 'Kennung', message: 'Diese Kennung gibt es in der Datei aus dem Abzug nicht.' })
          continue
        }
        if (seen.has(id)) {
          errors.push({ sheet: name, row: r.row, column: 'Kennung', message: 'Diese Kennung steht mehrfach im Blatt. In neuen Zeilen bleibt sie leer.' })
          continue
        }
        seen.add(id)
        const change: ImportRow = { sheet: name, row: r.row, source, id, ref: null, hash: '', old: {}, new: {} }
        for (const column of columns.slice(1)) {
          const was = readValue(base.raw(column.head), column) ?? null
          if (column.readOnly || COMPUTED.has(column.head)) {
            if (readValue(r.raw(column.head), column) !== was) {
              hints.push({ sheet: name, row: r.row, column: column.head, message: column.readOnly
                ? 'Graue Spalte geändert: wird nicht übernommen.' : 'Rechnet das Vereins OS selbst aus: wird nicht übernommen.' })
            }
            continue
          }
          const value = read(column)
          if (value !== undefined && value !== was) {
            change.old[column.head] = was
            change.new[column.head] = value
          }
        }
        if (Object.keys(change.new).length > 0) rows.push(change)
        continue
      }
      if (r.id !== null && !NEW.test(r.id)) {
        errors.push({ sheet: name, row: r.row, column: 'Kennung', message: 'Neue Zeilen lassen die Kennung leer oder tragen NEU-1, NEU-2 und so weiter.' })
        continue
      }
      const values: Record<string, Value> = {}
      for (const column of columns.slice(1)) {
        if (COMPUTED.has(column.head) || (column.readOnly && !REFERENCES.has(column.head))) continue
        const value = read(column)
        if (value === undefined || value === null) continue
        if (REFERENCES.has(column.head) && !UUID.test(String(value).toLowerCase()) && !NEW.test(String(value))) {
          errors.push({ sheet: name, row: r.row, column: column.head, message: 'Hier steht eine Kennung aus der Liste oder NEU-1, NEU-2 und so weiter.' })
          continue
        }
        values[column.head] = value
      }
      const content = sha(values)
      const count = (hashes.get(content) ?? 0) + 1
      hashes.set(content, count)
      rows.push({ sheet: name, row: r.row, source, id: null, ref: r.id?.toUpperCase() ?? null,
        hash: count > 1 ? sha([content, count]) : content, old: {}, new: values })
    }
    for (const r of old.rows) {
      if (r.id && !seen.has(r.id) && !now.rows.some((n) => n.id?.toLowerCase() === r.id)) {
        hints.push({ sheet: name, row: r.row, message: 'Diese Zeile aus dem Abzug fehlt in der Arbeitskopie. Es wird nichts gelöscht.' })
      }
    }
    if (name === 'Kontakte') errors.push(...sameContact(now.rows, columns))
  }
  return { rows, errors, hints }
}

/** R53: Eine Kontaktperson mehrerer Kinder hat in allen Zeilen dieselben Angaben; neue Zeilen dürfen sie weglassen */
function sameContact(rows: Row[], columns: Column[]): Finding[] {
  const errors: Finding[] = []
  const first = new Map<string, { value: Value; row: number }>()
  for (const r of rows) {
    const person = cellText(r.raw('Kontaktperson'))?.toUpperCase()
    if (!person) continue
    for (const column of columns.filter((c) => CONTACT_COLUMNS.includes(c.head))) {
      const value = readValue(r.raw(column.head), column)
      if (value === undefined || (value === null && (r.id === null || NEW.test(r.id)))) continue
      const other = first.get(`${person}|${column.head}`)
      if (!other) first.set(`${person}|${column.head}`, { value, row: r.row })
      else if (other.value !== value) {
        errors.push({ sheet: 'Kontakte', row: r.row, column: column.head,
          message: `Dieselbe Kontaktperson hat in Zeile ${other.row} eine andere Angabe. Trage in allen Zeilen dasselbe ein.` })
      }
    }
  }
  return errors
}

/** Prüfungen über alle Dateien eines Laufs (R52): vorläufige Kennungen eindeutig, eine Person nicht widersprüchlich geändert */
export function checkTogether(rows: ImportRow[], contactOf: (id: string) => string | null): Finding[] {
  const errors: Finding[] = []
  const refs = new Map<string, ImportRow>()
  const kindOf: Record<string, string> = { Aktive: 'Person', Teilnehmer: 'Person', Teilnahmen: 'Teilnahme', Einsätze: 'Einsatz' }
  const changes = new Map<string, { value: Value; row: ImportRow }>()
  for (const r of rows) {
    if (r.ref) {
      const key = `${kindOf[r.sheet] ?? r.sheet}|${r.ref}`
      const other = refs.get(key)
      if (other) errors.push({ sheet: r.sheet, row: r.row, column: 'Kennung', message: `${r.ref} ist schon vergeben (Blatt „${other.sheet}“, Zeile ${other.row}).` })
      else refs.set(key, r)
    }
    const person = r.id && (r.sheet === 'Kontakte' ? contactOf(r.id) : ['Aktive', 'Teilnehmer'].includes(r.sheet) ? r.id : null)
    if (!person) continue
    for (const column of PERSON_COLUMNS.filter((c) => c in r.new)) {
      const other = changes.get(`${person}|${column}`)
      if (!other) changes.set(`${person}|${column}`, { value: r.new[column], row: r })
      else if (other.value !== r.new[column]) {
        errors.push({ sheet: r.sheet, row: r.row, column,
          message: `Dieselbe Person hat im Blatt „${other.row.sheet}“, Zeile ${other.row.row}, eine andere Angabe.` })
      }
    }
  }
  return errors
}

/** Kennung des Kontakts → Kontaktperson, aus der Datei aus dem Abzug */
export function contactPersons(original: Workbook): Map<string, string> {
  const ws = original.getWorksheet('Kontakte')
  const columns = listSheets('teilnehmer').find((s) => s.name === 'Kontakte')!.columns
  return new Map((ws ? readRows(ws, columns).rows : []).flatMap((r) => {
    const person = cellText(r.raw('Kontaktperson'))
    return r.id && person ? [[r.id, person]] : []
  }))
}

/** Blatt → Spalten in der Reihenfolge der Liste, wie sc_list_import sie erwartet */
export function columnsFor(lists: ListName[]): Record<string, { head: string; edit: boolean }[]> {
  return Object.fromEntries(lists.flatMap(listSheets).filter((s) => s.name !== PRINT_ONLY)
    .map((s) => [s.name, s.columns.map((c) => ({ head: c.head, edit: !c.readOnly && !COMPUTED.has(c.head) }))]))
}
