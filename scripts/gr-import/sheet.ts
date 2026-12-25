// Bestands-Excel lesen und in Zeilen für gr_import_participants zerlegen (GR spec.md v0.7 Abschnitt 7,
// contracts/import-script.md; US-GR-16 v0.10). Ohne Datenbank, damit sich die Regeln mit Unit-Tests prüfen lassen.
// Meldungen nennen nur Spalte und Grund (Blatt und Zeile stehen daneben), nie Namen, IBAN oder Gesundheitsangaben.
import type { Cell, Workbook, Worksheet } from 'exceljs'

export type Finding = { sheet: string; row: number; message: string }

export type ContactIn = {
  first_name: string
  last_name: string
  phone_mobile?: string
  phone_landline?: string
  email?: string
}

export type ImportRow = {
  row: number
  child: { first_name: string | null; last_name: string | null; birth_date: string | null; member_number: string | null }
  guardian: {
    first_name: string | null
    last_name: string | null
    street: string | null
    postal_code: string | null
    city: string | null
    phone_mobile?: string
    phone_landline?: string
    email: string | null
  }
  emergency_contacts: ContactIn[]
  contract: {
    account_holder: string | null
    iban: string | null
    mandate_reference: string | null
    mandate_signed_on: string | null
    purpose: string | null
    monthly_amount: number | null
    starts_on: string | null
  }
  health_note: string | null
  photo_consent: boolean
}

export type ImportSheet = { sheet: string; group_name: string; rows: ImportRow[] }

export type ParseResult = { sheets: ImportSheet[]; formatErrors: Finding[]; warnings: Finding[] }

export type ParseOptions = {
  /** nur diese Tabellenblätter (Name ohne Groß-/Kleinschreibung); leer = alle */
  sheets?: string[]
  /** erste Datenzeile [ANNAHME: 3, spec.md 7] */
  firstRow?: number
}

/** Text einer Zelle: getrimmt, leer = null; Rich Text, Links und Formeln werden aufgelöst */
export function cellText(value: Cell['value']): string | null {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'object') {
    if ('richText' in value) return cellText(value.richText.map((r) => r.text).join(''))
    if ('text' in value) return cellText(value.text as Cell['value'])
    if ('result' in value) return cellText((value.result ?? null) as Cell['value'])
    return null
  }
  const text = String(value).trim()
  return text === '' ? null : text
}

/** Datum als JJJJ-MM-TT aus Excel-Datum, Zahl (Excel-Seriennummer) oder Text TT.MM.JJJJ; nicht lesbar = undefined */
export function cellDate(value: Cell['value']): string | null | undefined {
  if (value === null || value === undefined) return null
  if (value instanceof Date) {
    // exceljs liefert Datumszellen als Mitternacht UTC
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'number') {
    if (value < 1 || value > 80000) return undefined
    const ms = Math.round((value - 25569) * 86400000)
    return new Date(ms).toISOString().slice(0, 10)
  }
  const text = cellText(value)
  if (text === null) return null
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(text)
  if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(text) && validIso(text) ? text : undefined
  const year = m[3].length === 2 ? `20${m[3]}` : m[3]
  const iso = `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return validIso(iso) ? iso : undefined
}

function validIso(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso
}

/** Betrag aus Zahl oder Text („15“, „15,50“, „15,50 €“, „1.234,50“); nicht lesbar = undefined */
export function cellAmount(value: Cell['value']): number | null | undefined {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Math.round(value * 100) / 100
  const text = cellText(value)
  if (text === null) return null
  const cleaned = text.replace(/€|EUR/gi, '').replace(/\s/g, '')
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+\.\d{1,2}$/.test(cleaned)) return undefined
  const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned
  return Math.round(Number(normalized) * 100) / 100
}

/** Name am letzten Leerzeichen teilen: Vorname = alles davor (spec.md 7); nicht teilbar = null */
export function splitName(value: string | null): { first_name: string; last_name: string } | null {
  if (!value) return null
  const text = value.replace(/\s+/g, ' ').trim()
  const i = text.lastIndexOf(' ')
  if (i <= 0) return null
  return { first_name: text.slice(0, i), last_name: text.slice(i + 1) }
}

/** Telefon: beginnt mit 01, +491 oder 00491 → mobil, sonst Festnetz [ANNAHME spec.md 7] */
export function phoneKind(value: string): 'phone_mobile' | 'phone_landline' {
  const digits = value.replace(/[\s/()-]/g, '')
  return /^(01|\+491|00491)/.test(digits) ? 'phone_mobile' : 'phone_landline'
}

/** PLZ und Ort aus einer Zelle „04109 Leipzig“ [ANNAHME: Spalte I enthält beides] */
export function splitPostalCity(value: string | null): { postal_code: string; city: string } | null {
  if (!value) return null
  const m = /^(\d{5})\s+(.+)$/.exec(value.replace(/\s+/g, ' ').trim())
  return m ? { postal_code: m[1], city: m[2] } : null
}

/** Fotoerlaubnis: ja/x/true/1 → ja; nein/leer/false/0 → nein; sonst undefined (Warnung, gilt als nein) */
export function photoConsent(value: Cell['value']): boolean | undefined {
  if (value === true) return true
  if (value === false) return false
  const text = cellText(value)?.toLowerCase() ?? ''
  if (['ja', 'j', 'x', 'true', '1', 'yes'].includes(text)) return true
  if (['', 'nein', 'n', 'false', '0', 'no', '-'].includes(text)) return false
  return undefined
}

const COLUMN = {
  first: 'B', last: 'C', birth: 'D', member: 'F', guardian: 'G', street: 'H', postalCity: 'I', phone: 'J', email: 'K',
  contact1Name: 'L', contact1Reach: 'M', contact2Name: 'N', contact2Reach: 'O',
  accountHolder: 'P', iban: 'Q', mandate: 'R', signed: 'S', purpose: 'T', amount: 'U', starts: 'V', health: 'W', photo: 'X',
} as const

function reach(value: string): Omit<ContactIn, 'first_name' | 'last_name'> {
  return value.includes('@') ? { email: value } : { [phoneKind(value)]: value }
}

function parseRow(ws: Worksheet, n: number, sheet: string, errors: Finding[], warnings: Finding[]): ImportRow {
  const row = ws.getRow(n)
  const get = (col: string) => row.getCell(col).value
  const text = (col: string) => cellText(get(col))
  const err = (message: string) => errors.push({ sheet, row: n, message })
  const warn = (message: string) => warnings.push({ sheet, row: n, message })

  const date = (col: string, label: string) => {
    const d = cellDate(get(col))
    if (d === undefined) {
      err(`${label} (Spalte ${col}) nicht lesbar`)
      return null
    }
    return d
  }

  const guardianName = text(COLUMN.guardian)
  const guardian = splitName(guardianName)
  if (guardianName && !guardian) err(`Name der erziehungsberechtigten Person (Spalte ${COLUMN.guardian}) nicht teilbar in Vor- und Nachname`)

  const postalCityText = text(COLUMN.postalCity)
  const postalCity = splitPostalCity(postalCityText)
  if (postalCityText && !postalCity) err(`PLZ und Ort (Spalte ${COLUMN.postalCity}) nicht lesbar (erwartet z. B. „04109 Leipzig“)`)

  const phone = text(COLUMN.phone)
  const contacts: ContactIn[] = []
  for (const [nameCol, reachCol] of [
    [COLUMN.contact1Name, COLUMN.contact1Reach],
    [COLUMN.contact2Name, COLUMN.contact2Reach],
  ] as const) {
    const nameText = text(nameCol)
    const reachText = text(reachCol)
    if (!nameText && !reachText) continue
    const name = splitName(nameText)
    if (!name || !reachText) {
      warn(`Notfallkontakt (Spalten ${nameCol}–${reachCol}) nicht zuordenbar, wird nicht angelegt`)
      continue
    }
    contacts.push({ ...name, ...reach(reachText) })
  }

  const amount = cellAmount(get(COLUMN.amount))
  if (amount === undefined) err(`Betrag (Spalte ${COLUMN.amount}) nicht lesbar`)

  const photo = photoConsent(get(COLUMN.photo))
  if (photo === undefined) warn(`Fotoerlaubnis (Spalte ${COLUMN.photo}) nicht lesbar, gilt als „nein“`)

  return {
    row: n,
    child: {
      first_name: text(COLUMN.first),
      last_name: text(COLUMN.last),
      birth_date: date(COLUMN.birth, 'Geburtsdatum'),
      member_number: text(COLUMN.member),
    },
    guardian: {
      first_name: guardian?.first_name ?? null,
      last_name: guardian?.last_name ?? null,
      street: text(COLUMN.street),
      postal_code: postalCity?.postal_code ?? null,
      city: postalCity?.city ?? null,
      ...(phone ? { [phoneKind(phone)]: phone } : {}),
      email: text(COLUMN.email),
    },
    emergency_contacts: contacts,
    contract: {
      account_holder: text(COLUMN.accountHolder),
      iban: text(COLUMN.iban),
      mandate_reference: text(COLUMN.mandate),
      mandate_signed_on: date(COLUMN.signed, 'Unterschriftsdatum'),
      purpose: text(COLUMN.purpose),
      monthly_amount: amount ?? null,
      starts_on: date(COLUMN.starts, 'Vertragsbeginn'),
    },
    health_note: text(COLUMN.health),
    photo_consent: photo ?? false,
  }
}

/** Zeile ist leer, wenn Vor- und Nachname des Kindes fehlen */
function isEmpty(ws: Worksheet, n: number): boolean {
  const row = ws.getRow(n)
  return cellText(row.getCell(COLUMN.first).value) === null && cellText(row.getCell(COLUMN.last).value) === null
}

export function parseWorkbook(wb: Workbook, options: ParseOptions = {}): ParseResult {
  const firstRow = options.firstRow ?? 3
  const wanted = (options.sheets ?? []).map((s) => s.trim().toLowerCase())
  const sheets: ImportSheet[] = []
  const formatErrors: Finding[] = []
  const warnings: Finding[] = []

  for (const want of wanted) {
    if (!wb.worksheets.some((ws) => ws.name.trim().toLowerCase() === want)) {
      formatErrors.push({ sheet: want, row: 0, message: 'Tabellenblatt gibt es in der Datei nicht' })
    }
  }

  for (const ws of wb.worksheets) {
    if (wanted.length > 0 && !wanted.includes(ws.name.trim().toLowerCase())) continue
    const groupName = cellText(ws.getCell('F1').value)
    if (!groupName) {
      formatErrors.push({ sheet: ws.name, row: 0, message: 'Gruppenname in F1 fehlt' })
      continue
    }
    const rows: ImportRow[] = []
    for (let n = firstRow; n <= ws.rowCount; n++) {
      if (isEmpty(ws, n)) continue
      // Zeilen mit Formatfehlern gehen nicht an die Datenbank, damit der Bericht sie nicht doppelt nennt
      const before = formatErrors.length
      const row = parseRow(ws, n, ws.name, formatErrors, warnings)
      if (formatErrors.length === before) rows.push(row)
    }
    sheets.push({ sheet: ws.name, group_name: groupName, rows })
  }
  return { sheets, formatErrors, warnings }
}
