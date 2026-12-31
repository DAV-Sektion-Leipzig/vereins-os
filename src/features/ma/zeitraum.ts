// Zeiträume, Belegung und freie Stücke (spec.md MA Teil B, B6.1; plan.md P23–P25): rechnet mit Tagen als „JJJJ-MM-TT“.
// Ohne Abhängigkeiten, damit die Tests unter scripts/ma mit tsx laufen.

export type View = 'woche' | '4-wochen' | '8-wochen'

/** Tage je Ansicht (Product Owner 23.12.2026: fortlaufend statt Kalenderwoche bzw. -monat). */
export const VIEW_DAYS: Record<View, number> = { woche: 7, '4-wochen': 28, '8-wochen': 56 }
/** So viele Tage vor dem gewählten Datum beginnt der Plan, damit die Zukunft im Blick ist. */
export const LEAD_DAYS = 3
export type Period = { from: string; to: string }
export type Occupancy = {
  loan_id: string
  piece_id: string
  starts_on: string
  ends_on: string
  borrower_label: string | null
  piece_fails: boolean
  /** Nur mit MA bearbeiten, sonst null. */
  is_issued: boolean | null
  /** Überfällige reichen bis heute. */
  is_overdue: boolean | null
  /** Von der Homepage angefragt und noch nicht bestätigt, mit Ende der Frist (US-MA-41 AK4). */
  is_requested: boolean | null
  confirm_by: string | null
}

/** Höchstens so viele Tage liefert ma_occupancy je Aufruf (A31). */
export const MAX_DAYS = 93
const DAY = 86_400_000

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Gültiges Datum „JJJJ-MM-TT“, sonst null (Werte aus der Adresse). */
export function parseIso(text: string | null | undefined): string | null {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const ms = toMs(text)
  return Number.isNaN(ms) || toIso(ms) !== text ? null : text
}

export const addDays = (iso: string, days: number): string => toIso(toMs(iso) + days * DAY)
export const diffDays = (from: string, to: string): number => Math.round((toMs(to) - toMs(from)) / DAY)
/** Wochentag nach ISO: 1 = Montag … 7 = Sonntag. */
export const isoWeekday = (iso: string): number => new Date(toMs(iso)).getUTCDay() || 7
/** Zahl der Tage einschließlich Ausgabe- und Rückgabetag (R25). */
export const dayCount = (p: Period): number => diffDays(p.from, p.to) + 1

/** Fortlaufender Zeitraum: beginnt LEAD_DAYS vor dem Datum, 1, 4 oder 8 Wochen lang, über Monatsgrenzen hinweg (US-MA-14 AK2). */
export function periodOf(view: View, date: string): Period {
  const from = addDays(date, -LEAD_DAYS)
  return { from, to: addDays(from, VIEW_DAYS[view] - 1) }
}

/** Datum nach „‹“ bzw. „›“: in jeder Ansicht eine Woche. */
export function stepDate(date: string, delta: number): string {
  return addDays(date, 7 * delta)
}

/** Monate im Zeitraum mit ihrem ersten und letzten sichtbaren Tag (Monatsband über den Tagen). */
export function monthsOf(p: Period): { month: string; from: string; to: string }[] {
  const out: { month: string; from: string; to: string }[] = []
  for (const day of daysOf(p)) {
    const last = out.at(-1)
    if (last && last.month === day.slice(0, 7)) last.to = day
    else out.push({ month: day.slice(0, 7), from: day, to: day })
  }
  return out
}

export function daysOf(p: Period): string[] {
  return Array.from({ length: dayCount(p) }, (_, i) => addDays(p.from, i))
}

/** Vorschlag für die Ausgabe (A18): nächster Mittwoch nach heute. */
export function nextWednesday(today: string): string {
  return addDays(today, ((3 - isoWeekday(today) + 6) % 7) + 1)
}

/** Ende des belegten Bereichs (ausschließlich), wie ma_loan_range: Rückgabetag frei, eintägig belegt den Tag. */
const blockedUntil = (p: Period) => (p.to > p.from ? p.to : addDays(p.from, 1))

/** Schneiden sich zwei Ausleihen? Rückgabetag = Ausgabetag der nächsten ist erlaubt (R27, Q-MA31). */
export function overlaps(a: Period, b: Period): boolean {
  return a.from < blockedUntil(b) && b.from < blockedUntil(a)
}

/** Erste andere Belegung je Stück im Zeitraum; `except` ist die Ausleihe, die gerade geändert wird. */
export function takenBy(occupancy: Occupancy[], period: Period, except?: string | null): Map<string, Occupancy> {
  const map = new Map<string, Occupancy>()
  for (const o of occupancy) {
    // Überfällig: auch heute noch belegt, nicht wie sonst am Rückgabetag wieder frei (C2.3)
    const to = o.is_overdue ? addDays(o.ends_on, 1) : o.ends_on
    if (o.loan_id === except || !overlaps({ from: o.starts_on, to }, period)) continue
    const known = map.get(o.piece_id)
    if (!known || o.starts_on < known.starts_on) map.set(o.piece_id, o)
  }
  return map
}

export type StockLike = { id: string; number: string; condition: string; size_name: string | null }
export type FreeGroup = { size: string | null; free: string[]; total: number }

export const isUsable = (condition: string): boolean => condition !== 'defective' && condition !== 'retired'

/** „frei x von y“ je Größe: y = Stücke im Bestand, defekte zählen nie als frei (US-MA-15). */
export function freeGroups(pieces: StockLike[], taken: ReadonlyMap<string, unknown>): FreeGroup[] {
  const groups = new Map<string | null, FreeGroup>()
  for (const p of pieces) {
    if (p.condition === 'retired') continue
    const g = groups.get(p.size_name) ?? { size: p.size_name, free: [], total: 0 }
    g.total += 1
    if (isUsable(p.condition) && !taken.has(p.id)) g.free.push(p.number)
    groups.set(p.size_name, g)
  }
  return [...groups.values()]
}

export type Bar = { left: number; width: number; cutStart: boolean; cutEnd: boolean }

/**
 * Lage eines Balkens in Prozent der sichtbaren Tage. Er füllt ganze Tage; liegen Rückgabe und nächste Ausgabe desselben
 * Stücks auf einem Tag, bekommt jede Ausleihe eine Hälfte (P23). `others` sind alle Belegungen des Stücks.
 */
export function barOf(o: Occupancy, others: Occupancy[], visible: Period): Bar {
  const days = dayCount(visible)
  const cutStart = o.starts_on < visible.from
  const cutEnd = o.ends_on > visible.to
  const other = others.filter((x) => x.loan_id !== o.loan_id)
  const startShared = other.some((x) => x.ends_on === o.starts_on && x.starts_on < o.starts_on)
  const endShared = o.ends_on > o.starts_on && other.some((x) => x.starts_on === o.ends_on)
  const start = cutStart ? 0 : diffDays(visible.from, o.starts_on) + (startShared ? 0.5 : 0)
  const end = cutEnd ? days : diffDays(visible.from, o.ends_on) + (endShared ? 0.5 : 1)
  return { left: (start / days) * 100, width: ((end - start) / days) * 100, cutStart, cutEnd }
}

/** Zeitraum in Abschnitte von höchstens 93 Tagen teilen, damit auch lange Ausleihen geprüft werden. */
export function chunks(p: Period): Period[] {
  const out: Period[] = []
  for (let from = p.from; from <= p.to; from = addDays(from, MAX_DAYS)) {
    const to = addDays(from, MAX_DAYS - 1)
    out.push({ from, to: to < p.to ? to : p.to })
  }
  return out
}

// Adresse des Belegungsplans (A28) ---------------------------------------------------------------------------------

export type PlanQuery = {
  view: View
  date: string
  categories: string[]
  materials: string[]
  showRetired: boolean
  check: Period | null
}

export function parsePlan(params: URLSearchParams, today: string, narrow: boolean): PlanQuery {
  const raw = params.get('ansicht')
  // Alte Adressen mit „monat“ (bis MA 2.1) zeigen 4 Wochen
  const view = raw === 'monat' ? '4-wochen' : raw
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean)
  const from = parseIso(params.get('von'))
  const to = parseIso(params.get('bis'))
  return {
    view: view === 'woche' || view === '4-wochen' || view === '8-wochen' ? view : narrow ? 'woche' : '4-wochen',
    date: parseIso(params.get('datum')) ?? today,
    categories: list('kategorie'),
    materials: list('material'),
    showRetired: params.get('ausgesondert') === '1',
    check: from && to ? { from, to } : null,
  }
}

export function planSearch(q: PlanQuery): string {
  const p = new URLSearchParams({ ansicht: q.view, datum: q.date })
  if (q.categories.length > 0) p.set('kategorie', q.categories.join(','))
  if (q.materials.length > 0) p.set('material', q.materials.join(','))
  if (q.showRetired) p.set('ausgesondert', '1')
  if (q.check) {
    p.set('von', q.check.from)
    p.set('bis', q.check.to)
  }
  return `?${p}`
}

/** Adresse „Ausleihe anlegen“ mit Zeitraum und Stücken (US-MA-15 AK5). */
export function newLoanHref(period: Period, pieces: string[]): string {
  const p = new URLSearchParams({ von: period.from, bis: period.to })
  if (pieces.length > 0) p.set('stueck', pieces.join(','))
  return `/materialausleihe/ausleihen/neu?${p}`
}
