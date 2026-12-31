// Tests der Such- und Filterlogik der Materialausleihe (tasks.md T020, T034, T045).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  EMPTY_FILTER,
  filterMaterials,
  normalizeNumber,
  overviewSearch,
  parseOverviewFilter,
  photoFileOk,
  targetSize,
  type FilterableMaterial,
} from '../../src/features/ma/filter.ts'

const base = { pieces_available: 1, pieces_due_soon: 0, pieces_overdue: 0, pieces_not_inspected: 0, all_retired: false, is_public: false }
const materials: FilterableMaterial[] = [
  { ...base, id: '1', name: 'Kindergurt', category_id: 'g', category_name: 'Klettergurt', description: 'Hüftgurt für Kinder' },
  { ...base, id: '2', name: 'Erwachsenengurt', category_id: 'g', category_name: 'Klettergurt', description: null, pieces_overdue: 1 },
  { ...base, id: '3', name: 'Helm Test', category_id: 'h', category_name: 'Helm', description: null, pieces_available: 0, is_public: true },
  { ...base, id: '4', name: 'Lawinenschaufel', category_id: 's', category_name: 'Lawinenschaufel', description: null, all_retired: true },
  { ...base, id: '5', name: 'Steigeisen', category_id: 'e', category_name: 'Steigeisen', description: 'Größe ÜBER 42', pieces_not_inspected: 2 },
]
const ids = (f = EMPTY_FILTER) => filterMaterials(materials, f).map((m) => m.id)

test('ohne Filter: sortiert nach Kategorie und Name, ausgesondertes Material ausgeblendet', () => {
  assert.deepEqual(ids(), ['3', '2', '1', '5'])
})

test('Suche ohne Groß-/Kleinschreibung in Name, Kategorie und Beschreibung', () => {
  assert.deepEqual(ids({ ...EMPTY_FILTER, q: 'GURT' }), ['2', '1'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, q: 'hüftgurt' }), ['1'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, q: 'über' }), ['5'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, q: 'kinder gurt' }), ['1'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, q: 'zelt' }), [])
})

test('Filter Kategorie, nur verfügbare, Prüfung fällig, ausgesondert', () => {
  assert.deepEqual(ids({ ...EMPTY_FILTER, categories: ['g', 'h'] }), ['3', '2', '1'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, onlyAvailable: true }), ['2', '1', '5'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, inspectionDue: true }), ['2', '5'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, onlyPublic: true }), ['3'])
  assert.deepEqual(ids({ ...EMPTY_FILTER, showRetired: true }), ['3', '2', '1', '4', '5'])
})

test('Filter in der Adresse hin und zurück', () => {
  const f = { q: 'gurt', categories: ['a', 'b'], onlyAvailable: true, inspectionDue: true, showRetired: true, onlyPublic: true }
  const search = overviewSearch(f)
  assert.equal(search, '?q=gurt&kategorie=a%2Cb&verfuegbar=1&pruefung=1&ausgesondert=1&homepage=1')
  assert.deepEqual(parseOverviewFilter(new URLSearchParams(search)), f)
  assert.equal(overviewSearch(EMPTY_FILTER), '')
})

test('Foto: Zielgröße höchstens 1600 px, Seitenverhältnis bleibt', () => {
  assert.deepEqual(targetSize(4000, 3000), { width: 1600, height: 1200 })
  assert.deepEqual(targetSize(3000, 4000), { width: 1200, height: 1600 })
  assert.deepEqual(targetSize(800, 600), { width: 800, height: 600 })
})

test('Foto: Typ und Größe bis 10 MB', () => {
  assert.equal(photoFileOk('image/jpeg', 10 * 1024 * 1024), true)
  assert.equal(photoFileOk('image/png', 10 * 1024 * 1024 + 1), false)
  assert.equal(photoFileOk('image/gif', 1000), false)
})

test('Zahl eines Zusatzfelds mit Komma oder Punkt', () => {
  assert.equal(normalizeNumber('12,5'), '12.5')
  assert.equal(normalizeNumber(' 350 '), '350')
  assert.equal(normalizeNumber(''), '')
  assert.equal(normalizeNumber('1.234,5'), null)
  assert.equal(normalizeNumber('abc'), null)
})
