// Suche und Filter der Übersicht (spec.md MA 6.1, R17; plan.md P11): im Browser über alle Materialien.
// Ohne Abhängigkeiten, damit die Tests unter scripts/ma mit tsx laufen.

export type SizeSummary = { id: string; name: string; in_stock: number; available: number }

/** Felder aus ma_materials_v, die Suche und Filter brauchen. */
export type FilterableMaterial = {
  id: string
  name: string
  category_id: string
  category_name: string
  description: string | null
  pieces_available: number
  pieces_due_soon: number
  pieces_overdue: number
  pieces_not_inspected: number
  all_retired: boolean
}

export type OverviewFilter = {
  q: string
  categories: string[]
  onlyAvailable: boolean
  inspectionDue: boolean
  showRetired: boolean
}

export const EMPTY_FILTER: OverviewFilter = { q: '', categories: [], onlyAvailable: false, inspectionDue: false, showRetired: false }

export function parseOverviewFilter(params: URLSearchParams): OverviewFilter {
  return {
    q: params.get('q') ?? '',
    categories: (params.get('kategorie') ?? '').split(',').filter(Boolean),
    onlyAvailable: params.get('verfuegbar') === '1',
    inspectionDue: params.get('pruefung') === '1',
    showRetired: params.get('ausgesondert') === '1',
  }
}

export function overviewSearch(filter: OverviewFilter): string {
  const p = new URLSearchParams()
  if (filter.q.trim()) p.set('q', filter.q)
  if (filter.categories.length > 0) p.set('kategorie', filter.categories.join(','))
  if (filter.onlyAvailable) p.set('verfuegbar', '1')
  if (filter.inspectionDue) p.set('pruefung', '1')
  if (filter.showRetired) p.set('ausgesondert', '1')
  const q = p.toString()
  return q ? `?${q}` : ''
}

export function isFiltered(filter: OverviewFilter): boolean {
  return Boolean(filter.q.trim()) || filter.categories.length > 0 || filter.onlyAvailable || filter.inspectionDue
}

/** Kleinschreibung ohne Leerzeichen am Rand; Umlaute bleiben unverändert (P11). */
function norm(text: string | null | undefined): string {
  return (text ?? '').toLocaleLowerCase('de-DE').trim()
}

/** Anzahl der Stücke mit Hinweis zur Prüfung (überfällig, bald fällig, nicht geprüft). */
export function inspectionCount(m: FilterableMaterial): number {
  return m.pieces_overdue + m.pieces_due_soon + m.pieces_not_inspected
}

export function filterMaterials<T extends FilterableMaterial>(materials: T[], filter: OverviewFilter): T[] {
  const words = norm(filter.q).split(/\s+/).filter(Boolean)
  return materials
    .filter((m) => filter.showRetired || !m.all_retired)
    .filter((m) => filter.categories.length === 0 || filter.categories.includes(m.category_id))
    .filter((m) => !filter.onlyAvailable || m.pieces_available > 0)
    .filter((m) => !filter.inspectionDue || inspectionCount(m) > 0)
    .filter((m) => {
      if (words.length === 0) return true
      const haystack = `${norm(m.name)} ${norm(m.category_name)} ${norm(m.description)}`
      return words.every((w) => haystack.includes(w))
    })
    .sort((a, b) => a.category_name.localeCompare(b.category_name, 'de') || a.name.localeCompare(b.name, 'de'))
}

/** Zielgröße beim Verkleinern eines Fotos: längste Kante höchstens `max` Pixel, Seitenverhältnis bleibt (A10). */
export function targetSize(width: number, height: number, max = 1600): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= max) return { width, height }
  const scale = max / longest
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** Datei vor dem Verkleinern prüfen: JPG, PNG oder WebP bis 10 MB (R15). */
export function photoFileOk(type: string, size: number): boolean {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(type) && size > 0 && size <= 10 * 1024 * 1024
}

/** Zahl eines Zusatzfelds aus der Eingabe („12,5“ oder „12.5“) → „12.5“; ungültig → null. */
export function normalizeNumber(text: string): string | null {
  const compact = text.trim().replace(/\s/g, '')
  if (compact === '') return ''
  if (!/^-?\d{1,12}([.,]\d{1,6})?$/.test(compact)) return null
  return compact.replace(',', '.')
}
