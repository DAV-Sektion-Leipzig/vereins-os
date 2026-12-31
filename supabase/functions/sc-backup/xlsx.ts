// Schreibt eine Excel-Datei (Office Open XML) ohne Bibliothek (nachtrag-listen.md Abschnitt 2, R43): Texte im Format
// Text, Datum, Uhrzeit und Betrag als echte Werte. Zeilen gehen portionsweise durch die eingebaute Kompression der
// Laufzeit, damit auch große Blätter wenig Speicher brauchen.

/** number zeigt ganze Zahlen und Kommazahlen, money immer zwei Nachkommastellen. */
export type CellKind = 'text' | 'date' | 'time' | 'number' | 'money'
/** Text; Datum als JJJJ-MM-TT; Uhrzeit als HH:MM oder HH:MM:SS; Zahlen als Zahl. */
export type Cell = string | number | null

export type Column = {
  head: string
  /** Breite in Zeichen. */
  width: number
  kind?: CellKind
  /** Nur zum Lesen: grau hinterlegt (R46). Kein Blattschutz (A37). */
  readOnly?: boolean
  /** Name einer Auswahlliste aus workbook.choices. */
  choice?: string
}

export type DataSheet = { name: string; columns: Column[]; rows: Cell[][] }
/** notes: Zeilen des Blatts „Hinweise“, die erste ist der Titel. choices: Auswahllisten, ausgeblendetes Blatt „Auswahl“. */
export type Workbook = { notes: string[]; sheets: DataSheet[]; choices?: Record<string, string[]> }

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PKG = 'http://schemas.openxmlformats.org/package/2006'
const SHEET_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** Auswahllisten gelten auch für neue Zeilen; mindestens bis zu dieser Zeile. */
const CHOICE_ROWS = 5000
/** So viele Zeilen gehen auf einmal in die Kompression. */
const ROWS_PER_CHUNK = 400

/** Zeichen, die XML verbietet, fallen weg; einzelne Ersatzzeichen (halbe Emojis) ebenso. */
function escape(text: string): string {
  return text.toWellFormed()
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** 0 -> A, 25 -> Z, 26 -> AA */
export function columnName(index: number): string {
  return (index >= 26 ? columnName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26))
}

const KINDS: CellKind[] = ['text', 'date', 'time', 'number', 'money']
const FORMATS: Record<CellKind, number> = { text: 49, date: 164, time: 165, number: 0, money: 166 }
// Nummern der Formate in stylesXml: 0 Standard, 1 bis 10 Werte (je Art bearbeitbar und nur lesen), danach:
const HEAD_EDIT = 11
const HEAD_READ = 12
const NOTE = 13
const TITLE = 14
const cellStyle = (c: Column) => 1 + KINDS.indexOf(c.kind ?? 'text') * 2 + (c.readOnly ? 1 : 0)

function stylesXml(): string {
  const xf = (format: number, font: number, fill: number, border: number, alignment = '') =>
    `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${alignment}</xf>`
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']
  for (const kind of KINDS) {
    const align = `<alignment vertical="top" horizontal="${kind === 'number' || kind === 'money' ? 'right' : 'left'}"/>`
    xfs.push(xf(FORMATS[kind], 0, 0, 0, align), xf(FORMATS[kind], 1, 3, 1, align))
  }
  const wrap = (vertical: string) => `<alignment vertical="${vertical}" wrapText="1"/>`
  xfs.push(xf(49, 2, 2, 0, wrap('center')), xf(49, 4, 4, 0, wrap('center')), xf(0, 0, 0, 0, wrap('top')), xf(0, 3, 0, 0))
  const fill = (color: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/></patternFill></fill>`
  const font = (color: string, bold = false, size = 11) =>
    `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/></font>`
  return `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/>` +
    '<numFmt numFmtId="165" formatCode="hh:mm"/><numFmt numFmtId="166" formatCode="#,##0.00"/></numFmts>' +
    `<fonts count="5">${font('1A1A1A')}${font('5C5C5C')}${font('FFFFFF', true)}${font('1A1A1A', true, 16)}${font('404040', true)}</fonts>` +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    `${fill('2F6B1F')}${fill('EDEDED')}${fill('CFCFCF')}</fills>` +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFFFFFFF"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs></styleSheet>`
}

const textCell = (ref: string, style: number, value: string) =>
  `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`

/** Datum als Tage seit 30.12.1899, Uhrzeit als Teil eines Tages; null, wenn der Wert nicht passt. */
function numericValue(value: string | number, kind: CellKind): number | null {
  if (kind === 'date') {
    const time = /^\d{4}-\d\d-\d\d$/.test(String(value)) ? Date.parse(`${value}T00:00:00Z`) : NaN
    const serial = Math.round(time / 86_400_000) + 25_569
    // Vor dem 01.03.1900 rechnet Excel falsch: dann lieber als Text
    return serial >= 61 ? serial : null
  }
  if (kind === 'time') {
    const match = /^(\d\d):(\d\d)/.exec(String(value))
    return match ? (Number(match[1]) * 60 + Number(match[2])) / 1440 : null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function cellXml(ref: string, style: number, value: Cell | undefined, kind: CellKind): string {
  if (value === null || value === undefined || value === '') return `<c r="${ref}" s="${style}"/>`
  const number = kind === 'text' ? null : numericValue(value, kind)
  return number === null ? textCell(ref, style, String(value)) : `<c r="${ref}" s="${style}"><v>${number}</v></c>`
}

function notesXml(lines: string[]): string {
  const rows = lines.map((line, i) => `<row r="${i + 1}">${line ? textCell(`A${i + 1}`, i === 0 ? TITLE : NOTE, line) : ''}</row>`)
  return `${XML}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/></sheetViews>` +
    `<cols><col min="1" max="1" width="110" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`
}

function choicesXml(choices: [string, string[]][]): string {
  const length = Math.max(0, ...choices.map(([, values]) => values.length))
  let rows = `<row r="1">${choices.map(([name], i) => textCell(`${columnName(i)}1`, HEAD_READ, name)).join('')}</row>`
  for (let r = 0; r < length; r++) {
    rows += `<row r="${r + 2}">${choices.map(([, v], i) => (r < v.length ? textCell(`${columnName(i)}${r + 2}`, 1, v[r]) : '')).join('')}</row>`
  }
  return `${XML}<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`
}

function* sheetXml(sheet: DataSheet, choices: [string, string[]][]): Generator<string> {
  const { columns, rows } = sheet
  const styles = columns.map(cellStyle)
  const names = columns.map((_, i) => columnName(i))
  yield `${XML}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">` +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" style="${styles[i]}" customWidth="1"/>`).join('') +
    '</cols><sheetData><row r="1" ht="48" customHeight="1">' +
    columns.map((c, i) => textCell(`${names[i]}1`, c.readOnly ? HEAD_READ : HEAD_EDIT, c.head)).join('') + '</row>'

  let chunk = ''
  for (let r = 0; r < rows.length; r++) {
    chunk += `<row r="${r + 2}">`
    for (let i = 0; i < columns.length; i++) chunk += cellXml(`${names[i]}${r + 2}`, styles[i], rows[r][i], columns[i].kind ?? 'text')
    chunk += '</row>'
    if (r % ROWS_PER_CHUNK === ROWS_PER_CHUNK - 1) {
      yield chunk
      chunk = ''
    }
  }

  // Verweis auf das Blatt „Auswahl“ statt einer Liste in der Formel: Die darf nur 255 Zeichen lang sein und kein Komma
  // in einem Wert haben; Excel meldet sonst eine beschädigte Datei.
  const lastRow = Math.max(CHOICE_ROWS, rows.length + 1000)
  const validations = columns.flatMap((c, i) => {
    const at = choices.findIndex(([name]) => name === c.choice)
    if (at < 0 || choices[at][1].length === 0) return []
    const col = columnName(at)
    return [
      '<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Wert nicht in der Auswahl" ' +
      `error="Bitte einen Wert aus der Liste wählen." sqref="${names[i]}2:${names[i]}${lastRow}">` +
      `<formula1>Auswahl!$${col}$2:$${col}$${choices[at][1].length + 1}</formula1></dataValidation>`,
    ]
  })
  yield `${chunk}</sheetData><autoFilter ref="A1:${names.at(-1)}${rows.length + 1}"/>` +
    (validations.length ? `<dataValidations count="${validations.length}">${validations.join('')}</dataValidations>` : '') +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>'
}

const CRC_TABLE = Int32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1
  return n
})

type Entry = { name: Uint8Array<ArrayBuffer>; crc: number; size: number; packed: Uint8Array<ArrayBuffer>[]; packedSize: number }

async function pack(name: string, chunks: Iterable<string>): Promise<Entry> {
  const encoder = new TextEncoder()
  const iterator = chunks[Symbol.iterator]()
  let crc = -1
  let size = 0
  const source = new ReadableStream<BufferSource>({
    pull(controller) {
      const next = iterator.next()
      if (next.done) return controller.close()
      const bytes = encoder.encode(next.value)
      for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
      size += bytes.length
      controller.enqueue(bytes)
    },
  })
  const packed: Uint8Array<ArrayBuffer>[] = []
  let packedSize = 0
  for await (const part of source.pipeThrough(new CompressionStream('deflate-raw'))) {
    packed.push(part as Uint8Array<ArrayBuffer>)
    packedSize += part.length
  }
  return { name: encoder.encode(name), crc: ~crc >>> 0, size, packed, packedSize }
}

/** Zip mit Größen und Prüfsumme im Kopf jeder Datei; ohne sie lehnt LibreOffice die Datei ab. */
function zip(entries: Entry[]): Uint8Array {
  const total = entries.reduce((sum, e) => sum + 76 + 2 * e.name.length + e.packedSize, 22)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  let at = 0
  const u16 = (...values: number[]) => values.forEach((v) => (view.setUint16(at, v, true), at += 2))
  const u32 = (...values: number[]) => values.forEach((v) => (view.setUint32(at, v, true), at += 4))
  const bytes = (b: Uint8Array) => (out.set(b, at), at += b.length)
  // Version 2.0, Namen in UTF-8, Deflate, fester Zeitstempel (01.01.1980)
  const common = (e: Entry) => {
    u16(20, 0x0800, 8, 0, 0x21)
    u32(e.crc, e.packedSize, e.size)
    u16(e.name.length, 0)
  }
  const offsets = entries.map((e) => {
    const offset = at
    u32(0x04034b50)
    common(e)
    bytes(e.name)
    e.packed.forEach(bytes)
    return offset
  })
  const directory = at
  entries.forEach((e, i) => {
    u32(0x02014b50)
    u16(20)
    common(e)
    u16(0, 0, 0)
    u32(0, offsets[i])
    bytes(e.name)
  })
  const directorySize = at - directory
  u32(0x06054b50)
  u16(0, 0, entries.length, entries.length)
  u32(directorySize, directory)
  u16(0)
  return out
}

export async function writeXlsx({ notes, sheets, choices = {} }: Workbook): Promise<Uint8Array> {
  const lists = Object.entries(choices)
  const parts: { name: string; hidden?: boolean; xml: Iterable<string>; data?: DataSheet }[] = [
    { name: 'Hinweise', xml: [notesXml(notes)] },
    ...sheets.map((s) => ({ name: s.name, xml: sheetXml(s, lists), data: s })),
    ...(lists.length ? [{ name: 'Auswahl', hidden: true, xml: [choicesXml(lists)] }] : []),
  ]
  const names = parts.flatMap(({ name, data }, i) =>
    data
      ? [
        `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${escape(name)}'!$A$1:$${columnName(data.columns.length - 1)}$${data.rows.length + 1}</definedName>`,
        `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${escape(name)}'!$1:$1</definedName>`,
      ]
      : [])
  const files: [string, Iterable<string>][] = [
    ['[Content_Types].xml', [
      `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${SHEET_TYPE}.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${SHEET_TYPE}.styles+xml"/>` +
      parts.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${SHEET_TYPE}.worksheet+xml"/>`).join('') + '</Types>',
    ]],
    ['_rels/.rels', [
      `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ]],
    ['xl/workbook.xml', [
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>` +
      parts.map((p, i) => `<sheet name="${escape(p.name)}" sheetId="${i + 1}"${p.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('') +
      `</sheets>${names.length ? `<definedNames>${names.join('')}</definedNames>` : ''}</workbook>`,
    ]],
    ['xl/_rels/workbook.xml.rels', [
      `${XML}<Relationships xmlns="${PKG}/relationships">` +
      parts.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${parts.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ]],
    ['xl/styles.xml', [stylesXml()]],
    ...parts.map((p, i): [string, Iterable<string>] => [`xl/worksheets/sheet${i + 1}.xml`, p.xml]),
  ]
  const entries: Entry[] = []
  for (const [name, chunks] of files) entries.push(await pack(name, chunks))
  return zip(entries)
}
