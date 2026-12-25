// Seitenweises Laden: Die API kürzt je Aufruf auf 1.000 Zeilen, ohne einen Fehler zu melden.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadAllRows, PAGE_ROWS } from '../../src/lib/pages.ts'

const source = (count: number) => Array.from({ length: count }, (_, i) => i)
const api = (rows: number[]) => (from: number, to: number) => Promise.resolve({ data: rows.slice(from, to + 1), error: null })

test('lädt alle Zeilen, auch an der Seitengrenze', async () => {
  for (const count of [0, 1, PAGE_ROWS, PAGE_ROWS + 1, 3000]) {
    assert.deepEqual(await loadAllRows<number>(api(source(count))), source(count))
  }
})

test('Fehler auf einer späteren Seite → null, kein Teilergebnis', async () => {
  const rows = source(1500)
  const result = await loadAllRows<number>((from, to) =>
    from === 0 ? api(rows)(from, to) : Promise.resolve({ data: null, error: { message: 'x' } }),
  )
  assert.equal(result, null)
})
