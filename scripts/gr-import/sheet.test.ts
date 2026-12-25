import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorWorkbook, exampleWorkbook } from './beispiel-daten.ts'
import { cellAmount, cellDate, parseWorkbook, phoneKind, photoConsent, splitName, splitPostalCity } from './sheet.ts'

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

test('Beispieldatei: zwei Blätter, Gruppenname aus F1, Zeilen ab 3', () => {
  const { sheets, formatErrors, warnings } = parseWorkbook(exampleWorkbook())
  assert.deepEqual(formatErrors, [])
  assert.deepEqual(warnings, [])
  assert.deepEqual(sheets.map((s) => [s.sheet, s.group_name, s.rows.length]), [['Murmeltiere', 'Murmeltiere', 3], ['Kletterexxen', 'Kletterexxen', 1]])
  const mia = sheets[0].rows[0]
  assert.equal(mia.row, 3)
  assert.deepEqual(mia.child, { first_name: 'Mia', last_name: 'Beispielkind', birth_date: '2015-05-14', member_number: '0000001' })
  assert.deepEqual(mia.guardian, {
    first_name: 'Jana', last_name: 'Beispielkind', street: 'Musterweg 1', postal_code: '04109', city: 'Leipzig',
    phone_mobile: '0171 0000001', email: 'jana.beispielkind@example.test',
  })
  assert.deepEqual(mia.emergency_contacts, [
    { first_name: 'Jana', last_name: 'Beispielkind', phone_mobile: '0171 0000001' },
    { first_name: 'Otto', last_name: 'Beispielkind', phone_landline: '0341 000002' },
  ])
  assert.deepEqual(mia.contract, {
    account_holder: 'Jana Beispielkind', iban: 'DE89 3704 0044 0532 0130 00', mandate_reference: 'BSP-GR-0001',
    mandate_signed_on: '2025-08-28', purpose: 'Beitrag Klettergruppe', monthly_amount: 15, starts_on: '2025-09-01',
  })
  assert.equal(mia.photo_consent, true)
  assert.equal(sheets[0].rows[1].child.birth_date, '2017-01-02')
  assert.equal(sheets[0].rows[1].health_note, 'Heuschnupfen (fiktiv)')
  assert.equal(sheets[0].rows[2].guardian.first_name, 'Karl Heinz')
  assert.equal(sheets[0].rows[2].guardian.phone_landline, '0341 1234567')
  assert.equal(sheets[0].rows[2].photo_consent, false)
})

test('Auswahl der Tabellenblätter (--blatt), unbekanntes Blatt ist ein Fehler', () => {
  const { sheets, formatErrors } = parseWorkbook(exampleWorkbook(), { sheets: ['kletterexxen', 'Gibt es nicht'] })
  assert.deepEqual(sheets.map((s) => s.sheet), ['Kletterexxen'])
  assert.deepEqual(formatErrors, [{ sheet: 'gibt es nicht', row: 0, message: 'Tabellenblatt gibt es in der Datei nicht' }])
})

test('Fehlerdatei: Formatfehler und Warnungen ohne Namen, betroffene Zeilen gehen nicht an die Datenbank', () => {
  const { sheets, formatErrors, warnings } = parseWorkbook(errorWorkbook())
  assert.deepEqual(formatErrors, [
    { sheet: 'Murmeltiere', row: 7, message: 'Name der erziehungsberechtigten Person (Spalte G) nicht teilbar in Vor- und Nachname' },
    { sheet: 'Murmeltiere', row: 8, message: 'Geburtsdatum (Spalte D) nicht lesbar' },
  ])
  assert.deepEqual(warnings, [
    { sheet: 'Murmeltiere', row: 7, message: 'Notfallkontakt (Spalten L–M) nicht zuordenbar, wird nicht angelegt' },
    { sheet: 'Murmeltiere', row: 9, message: 'Notfallkontakt (Spalten N–O) nicht zuordenbar, wird nicht angelegt' },
  ])
  assert.deepEqual(sheets[0].rows.map((r) => r.row), [3, 4, 5, 6, 9])
  assert.equal(sheets[1].group_name, 'Gruppe gibt es nicht')
  for (const f of [...formatErrors, ...warnings]) assert.doesNotMatch(f.message, /Fehlerkind|Eva|DE\d/)
})
