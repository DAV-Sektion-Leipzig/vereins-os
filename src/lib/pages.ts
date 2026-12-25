// Alle Zeilen einer Abfrage in Seiten laden: Die API liefert je Aufruf höchstens 1.000 Zeilen (max_rows) und kürzt ohne
// Fehler. Die Abfrage braucht eine eindeutige Sortierung, sonst fehlen Zeilen oder kommen doppelt.
// Ohne Abhängigkeiten, damit die Tests unter scripts/pages mit tsx laufen.

export const PAGE_ROWS = 1000

type Page = PromiseLike<{ data: unknown; error: unknown }>

/** Lädt Seite für Seite, bis eine Seite nicht voll ist; bei einem Fehler null (nie ein Teilergebnis). */
export async function loadAllRows<T>(page: (from: number, to: number) => Page): Promise<T[] | null> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_ROWS - 1)
    if (error || !Array.isArray(data)) return null
    rows.push(...(data as T[]))
    if (data.length < PAGE_ROWS) return rows
  }
}
