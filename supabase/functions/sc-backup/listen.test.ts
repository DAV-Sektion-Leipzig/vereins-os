// Deno-Tests der Excel-Dateien (nachtrag-listen.md, R42 bis R49). Nur erfundene Daten.
import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1'
import { buildList, LIST_NAMES, type ListPart } from './listen.ts'
import { columnName, type Workbook, writeXlsx } from './xlsx.ts'

/** Liest die Zip-Datei über ihr Verzeichnis und prüft Größe und Prüfsumme. */
async function unzip(bytes: Uint8Array): Promise<Record<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const end = bytes.length - 22
  assertEquals(view.getUint32(end, true), 0x06054b50)
  const files: Record<string, string> = {}
  let at = view.getUint32(end + 16, true)
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    assertEquals(view.getUint32(at, true), 0x02014b50)
    const [crc, packed, size] = [16, 20, 24].map((o) => view.getUint32(at + o, true))
    const nameLength = view.getUint16(at + 28, true)
    const start = view.getUint32(at + 42, true)
    const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength))
    assertEquals([14, 18, 22].map((o) => view.getUint32(start + o, true)), [crc, packed, size], `Kopf von ${name}`)
    const from = start + 30 + nameLength
    const stream = new Blob([bytes.slice(from, from + packed)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    const content = new Uint8Array(await new Response(stream).arrayBuffer())
    assertEquals(content.length, size)
    assertEquals(crc32(content), crc)
    files[name] = new TextDecoder().decode(content)
    at += 46 + nameLength
  }
  return files
}

function crc32(bytes: Uint8Array): number {
  let crc = -1
  for (const b of bytes) {
    crc ^= b
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return ~crc >>> 0
}

const book = (rows: Workbook['sheets'][0]['rows']): Workbook => ({
  notes: ['Titel'],
  choices: { Rolle: ['Kinder- und Jugendfahrten, Gruppenfahrten', 'x'.repeat(300)] },
  sheets: [{
    name: 'Blatt & Co',
    columns: [
      { head: 'Nummer', width: 10 }, { head: 'Tag', width: 10, kind: 'date' }, { head: 'Zeit', width: 10, kind: 'time' },
      { head: 'Zahl', width: 10, kind: 'number' }, { head: 'Betrag', width: 10, kind: 'money', readOnly: true }, { head: 'Rolle', width: 10, choice: 'Rolle' },
    ],
    rows,
  }],
})
const sheetOf = async (rows: Workbook['sheets'][0]['rows']) => (await unzip(await writeXlsx(book(rows))))['xl/worksheets/sheet2.xml']

Deno.test('Spaltennamen', () => {
  assertEquals([0, 25, 26, 51, 52, 701, 702].map(columnName), ['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA'])
})

Deno.test('Werte: führende Null bleibt Text, Datum, Uhrzeit und Betrag sind echte Werte (R43)', async () => {
  const xml = await sheetOf([['000340', '2027-01-04', '17:30:00', 1.5, 15.5, 'x'], ['04109', null, null, null, null, null]])
  assert(xml.includes('<c r="A2" s="1" t="inlineStr"><is><t xml:space="preserve">000340</t></is></c>'))
  assert(xml.includes('<c r="B2" s="3"><v>46391</v></c>'))
  assert(xml.includes(`<c r="C2" s="5"><v>${17.5 / 24}</v></c>`))
  assert(xml.includes('<c r="D2" s="7"><v>1.5</v></c><c r="E2" s="10"><v>15.5</v></c>'))
  assert(xml.includes('>04109<') && xml.includes('<c r="B3" s="3"/>'))
})

Deno.test('Sonderzeichen: XML-Zeichen maskiert, verbotene Steuerzeichen entfernt, Formeln bleiben Text', async () => {
  const xml = await sheetOf([['<b>"A" & B</b>\u0007\ud800', null, null, null, null, '=1+1']])
  assert(xml.includes('&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;</t>'))
  assert(xml.includes('preserve">=1+1</t>') && !xml.includes('<f>'))
})

Deno.test('unpassende Werte gehen nicht verloren, sondern stehen als Text da', async () => {
  const xml = await sheetOf([['a', 'unbekannt', 'abends', 'zwei', 'viel', null], ['b', '0015-04-03', null, null, null, null]])
  for (const value of ['unbekannt', 'abends', 'zwei', 'viel', '0015-04-03']) assert(xml.includes(`>${value}</t>`), value)
})

Deno.test('Auswahlliste verweist auf das ausgeblendete Blatt (Werte mit Komma, mehr als 255 Zeichen)', async () => {
  const files = await unzip(await writeXlsx(book([])))
  assert(files['xl/worksheets/sheet2.xml'].includes('sqref="F2:F5000"><formula1>Auswahl!$A$2:$A$3</formula1>'))
  assert(files['xl/workbook.xml'].includes('<sheet name="Auswahl" sheetId="3" state="hidden"'))
  assert(files['xl/workbook.xml'].includes("'Blatt &amp; Co'!$A$1:$F$1"))
  assert(files['xl/worksheets/sheet3.xml'].includes('Kinder- und Jugendfahrten, Gruppenfahrten'))
})

Deno.test('viele Zeilen: alle da, Reihenfolge stimmt', async () => {
  const xml = await sheetOf(Array.from({ length: 1201 }, (_, i) => [String(i), null, null, null, null, null]))
  const found = [...xml.matchAll(/<c r="A(\d+)" s="1" t="inlineStr"><is><t xml:space="preserve">(\d+)</g)]
  assertEquals(found.length, 1201)
  assert(found.every((m, i) => Number(m[1]) === i + 2 && Number(m[2]) === i))
})

const PARTS: Record<string, ListPart[]> = {
  aktive: ['Aktive', 'Funktionen', 'Qualifikationen'].map((sheet) => ({ sheet, content: [] })),
  gruppen: ['Gruppen', 'Trainingszeiten', 'Trainer und Helfer'].map((sheet) => ({ sheet, content: [] })),
  teilnehmer: ['Teilnehmer', 'Teilnahmen', 'Kontakte', 'Verträge'].map((sheet) => ({ sheet, content: [] })),
  anwesenheiten: [...['Einsätze', 'Anwesenheiten', 'Leere Liste'].map((sheet) => ({ sheet, content: [] })), { sheet: '@ab', content: ['2026-07-01'] }],
  materialausleihe: ['Ausleihen', 'Bestand'].map((sheet) => ({ sheet, content: [] })),
}

Deno.test('jede Liste: Hinweise zuerst mit Stand der Daten und Regeln (US-SC-26 AK2), auch ohne Zeilen', async () => {
  for (const list of LIST_NAMES) {
    const { bytes, sheets } = await buildList(list, PARTS[list], new Date('2027-01-04T01:30:00Z'))
    const files = await unzip(bytes)
    assert(/<sheets><sheet name="Hinweise"/.test(files['xl/workbook.xml']))
    const notes = files['xl/worksheets/sheet1.xml']
    assert(notes.includes('Stand der Daten: 04.01.2027, 02:30 Uhr'), list)
    assertEquals(notes.includes('Diese Datei wird nicht zurückgespielt.'), list === 'materialausleihe')
    assertEquals(notes.includes('NEU-1'), list !== 'materialausleihe')
    assertEquals(sheets.map((s) => s.rows), PARTS[list].filter((p) => !p.sheet.startsWith('@')).map(() => 0))
  }
  const { bytes } = await buildList('anwesenheiten', PARTS.anwesenheiten, new Date(0))
  assert((await unzip(bytes))['xl/worksheets/sheet1.xml'].includes('Einsätze ab 01.07.2026'))
})

Deno.test('Liste: fehlendes Blatt oder mehr Werte als Spalten brechen ab statt Daten zu verschlucken', async () => {
  await assertRejects(() => buildList('gruppen', PARTS.gruppen.slice(1), new Date(0)), Error, 'SC_LIST_SHEET_MISSING')
  const wide = [{ sheet: 'Gruppen', content: [Array(8).fill('x')] }, ...PARTS.gruppen.slice(1)]
  await assertRejects(() => buildList('gruppen', wide, new Date(0)), Error, 'SC_LIST_COLUMNS')
})
