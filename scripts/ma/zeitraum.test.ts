// Tests der Zeiträume, freien Stücke und Auswertung der Materialausleihe (tasks.md T114, T124).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReport, sortRows, type StatPiece } from '../../src/features/ma/auswertung.ts'
import {
  addDays,
  barOf,
  chunks,
  dayCount,
  daysOf,
  freeGroups,
  newLoanHref,
  nextWednesday,
  overlaps,
  parseIso,
  monthsOf,
  parsePlan,
  periodOf,
  planSearch,
  stepDate,
  takenBy,
  type Occupancy,
} from '../../src/features/ma/zeitraum.ts'

const occ = (loan: string, piece: string, starts_on: string, ends_on: string): Occupancy => ({
  loan_id: loan, piece_id: piece, starts_on, ends_on, borrower_label: null, piece_fails: false,
})
const p = (from: string, to: string) => ({ from, to })

test('fortlaufend ab 3 Tagen vor dem Datum, über Monats- und Jahreswechsel', () => {
  assert.deepEqual(periodOf('woche', '2027-01-13'), p('2027-01-10', '2027-01-16'))
  assert.deepEqual(periodOf('4-wochen', '2026-12-24'), p('2026-12-21', '2027-01-17'))
  assert.deepEqual(periodOf('8-wochen', '2026-12-24'), p('2026-12-21', '2027-02-14'))
  assert.equal(daysOf(periodOf('4-wochen', '2028-02-27')).length, 28)
  assert.equal(daysOf(periodOf('8-wochen', '2027-03-28')).length, 56)
  assert.deepEqual(monthsOf(p('2026-12-21', '2027-01-17')), [
    { month: '2026-12', from: '2026-12-21', to: '2026-12-31' },
    { month: '2027-01', from: '2027-01-01', to: '2027-01-17' },
  ])
})

test('vor und zurück', () => {
  assert.equal(stepDate('2027-01-13', -1), '2027-01-06')
  assert.equal(stepDate('2027-01-31', 1), '2027-02-07')
  assert.equal(stepDate('2026-12-28', 1), '2027-01-04')
})

test('nächster Mittwoch liegt immer nach heute', () => {
  assert.equal(nextWednesday('2027-01-12'), '2027-01-13')
  assert.equal(nextWednesday('2027-01-13'), '2027-01-20')
  assert.equal(nextWednesday('2027-01-14'), '2027-01-20')
  assert.equal(nextWednesday('2027-01-17'), '2027-01-20')
})

test('Überschneidung wie in der Datenbank', () => {
  const a = p('2027-01-13', '2027-01-20')
  assert.equal(overlaps(a, p('2027-01-18', '2027-01-25')), true)
  assert.equal(overlaps(a, p('2027-01-20', '2027-01-27')), false)
  assert.equal(overlaps(a, p('2027-01-06', '2027-01-13')), false)
  assert.equal(overlaps(a, p('2027-01-13', '2027-01-13')), true)
  assert.equal(overlaps(a, p('2027-01-20', '2027-01-20')), false)
  assert.equal(overlaps(p('2027-01-20', '2027-01-20'), p('2027-01-20', '2027-01-27')), true)
})

const stock = [
  { id: 'a', number: '1', condition: 'good', size_name: null },
  { id: 'b', number: '2', condition: 'new', size_name: null },
  { id: 'c', number: '3', condition: 'new', size_name: null },
  { id: 'd', number: '4', condition: 'used', size_name: null },
]

test('US-MA-15: frei 3 von 4, Rückgabetag frei, defekt nie frei, je Größe', () => {
  const o = [occ('L', 'c', '2027-01-13', '2027-01-20')]
  assert.deepEqual(freeGroups(stock, takenBy(o, p('2027-01-15', '2027-01-17'))), [{ size: null, free: ['1', '2', '4'], total: 4 }])
  assert.equal(freeGroups(stock, takenBy(o, p('2027-01-20', '2027-01-27')))[0].free.length, 4)
  const s = [
    { id: 'a', number: '1', condition: 'good', size_name: 'S' },
    { id: 'b', number: '2', condition: 'defective', size_name: 'S' },
    { id: 'c', number: '3', condition: 'new', size_name: 'S' },
    { id: 'd', number: '4', condition: 'retired', size_name: 'S' },
    { id: 'e', number: '5', condition: 'new', size_name: 'M' },
  ]
  assert.deepEqual(freeGroups(s, new Map()), [
    { size: 'S', free: ['1', '3'], total: 3 },
    { size: 'M', free: ['5'], total: 1 },
  ])
})

test('eigene Ausleihe zählt beim Ändern nicht als belegt', () => {
  const o = [occ('L', 'c', '2027-01-13', '2027-01-20'), occ('M', 'c', '2027-01-22', '2027-01-29')]
  assert.equal(takenBy(o, p('2027-01-13', '2027-01-20'), 'L').size, 0)
  assert.equal(takenBy(o, p('2027-01-13', '2027-01-27'), 'L').get('c')?.starts_on, '2027-01-22')
})

test('Balken: ganze Tage, geteilter Tag je zur Hälfte, abgeschnitten am Rand', () => {
  const week = p('2027-01-11', '2027-01-17')
  const a = occ('A', 'c', '2027-01-12', '2027-01-14')
  const b = occ('B', 'c', '2027-01-14', '2027-01-20')
  const share = (n: number) => (n / 7) * 100
  assert.deepEqual(barOf(a, [a], week), { left: share(1), width: share(3), cutStart: false, cutEnd: false })
  assert.deepEqual(barOf(a, [a, b], week), { left: share(1), width: share(2.5), cutStart: false, cutEnd: false })
  assert.deepEqual(barOf(b, [a, b], week), { left: share(3.5), width: share(3.5), cutStart: false, cutEnd: true })
})

test('lange Zeiträume in Abschnitte teilen', () => {
  assert.equal(chunks(p('2027-01-01', '2027-01-08')).length, 1)
  const parts = chunks(p('2027-01-01', '2027-12-31'))
  assert.ok(parts.every((x) => dayCount(x) <= 93))
  assert.equal(parts.reduce((n, x) => n + dayCount(x), 0), 365)
  assert.equal(addDays(parts[0].to, 1), parts[1].from)
})

test('Adresse des Plans: hin und zurück, Vorgaben, ungültige Werte', () => {
  const q = { view: '8-wochen' as const, date: '2027-01-13', categories: ['x', 'y'], materials: ['m'], showRetired: true, check: p('2027-01-15', '2027-01-17') }
  assert.deepEqual(parsePlan(new URLSearchParams(planSearch(q)), '2026-12-23', false), q)
  const empty = parsePlan(new URLSearchParams('ansicht=jahr&datum=2027-02-30&von=2027-01-01'), '2026-12-23', true)
  assert.equal(empty.view, 'woche')
  // Standard am großen Bildschirm 4 Wochen; alte Adressen mit „monat“ ebenso
  assert.equal(parsePlan(new URLSearchParams(''), '2026-12-23', false).view, '4-wochen')
  assert.equal(parsePlan(new URLSearchParams('ansicht=monat'), '2026-12-23', false).view, '4-wochen')
  assert.equal(empty.date, '2026-12-23')
  assert.equal(empty.check, null)
  assert.equal(parseIso('13.01.2027'), null)
  assert.equal(newLoanHref(p('2027-01-13', '2027-01-20'), ['a', 'b']), '/materialausleihe/ausleihen/neu?von=2027-01-13&bis=2027-01-20&stueck=a%2Cb')
})

test('Auswertung: Summen, fehlende Preise, ausgesonderte Stücke, Sortierung', () => {
  const piece = (id: string, m: string, c: string, condition: string, purchase_price: number | null): StatPiece => ({
    id, material_id: m, material_name: m, category_id: c, category_name: c, condition, purchase_price,
  })
  const report = buildReport(
    [piece('1', 'Helm', 'Helm', 'good', 40.1), piece('2', 'Helm', 'Helm', 'new', null), piece('3', 'Helm', 'Helm', 'retired', 99), piece('4', 'Gurt', 'Gurt', 'new', 20.2)],
    [{ piece_id: '1', loan_count: 9, loan_days: 27 }, { piece_id: '3', loan_count: 1, loan_days: 3 }],
  )
  const helm = report.find((r) => r.id === 'Helm')!
  assert.deepEqual([helm.stock, helm.loans, helm.days, helm.perPiece, helm.price, helm.priceMissing], [2, 10, 30, 5, 40.1, 1])
  assert.deepEqual(sortRows(report, 'loans', true).map((r) => r.id), ['Helm', 'Gurt'])
  assert.deepEqual(sortRows(report, 'name', false).map((r) => r.id), ['Gurt', 'Helm'])
})
