import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorWorkbook, exampleWorkbook } from './beispiel-daten.ts'
import {
  cellAmount, cellDate, columnLetter, groupNumber, ibanMarkedWrong, parseWorkbook, phoneKind, photoConsent, shape, sixDigits, splitName, splitPostalCity,
} from './sheet.ts'

test('Name am letzten Leerzeichen teilen', () => {
  assert.deepEqual(splitName('Jana Beispiel'), { first_name: 'Jana', last_name: 'Beispiel' })
  assert.deepEqual(splitName('  Karl  Heinz   Muster '), { first_name: 'Karl Heinz', last_name: 'Muster' })
  assert.equal(splitName('Jana'), null)
  assert.equal(splitName(null), null)
})

test('Telefon mobil oder Festnetz', () => {
  assert.equal(phoneKind('0171 1234567'), 'phone_mobile')
  assert.equal(phoneKind('+49 171 1234567'), 'phone_mobile')
  assert.equal(phoneKind('0049 171 1234567'), 'phone_mobile')
  assert.equal(phoneKind('0341 1234567'), 'phone_landline')
  assert.equal(phoneKind('+49 341 1234567'), 'phone_landline')
})

test('PLZ und Ort', () => {
  assert.deepEqual(splitPostalCity('04109 Leipzig'), { postal_code: '04109', city: 'Leipzig' })
  assert.deepEqual(splitPostalCity('04109  Leipzig-Gohlis'), { postal_code: '04109', city: 'Leipzig-Gohlis' })
  assert.equal(splitPostalCity('Leipzig'), null)
})

test('Datum aus Excel-Datum, Seriennummer und Text', () => {
  assert.equal(cellDate(new Date(Date.UTC(2015, 4, 14))), '2015-05-14')
  assert.equal(cellDate(45901), '2025-09-01')
  assert.equal(cellDate('1.9.2025'), '2025-09-01')
  assert.equal(cellDate('01.09.25'), '2025-09-01')
  assert.equal(cellDate('18.10.16'), '2016-10-18')
  assert.equal(cellDate('03.04.98'), '1998-04-03')
  assert.equal(cellDate('31.02.2016'), undefined)
  assert.equal(cellDate('morgen'), undefined)
  assert.equal(cellDate(null), null)
})

test('Betrag aus Zahl und Text', () => {
  assert.equal(cellAmount(15), 15)
  assert.equal(cellAmount('15,50 €'), 15.5)
  assert.equal(cellAmount('1.234,50'), 1234.5)
  assert.equal(cellAmount('12.5'), 12.5)
  assert.equal(cellAmount('fünfzehn'), undefined)
  assert.equal(cellAmount(null), null)
})

test('Fotoerlaubnis', () => {
  assert.equal(photoConsent('ja'), true)
  assert.equal(photoConsent('X'), true)
  assert.equal(photoConsent(true), true)
  assert.equal(photoConsent('nein'), false)
  assert.equal(photoConsent(null), false)
  assert.equal(photoConsent('vielleicht'), undefined)
})

test('Mitgliedsnummer und Mandatsreferenz 6-stellig', () => {
  assert.equal(sixDigits('78406'), '078406')
  assert.equal(sixDigits('078406'), '078406')
  assert.equal(sixDigits('1234567'), '1234567')
  assert.equal(sixDigits('A-12'), 'A-12')
  assert.equal(sixDigits(null), null)
})

test('IBAN korrekt (Spalte Y)', () => {
  assert.equal(ibanMarkedWrong(false), true)
  assert.equal(ibanMarkedWrong('FALSCH'), true)
  assert.equal(ibanMarkedWrong(true), false)
  assert.equal(ibanMarkedWrong('WAHR'), false)
  assert.equal(ibanMarkedWrong(null), false)
})

test('Gruppennummer aus F1', () => {
  assert.equal(groupNumber('Gruppe 5a'), '5a')
  assert.equal(groupNumber('gruppe  10'), '10')
  assert.equal(groupNumber('7'), '7')
  assert.equal(groupNumber('Gruppe'), null)
  assert.equal(groupNumber(null), null)
})

test('Form eines Zellwerts ohne Inhalt', () => {
  assert.equal(shape('25.11.25'), '„99.99.99“')
  assert.equal(shape('ab Herbst 25'), '„aa aaaaaa 99“')
  assert.equal(shape(45901.5), 'Zahl 99999.9')
  assert.equal(shape(null), 'leer')
  assert.equal(shape({ formula: 'A1', result: '01.11.25' } as never), 'Formel mit Ergebnis „99.99.99“')
  assert.equal(shape({ error: '#VALUE!' } as never), 'Excel-Fehler #VALUE!')
})

test('Beispieldatei: Blätter „generiert“ und ohne Gruppennummer übersprungen, Gruppe über F1, Daten ab Zeile 4, bis „gekündigt“', () => {
  const { sheets, formatErrors, warnings } = parseWorkbook(exampleWorkbook())
  assert.deepEqual(formatErrors, [])
  assert.deepEqual(warnings, [
    { sheet: 'Gruppe 3', row: 3, message: 'Spalten anders als üblich: Vertragsbeginn in X, Einschränkungen in Y, Fotoerlaubnis in Z, IBAN korrekt in AA' },
    { sheet: 'Alpingruppe', row: 0, message: 'Keine Gruppennummer in F1, Blatt nicht importiert' },
  ])
  assert.deepEqual(sheets.map((s) => [s.sheet, s.group_number, s.group_name, s.rows.map((r) => r.row)]), [
    ['Gruppe 2', '2', 'Murmeltiere', [4, 6, 8]],
    ['Gruppe 3', '3', 'Kletterexen', [4]],
  ])
  const mia = sheets[0].rows[0]
  assert.deepEqual(mia.child, { first_name: 'Mia', last_name: 'Beispielkind', birth_date: '2015-05-14', member_number: '090001' })
  assert.deepEqual(mia.guardians, [
    {
      first_name: 'Jana', last_name: 'Beispielkind', street: 'Musterweg 1', postal_code: '04109', city: 'Leipzig',
      phone_mobile: '0171 0000001', email: 'jana.beispielkind@example.test',
    },
    {
      first_name: 'Tom', last_name: 'Beispielkind', street: 'Musterweg 1', postal_code: '04109', city: 'Leipzig',
      phone_landline: '0341 000003', email: 'tom.beispielkind@example.test',
    },
  ])
  assert.deepEqual(mia.emergency_contacts, [
    { first_name: 'Jana', last_name: 'Beispielkind', phone_mobile: '0171 0000001' },
    { first_name: 'Otto', last_name: 'Beispielkind', phone_landline: '0341 000002' },
  ])
  assert.deepEqual(mia.contract, {
    account_holder: 'Jana Beispielkind', iban: 'DE89 3704 0044 0532 0130 00', mandate_reference: '090001',
    mandate_signed_on: '2025-08-28', purpose: 'Gruppe 2 Beitragszahlung', monthly_amount: 15, starts_on: '2025-09-01',
  })
  assert.equal(mia.photo_consent, true)
  const [, ben, lena] = sheets[0].rows
  assert.equal(ben.child.birth_date, '2017-01-02')
  assert.equal(ben.health_note, 'Heuschnupfen (fiktiv)')
  assert.equal(lena.guardians[0].first_name, 'Karl Heinz')
  assert.equal(lena.guardians[0].phone_landline, '0341 1234567')
  assert.equal(lena.guardians[1].street, 'Beispielgasse 2', 'eigene Adresse der zweiten Person bleibt')
  assert.equal(lena.contract.purpose, 'Beitrag Murmeltiere', 'ausgefüllter Verwendungszweck bleibt')
  assert.equal(lena.photo_consent, false)
  assert.equal(sheets[1].rows[0].contract.purpose, 'Gruppe 3 Beitragszahlung')
})

test('Auswahl der Tabellenblätter (--blatt): unbekanntes Blatt und Blatt ohne Gruppe sind Fehler', () => {
  const { sheets, formatErrors } = parseWorkbook(exampleWorkbook(), { sheets: ['gruppe 2', 'Gibt es nicht', 'SEPA-Monat generiert'] })
  assert.deepEqual(sheets.map((s) => s.sheet), ['Gruppe 2'])
  assert.deepEqual(formatErrors, [
    { sheet: 'gibt es nicht', row: 0, message: 'Tabellenblatt gibt es in der Datei nicht' },
    { sheet: 'SEPA-Monat generiert', row: 0, message: 'Kein Gruppenblatt (B1 „Gruppenname:“ fehlt)' },
  ])
})

test('Tabellenblätter auslassen (--ohne-blatt), Tippfehler ist ein Fehler', () => {
  const { sheets, formatErrors } = parseWorkbook(exampleWorkbook(), { skip: ['gruppe 2', 'Grupe 1'] })
  assert.deepEqual(sheets.map((s) => s.sheet), ['Gruppe 3'])
  assert.deepEqual(formatErrors, [{ sheet: 'grupe 1', row: 0, message: 'Tabellenblatt gibt es in der Datei nicht' }])
})

test('Fehlerdatei: Formatfehler und Warnungen ohne Namen, betroffene Kinder gehen nicht an die Datenbank', () => {
  const { sheets, formatErrors, warnings } = parseWorkbook(errorWorkbook())
  assert.deepEqual(formatErrors, [
    { sheet: 'Gruppe 2', row: 8, message: 'Name der erziehungsberechtigten Person (Spalte G) nicht teilbar in Vor- und Nachname' },
    { sheet: 'Gruppe 2', row: 9, message: 'Geburtsdatum (Spalte D) nicht lesbar (Form „99.99.9999“)' },
    { sheet: 'Gruppe 2', row: 11, message: 'Name der erziehungsberechtigten Person (Spalte G) nicht teilbar in Vor- und Nachname' },
  ])
  assert.deepEqual(warnings, [
    { sheet: 'Gruppe 2', row: 5, message: 'IBAN in Spalte Y als nicht korrekt markiert' },
    { sheet: 'Gruppe 2', row: 6, message: 'Mandatsreferenz (Spalte R) ist nicht die Mitgliedsnummer (Spalte F)' },
    { sheet: 'Gruppe 2', row: 7, message: 'Vertragsbeginn (Spalte V) leer, 01.07.2026 gesetzt' },
    { sheet: 'Gruppe 2', row: 8, message: 'Notfallkontakt (Spalten L–M) nicht zuordenbar, wird nicht angelegt' },
    { sheet: 'Gruppe 2', row: 10, message: 'Notfallkontakt (Spalten N–O) nicht zuordenbar, wird nicht angelegt' },
    { sheet: 'Gruppe 2', row: 12, message: 'Vertragsbeginn (Spalte V) nicht lesbar (Form „aa aaaaaa 99“), 01.07.2026 gesetzt' },
  ])
  // Zeile 10 fällt mit der fehlerhaften zweiten Person in Zeile 11 weg
  assert.deepEqual(sheets[0].rows.map((r) => [r.row, r.contract.starts_on]), [
    [4, '2025-09-01'], [5, '2025-09-01'], [6, '2025-09-01'], [7, '2026-07-01'], [12, '2026-07-01'],
  ])
  assert.equal(sheets[1].group_number, '99')
  for (const f of [...formatErrors, ...warnings]) assert.doesNotMatch(f.message, /Fehlerkind|Eva|Adam|Herbst|DE\d/)
})

test('zweite Person mit unvollständiger Adresse übernimmt die Adresse der ersten (Warnung)', async () => {
  const wb = exampleWorkbook()
  const ws = wb.getWorksheet('Gruppe 2')!
  ws.getCell('H5').value = 'Nebenweg 3'
  const { sheets, warnings } = parseWorkbook(wb)
  assert.equal(sheets[0].rows[0].guardians[1].street, 'Musterweg 1')
  assert.ok(warnings.some((w) => w.row === 5 && w.message.startsWith('Adresse der zweiten erziehungsberechtigten Person unvollständig')))
})

test('Spalten über die Kopfzeile: verschobenes Blatt und Kopf „Vertragsbegin“', () => {
  const { sheets } = parseWorkbook(exampleWorkbook())
  const row = sheets[1].rows[0]
  assert.equal(row.contract.starts_on, '2025-09-01')
  assert.equal(row.health_note, 'Heuschnupfen')
  assert.equal(row.photo_consent, false)
  assert.equal(sheets[0].rows[0].photo_consent, true)
})

test('fehlender Spaltenkopf: Blatt nicht importiert, Fehler nennt den Kopf', () => {
  const wb = exampleWorkbook()
  wb.getWorksheet('Gruppe 2')!.getCell('X3').value = 'Bemerkung'
  const { sheets, formatErrors } = parseWorkbook(wb)
  assert.deepEqual(formatErrors, [{ sheet: 'Gruppe 2', row: 3, message: 'Spaltenkopf fehlt: Fotoerlaubnis' }])
  assert.deepEqual(sheets.map((x) => x.sheet), ['Gruppe 3'])
})

test('Spaltenbuchstaben', () => {
  assert.deepEqual([1, 22, 26, 27, 28].map(columnLetter), ['A', 'V', 'Z', 'AA', 'AB'])
})
