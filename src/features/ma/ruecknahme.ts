// Rücknahme einer Ausleihe (spec.md MA C5.3, C6.5): Prüfung je Stück und Vorschau der Überziehungsgebühr. Verbindlich
// rechnet die Datenbank beim Speichern. Ohne Datenbank, damit die Tests mit tsx laufen.
import type { Condition } from '@/features/ma/labels'
import { diffDays } from '@/features/ma/zeitraum'
import { formatEuro } from '@/lib/format'

export type PieceResult = 'unchanged' | 'lost' | Condition
export type PieceCheck = { result: PieceResult; note: string }

/** Einträge für ma_return_loan; „verloren“ ist ausgesondert mit fester Bemerkung (A41). */
export function returnEntries(checks: ReadonlyMap<string, PieceCheck>): { piece_id: string; condition: Condition | null; note: string | null }[] {
  return [...checks].map(([piece_id, { result, note }]) => {
    if (result === 'unchanged') return { piece_id, condition: null, note: null }
    if (result === 'lost') return { piece_id, condition: 'retired', note: 'verloren' }
    return { piece_id, condition: result, note: note.trim() || null }
  })
}

/** Fehlt bei einem defekten Stück die Bemerkung (R12)? */
export const noteMissing = (check: PieceCheck): boolean => check.result === 'defective' && !check.note.trim()

/** Tage nach dem vereinbarten Rückgabedatum (R38). */
export const lateDays = (endsOn: string, returnedOn: string): number => Math.max(0, diffDays(endsOn, returnedOn))

export const lateFee = (days: number, pieces: number, rate: number): number => (days * pieces * Math.round(rate * 100)) / 100

/** „3 Tage × 3 Stücke × 5,00 €“ */
export function lateFeeText(days: number, pieces: number, rate: number): string {
  return `${days} ${days === 1 ? 'Tag' : 'Tage'} × ${pieces} ${pieces === 1 ? 'Stück' : 'Stücke'} × ${formatEuro(rate)}`
}
