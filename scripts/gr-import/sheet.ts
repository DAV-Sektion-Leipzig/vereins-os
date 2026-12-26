// Bestands-Excel lesen und in Zeilen für gr_import_participants zerlegen (GR spec.md v0.7 Abschnitt 7,
// contracts/import-script.md; US-GR-16). Aufbau der Datei nach Angaben des Product Owners 25.12.2026: Gruppenname in C1
// (B1 „Gruppenname:“), Gruppennummer in F1, Bereiche in Zeile 2, Spaltenköpfe in Zeile 3, Daten ab Zeile 4; je Kind eine
// Zeile, darunter eine Zeile mit der zweiten erziehungsberechtigten Person (nur G–K); ab der Zeile „gekündigt“ ehemalige
// Teilnehmer:innen, die nicht übernommen werden. Ohne Datenbank, damit sich die Regeln mit Unit-Tests prüfen lassen.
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

export type GuardianIn = {
  first_name: string | null
  last_name: string | null
  street: string | null
  postal_code: string | null
  city: string | null
  phone_mobile?: string
  phone_landline?: string
  email: string | null
}

export type ImportRow = {
  row: number
  child: { first_name: string | null; last_name: string | null; birth_date: string | null; member_number: string | null }
  /** erste Person aus der Zeile des Kindes, zweite aus der Zeile darunter */
  guardians: GuardianIn[]
  emergency_contacts: ContactIn[]
  contract: {
    account_holder: string | null
    iban: string | null
    mandate_reference: string | null
    mandate_signed_on: string | null
    purpose: string | null
    monthly_amount: number | null
    starts_on: string | null
    /** „IBAN korrekt“ in der Datei = FALSCH: Vertrag mit Kennzeichen „prüfen“ */
    iban_marked_wrong?: boolean
  }
  health_note: string | null
  photo_consent: boolean
}

/** Gruppe über die Gruppennummer aus F1 („Gruppe 5a“ → „5a“); der Name aus C1 nur zur Anzeige */
export type ImportSheet = { sheet: string; group_number: string; group_name: string | null; rows: ImportRow[] }

export type ParseResult = { sheets: ImportSheet[]; formatErrors: Finding[]; warnings: Finding[] }

export type ParseOptions = {
  /** nur diese Tabellenblätter (Name ohne Groß-/Kleinschreibung); leer = alle */
  sheets?: string[]
  /** diese Tabellenblätter auslassen (Name ohne Groß-/Kleinschreibung) */
  skip?: string[]
  /** erste Datenzeile, Standard 4 (Zeile 3 = Spaltenköpfe) */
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
  const year = m[3].length === 2 ? twoDigitYear(Number(m[3])) : m[3]
  const iso = `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return validIso(iso) ? iso : undefined
}

/** Vertragsbeginn, wenn er in der Datei fehlt oder nicht lesbar ist (Product Owner 25.12.2026; Warnung im Bericht) */
export const DEFAULT_STARTS_ON = '2026-07-01'

/** Form eines Zellwerts ohne Inhalt, für Meldungen: Ziffer → 9, Buchstabe → a („25.11.25“ → „99.99.99“) */
export function shape(value: Cell['value']): string {
  if (value === null || value === undefined) return 'leer'
  if (typeof value === 'object' && !(value instanceof Date)) {
    if ('error' in value) return `Excel-Fehler ${String(value.error)}`
    if ('formula' in value || 'sharedFormula' in value) {
      const result = (value as { result?: Cell['value'] }).result
      return result === undefined || result === null ? 'Formel ohne Ergebnis' : `Formel mit Ergebnis ${shape(result)}`
    }
  }
  if (typeof value === 'number') return `Zahl ${String(value).replace(/\d/g, '9')}`
  if (typeof value === 'boolean') return 'Wahrheitswert'
  const text = cellText(value) ?? ''
  const masked = text.replace(/\p{L}/gu, 'a').replace(/\d/g, '9')
  return `„${masked.length > 20 ? `${masked.slice(0, 20)}…` : masked}“`
}

/** Gruppennummer aus F1: „Gruppe 5a“ → „5a“, „5“ → „5“ */
export function groupNumber(value: string | null): string | null {
  if (!value) return null
  const text = value.replace(/^gruppe\s*/i, '').trim()
  return text === '' ? null : text
}

/** zweistelliges Jahr: bis zum laufenden Jahr 20JJ, sonst 19JJ („16“ → 2016, „98“ → 1998) */
function twoDigitYear(yy: number): string {
  const current = new Date().getUTCFullYear() % 100
  return String(yy <= current ? 2000 + yy : 1900 + yy)
}

/** Mitgliedsnummer bzw. Mandatsreferenz: 6-stellig; fehlt die führende 0 (Zahlenzelle), wird sie ergänzt */
export function sixDigits(value: string | null): string | null {
  if (!value) return null
  return /^\d{1,5}$/.test(value) ? value.padStart(6, '0') : value
}

/** „IBAN korrekt“ (Spalte Y): false, FALSCH oder nein = als nicht korrekt markiert */
export function ibanMarkedWrong(value: Cell['value']): boolean {
  if (value === false) return true
  const text = cellText(value)?.toLowerCase()
  return text === 'falsch' || text === 'false' || text === 'nein'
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

/** übliche Lage der Spalten; tatsächlich gilt je Blatt die Kopfzeile (resolveColumns) */
const COLUMN = {
  first: 'B', last: 'C', birth: 'D', member: 'F', guardian: 'G', street: 'H', postalCity: 'I', phone: 'J', email: 'K',
  contact1Name: 'L', contact1Reach: 'M', contact2Name: 'N', contact2Reach: 'O',
  accountHolder: 'P', iban: 'Q', mandate: 'R', signed: 'S', purpose: 'T', amount: 'U', starts: 'V', health: 'W', photo: 'X',
  ibanOk: 'Y',
} as const

export type Columns = Record<keyof typeof COLUMN, string>

/**
 * Spaltenköpfe in Zeile 3 (Product Owner 25.12.2026: Lage kann je Blatt abweichen). Verglichen wird ohne Groß-/
 * Kleinschreibung, Leer- und Satzzeichen, nur der Anfang („Vertragsbegin“ = „Vertragsbeginn“). Die erste passende
 * Spalte von links gilt. PLZ und Ort steht rechts neben der Anschrift, die vier Notfallkontakt-Spalten rechts neben
 * der E-Mail (ihre Köpfe sind leer oder mehrdeutig).
 */
const HEADER: { key: keyof typeof COLUMN; label: string; pattern: RegExp; optional?: boolean }[] = [
  { key: 'first', label: 'Vorname', pattern: /^vorname/ },
  { key: 'last', label: 'Nachname', pattern: /^nachname/ },
  { key: 'birth', label: 'Geburtsdatum', pattern: /^geb/ },
  { key: 'member', label: 'Mitgliedsnummer', pattern: /^mitglied/ },
  { key: 'guardian', label: 'Name Erziehungsberechtigte', pattern: /erzieh/ },
  { key: 'street', label: 'Anschrift', pattern: /^(anschrift|stra)/ },
  { key: 'phone', label: 'Telefon', pattern: /^tel/ },
  { key: 'email', label: 'E-Mail', pattern: /^e?mail/ },
  { key: 'accountHolder', label: 'Kontoinhaber', pattern: /^kontoinh/ },
  { key: 'iban', label: 'IBAN', pattern: /^iban$/ },
  { key: 'mandate', label: 'Mandatsreferenz', pattern: /^mandat/ },
  { key: 'signed', label: 'Unterschriftsdatum', pattern: /^unterschrift/ },
  { key: 'purpose', label: 'Verwendungszweck', pattern: /^verwendung/ },
  { key: 'amount', label: 'Betrag', pattern: /^betrag/ },
  { key: 'starts', label: 'Vertragsbeginn', pattern: /^vertragsbeg/ },
  { key: 'health', label: 'Einschränkungen', pattern: /(einschr|gesundheit)/ },
  { key: 'photo', label: 'Fotoerlaubnis', pattern: /^foto/ },
  { key: 'ibanOk', label: 'IBAN korrekt', pattern: /^iban(korrekt|ok|pr)/, optional: true },
]

/** Spaltennummer → Buchstabe (1 → A, 27 → AA) */
export function columnLetter(n: number): string {
  let s = ''
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s
  return s
}

function columnNumber(letter: string): number {
  return [...letter].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)
}

const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-zäöüß]/g, '')

/** Spalten eines Blatts aus der Kopfzeile; `missing` = Pflichtköpfe ohne Treffer, `moved` = Abweichungen von COLUMN */
export function resolveColumns(ws: Worksheet, headerRow: number): { columns: Columns; missing: string[]; moved: string[] } {
  const row = ws.getRow(headerRow)
  const heads: { n: number; text: string }[] = []
  const width = Math.max(row.cellCount, 40)
  for (let n = 1; n <= width; n++) {
    const text = cellText(row.getCell(n).value)
    if (text) heads.push({ n, text: normalizeHeader(text) })
  }
  const columns: Columns = { ...COLUMN }
  const used = new Set<number>()
  const missing: string[] = []
  const moved: string[] = []
  for (const h of HEADER) {
    const hit = heads.find((c) => !used.has(c.n) && h.pattern.test(c.text))
    if (!hit) {
      if (!h.optional) missing.push(h.label)
      continue
    }
    used.add(hit.n)
    columns[h.key] = columnLetter(hit.n)
    if (columns[h.key] !== COLUMN[h.key]) moved.push(`${h.label} in ${columns[h.key]}`)
  }
  const after = (key: keyof typeof COLUMN, k: number) => columnLetter(columnNumber(columns[key]) + k)
  columns.postalCity = after('street', 1)
  columns.contact1Name = after('email', 1)
  columns.contact1Reach = after('email', 2)
  columns.contact2Name = after('email', 3)
  columns.contact2Reach = after('email', 4)
  return { columns, missing, moved }
}

/** Zellen der Kopfzeile 1 */
const HEAD = { label: 'B1', group: 'C1', number: 'F1' } as const

function reach(value: string): Omit<ContactIn, 'first_name' | 'last_name'> {
  return value.includes('@') ? { email: value } : { [phoneKind(value)]: value }
}

type Ctx = { sheet: string; groupNumber: string | null; col: Columns; errors: Finding[]; warnings: Finding[] }

/** Erziehungsberechtigte Person aus G–K einer Zeile */
function parseGuardian(ws: Worksheet, n: number, ctx: Ctx): GuardianIn {
  const row = ws.getRow(n)
  const text = (col: string) => cellText(row.getCell(col).value)
  const err = (message: string) => ctx.errors.push({ sheet: ctx.sheet, row: n, message })
  const guardianName = text(ctx.col.guardian)
  const guardian = splitName(guardianName)
  if (guardianName && !guardian) err(`Name der erziehungsberechtigten Person (Spalte ${ctx.col.guardian}) nicht teilbar in Vor- und Nachname`)
  const postalCityText = text(ctx.col.postalCity)
  const postalCity = splitPostalCity(postalCityText)
  if (postalCityText && !postalCity) {
    err(`PLZ und Ort (Spalte ${ctx.col.postalCity}) nicht lesbar (erwartet z. B. „04109 Leipzig“, Form ${shape(row.getCell(ctx.col.postalCity).value)})`)
  }
  const phone = text(ctx.col.phone)
  return {
    first_name: guardian?.first_name ?? null,
    last_name: guardian?.last_name ?? null,
    street: text(ctx.col.street),
    postal_code: postalCity?.postal_code ?? null,
    city: postalCity?.city ?? null,
    ...(phone ? { [phoneKind(phone)]: phone } : {}),
    email: text(ctx.col.email),
  }
}

function parseRow(ws: Worksheet, n: number, ctx: Ctx): ImportRow {
  const { sheet, errors, warnings } = ctx
  const row = ws.getRow(n)
  const get = (col: string) => row.getCell(col).value
  const text = (col: string) => cellText(get(col))
  const err = (message: string) => errors.push({ sheet, row: n, message })
  const warn = (message: string) => warnings.push({ sheet, row: n, message })

  const date = (col: string, label: string) => {
    const d = cellDate(get(col))
    if (d === undefined) {
      err(`${label} (Spalte ${col}) nicht lesbar (Form ${shape(get(col))})`)
      return null
    }
    return d
  }

  // Vertragsbeginn leer oder nicht lesbar: 01.07.2026 mit Warnung, damit die Stelle nachgesehen werden kann
  const startsRaw = get(ctx.col.starts)
  let startsOn = cellDate(startsRaw)
  if (!startsOn) {
    warn(startsOn === null
      ? `Vertragsbeginn (Spalte ${ctx.col.starts}) leer, 01.07.2026 gesetzt`
      : `Vertragsbeginn (Spalte ${ctx.col.starts}) nicht lesbar (Form ${shape(startsRaw)}), 01.07.2026 gesetzt`)
    startsOn = DEFAULT_STARTS_ON
  }

  const guardian = parseGuardian(ws, n, ctx)
  const contacts: ContactIn[] = []
  for (const [nameCol, reachCol] of [
    [ctx.col.contact1Name, ctx.col.contact1Reach],
    [ctx.col.contact2Name, ctx.col.contact2Reach],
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

  const amount = cellAmount(get(ctx.col.amount))
  if (amount === undefined) err(`Betrag (Spalte ${ctx.col.amount}) nicht lesbar`)

  const photo = photoConsent(get(ctx.col.photo))
  if (photo === undefined) warn(`Fotoerlaubnis (Spalte ${ctx.col.photo}) nicht lesbar, gilt als „nein“`)

  const ibanWrong = ibanMarkedWrong(get(ctx.col.ibanOk))
  if (ibanWrong) warn(`IBAN in Spalte ${ctx.col.ibanOk} als nicht korrekt markiert`)

  const member = sixDigits(text(ctx.col.member))
  const mandate = sixDigits(text(ctx.col.mandate))
  if (member && mandate && member !== mandate) warn(`Mandatsreferenz (Spalte ${ctx.col.mandate}) ist nicht die Mitgliedsnummer (Spalte ${ctx.col.member})`)

  // leerer Verwendungszweck: „<Gruppennummer aus F1> Beitragszahlung“; Monat und Jahr setzt erst der Einzug
  let purpose = text(ctx.col.purpose)
  if (!purpose && ctx.groupNumber) purpose = `${ctx.groupNumber} Beitragszahlung`

  return {
    row: n,
    child: {
      first_name: text(ctx.col.first),
      last_name: text(ctx.col.last),
      birth_date: date(ctx.col.birth, 'Geburtsdatum'),
      member_number: member,
    },
    guardians: [guardian],
    emergency_contacts: contacts,
    contract: {
      account_holder: text(ctx.col.accountHolder),
      iban: text(ctx.col.iban),
      mandate_reference: mandate,
      mandate_signed_on: date(ctx.col.signed, 'Unterschriftsdatum'),
      purpose,
      monthly_amount: amount ?? null,
      ...(ibanWrong ? { iban_marked_wrong: true } : {}),
      starts_on: startsOn,
    },
    health_note: text(ctx.col.health),
    photo_consent: photo ?? false,
  }
}

/** Zeile eines Kindes: Vor- oder Nachname des Kindes gefüllt */
function isChildRow(ws: Worksheet, n: number, col: Columns): boolean {
  const row = ws.getRow(n)
  return cellText(row.getCell(col.first).value) !== null || cellText(row.getCell(col.last).value) !== null
}

/** Ab der Zeile „gekündigt“ (in A bis C) stehen ehemalige Teilnehmer:innen */
function isCancelledMarker(ws: Worksheet, n: number): boolean {
  const row = ws.getRow(n)
  return ['A', 'B', 'C'].some((col) => /^gekündigt/i.test(cellText(row.getCell(col).value) ?? ''))
}

/** Gruppenblatt: B1 beginnt mit „Gruppenname“; andere Blätter (z. B. „SEPA-Monat generiert“) werden übersprungen */
function isGroupSheet(ws: Worksheet): boolean {
  return /^gruppenname/i.test(cellText(ws.getCell(HEAD.label).value) ?? '')
}

export function parseWorkbook(wb: Workbook, options: ParseOptions = {}): ParseResult {
  const firstRow = options.firstRow ?? 4
  const wanted = (options.sheets ?? []).map((s) => s.trim().toLowerCase())
  const sheets: ImportSheet[] = []
  const formatErrors: Finding[] = []
  const warnings: Finding[] = []

  const skipped = (options.skip ?? []).map((s) => s.trim().toLowerCase())
  // Tippfehler bei --blatt oder --ohne-blatt fallen sofort auf
  for (const want of [...wanted, ...skipped]) {
    if (!wb.worksheets.some((ws) => ws.name.trim().toLowerCase() === want)) {
      formatErrors.push({ sheet: want, row: 0, message: 'Tabellenblatt gibt es in der Datei nicht' })
    }
  }

  for (const ws of wb.worksheets) {
    const requested = wanted.includes(ws.name.trim().toLowerCase())
    if (wanted.length > 0 && !requested) continue
    if (skipped.includes(ws.name.trim().toLowerCase())) continue
    if (!isGroupSheet(ws)) {
      // ausdrücklich verlangt, aber kein Gruppenblatt: Fehler; sonst still übersprungen
      if (requested) formatErrors.push({ sheet: ws.name, row: 0, message: 'Kein Gruppenblatt (B1 „Gruppenname:“ fehlt)' })
      continue
    }
    // Gruppe über die Gruppennummer in F1; ohne Nummer gehört das Blatt nicht zum Import (Alpingruppe, Product Owner 25.12.2026)
    const numberText = cellText(ws.getCell(HEAD.number).value)
    const number = groupNumber(numberText)
    if (!number) {
      if (requested) formatErrors.push({ sheet: ws.name, row: 0, message: 'Gruppennummer in F1 fehlt' })
      else warnings.push({ sheet: ws.name, row: 0, message: 'Keine Gruppennummer in F1, Blatt nicht importiert' })
      continue
    }
    // Spalten nach der Kopfzeile (Zeile über den Daten), weil die Lage je Blatt abweichen kann
    const { columns, missing, moved } = resolveColumns(ws, firstRow - 1)
    if (missing.length > 0) {
      formatErrors.push({ sheet: ws.name, row: firstRow - 1, message: `Spaltenkopf fehlt: ${missing.join(', ')}` })
      continue
    }
    if (moved.length > 0) warnings.push({ sheet: ws.name, row: firstRow - 1, message: `Spalten anders als üblich: ${moved.join(', ')}` })
    const ctx: Ctx = { sheet: ws.name, groupNumber: numberText, col: columns, errors: formatErrors, warnings }

    const rows: ImportRow[] = []
    // letzte Zeile eines Kindes: die Zeile darunter kann die zweite erziehungsberechtigte Person enthalten
    let last: { row: ImportRow | null; n: number } | null = null
    for (let n = firstRow; n <= ws.rowCount; n++) {
      if (isCancelledMarker(ws, n)) break
      if (isChildRow(ws, n, columns)) {
        // Zeilen mit Formatfehlern gehen nicht an die Datenbank, damit der Bericht sie nicht doppelt nennt
        const before = formatErrors.length
        const row = parseRow(ws, n, ctx)
        const ok = formatErrors.length === before
        if (ok) rows.push(row)
        last = { row: ok ? row : null, n }
        continue
      }
      if (cellText(ws.getRow(n).getCell(columns.guardian).value) === null) continue
      if (!last || last.n !== n - 1) {
        warnings.push({ sheet: ws.name, row: n, message: 'Erziehungsberechtigte Person ohne Kind in der Zeile darüber, wird nicht angelegt' })
        continue
      }
      const before = formatErrors.length
      const second = parseGuardian(ws, n, ctx)
      if (formatErrors.length !== before) {
        // Fehler bei der zweiten Person: das ganze Kind nicht übernehmen
        if (last.row) rows.splice(rows.indexOf(last.row), 1)
        last = null
        continue
      }
      if (last.row) {
        const first = last.row.guardians[0]
        // ohne (vollständige) eigene Adresse: Adresse der ersten Person
        if (!second.street || !second.postal_code || !second.city) {
          if (second.street || second.postal_code || second.city) {
            warnings.push({ sheet: ws.name, row: n, message: 'Adresse der zweiten erziehungsberechtigten Person unvollständig, Adresse der ersten übernommen' })
          }
          second.street = first.street
          second.postal_code = first.postal_code
          second.city = first.city
        }
        last.row.guardians.push(second)
      }
      last = null
    }
    sheets.push({ sheet: ws.name, group_number: number, group_name: cellText(ws.getCell(HEAD.group).value), rows })
  }
  return { sheets, formatErrors, warnings }
}
