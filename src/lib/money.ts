// Betragseingaben in Euro aus Freitextfeldern lesen (Code-Review W-02). Punkt und Komma gelten gleichwertig als
// Dezimaltrenner, damit „12.50“ (iOS- oder englische Tastatur) nicht zu 1.250 € wird. Tausendertrenner werden
// abgelehnt, weil „1.250“ sonst mehrdeutig wäre. Nicht für Dateiimporte (DATEV-Export „1.234,56“, siehe
// src/features/ds/budget/parse/csv.ts). Ohne Abhängigkeiten, damit die Tests unter scripts/money mit tsx laufen.

/** Meldung für Betragsfelder ohne eigene Modulmeldung. */
export const EURO_INPUT_HINT = 'Bitte einen Betrag wie 12,50 eingeben (ohne Tausenderpunkt).'

/** Meldung für Zahlenfelder ohne eigene Modulmeldung (parseDecimal → NaN). */
export const DECIMAL_INPUT_HINT = 'Bitte eine Zahl wie 6,5 oder 1250 eingeben (ohne Tausenderpunkt).'

const EURO_PATTERN = /^-?\d{1,7}([.,]\d{1,2})?$/

/**
 * Betrag aus einer Eingabe wie „12,50“, „12.50“ oder „7 €“ → Zahl; leer oder ungültig → null.
 * Höchstens sieben Vorkomma- und zwei Nachkommastellen, kein Tausendertrenner. Ein Minus nur mit `allowNegative`.
 */
export function parseEuro(text: string, options: { allowNegative?: boolean } = {}): number | null {
  const compact = text.replace(/\s/g, '').replace(/€/g, '')
  if (!EURO_PATTERN.test(compact)) return null
  if (compact.startsWith('-') && !options.allowNegative) return null
  const value = Number(compact.replace(',', '.'))
  if (!Number.isFinite(value)) return null
  return Object.is(value, -0) ? 0 : value
}

/**
 * Zahl aus einer Eingabe mit Komma oder Punkt als Dezimaltrenner (Mengen, Sätze, Prozentwerte); leer → null.
 * NaN bei ungültiger und bei mehrdeutiger Eingabe: „1.250“ kann 1250 oder 1,25 heißen. „1.234,56“ ist eindeutig.
 */
export function parseDecimal(text: string): number | null {
  const compact = text.trim()
  if (!compact) return null
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(compact)) return Number(compact.replace(/\./g, '').replace(',', '.'))
  if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(compact)) return NaN
  return /^-?\d+([.,]\d+)?$/.test(compact) ? Number(compact.replace(',', '.')) : NaN
}
