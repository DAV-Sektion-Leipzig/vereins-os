// Auswahl, Tage und Meldungen der öffentlichen Seite (spec.md MA D5.1, D7.1). Ohne Zugriff auf das Netz, damit die Tests
// unter scripts/ma mit tsx laufen; die Datenbank prüft alles erneut.
import { addDays, diffDays, type Period } from '@/features/ma/zeitraum'

export type PublicMaterial = {
  id: string
  name: string
  category: string
  fee: number
  deposit: number
  photo_url: string | null
  sizes: { id: string; name: string }[]
}

export type Catalog = {
  /** Reservieren eingeschaltet und E-Mails möglich. */
  enabled: boolean
  office_email: string
  handover: string
  rules_url: string | null
  privacy_url: string | null
  lead_days: number
  max_weeks: number
  /** Wählbare Mittwoche für Ausgabe und Rückgabe, ohne Tage ohne Übergabe. */
  starts: string[]
  ends: string[]
  materials: PublicMaterial[]
}

export type Availability = { material_id: string; size_id: string | null; free: number; next_starts_on: string | null }
export type Item = { material_id: string; size_id: string | null; count: number }
export type PublicQuote = { items: (Item & { fee: number; deposit: number })[]; fee: number; deposit: number; total: number }

/** Eine wählbare Zeile: Material mit Größe, ohne Größen nur das Material. */
export type Row = { key: string; material: PublicMaterial; size: { id: string; name: string } | null }
/** Anzahl je Zeile, nur Werte ab 1. */
export type Cart = Record<string, number>

export const MAX_PIECES = 10

export const rowKey = (materialId: string, sizeId: string | null): string => `${materialId}|${sizeId ?? ''}`

export function rowsOf(material: PublicMaterial): Row[] {
  if (material.sizes.length === 0) return [{ key: rowKey(material.id, null), material, size: null }]
  return material.sizes.map((size) => ({ key: rowKey(material.id, size.id), material, size }))
}

/** „LVS-Gerät“ oder „Kindergurt, Größe S“ */
export const rowName = (row: Row): string => (row.size ? `${row.material.name}, Größe ${row.size.name}` : row.material.name)

export const cartCount = (cart: Cart): number => Object.values(cart).reduce((sum, n) => sum + n, 0)

export function setCount(cart: Cart, key: string, count: number): Cart {
  const { [key]: _, ...rest } = cart
  return count > 0 ? { ...rest, [key]: count } : rest
}

/** Ausgewählte Zeilen in der Reihenfolge der Seite; was es nicht mehr gibt, fällt weg. */
export function chosenRows(materials: PublicMaterial[], cart: Cart): (Row & { count: number })[] {
  return materials.flatMap(rowsOf).flatMap((row) => (cart[row.key] ? [{ ...row, count: cart[row.key] }] : []))
}

export const itemsOf = (rows: (Row & { count: number })[]): Item[] =>
  rows.map((r) => ({ material_id: r.material.id, size_id: r.size?.id ?? null, count: r.count }))

/** Wählbare Tage der Rückgabe: 1 bis max_weeks Wochen nach der Ausgabe. */
export const endsFor = (catalog: Pick<Catalog, 'ends' | 'max_weeks'>, from: string): string[] =>
  catalog.ends.filter((d) => diffDays(from, d) >= 7 && diffDays(from, d) <= 7 * catalog.max_weeks)

/** Zeitraum ab `from` mit möglichst derselben Dauer; null, wenn keine Rückgabe möglich ist. */
export function periodFrom(catalog: Pick<Catalog, 'ends' | 'max_weeks'>, from: string, days = 7): Period | null {
  const ends = endsFor(catalog, from)
  if (ends.length === 0) return null
  const wanted = addDays(from, days)
  return { from, to: ends.includes(wanted) ? wanted : ends[0] }
}

/** Vorbelegung: erster wählbarer Mittwoch und eine Woche. */
export function firstPeriod(catalog: Pick<Catalog, 'starts' | 'ends' | 'max_weeks'>): Period | null {
  for (const from of catalog.starts) {
    const period = periodFrom(catalog, from)
    if (period) return period
  }
  return null
}

export const weeksText = (p: Period): string => {
  const weeks = diffDays(p.from, p.to) / 7
  return weeks === 1 ? '1 Woche' : `${weeks} Wochen`
}

export function filterMaterials(materials: PublicMaterial[], search: string, categories: string[]): PublicMaterial[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return materials.filter((m) => {
    const text = `${m.name} ${m.category}`.toLowerCase()
    return words.every((w) => text.includes(w)) && (categories.length === 0 || categories.includes(m.category))
  })
}

const leadText = (days: number) => (days === 0 ? 'ab heute' : days === 1 ? 'frühestens morgen' : `frühestens in ${days} Tagen`)
const weeksLimit = (weeks: number) => (weeks === 1 ? 'höchstens 1 Woche' : `höchstens ${weeks} Wochen`)

/** Regel zu den wählbaren Tagen (US-MA-39 AK6). */
export const daysRule = (c: Pick<Catalog, 'lead_days' | 'max_weeks'>): string =>
  `Ausgabe und Rückgabe sind mittwochs möglich, ${leadText(c.lead_days)}, höchstens 6 Monate im Voraus und ${weeksLimit(c.max_weeks)} lang.`

export type FieldErrors = { name?: string; email?: string; memberNumber?: string; terms?: string }

export const FIELD_MESSAGES = {
  name: 'Bitte gib deinen Namen ein.',
  email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  memberNumber: 'Bitte gib deine Mitgliedsnummer ein. Sie steht auf deinem Mitgliedsausweis.',
  terms: 'Bitte bestätige die Ausleihordnung.',
} as const

/** Dieselben Regeln wie ma_public_reserve, damit die Meldung sofort am Feld steht. */
export function checkDetails(d: { name: string; email: string; memberNumber: string; terms: boolean }): FieldErrors {
  const errors: FieldErrors = {}
  if (!d.name.trim()) errors.name = FIELD_MESSAGES.name
  if (!/^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(d.email.trim())) errors.email = FIELD_MESSAGES.email
  if (!/^[0-9/*\- ]{3,30}$/.test(d.memberNumber.trim()) || !/[0-9]/.test(d.memberNumber)) errors.memberNumber = FIELD_MESSAGES.memberNumber
  if (!d.terms) errors.terms = FIELD_MESSAGES.terms
  return errors
}

const FIELD_CODES: Record<string, keyof FieldErrors> = {
  MA_NAME_REQUIRED: 'name',
  MA_EMAIL_INVALID: 'email',
  MA_MEMBER_NUMBER: 'memberNumber',
  MA_TERMS_REQUIRED: 'terms',
}

/** Meldung am Feld zu einem Fehlercode, sonst null. */
export function fieldErrorOf(code: string): FieldErrors | null {
  const field = FIELD_CODES[code]
  return field ? { [field]: FIELD_MESSAGES[field] } : null
}

export const TOO_MANY = 'Für größere Mengen melde dich bei der Geschäftsstelle.'

/** Meldung zu einem Fehlercode (spec.md MA D4.4). */
export function publicMessage(error: { code: string; detail: { material?: string } | null }, catalog: Pick<Catalog, 'lead_days' | 'max_weeks' | 'office_email'>): string {
  switch (error.code) {
    case 'MA_PUBLIC_OFF':
      return `Online reservieren geht gerade nicht. Bitte schreib an ${catalog.office_email}.`
    case 'MA_PUBLIC_DATE':
      return daysRule(catalog)
    case 'MA_PUBLIC_TAKEN':
      return error.detail?.material
        ? `${error.detail.material} ist in diesem Zeitraum nicht mehr frei.`
        : 'Ein Teil deiner Auswahl ist in diesem Zeitraum nicht mehr frei.'
    case 'MA_PUBLIC_TOO_MANY':
      return TOO_MANY
    case 'MA_PUBLIC_PENDING':
      return 'Bitte bestätige zuerst deine letzte Anfrage.'
    case 'MA_PUBLIC_BUSY':
      return 'Gerade gehen sehr viele Anfragen ein. Bitte versuche es später noch einmal.'
    case 'MA_NOT_FOUND':
      return 'Ein Teil deiner Auswahl wird nicht mehr angeboten. Bitte lade die Seite neu.'
    default:
      return 'Das hat nicht geklappt. Bitte versuche es später noch einmal.'
  }
}

/** Fehler, nach denen die Auswahl geändert werden muss: zurück zu Schritt 1. */
export const NEEDS_NEW_CHOICE = ['MA_PUBLIC_TAKEN', 'MA_PUBLIC_DATE', 'MA_PUBLIC_TOO_MANY', 'MA_NOT_FOUND']

/** Schlüssel aus „#bestaetigen=…“; null = normale Seite. Ein falscher Schlüssel wird auf der Seite als ungültig gemeldet. */
export function tokenFromHash(hash: string): string | null {
  return /^#bestaetigen=(.*)$/.exec(hash)?.[1] ?? null
}
