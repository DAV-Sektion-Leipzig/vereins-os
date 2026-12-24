// CSV für Excel: Semikolon, UTF-8 mit BOM (sonst fehlen Umlaute), Zeilenende CRLF.
// Ohne Abhängigkeiten, damit die Tests unter scripts/lib mit tsx laufen.

/** Werte mit Semikolon, Anführungszeichen oder Zeilenumbruch in Anführungszeichen; innere verdoppelt. */
export function csvValue(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function toCsv(rows: string[][]): string {
  return `\uFEFF${rows.map((cells) => cells.map(csvValue).join(';')).join('\r\n')}\r\n`
}
