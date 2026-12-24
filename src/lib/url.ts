// Filter und Seitenzahl in der Adresse. Ohne Abhängigkeiten, damit die Tests unter scripts/lib mit tsx laufen.

type Param = string | number | boolean | null | undefined | string[]

/** Seitenzahl aus `?seite=`; fehlt sie oder ist sie ungültig, Seite 1. */
export function pageParam(params: URLSearchParams): number {
  const page = Number.parseInt(params.get('seite') ?? '', 10)
  return page > 0 ? page : 1
}

/**
 * Adresse mit Filtern. Leere Werte (leer, null, false) entfallen, `true` wird „1“, Listen werden wiederholt.
 * `seite` steht nur ab Seite 2 in der Adresse.
 */
export function hrefWith(path: string, params: Record<string, Param>): string {
  const p = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (key === 'seite' && Number(value) <= 1) continue
    if (Array.isArray(value)) value.forEach((v) => p.append(key, v))
    else if (value === true) p.set(key, '1')
    else if (value !== null && value !== undefined && value !== false && value !== '') p.set(key, String(value))
  }
  const query = p.toString()
  return query ? `${path}?${query}` : path
}
