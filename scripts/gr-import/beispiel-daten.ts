// Fiktive Beispieldateien für das Importskript (research.md R-GR-13; T048). Aufbau wie die Bestands-Excel
// (01-erhebung.md GR Abschnitt C, spec.md 7): je Gruppe ein Tabellenblatt, Kopf in Zeile 1, Spaltenköpfe in Zeile 2,
// Daten ab Zeile 3. Gruppen aus dem Startbestand (Murmeltiere, Kletterexxen). Namen fiktiv, E-Mail nur @example.test,
// IBAN nur die Beispiel-IBAN.
import ExcelJS from 'exceljs'

const HEADER = [
  '', 'Vorname', 'Nachname', 'Geburtsdatum', 'Alter', 'Mitgliedsnummer', 'Name Erziehungsb.', 'Straße', 'PLZ Ort', 'Telefon',
  'E-Mail', 'Notfallkontakt 1', 'Telefon/E-Mail 1', 'Notfallkontakt 2', 'Telefon/E-Mail 2', 'Kontoinhaber:in', 'IBAN',
  'Mandatsreferenz', 'Unterschrift', 'Verwendungszweck', 'Betrag', 'Vertragsbeginn', 'gesundheitliche Einschränkungen',
  'Fotoerlaubnis', 'IBAN korrekt',
]

const IBAN = 'DE89 3704 0044 0532 0130 00'

type Row = (string | number | Date | null)[]

function child(
  first: string, last: string, birth: Date | string, guardian: string, mandate: string,
  extra: { health?: string; photo?: string; contact2?: [string, string]; phone?: string; member?: string } = {},
): Row {
  return [
    null, first, last, birth, null, extra.member ?? null, guardian, 'Musterweg 1', '04109 Leipzig', extra.phone ?? '0171 0000001',
    `${guardian.split(' ')[0].toLowerCase()}.${last.toLowerCase()}@example.test`, guardian, '0171 0000001',
    extra.contact2?.[0] ?? null, extra.contact2?.[1] ?? null, guardian, IBAN, mandate, new Date(Date.UTC(2025, 7, 28)),
    'Beitrag Klettergruppe', 15, new Date(Date.UTC(2025, 8, 1)), extra.health ?? null, extra.photo ?? 'ja', 'ja',
  ]
}

function addSheet(wb: ExcelJS.Workbook, name: string, groupName: string, rows: Row[]) {
  const ws = wb.addWorksheet(name)
  ws.getCell('C1').value = 'Jugendgruppe'
  ws.getCell('F1').value = groupName
  ws.getCell('H1').value = 'Mo 17–19 Uhr'
  ws.getRow(2).values = HEADER
  rows.forEach((r, i) => {
    ws.getRow(3 + i).values = r
  })
}

/** beispiel.xlsx: läuft gegen TEST bzw. den lokalen Stack ohne Fehler durch */
export function exampleWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  addSheet(wb, 'Murmeltiere', 'Murmeltiere', [
    child('Mia', 'Beispielkind', new Date(Date.UTC(2015, 4, 14)), 'Jana Beispielkind', 'BSP-GR-0001',
      { contact2: ['Otto Beispielkind', '0341 000002'], member: '0000001' }),
    child('Ben', 'Beispielkind', '02.01.2017', 'Jana Beispielkind', 'BSP-GR-0002',
      { health: 'Heuschnupfen (fiktiv)', contact2: ['Otto Beispielkind', '0341 000002'] }),
    child('Lena', 'Musterkind', new Date(Date.UTC(2016, 2, 3)), 'Karl Heinz Musterkind', 'BSP-GR-0003',
      { photo: 'nein', phone: '0341 1234567' }),
  ])
  addSheet(wb, 'Kletterexxen', 'Kletterexxen', [
    child('Mia', 'Beispielkind', new Date(Date.UTC(2015, 4, 14)), 'Jana Beispielkind', 'BSP-GR-0004'),
  ])
  return wb
}

/** beispiel-fehler.xlsx: jeder Fehlerfall einmal (Probelauf meldet Fehler, Lauf bricht ab) */
export function errorWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  const noIban = child('Ida', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0102')
  noIban[16] = 'DE00 1234'
  const noContract = child('Paul', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0103')
  for (let i = 15; i <= 21; i++) noContract[i] = null
  const badName = child('Tom', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva', 'BSP-GR-0104')
  const badDate = child('Ute', 'Fehlerkind', '31.02.2016', 'Eva Fehlerkind', 'BSP-GR-0105')
  const badContact = child('Max', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0106',
    { contact2: ['Nur Name', ''] })
  addSheet(wb, 'Murmeltiere', 'Murmeltiere', [
    child('Ok', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0101'),
    noIban,
    child('Doppelt', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0101'),
    noContract,
    badName,
    badDate,
    badContact,
  ])
  addSheet(wb, 'Unbekannt', 'Gruppe gibt es nicht', [
    child('Zoe', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 'BSP-GR-0107'),
  ])
  return wb
}
