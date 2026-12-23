// Nummern der Stücke (Product Owner 23.12.2026): frei wählbar, z. B. „KG-01“, 1–20 Zeichen, im ganzen Bestand eindeutig.

/** Ein Eingabefeld für die Nummer eines neuen Stücks. */
export type NumberEntry = { key: string; value: string }

export const newEntry = (value = ''): NumberEntry => ({ key: crypto.randomUUID(), value })

/** Eingegebene Nummern ohne leere Felder, getrimmt. */
export const enteredNumbers = (entries: NumberEntry[]): string[] => entries.map((e) => e.value.trim()).filter(Boolean)

/** Teilt eingefügten Text an Zeilenumbruch, Tabulator, Komma oder Semikolon (z. B. aus einer Tabelle kopiert). */
export function splitPasted(text: string): string[] {
  return text
    .split(/[\n\r\t,;]+/)
    .map((t) => t.trim())
    .filter(Boolean)
}

/**
 * Erste doppelte Nummer (Groß-/Kleinschreibung egal) in der Eingabe bzw. eine, die es bei `existing` schon gibt.
 * Die Prüfung im ganzen Bestand macht die Datenbank (MA_NUMBER_TAKEN).
 */
export function findDuplicate(entered: string[], existing: string[] = []): { number: string; inInput: boolean } | null {
  const seen = new Set<string>()
  for (const n of entered) {
    const k = n.toLowerCase()
    if (seen.has(k)) return { number: n, inInput: true }
    seen.add(k)
  }
  const own = existing.find((n) => seen.has(n.toLowerCase()))
  return own ? { number: own, inInput: false } : null
}

/** Nummern natürlich sortieren: KG-2 vor KG-10, Groß-/Kleinschreibung egal. */
export function compareNumbers(a: string | number, b: string | number): number {
  // String(): auch Zahlen aus einer Datenbank ohne Migration 20261229000100 sortieren, statt abzustürzen
  return String(a).localeCompare(String(b), 'de', { numeric: true, sensitivity: 'base' })
}
