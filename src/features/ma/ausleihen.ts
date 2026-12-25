// Datenzugriff der Ausleihen (contracts/routes.md und database-api.md, Teil B): Loader für Belegungsplan, Liste,
// Ausleihe und Auswertung. Namen liefert die Datenbank nur mit MA ≥ bearbeiten (R29).
import type { LoaderFunctionArgs, ShouldRevalidateFunctionArgs } from 'react-router-dom'
import { redirect } from 'react-router-dom'
import { requireMaEdit } from '@/features/ma/access'
import type { PieceStat, StatPiece } from '@/features/ma/auswertung'
import { MA_MESSAGES } from '@/features/ma/errors'
import { loadFinance, loadSettings, type Finance, type Settings } from '@/features/ma/kosten'
import type { BorrowerKind, Condition, LoanStatus } from '@/features/ma/labels'
import { compareNumbers } from '@/features/ma/nummern'
import { maRpc } from '@/features/ma/rpc'
import { chunks, dayCount, MAX_DAYS, parseIso, parsePlan, periodOf, type Occupancy, type Period } from '@/features/ma/zeitraum'
import { currentYear, todayIso } from '@/lib/format'
import { loadAllRows } from '@/lib/pages'
import { supabase } from '@/lib/supabase'

/** Stück mit Material und Kategorie, sortiert nach Kategorie, Material, Größe, Nummer. */
export type StockPiece = StatPiece & { number: string; size_name: string | null; size_sort: number | null; condition: Condition }

export async function loadStock(): Promise<StockPiece[] | null> {
  const [pieces, materials] = await Promise.all([
    loadAllRows<Omit<StockPiece, 'material_name' | 'category_id' | 'category_name'>>((from, to) =>
      supabase
        .from('ma_pieces_v')
        .select('id, material_id, number, size_name, size_sort, condition, purchase_price')
        .order('id')
        .range(from, to),
    ),
    loadAllRows<{ id: string; name: string; category_id: string; category_name: string }>((from, to) =>
      supabase.from('ma_materials_v').select('id, name, category_id, category_name').order('id').range(from, to),
    ),
  ])
  if (!pieces || !materials) return null
  const byId = new Map(materials.map((m) => [m.id, m]))
  return pieces
    .flatMap((p) => {
      const m = byId.get(p.material_id)
      return m ? [{ ...p, material_name: m.name, category_id: m.category_id, category_name: m.category_name }] : []
    })
    .sort(
      (a, b) =>
        a.category_name.localeCompare(b.category_name, 'de') ||
        a.material_name.localeCompare(b.material_name, 'de') ||
        (a.size_sort ?? 0) - (b.size_sort ?? 0) ||
        compareNumbers(a.number, b.number),
    )
}

/** Belegung eines Zeitraums; längere Zeiträume in Abschnitten (A31). Fehler → null. */
export async function loadOccupancy(period: Period): Promise<Occupancy[] | null> {
  const parts = await Promise.all(
    chunks(period).map((c) =>
      loadAllRows<Occupancy>((from, to) =>
        supabase.rpc('ma_occupancy', { p_from: c.from, p_to: c.to }).order('loan_id').order('piece_id').range(from, to),
      ),
    ),
  )
  const all = new Map<string, Occupancy>()
  for (const part of parts) {
    if (!part) return null
    for (const o of part) all.set(`${o.loan_id}:${o.piece_id}`, o)
  }
  return [...all.values()]
}

// Belegungsplan ----------------------------------------------------------------------------------------------------

const isNarrow = () => window.matchMedia('(max-width: 639px)').matches

/** Meldung zu „Zeitraum prüfen“ oder null, wenn der Zeitraum geprüft werden kann (US-MA-15 AK4, A31). */
export function checkProblem(p: Period): string | null {
  if (p.to < p.from) return MA_MESSAGES.dateOrder
  return dayCount(p) > MAX_DAYS ? MA_MESSAGES.rangeTooLong : null
}

/** `today` und `narrow` legen die Vorgaben der Adresse fest; die Seite nutzt dieselben Werte wie der Loader, sonst zeigte
 *  sie nach dem Drehen des Handys einen Zeitraum, dessen Belegung nicht geladen ist. */
export type PlanData = { stock: StockPiece[]; occupancy: Occupancy[]; checked: Occupancy[] | null; today: string; narrow: boolean; failed: boolean }

export async function loadPlan({ request }: LoaderFunctionArgs): Promise<PlanData> {
  const defaults = { today: todayIso(), narrow: isNarrow() }
  const q = parsePlan(new URL(request.url).searchParams, defaults.today, defaults.narrow)
  const check = q.check && !checkProblem(q.check) ? q.check : null
  const [stock, occupancy, checked] = await Promise.all([loadStock(), loadOccupancy(periodOf(q.view, q.date)), check ? loadOccupancy(check) : []])
  if (!stock || !occupancy || !checked) return { stock: [], occupancy: [], checked: null, ...defaults, failed: true }
  return { stock, occupancy, checked: check ? checked : null, ...defaults, failed: false }
}

/** Filter wirken im Browser: nur bei anderem Zeitraum oder anderer Ansicht neu laden (P24). */
export function planShouldRevalidate({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  if (currentUrl.pathname !== nextUrl.pathname || currentUrl.search === nextUrl.search) return defaultShouldRevalidate
  return ['ansicht', 'datum', 'von', 'bis'].some((k) => currentUrl.searchParams.get(k) !== nextUrl.searchParams.get(k))
}

// Ausleihen --------------------------------------------------------------------------------------------------------

export type Loan = {
  id: string
  borrower_kind: BorrowerKind
  person_id: string | null
  borrower_name: string | null
  borrower_email: string | null
  starts_on: string
  ends_on: string
  status: LoanStatus
  note: string | null
  cancel_reason: string | null
  cancelled_at: string | null
  anonymized_at: string | null
  created_at: string
  updated_at: string | null
  label: string
  created_by_name: string
  updated_by_name: string | null
  issued_on: string | null
  issued_by_name: string | null
  returned_on: string | null
  returned_by_name: string | null
  fee: number | null
  deposit: number | null
  fee_reason: string | null
  deposit_reason: string | null
  fee_paid: number
  fee_paid_on: string | null
  deposit_paid: number
  deposit_paid_on: string | null
  late_fee_calc: number | null
  late_fee: number | null
  late_fee_reason: string | null
  retained: number
  retained_reason: string | null
  released_at: string | null
  released_by_name: string | null
  refunded_on: string | null
  refunded_by_name: string | null
  finance: Finance
  pieces: StockPiece[]
}

const LOAN_COLUMNS =
  'id, borrower_kind, person_id, borrower_name, borrower_email, starts_on, ends_on, status, note, cancel_reason, cancelled_at, ' +
  'anonymized_at, created_at, updated_at, issued_on, returned_on, fee, deposit, fee_reason, deposit_reason, fee_paid, fee_paid_on, ' +
  'deposit_paid, deposit_paid_on, late_fee_calc, late_fee, late_fee_reason, retained, retained_reason, released_at, refunded_on, ' +
  'ma_loan_pieces(piece_id)'

/** Höchstens so viele vergangene Ausleihen lädt die Liste (neueste zuerst). */
export const LIST_LIMIT = 500

type LabelRow = {
  loan_id: string
  borrower_label: string
  created_by_name: string
  updated_by_name: string | null
  issued_by_name: string | null
  returned_by_name: string | null
  released_by_name: string | null
  refunded_by_name: string | null
}
type RawLoan = Omit<Loan, 'label' | 'finance' | 'pieces' | keyof LabelRow> & { ma_loan_pieces: { piece_id: string }[] }

async function complete(rows: RawLoan[], stock: StockPiece[]): Promise<Loan[] | null> {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const [labels, finance] = await Promise.all([maRpc<LabelRow[]>('ma_loan_labels', { p_loans: ids }), loadFinance(ids)])
  if (labels.error !== null || !finance || rows.some((r) => !finance.has(r.id))) return null
  const byLoan = new Map(labels.data.map((l) => [l.loan_id, l]))
  return rows.map(({ ma_loan_pieces, ...loan }) => {
    const pieceIds = new Set(ma_loan_pieces.map((p) => p.piece_id))
    const l = byLoan.get(loan.id)
    return {
      ...loan,
      label: l?.borrower_label ?? 'unkenntlich',
      created_by_name: l?.created_by_name ?? 'unbekannt',
      updated_by_name: l?.updated_by_name ?? null,
      issued_by_name: l?.issued_by_name ?? null,
      returned_by_name: l?.returned_by_name ?? null,
      released_by_name: l?.released_by_name ?? null,
      refunded_by_name: l?.refunded_by_name ?? null,
      finance: finance.get(loan.id)!,
      pieces: stock.filter((p) => pieceIds.has(p.id)),
    }
  })
}

/** Änderbar, solange reserviert; auch nach dem Rückgabedatum, dann mit neuem Zeitraum (C4). */
export const isOpen = (l: Pick<Loan, 'status'>): boolean => l.status === 'reserved'
/** Hinweis „nicht abgeholt“ (R46). */
export const isNotCollected = (l: Pick<Loan, 'status' | 'starts_on'>): boolean => l.status === 'reserved' && l.starts_on < todayIso()
/** Hinweis „überfällig“ (R46). */
export const isOverdue = (l: Pick<Loan, 'status' | 'ends_on'>): boolean => l.status === 'issued' && l.ends_on < todayIso()

/** Fällt das Stück für diese Ausleihe aus (R22)? Gleiche Regel wie ma_failed_loans. */
export const pieceFails = (l: Pick<Loan, 'status'>, p: Pick<StockPiece, 'condition'>): boolean =>
  isOpen(l) && (p.condition === 'defective' || p.condition === 'retired')

export type LoanListData = { loans: Loan[]; failed: boolean }

export async function loadLoans({ request }: LoaderFunctionArgs): Promise<LoanListData> {
  await requireMaEdit()
  const past = new URL(request.url).searchParams.get('zeit') === 'vergangen'
  const base = supabase.from('ma_loans').select(LOAN_COLUMNS)
  const [stock, loans] = await Promise.all([
    loadStock(),
    past
      ? base.lt('ends_on', todayIso()).order('starts_on', { ascending: false }).order('id').limit(LIST_LIMIT)
      : base.gte('ends_on', todayIso()).order('starts_on').order('id'),
  ])
  const rows = stock && !loans.error ? await complete(loans.data as unknown as RawLoan[], stock) : null
  return rows ? { loans: rows, failed: false } : { loans: [], failed: true }
}

/** Suche und Schalter der Liste wirken im Browser; neu laden nur beim Wechsel von „zeit“. */
export function listShouldRevalidate({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  if (currentUrl.pathname !== nextUrl.pathname || currentUrl.search === nextUrl.search) return defaultShouldRevalidate
  return currentUrl.searchParams.get('zeit') !== nextUrl.searchParams.get('zeit')
}

export type ExistingLoanData = LoanData & { loan: Loan }
export type LoanData = { stock: StockPiece[]; loan: Loan | null; initial: { period: Period | null; pieces: string[] } }

/** Zeitraum aus der Adresse, z. B. vom Belegungsplan oder nach einem belegten Stück beim Verschieben. */
function periodParam(params: URLSearchParams): Period | null {
  const from = parseIso(params.get('von'))
  const to = parseIso(params.get('bis'))
  return from && to ? { from, to } : null
}

export async function loadNewLoan({ request }: LoaderFunctionArgs): Promise<LoanData> {
  await requireMaEdit()
  const stock = await loadStock()
  if (!stock) throw new Response('Fehler', { status: 500 })
  const params = new URL(request.url).searchParams
  return { stock, loan: null, initial: { period: periodParam(params), pieces: (params.get('stueck') ?? '').split(',').filter(Boolean) } }
}

export async function loadLoan({ params, request }: LoaderFunctionArgs): Promise<ExistingLoanData> {
  await requireMaEdit()
  if (!/^[0-9a-f-]{36}$/i.test(params.loanId ?? '')) throw redirect('/materialausleihe/ausleihen')
  const [stock, raw] = await Promise.all([loadStock(), supabase.from('ma_loans').select(LOAN_COLUMNS).eq('id', params.loanId!).maybeSingle()])
  if (!stock || raw.error) throw new Response('Fehler', { status: 500 })
  if (!raw.data) throw redirect('/materialausleihe/ausleihen')
  const loans = await complete([raw.data as unknown as RawLoan], stock)
  if (!loans) throw new Response('Fehler', { status: 500 })
  return { stock, loan: loans[0], initial: { period: periodParam(new URL(request.url).searchParams), pieces: [] } }
}

export const loanHref = (id: string): string => `/materialausleihe/ausleihen/${id}`

/** Seite „Ausgeben“: nur für reservierte Ausleihen, sonst zur Ausleihe. */
export async function loadIssue(args: LoaderFunctionArgs): Promise<ExistingLoanData> {
  const data = await loadLoan(args)
  if (data.loan.status !== 'reserved') throw redirect(loanHref(data.loan.id))
  return data
}

export type ReturnData = { loan: Loan; settings: Settings }

/** Seite „Zurücknehmen“: nur für ausgegebene Ausleihen, sonst zur Ausleihe. */
export async function loadReturn(args: LoaderFunctionArgs): Promise<ReturnData> {
  const [{ loan }, settings] = await Promise.all([loadLoan(args), loadSettings()])
  if (loan.status !== 'issued') throw redirect(loanHref(loan.id))
  if (!settings) throw new Response('Fehler', { status: 500 })
  return { loan, settings }
}

/** Reservierte Ausleihe mit neuem Zeitraum oder anderen Stücken speichern (Verschieben, Tauschen); alles andere bleibt. */
export function changeLoan(loan: Loan, change: { period?: Period; pieces?: string[] }) {
  return maRpc<string>('ma_save_loan', {
    p_id: loan.id,
    p_kind: loan.borrower_kind,
    p_person: loan.person_id,
    p_name: loan.borrower_name,
    p_email: loan.borrower_email,
    p_starts: change.period?.from ?? loan.starts_on,
    p_ends: change.period?.to ?? loan.ends_on,
    p_pieces: change.pieces ?? loan.pieces.map((p) => p.id),
    p_note: loan.note,
  })
}

export type ActivePerson = { person_id: string; display_name: string; functions: string | null }

/** Frühester Beginn einer laufenden oder künftigen Ausleihe je Stück (Hinweis im Zustand-Dialog, A19); bei einem Fehler null. */
export async function loadUpcoming(pieceIds: string[]): Promise<Map<string, string> | null> {
  const { data, error } = await supabase
    .from('ma_loan_pieces')
    .select('piece_id, starts_on')
    .in('piece_id', pieceIds)
    .eq('is_active', true)
    .gte('ends_on', todayIso())
    .order('starts_on', { ascending: false })
  if (error) return null
  return new Map(((data ?? []) as { piece_id: string; starts_on: string }[]).map((r) => [r.piece_id, r.starts_on]))
}

/** Startseite (B6.7): Zahl der Ausleihen mit ausgefallenem Stück. */
export async function loadFailedCount(): Promise<number> {
  const res = await maRpc<unknown[]>('ma_failed_loans', {})
  return res.error === null ? res.data.length : 0
}

// Auswertung -------------------------------------------------------------------------------------------------------

export const yearPeriod = (year: number): Period => ({ from: `${year}-01-01`, to: `${year}-12-31` })

export async function loadStats(period: Period): Promise<PieceStat[] | null> {
  return loadAllRows<PieceStat>((from, to) =>
    supabase.rpc('ma_piece_stats', { p_from: period.from, p_to: period.to }).order('piece_id').range(from, to),
  )
}

export type ReportData = { stock: StockPiece[]; stats: PieceStat[]; period: Period; failed: boolean }

export async function loadReport({ request }: LoaderFunctionArgs): Promise<ReportData> {
  const params = new URL(request.url).searchParams
  const from = parseIso(params.get('von'))
  const to = parseIso(params.get('bis'))
  const period = from && to && from <= to ? { from, to } : yearPeriod(currentYear())
  const [stock, stats] = await Promise.all([loadStock(), loadStats(period)])
  return stock && stats ? { stock, stats, period, failed: false } : { stock: [], stats: [], period, failed: true }
}
