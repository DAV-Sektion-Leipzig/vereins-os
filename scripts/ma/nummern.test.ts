// Tests der Nummern der Stücke (Product Owner 23.12.2026): Eingabe, Einfügen, Doppelte, Sortierung.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareNumbers, enteredNumbers, findDuplicate, splitPasted } from '../../src/features/ma/nummern.ts'

test('enteredNumbers: getrimmt, leere Felder fallen weg', () => {
  assert.deepEqual(enteredNumbers([{ key: 'a', value: ' KG-01 ' }, { key: 'b', value: '  ' }, { key: 'c', value: 'KG-02' }]), ['KG-01', 'KG-02'])
})

test('splitPasted: Zeilen, Tabulator, Komma, Semikolon', () => {
  assert.deepEqual(splitPasted('KG-01\nKG-02\r\nKG-03'), ['KG-01', 'KG-02', 'KG-03'])
  assert.deepEqual(splitPasted('KG-01, KG-02;KG-03\tKG-04'), ['KG-01', 'KG-02', 'KG-03', 'KG-04'])
  assert.deepEqual(splitPasted('KG 01'), ['KG 01'])
})

test('findDuplicate: in der Eingabe und bei vorhandenen Stücken, Groß-/Kleinschreibung egal', () => {
  assert.deepEqual(findDuplicate(['KG-01', 'kg-01']), { number: 'kg-01', inInput: true })
  assert.deepEqual(findDuplicate(['KG-03'], ['kg-03', 'KG-04']), { number: 'kg-03', inInput: false })
  assert.equal(findDuplicate(['KG-05', 'KG-06'], ['KG-01']), null)
})

test('compareNumbers: natürlich sortiert', () => {
  assert.deepEqual(['KG-10', 'KG-2', 'kg-1', '3', '10', '2'].sort(compareNumbers), ['2', '3', '10', 'kg-1', 'KG-2', 'KG-10'])
})

test('compareNumbers: Zahlen (alte Spalte) stürzen nicht ab', () => {
  assert.deepEqual([10, 2, 1].sort(compareNumbers), [1, 2, 10])
})
