// Tests der Auswertung der Materialausleihe (tasks.md T124; US-MA-21, -32).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReport, sortRows, type IncomeStat, type StatPiece } from '../../src/features/ma/auswertung.ts'

const piece = (id: string, m: string, condition: string, purchase_price: number | null): StatPiece => ({
  id, material_id: `m-${m}`, material_name: m, category_id: `c-${m}`, category_name: m, number: id, size_name: null, condition, purchase_price,
})
const stat = (piece_id: string, loan_count: number, loan_days: number, income = 0, income_total = income): IncomeStat => ({
  piece_id, loan_count, loan_days, income, income_total,
})

test('Summen, fehlende Preise, ausgesonderte Stücke, Sortierung', () => {
  const report = buildReport(
    [piece('1', 'Helm', 'good', 40.1), piece('2', 'Helm', 'new', null), piece('3', 'Helm', 'retired', 99), piece('4', 'Gurt', 'new', 20.2)],
    [stat('1', 9, 27), stat('3', 1, 3)],
  )
  const helm = report.find((r) => r.name === 'Helm')!
  assert.deepEqual([helm.stock, helm.loans, helm.days, helm.perPiece, helm.price, helm.priceMissing], [2, 10, 30, 5, 40.1, 1])
  assert.deepEqual(sortRows(report, 'loans', true).map((r) => r.name), ['Helm', 'Gurt'])
  assert.deepEqual(sortRows(report, 'name', false).map((r) => r.name), ['Gurt', 'Helm'])
})

test('US-MA-32 AK1: 5-mal für 10 € bei 40 € Anschaffung; Überschuss zählt alle Einnahmen, nicht nur den Zeitraum', () => {
  const all = buildReport([piece('HE-01', 'Helm', 'good', 40)], [stat('HE-01', 5, 40, 50, 50)])[0].materials[0].pieces[0]
  assert.deepEqual([all.name, all.income, all.surplus], ['Nr. HE-01', 50, 10])
  const oneYear = buildReport([piece('HE-01', 'Helm', 'good', 40)], [stat('HE-01', 1, 8, 10, 50)])[0]
  assert.deepEqual([oneYear.income, oneYear.surplus], [10, 10])
})

test('Überschuss ohne Stücke ohne Preis, auch nicht mit deren Einnahmen', () => {
  const helm = buildReport([piece('1', 'Helm', 'good', 40), piece('2', 'Helm', 'good', null)], [stat('1', 1, 8, 10), stat('2', 9, 72, 90)])[0]
  assert.deepEqual([helm.income, helm.surplus, helm.surplusMissing], [100, -30, 1])
  const [first, second] = helm.materials[0].pieces
  assert.deepEqual([first.surplus, second.surplus], [-30, null])
})

test('Überschuss ohne jeden Preis: null statt 0', () => {
  const helm = buildReport([piece('1', 'Helm', 'good', null)], [stat('1', 1, 8, 10)])[0]
  assert.deepEqual([helm.income, helm.surplus, helm.surplusMissing], [10, null, 1])
})

test('ausgesonderte Stücke: Einnahmen und Preis zählen im Überschuss, der Preis nicht im Bestand', () => {
  const helm = buildReport([piece('1', 'Helm', 'good', 40), piece('2', 'Helm', 'retired', 60)], [stat('1', 1, 8, 10), stat('2', 5, 40, 0, 50)])[0]
  assert.deepEqual([helm.price, helm.income, helm.surplus], [40, 10, -40])
  assert.equal(helm.materials[0].pieces[1].name, 'Nr. 2, ausgesondert')
})

test('Überschuss sortieren: „Preis fehlt“ liegt unter einem Verlust', () => {
  const report = buildReport([piece('1', 'Axt', 'good', null), piece('2', 'Gurt', 'good', 50), piece('3', 'Helm', 'good', 5)], [stat('3', 1, 8, 10)])
  assert.deepEqual(sortRows(report, 'surplus', true).map((r) => r.name), ['Helm', 'Gurt', 'Axt'])
})

test('Cent-Beträge ohne Rundungsrest', () => {
  const helm = buildReport([piece('1', 'Helm', 'good', 0.1), piece('2', 'Helm', 'good', 0.2)], [stat('1', 1, 1, 0.1, 0.3), stat('2', 1, 1, 0.2, 0.3)])[0]
  assert.deepEqual([helm.income, helm.surplus], [0.3, 0.3])
})
