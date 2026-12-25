// Summen der Auswertung (spec.md MA B6.6, C6.9, US-MA-21, -32; plan.md P26): je Stück, Material und Kategorie im Browser gerechnet.
// Ohne Zugriff auf die Datenbank, damit die Tests unter scripts/ma mit tsx laufen.
import { pieceLabel } from '@/features/ma/labels'

export type StatPiece = {
  id: string
  material_id: string
  material_name: string
  category_id: string
  category_name: string
  number: string
  size_name: string | null
  condition: string
  purchase_price: number | null
}
export type PieceStat = { piece_id: string; loan_count: number; loan_days: number }
/** Einnahmen im Zeitraum und seit der Anschaffung (A45, A53). */
export type IncomeStat = PieceStat & { income: number; income_total: number }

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
  income: number
  /** Alle Einnahmen minus Anschaffungspreis, nur aus Stücken mit Preis; hat keines einen Preis, null. */
  surplus: number | null
  /** Stücke ohne Preis, auch ausgesonderte: weder ihre Einnahmen noch ihr Preis stecken im Überschuss. */
  surplusMissing: number
}
export type ReportMaterial = ReportRow & { pieces: ReportRow[] }
export type ReportCategory = ReportRow & { materials: ReportMaterial[] }
export type SortKey = 'name' | 'stock' | 'loans' | 'days' | 'perPiece' | 'price' | 'income' | 'surplus'

const cents = (value: number | null | undefined): number => Math.round(Number(value ?? 0) * 100)

/**
 * Bestand und Preise nur für nicht ausgesonderte Stücke; Ausleihen und Einnahmen zählen auch für inzwischen ausgesonderte
 * (R25). Deshalb zählt im Überschuss auch deren Preis, sonst sähe er zu hoch aus.
 */
function sum(id: string, name: string, pieces: StatPiece[], stats: ReadonlyMap<string, IncomeStat>): ReportRow {
  const stock = pieces.filter((p) => p.condition !== 'retired')
  const loans = pieces.reduce((n, p) => n + (stats.get(p.id)?.loan_count ?? 0), 0)
  const priced = pieces.filter((p) => p.purchase_price !== null)
  const surplus = priced.reduce((n, p) => n + cents(stats.get(p.id)?.income_total) - cents(p.purchase_price), 0)
  return {
    id,
    name,
    stock: stock.length,
    loans,
    days: pieces.reduce((n, p) => n + (stats.get(p.id)?.loan_days ?? 0), 0),
    perPiece: stock.length > 0 ? loans / stock.length : null,
    price: stock.reduce((n, p) => n + cents(p.purchase_price), 0) / 100,
    priceMissing: stock.filter((p) => p.purchase_price === null).length,
    income: pieces.reduce((n, p) => n + cents(stats.get(p.id)?.income), 0) / 100,
    surplus: priced.length > 0 ? surplus / 100 : null,
    surplusMissing: pieces.length - priced.length,
  }
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r])
  return map
}

export function buildReport(pieces: StatPiece[], stats: IncomeStat[]): ReportCategory[] {
  const byPiece = new Map(stats.map((s) => [s.piece_id, s]))
  return [...groupBy(pieces, (p) => p.category_id)].map(([id, inCategory]) => ({
    ...sum(id, inCategory[0].category_name, inCategory, byPiece),
    materials: [...groupBy(inCategory, (p) => p.material_id)].map(([mid, own]) => ({
      ...sum(mid, own[0].material_name, own, byPiece),
      pieces: own.map((p) => sum(p.id, p.condition === 'retired' ? `${pieceLabel(p)}, ausgesondert` : pieceLabel(p), [p], byPiece)),
    })),
  }))
}

export function sortRows<T extends ReportRow>(rows: T[], key: SortKey, descending: boolean): T[] {
  const sign = descending ? -1 : 1
  return [...rows].sort((a, b) => {
    const byKey = key === 'name' ? a.name.localeCompare(b.name, 'de') : (a[key] ?? -Infinity) - (b[key] ?? -Infinity)
    return byKey * sign || a.name.localeCompare(b.name, 'de')
  })
}
