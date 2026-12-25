// Fiktive Beispieldateien für das Importskript (research.md R-GR-13; T048). Aufbau wie die Bestands-Excel nach Angaben
// des Product Owners 25.12.2026: B1 „Gruppenname:“, C1 Gruppenname, F1 Gruppennummer, Zeile 2 Bereiche, Zeile 3
// Spaltenköpfe, Daten ab Zeile 4; je Kind eine Zeile und darunter die zweite erziehungsberechtigte Person (G–K);
// ab „gekündigt“ ehemalige Teilnehmer:innen; vorn Blätter „… generiert“ ohne Gruppe. Gruppen aus dem Startbestand
// (Murmeltiere, Kletterexxen). Namen fiktiv, E-Mail nur @example.test, IBAN nur die Beispiel-IBAN.
import ExcelJS from 'exceljs'

const SECTIONS: [string, string][] = [
  ['B2', 'Daten TeilnehmerIn'], ['G2', 'Daten Erziehungsberechtigte'], ['L2', 'Notfallkontakte'], ['P2', 'Beitragszahlung'],
  ['V2', 'Sonstiges'],
]

const HEADER = [
  '', 'Vorname', 'Nachname', 'Geburtsdatum', 'Alter', 'MitgliedsNR', 'Name Erziehungsb.', 'Anschrift', '', 'Telefon', 'Email',
  '', '', '', '', 'Kontoinhaber', 'IBAN', 'Mandatsreferenz-Nr', 'Unterschriftsdatum', 'Verwendungszweck', 'Betrag',
  'Vertragsbeginn', 'ges. Einschränkungen', 'Fotoerlaubnis', 'IBAN Korrekt',
]

const IBAN = 'DE89 3704 0044 0532 0130 00'

type Row = (string | number | boolean | Date | null)[]

type ChildOpts = {
  health?: string
  photo?: string
  contact1?: [string, string]
  contact2?: [string, string]
  phone?: string
  purpose?: string
  ibanOk?: boolean
  holder?: string
}

/** Zeile eines Kindes; Mitgliedsnummer als Zahl (Excel verliert die führende 0), Mandatsreferenz = Mitgliedsnummer */
function child(nr: number, first: string, last: string, birth: Date | string, guardian: string, member: number, o: ChildOpts = {}): Row {
  const contact1 = o.contact1 ?? [guardian, '0171 0000001']
  return [
    nr, first, last, birth, null, member, guardian, 'Musterweg 1', '04109 Leipzig', o.phone ?? '0171 0000001',
    `${guardian.split(' ')[0].toLowerCase()}.${last.toLowerCase()}@example.test`, contact1[0], contact1[1],
    o.contact2?.[0] ?? null, o.contact2?.[1] ?? null, o.holder ?? guardian, IBAN, member, new Date(Date.UTC(2025, 7, 28)),
    o.purpose ?? null, 15, new Date(Date.UTC(2025, 8, 1)), o.health ?? null, o.photo ?? 'ja', o.ibanOk ?? true,
  ]
}

/** Zeile der zweiten erziehungsberechtigten Person (nur G–K) */
function second(name: string, last: string, address = false): Row {
  const r: Row = Array(27).fill(null)
  r[6] = name
  if (address) {
    r[7] = 'Beispielgasse 2'
    r[8] = '04105 Leipzig'
  }
  r[9] = '0341 000003'
  r[10] = `${name.split(' ')[0].toLowerCase()}.${last.toLowerCase()}@example.test`
  return r
}

/**
 * Gruppenblatt. `shifted`: zwei leere Spalten vor „Sonstiges“ (Vertragsbeginn erst in X) und Kopf „Vertragsbegin“ wie in
 * manchen Blättern der echten Datei; das Skript ordnet die Spalten über die Kopfzeile zu.
 */
function addSheet(wb: ExcelJS.Workbook, name: string, groupName: string, groupNumber: string | null, rows: Row[], shifted = false) {
  const ws = wb.addWorksheet(name)
  ws.getCell('B1').value = 'Gruppenname:'
  ws.getCell('C1').value = groupName
  ws.getCell('F1').value = groupNumber
  ws.getCell('G1').value = 'Trainingszeit:'
  ws.getCell('H1').value = 'Montag 17:00'
  const shift = (r: Row) => (shifted ? [...r.slice(0, 21), null, null, ...r.slice(21)] : r)
  for (const [cell, text] of SECTIONS) ws.getCell(shifted && cell === 'V2' ? 'X2' : cell).value = text
  ws.getRow(3).values = shift(HEADER.map((h) => (shifted && h === 'Vertragsbeginn' ? 'Vertragsbegin' : h)))
  rows.forEach((r, i) => {
    ws.getRow(4 + i).values = shift(r)
  })
}

function addGeneratedSheets(wb: ExcelJS.Workbook) {
  for (const name of ['SEPA-Monat generiert', 'Mitgliederverwaltung generiert', 'No-Limit generiert']) {
    const ws = wb.addWorksheet(name)
    ws.getCell('A1').value = 'generiert'
  }
}

const cancelledRow = (): Row => [null, 'gekündigt']

/** beispiel.xlsx: läuft gegen TEST bzw. den lokalen Stack ohne Fehler durch */
export function exampleWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  addGeneratedSheets(wb)
  addSheet(wb, 'Gruppe 2', 'Murmeltiere', 'Gruppe 2', [
    child(1, 'Mia', 'Beispielkind', new Date(Date.UTC(2015, 4, 14)), 'Jana Beispielkind', 90001,
      { contact2: ['Otto Beispielkind', '0341 000002'] }),
    second('Tom Beispielkind', 'Beispielkind'),
    child(2, 'Ben', 'Beispielkind', '02.01.17', 'Jana Beispielkind', 90002,
      { health: 'Heuschnupfen (fiktiv)', contact2: ['Otto Beispielkind', '0341 000002'], holder: 'Tom Beispielkind' }),
    second('Tom Beispielkind', 'Beispielkind'),
    child(3, 'Lena', 'Musterkind', new Date(Date.UTC(2016, 2, 3)), 'Karl Heinz Musterkind', 90003,
      { photo: 'nein', phone: '0341 1234567', purpose: 'Beitrag Murmeltiere' }),
    second('Petra Musterkind', 'Musterkind', true),
    cancelledRow(),
    child(4, 'Alt', 'Gekündigtkind', new Date(Date.UTC(2014, 0, 1)), 'Eva Gekündigtkind', 90004),
  ])
  // Name in C1 anders geschrieben als im Vereins OS: die Gruppe kommt über die Nummer in F1;
  // „Sonstiges“ zwei Spalten weiter rechts: die Spalten kommen aus der Kopfzeile
  addSheet(wb, 'Gruppe 3', 'Kletterexen', 'Gruppe 3', [
    child(1, 'Mia', 'Beispielkind', new Date(Date.UTC(2015, 4, 14)), 'Jana Beispielkind', 90005, { health: 'Heuschnupfen', photo: 'nein' }),
    second('Tom Beispielkind', 'Beispielkind'),
  ], true)
  // ohne Gruppennummer in F1: nicht importiert (Alpingruppe, Product Owner 25.12.2026)
  addSheet(wb, 'Alpingruppe', 'Alpingruppe', null, [
    child(1, 'Alpi', 'Beispielperson', new Date(Date.UTC(2000, 0, 1)), 'Jana Beispielperson', 90009),
  ])
  return wb
}

/** beispiel-fehler.xlsx: jeder Fehlerfall einmal (Probelauf meldet Fehler, Lauf bricht ab) */
export function errorWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook()
  addGeneratedSheets(wb)
  const noIban = child(2, 'Ida', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90102, { ibanOk: false })
  noIban[16] = 'DE00 1234'
  const noContract = child(4, 'Paul', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90103)
  for (let i = 15; i <= 23; i++) noContract[i] = null
  const badName = child(5, 'Tom', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva', 90104)
  const badDate = child(6, 'Ute', 'Fehlerkind', '31.02.2016', 'Eva Fehlerkind', 90105)
  const badContact = child(7, 'Max', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90106,
    { contact2: ['Nur Name', ''] })
  const duplicate = child(3, 'Doppelt', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90101)
  duplicate[5] = 90107
  const noStart = child(8, 'Lea', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90109)
  noStart[21] = 'ab Herbst 25'
  addSheet(wb, 'Gruppe 2', 'Murmeltiere', 'Gruppe 2', [
    child(1, 'Ok', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90101),
    noIban,
    duplicate,
    noContract,
    badName,
    badDate,
    badContact,
    second('Adam', 'Fehlerkind'),
    noStart,
  ])
  addSheet(wb, 'Gruppe 99', 'Gruppe gibt es nicht', 'Gruppe 99', [
    child(1, 'Zoe', 'Fehlerkind', new Date(Date.UTC(2016, 0, 1)), 'Eva Fehlerkind', 90108),
  ])
  return wb
}
