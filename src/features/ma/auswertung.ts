// Summen der Auswertung (spec.md MA B6.6, US-MA-21; plan.md P26): je Material und Kategorie im Browser gerechnet.
// Ohne Abhängigkeiten, damit die Tests unter scripts/ma mit tsx laufen.

export type StatPiece = {
  id: string
  material_id: string
  material_name: string
  category_id: string
  category_name: string
  condition: string
  purchase_price: number | null
}
export type PieceStat = { piece_id: string; loan_count: number; loan_days: number }

export type ReportRow = {
  id: string
  name: string
  stock: number
  loans: number
  days: number
  /** Ausleihen je Stück im Bestand; ohne Bestand null. */
  perPiece: number | null
  price: number
  priceMissing: number
}
export type ReportCategory = ReportRow & { materials: ReportRow[] }
export type SortKey = 'name' | 'stock' | 'loans' | 'days' | 'perPiece' | 'price'

/** Bestand und Preise nur für nicht ausgesonderte Stücke; Ausleihen zählen auch für inzwischen ausgesonderte (R25). */
function sum(id: string, name: string, pieces: StatPiece[], stats: ReadonlyMap<string, PieceStat>): ReportRow {
  const stock = pieces.filter((p) => p.condition !== 'retired')
  const loans = pieces.reduce((n, p) => n + (stats.get(p.id)?.loan_count ?? 0), 0)
  const cents = stock.reduce((n, p) => n + Math.round(Number(p.purchase_price ?? 0) * 100), 0)
  return {
    id,
    name,
    stock: stock.length,
    loans,
    days: pieces.reduce((n, p) => n + (stats.get(p.id)?.loan_days ?? 0), 0),
    perPiece: stock.length > 0 ? loans / stock.length : null,
    price: cents / 100,
    priceMissing: stock.filter((p) => p.purchase_price === null).length,
  }
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r])
  return map
}

export function buildReport(pieces: StatPiece[], stats: PieceStat[]): ReportCategory[] {
  const byPiece = new Map(stats.map((s) => [s.piece_id, s]))
  return [...groupBy(pieces, (p) => p.category_id)].map(([id, inCategory]) => ({
    ...sum(id, inCategory[0].category_name, inCategory, byPiece),
    materials: [...groupBy(inCategory, (p) => p.material_id)].map(([mid, own]) => sum(mid, own[0].material_name, own, byPiece)),
  }))
}

export function sortRows<T extends ReportRow>(rows: T[], key: SortKey, descending: boolean): T[] {
  const sign = descending ? -1 : 1
  return [...rows].sort((a, b) => {
    const byKey = key === 'name' ? a.name.localeCompare(b.name, 'de') : (a[key] ?? -1) - (b[key] ?? -1)
    return byKey * sign || a.name.localeCompare(b.name, 'de')
  })
}
