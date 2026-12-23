import type { Field, FieldValue } from '@/features/ma/data'
import { formatDate } from '@/lib/format'

// Begriffe der Materialausleihe nach glossar.md v1.13 (Abschnitt „Materialausleihe“).
export type Condition = 'new' | 'good' | 'used' | 'defective' | 'retired'
export type FieldType = 'text' | 'date' | 'number'
export type InspectionHint = 'none' | 'not_inspected' | 'due_soon' | 'overdue'

export const CONDITIONS: Condition[] = ['new', 'good', 'used', 'defective', 'retired']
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

export type BorrowerKind = 'active' | 'member'
export type LoanStatus = 'reserved' | 'cancelled'

export const BORROWER_LABELS: Record<BorrowerKind, string> = { active: 'Aktive:r', member: 'Mitglied' }
export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = { reserved: 'reserviert', cancelled: 'abgesagt' }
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

/** „Nr. KG-03 (S)“ */
export function pieceLabel(p: { number: string; size_name: string | null }): string {
  return p.size_name ? `Nr. ${p.number} (${p.size_name})` : `Nr. ${p.number}`
}

/** „9 Ausleihen, 27 Tage“ (R25) */
export function loanCountText(loans: number, days: number): string {
  return `${loans} ${loans === 1 ? 'Ausleihe' : 'Ausleihen'}, ${days} ${days === 1 ? 'Tag' : 'Tage'}`
}

const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })

/** Betrag „2,00 €“; ohne Wert „–“. */
export function formatEuro(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '–'
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? euro.format(n) : '–'
}

/** Betrag für ein Eingabefeld: „2,50“; ohne Wert leer. */
export function euroInput(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n.toFixed(2).replace('.', ',') : ''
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
