import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cartCount, checkDetails, chosenRows, daysRule, endsFor, fieldErrorOf, filterMaterials, firstPeriod, itemsOf, periodFrom,
  publicMessage, rowKey, rowName, setCount, tokenFromHash, weeksText, type PublicMaterial,
} from '../../src/features/ma/oeffentlich/auswahl.ts'

const material = (id: string, name: string, category: string, sizes: string[] = []): PublicMaterial => ({
  id, name, category, fee: 10, deposit: 50, photo_url: null, sizes: sizes.map((s) => ({ id: `${id}-${s}`, name: s })),
})
const materials = [material('g', 'Kindergurt', 'Klettergurt', ['S', 'L']), material('v', 'LVS-Gerät', 'Lawine')]
// 27.01. ist ein Tag ohne Übergabe
const catalog = { starts: ['2027-01-06', '2027-01-13', '2027-01-20'], ends: ['2027-01-13', '2027-01-20', '2027-02-03', '2027-02-10'], max_weeks: 2, lead_days: 3, office_email: 'buero@example.test' }

test('Rückgabe: 1 bis max_weeks Wochen nach der Ausgabe, ohne Tage ohne Übergabe', () => {
  assert.deepEqual(endsFor(catalog, '2027-01-06'), ['2027-01-13', '2027-01-20'])
  assert.deepEqual(endsFor(catalog, '2027-01-20'), ['2027-02-03'])
})

test('Zeitraum: Vorbelegung eine Woche, sonst dieselbe Dauer oder die kürzeste mögliche', () => {
  assert.deepEqual(firstPeriod(catalog), { from: '2027-01-06', to: '2027-01-13' })
  assert.deepEqual(periodFrom(catalog, '2027-01-06', 14), { from: '2027-01-06', to: '2027-01-20' })
  assert.deepEqual(periodFrom(catalog, '2027-01-20', 7), { from: '2027-01-20', to: '2027-02-03' })
  assert.equal(periodFrom(catalog, '2027-03-03'), null)
  assert.equal(firstPeriod({ ...catalog, starts: [] }), null)
  assert.deepEqual([weeksText({ from: '2027-01-06', to: '2027-01-13' }), weeksText({ from: '2027-01-06', to: '2027-01-20' })], ['1 Woche', '2 Wochen'])
})

test('Auswahl: Anzahl je Material und Größe', () => {
  let cart = setCount({}, rowKey('v', null), 2)
  cart = setCount(cart, rowKey('g', 'g-L'), 1)
  assert.equal(cartCount(cart), 3)
  const rows = chosenRows(materials, cart)
  assert.deepEqual(rows.map(rowName), ['Kindergurt, Größe L', 'LVS-Gerät'])
  assert.deepEqual(itemsOf(rows), [{ material_id: 'g', size_id: 'g-L', count: 1 }, { material_id: 'v', size_id: null, count: 2 }])
  assert.deepEqual(setCount(cart, rowKey('v', null), 0), { 'g|g-L': 1 })
  // Was es nicht mehr gibt, wird nicht mitgeschickt
  assert.deepEqual(chosenRows([materials[1]], cart).map((r) => r.key), ['v|'])
})

test('Suche über Name und Kategorie, Kategorie als Filter', () => {
  const ids = (search: string, categories: string[] = []) => filterMaterials(materials, search, categories).map((m) => m.id)
  assert.deepEqual(ids(' klettergurt KINDER'), ['g'])
  assert.deepEqual(ids('helm'), [])
  assert.deepEqual(ids('', ['Lawine']), ['v'])
})

test('Angaben: Meldung am Feld, dieselben Regeln wie die Datenbank', () => {
  const good = { name: 'Paula Probe', email: 'paula@example.test', memberNumber: '318/00/000001', terms: true }
  assert.deepEqual(checkDetails(good), {})
  assert.deepEqual(Object.keys(checkDetails({ name: ' ', email: 'paula@example', memberNumber: '--/', terms: false })), ['name', 'email', 'memberNumber', 'terms'])
  assert.deepEqual(Object.keys(checkDetails({ ...good, memberNumber: 'A123' })), ['memberNumber'])
  assert.deepEqual(Object.keys(fieldErrorOf('MA_EMAIL_INVALID') ?? {}), ['email'])
  assert.equal(fieldErrorOf('MA_PUBLIC_TAKEN'), null)
})

test('Meldungen nach spec.md D4.4', () => {
  const text = (code: string, detail: { material?: string } | null = null) => publicMessage({ code, detail }, catalog)
  assert.equal(text('MA_PUBLIC_TAKEN', { material: 'LVS-Gerät' }), 'LVS-Gerät ist in diesem Zeitraum nicht mehr frei.')
  assert.match(text('MA_PUBLIC_OFF'), /buero@example\.test/)
  assert.equal(text('MA_PUBLIC_DATE'), daysRule(catalog))
  assert.match(daysRule(catalog), /frühestens in 3 Tagen, höchstens 6 Monate im Voraus und höchstens 2 Wochen lang\.$/)
  assert.match(daysRule({ lead_days: 0, max_weeks: 1 }), /ab heute, .* höchstens 1 Woche lang\.$/)
  assert.match(text('IRGENDWAS'), /nicht geklappt/)
})

test('Link aus der E-Mail', () => {
  assert.equal(tokenFromHash('#bestaetigen=abc'), 'abc')
  assert.equal(tokenFromHash('#bestaetigen='), '')
  assert.equal(tokenFromHash(''), null)
  assert.equal(tokenFromHash('#anderes'), null)
})
