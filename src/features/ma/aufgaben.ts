// Fälliges, nicht erledigte Ausleihen und Rechenweg der Rückzahlung (spec.md MA C4, C5.2, C6.1, C6.7; US-MA-29, -30).
// Ohne Zugriff auf die Datenbank, damit die Tests unter scripts/ma mit tsx laufen.
import type { Loan } from '@/features/ma/ausleihen'
import { diffDays } from '@/features/ma/zeitraum'
import { formatEuro } from '@/lib/format'

type TaskLoan = Pick<Loan, 'status' | 'starts_on' | 'ends_on'>
type AmountLoan = TaskLoan & { finance: Pick<Loan['finance'], 'is_settled'> }

const TASKS: { key: string; title: string; due: (l: TaskLoan, today: string) => boolean }[] = [
  { key: 'overdue', title: 'Überfällig', due: (l, today) => l.status === 'issued' && l.ends_on < today },
  { key: 'due-today', title: 'Heute zurück', due: (l, today) => l.status === 'issued' && l.ends_on === today },
  { key: 'issue-today', title: 'Heute auszugeben', due: (l, today) => l.status === 'reserved' && l.starts_on === today },
  { key: 'not-collected', title: 'Nicht abgeholt', due: (l, today) => l.status === 'reserved' && l.starts_on < today },
]

export type TaskGroup<T> = { key: string; title: string; loans: T[] }

/** Abschnitte über der Liste; leere entfallen (US-MA-29 AK1). */
export function taskGroups<T extends TaskLoan>(loans: T[], today: string): TaskGroup<T>[] {
  return TASKS.map(({ key, title, due }) => ({ key, title, loans: loans.filter((l) => due(l, today)) })).filter((g) => g.loans.length > 0)
}

/** „3 Tage überfällig“ */
export function overdueText(endsOn: string, today: string): string {
  const days = diffDays(endsOn, today)
  return `${days} ${days === 1 ? 'Tag' : 'Tage'} überfällig`
}

/** Gehört in die Liste „laufend, künftig und offen“: nicht erledigt oder eine künftige Absage. */
export const isCurrent = (l: AmountLoan, today: string): boolean =>
  l.status === 'requested' || l.status === 'reserved' || l.status === 'issued' || !l.finance.is_settled || (l.status === 'cancelled' && l.ends_on >= today)

/** Suche der Liste: Name, Mitgliedsnummer oder Verwendungszweck (US-MA-41, D7.2). */
export function matchesSearch(l: Pick<Loan, 'label' | 'member_number' | 'reference'>, search: string): boolean {
  const needle = search.trim().toLocaleLowerCase('de-DE')
  return [l.label, l.member_number, l.reference].some((t) => t?.toLocaleLowerCase('de-DE').includes(needle))
}

/** Was an einer Ausleihe noch zu zahlen oder zurückzuzahlen ist, als kurze Texte; ohne offene Beträge leer. */
export function amountTexts({ status, finance: f }: {
  status: Loan['status']
  finance: Pick<Loan['finance'], 'fee_missing' | 'open_amount' | 'open_deposit' | 'refund_ready' | 'refund_amount'>
}): string[] {
  return [
    f.fee_missing && status === 'reserved' && 'Ausleihgebühr fehlt',
    f.open_amount > 0 && `Gebühr ${formatEuro(f.open_amount)} offen`,
    f.open_deposit > 0 && `Kaution ${formatEuro(f.open_deposit)} offen`,
    f.refund_ready && `${formatEuro(f.refund_amount)} zurückzuzahlen`,
  ].filter((t) => t !== false)
}

export type RefundStep = { label: string; amount: number; minus: boolean }

/** Rechenweg der Rückzahlung aus den festgehaltenen Beträgen; die Summe selbst kommt aus der Datenbank. */
export function refundSteps(
  l: Pick<Loan, 'status' | 'fee_paid' | 'deposit_paid' | 'fee' | 'late_fee' | 'retained' | 'retained_reason'>,
): RefundStep[] {
  const received = [
    { label: 'Ausleihgebühr eingegangen', amount: l.fee_paid, minus: false },
    { label: 'Kaution eingegangen', amount: l.deposit_paid, minus: false },
  ]
  // Bei einer Absage wird alles zurückgezahlt (A49)
  const due =
    l.status === 'cancelled'
      ? []
      : [
          { label: 'Ausleihgebühr', amount: l.fee ?? 0, minus: true },
          { label: 'Überziehungsgebühr', amount: l.late_fee ?? 0, minus: true },
          { label: l.retained_reason ? `einbehalten: ${l.retained_reason}` : 'einbehalten', amount: l.retained, minus: true },
        ]
  return [...received, ...due].filter((s) => s.amount > 0)
}
