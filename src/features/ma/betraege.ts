// Vorschau der Kosten beim Anlegen, Ändern und Verschieben (spec.md MA C5.1, C6.2, C6.6). Die Beträge selbst kommen aus
// der Datenbank, hier werden sie nur zusammengezählt und verglichen. Ohne Datenbank, damit die Tests mit tsx laufen.
import type { Quote } from '@/features/ma/kosten'
import { addDays, diffDays, nextWednesday, type Period } from '@/features/ma/zeitraum'
import { formatEuro } from '@/lib/format'

const cents = (value: number) => Math.round(value * 100)

/** Differenz ohne Rundungsfehler. */
export const minus = (a: number, b: number): number => (cents(a) - cents(b)) / 100

/** `fee` null = bei mindestens einem Stück fehlt die Ausleihgebühr. */
export type QuoteSum = { fee: number | null; deposit: number }

export function sumQuote(rows: Quote[]): QuoteSum {
  return {
    fee: rows.some((r) => r.fee_missing || r.fee === null) ? null : rows.reduce((n, r) => n + cents(r.fee!), 0) / 100,
    deposit: rows.reduce((n, r) => n + cents(r.deposit), 0) / 100,
  }
}

/**
 * Mehrkosten gegenüber dem bisher fälligen Betrag, negativ = weniger; null, wenn eine Ausleihgebühr fehlt. Ein Betrag
 * von Hand gilt weiter, solange der berechnete Betrag gleich bleibt (A51).
 */
export function extraFee(before: { fee_calc: number | null; fee_due: number | null }, nextCalc: number | null): number | null {
  if (nextCalc === null || before.fee_due === null) return null
  return nextCalc === before.fee_calc ? 0 : minus(nextCalc, before.fee_due)
}

export function extraFeeText(extra: number): string {
  if (extra === 0) return 'keine weiteren Kosten'
  return extra > 0 ? `zusätzlich ${formatEuro(extra)}` : `${formatEuro(-extra)} weniger`
}

/** Vorschlag beim Verschieben: nächster Mittwoch und dieselbe Dauer (US-MA-36 AK2). */
export function movedPeriod(today: string, old: Period): Period {
  const from = nextWednesday(today)
  return { from, to: addDays(from, diffDays(old.from, old.to)) }
}
