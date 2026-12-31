import type { Field, FieldValue } from '@/features/ma/data'
import type { DepositState } from '@/features/ma/kosten'
import { formatDate, formatDateTime, formatEuro } from '@/lib/format'

// Begriffe der Materialausleihe nach glossar.md v1.13 (Abschnitt „Materialausleihe“).
export type Condition = 'new' | 'good' | 'used' | 'defective' | 'retired'
export type FieldType = 'text' | 'date' | 'number'
export type InspectionHint = 'none' | 'not_inspected' | 'due_soon' | 'overdue'

/** Zustände, die „Zustand ändern“ anbietet; „ausgesondert“ hat eine eigene Aktion. */
export const ACTIVE_CONDITIONS: Condition[] = ['new', 'good', 'used', 'defective']

export const CONDITION_LABELS: Record<Condition, string> = {
  new: 'neu',
  good: 'gut',
  used: 'gebraucht',
  defective: 'defekt',
  retired: 'ausgesondert',
}

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Text',
  date: 'Datum',
  number: 'Zahl',
}

export const HINT_LABELS: Record<Exclude<InspectionHint, 'none'>, string> = {
  overdue: 'überfällig',
  due_soon: 'bald fällig',
  not_inspected: 'nicht geprüft',
}

export type BorrowerKind = 'active' | 'member' | 'family'
export type LoanStatus = 'requested' | 'reserved' | 'cancelled' | 'issued' | 'returned'

export const BORROWER_LABELS: Record<BorrowerKind, string> = { member: 'Mitglied', active: 'Aktive:r', family: 'Familie einer/eines Aktiven' }
export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  requested: 'angefragt',
  reserved: 'reserviert',
  issued: 'ausgegeben',
  returned: 'zurückgegeben',
  cancelled: 'abgesagt',
}
export const DEPOSIT_STATE_LABELS: Record<DepositState, string> = { none: 'keine', open: 'offen', received: 'erhalten', released: 'freigegeben', refunded: 'zurückgezahlt' }
export const FEE_MISSING = 'Ausleihgebühr fehlt'
/** Hinweis bei Ausleihen mit defektem oder ausgesondertem Stück (R22). */
export const PIECE_FAILS = 'Stück fällt aus'

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })

/** „Mi 13.01.2027“ */
export function formatDay(iso: string): string {
  return `${weekday.format(new Date(`${iso}T12:00:00Z`)).replace('.', '')} ${formatDate(iso)}`
}

/** „Mi 13.01.2027 bis Mi 20.01.2027“, bei einem Tag nur einmal. */
export function formatPeriod(from: string, to: string): string {
  return from === to ? formatDay(from) : `${formatDay(from)} bis ${formatDay(to)}`
}

/** Frist einer Anfrage von der Homepage (spec.md MA D7.2). */
export const confirmText = (confirmBy: string): string => `wird bis ${formatDateTime(confirmBy)} Uhr bestätigt`

/** „Nr. KG-03 (S)“ */
export function pieceLabel(p: { number: string; size_name: string | null }): string {
  return p.size_name ? `Nr. ${p.number} (${p.size_name})` : `Nr. ${p.number}`
}

/** „9 Ausleihen, 27 Tage“ (R25) */
export function loanCountText(loans: number, days: number): string {
  return `${loans} ${loans === 1 ? 'Ausleihe' : 'Ausleihen'}, ${days} ${days === 1 ? 'Tag' : 'Tage'}`
}

/** Betrag für ein Eingabefeld: „2,50“; ohne Wert leer. */
export function euroInput(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n.toFixed(2).replace('.', ',') : ''
}

/** Ausleihgebühr für die Anzeige; leer, bis sie nach der Preisliste eingetragen ist. */
export function loanFeeText(fee: number | null): string {
  return fee === null ? 'noch nicht eingetragen' : formatEuro(fee)
}

/** Zahl eines Zusatzfelds für die Anzeige: Komma statt Punkt. */
export function formatFieldNumber(value: number | string | null): string {
  if (value === null || value === '') return ''
  return String(value).replace('.', ',')
}

/** Wert eines Zusatzfelds für ein Eingabefeld (Datum ISO, Zahl mit Komma). */
export function fieldInput(field: Field, value: FieldValue | undefined): string {
  if (!value) return ''
  if (field.field_type === 'date') return value.value_date ?? ''
  if (field.field_type === 'number') return formatFieldNumber(value.value_number)
  return value.value_text ?? ''
}

/** Wert eines Zusatzfelds als Text für Leser (Datum TT.MM.JJJJ). */
export function fieldText(field: Field, value: FieldValue | undefined): string {
  const v = fieldInput(field, value)
  if (!v) return '–'
  return field.field_type === 'date' ? formatDate(v) : v
}
