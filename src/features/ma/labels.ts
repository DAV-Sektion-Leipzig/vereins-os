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
