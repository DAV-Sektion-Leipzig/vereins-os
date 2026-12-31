// Loader der Seiten „Ausleihen“ und „Rückzahlungen“ (spec.md MA C6.1, C6.7).
import type { LoaderFunctionArgs, ShouldRevalidateFunctionArgs } from 'react-router-dom'
import { requireMaEdit } from '@/features/ma/access'
import { isCurrent } from '@/features/ma/aufgaben'
import { completeLoans, LOAN_COLUMNS, loadStock, type Loan, type RawLoan, type StockPiece } from '@/features/ma/ausleihen'
import type { FailReason } from '@/features/ma/hinweise'
import { loadSettings, type Settings } from '@/features/ma/kosten'
import { todayIso } from '@/lib/format'
import { loadAllRows } from '@/lib/pages'
import { supabase } from '@/lib/supabase'

/** Höchstens so viele vergangene Ausleihen lädt die Liste (neueste zuerst). */
export const LIST_LIMIT = 500
/** Unter der Grenze von 1.000 Zeilen, die auch für die Antworten von ma_loan_labels und ma_loan_finance gilt. */
const BATCH = 500

async function completeAll(rows: RawLoan[], stock: StockPiece[]): Promise<Loan[] | null> {
  const batches = Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, i) => rows.slice(i * BATCH, (i + 1) * BATCH))
  const parts = await Promise.all(batches.map((b) => completeLoans(b, stock)))
  return parts.some((p) => p === null) ? null : parts.flatMap((p) => p ?? [])
}

const loadRows = (filter: string) =>
  loadAllRows<RawLoan>((from, to) => supabase.from('ma_loans').select(LOAN_COLUMNS).or(filter).order('starts_on').order('id').range(from, to))

// Ob eine Ausleihe erledigt ist, rechnet nur ma_loan_finance. Vorauswahl: noch nicht zurückgezahlt und nicht unkenntlich;
// unkenntlich werden nur erledigte (C5.5), die Menge bleibt also auf wenige Monate begrenzt.
const PENDING = 'refunded_on.is.null,anonymized_at.is.null'
const UNSETTLED = `and(${PENDING},or(fee.gt.0,late_fee.gt.0,fee_paid.gt.0,deposit_paid.gt.0))`
const REFUND_CANDIDATES = `and(status.in.(returned,cancelled),${PENDING},or(fee_paid.gt.0,deposit_paid.gt.0))`

export type FailedLoan = { loan_id: string; reason: FailReason; piece_ids: string[] }

export type LoanListData = {
  /** Laufende, künftige und nicht erledigte Ausleihen. */
  current: Loan[]
  /** Vergangene, nur wenn gewählt. */
  past: Loan[] | null
  failing: FailedLoan[]
  /** Nur mit MA verwalten. */
  settings: Settings | null
  today: string
  failed: boolean
}

export async function loadLoans({ request }: LoaderFunctionArgs): Promise<LoanListData> {
  const { canManage } = await requireMaEdit()
  const today = todayIso()
  const wantsPast = new URL(request.url).searchParams.get('zeit') === 'vergangen'
  const [stock, currentRows, pastRows, failing, settings] = await Promise.all([
    loadStock(),
    loadRows(`status.in.(requested,reserved,issued),and(status.eq.cancelled,ends_on.gte.${today}),${UNSETTLED}`),
    wantsPast
      ? supabase
          .from('ma_loans')
          .select(LOAN_COLUMNS)
          .or(`status.eq.returned,and(status.eq.cancelled,ends_on.lt.${today})`)
          .order('starts_on', { ascending: false })
          .order('id')
          .limit(LIST_LIMIT)
      : null,
    loadAllRows<FailedLoan>((from, to) => supabase.rpc('ma_failed_loans', {}).order('loan_id').order('reason').range(from, to)),
    canManage ? loadSettings() : null,
  ])
  const ok = stock && currentRows && failing && !pastRows?.error && (settings || !canManage)
  const [current, past] = ok
    ? await Promise.all([completeAll(currentRows, stock), pastRows ? completeAll(pastRows.data as unknown as RawLoan[], stock) : null])
    : [null, null]
  if (!failing || !current || (wantsPast && !past)) return { current: [], past: null, failing: [], settings: null, today, failed: true }
  return { current: current.filter((l) => isCurrent(l, today)), past, failing, settings, today, failed: false }
}

/** Suche und Schalter der Liste wirken im Browser; neu laden nur beim Wechsel von „zeit“. */
export function listShouldRevalidate({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  if (currentUrl.pathname !== nextUrl.pathname || currentUrl.search === nextUrl.search) return defaultShouldRevalidate
  return currentUrl.searchParams.get('zeit') !== nextUrl.searchParams.get('zeit')
}

/** Seit wann die Rückzahlung fällig ist: Freigabe der Kaution, Absage oder Rücknahme (C5.2). */
export const refundSince = (l: Loan): string => l.released_at ?? l.cancelled_at ?? l.returned_on ?? l.ends_on

export type RefundData = { loans: Loan[]; failed: boolean }

export async function loadRefunds(): Promise<RefundData> {
  await requireMaEdit()
  const [stock, rows] = await Promise.all([loadStock(), loadRows(REFUND_CANDIDATES)])
  const loans = stock && rows ? await completeAll(rows, stock) : null
  if (!loans) return { loans: [], failed: true }
  return { loans: loans.filter((l) => l.finance.refund_ready).sort((a, b) => refundSince(a).localeCompare(refundSince(b))), failed: false }
}
