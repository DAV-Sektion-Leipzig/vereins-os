// Tests der Vorschau von Kosten und Überziehungsgebühr (spec.md MA C5.1, C6.5, C6.6).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extraFee, extraFeeText, minus, movedPeriod, sumQuote } from '../../src/features/ma/betraege.ts'
import { lateDays, lateFee, lateFeeText, noteMissing, returnEntries } from '../../src/features/ma/ruecknahme.ts'

const euro = (text: string) => text.replaceAll('\u00a0', ' ')
const row = (piece_id: string, fee: number | null, deposit: number) => ({ piece_id, fee, deposit, fee_missing: fee === null })

test('Summe je Ausleihe, ohne Rundungsfehler; fehlende Ausleihgebühr bleibt erkennbar', () => {
  assert.deepEqual(sumQuote([row('a', 15.1, 240), row('b', 15.2, 60), row('c', 14.7, 60)]), { fee: 45, deposit: 360 })
  assert.deepEqual(sumQuote([row('a', 15, 0), row('b', null, 60)]), { fee: null, deposit: 60 })
  assert.equal(minus(360, 20.1), 339.9)
})

test('Mehrkosten beim Verschieben (US-MA-36 AK3, AK4)', () => {
  assert.equal(extraFee({ fee_calc: 45, fee_due: 45 }, 45), 0)
  assert.equal(extraFee({ fee_calc: 45, fee_due: 45 }, 90), 45)
  assert.equal(extraFee({ fee_calc: 90, fee_due: 90 }, 45), -45)
  // Betrag von Hand: bleibt bei gleicher Berechnung, sonst zählt der neue berechnete Betrag
  assert.equal(extraFee({ fee_calc: 35, fee_due: 25 }, 35), 0)
  assert.equal(extraFee({ fee_calc: 35, fee_due: 25 }, 70), 45)
  assert.equal(extraFee({ fee_calc: null, fee_due: null }, 45), null)
  assert.equal(extraFee({ fee_calc: 45, fee_due: 45 }, null), null)
  assert.equal(extraFeeText(0), 'keine weiteren Kosten')
  assert.equal(euro(extraFeeText(45)), 'zusätzlich 45,00 €')
  assert.equal(euro(extraFeeText(-45)), '45,00 € weniger')
})

test('Verschieben schlägt den nächsten Mittwoch und dieselbe Dauer vor (US-MA-36 AK2)', () => {
  assert.deepEqual(movedPeriod('2027-01-14', { from: '2027-01-13', to: '2027-01-20' }), { from: '2027-01-20', to: '2027-01-27' })
})

test('Überziehungsgebühr mit Rechenweg (US-MA-28 AK3)', () => {
  assert.equal(lateDays('2027-01-20', '2027-01-23'), 3)
  assert.equal(lateDays('2027-01-20', '2027-01-20'), 0)
  assert.equal(lateDays('2027-01-20', '2027-01-16'), 0)
  assert.equal(lateFee(3, 3, 5), 45)
  assert.equal(lateFee(3, 1, 1.1), 3.3)
  assert.equal(euro(lateFeeText(3, 3, 5)), '3 Tage × 3 Stücke × 5,00 €')
  assert.equal(euro(lateFeeText(1, 1, 5)), '1 Tag × 1 Stück × 5,00 €')
})

test('Rücknahme je Stück: unverändert, geändert, verloren (US-MA-28 AK2, AK6)', () => {
  const checks = new Map([
    ['a', { result: 'unchanged', note: 'egal' }],
    ['b', { result: 'defective', note: ' Blatt verbogen ' }],
    ['c', { result: 'lost', note: '' }],
    ['d', { result: 'used', note: ' ' }],
  ] as const)
  assert.deepEqual(returnEntries(checks), [
    { piece_id: 'a', condition: null, note: null },
    { piece_id: 'b', condition: 'defective', note: 'Blatt verbogen' },
    { piece_id: 'c', condition: 'retired', note: 'verloren' },
    { piece_id: 'd', condition: 'used', note: null },
  ])
  assert.equal(noteMissing({ result: 'defective', note: ' ' }), true)
  assert.equal(noteMissing({ result: 'lost', note: '' }), false)
})
