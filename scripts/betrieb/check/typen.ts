// Monatlicher Betriebs-Check (Betriebskonzept Abschnitt 6.2, Auftrag B1): gemeinsame Typen.

/** Ergebnis eines automatisch vorbereiteten Punkts. „unbekannt“ heißt: nicht ermittelt, von Hand prüfen. */
export type Zustand = 'ok' | 'zu-tun' | 'unbekannt'

export type Ergebnis = {
  zustand: Zustand
  /** Ein Satz für Zusammenfassung und E-Mail. Öffentlich: nie Einzelheiten zu einer offenen Sicherheitslücke. */
  befund: string
  /** Frist nach Betriebskonzept Abschnitt 7.2, nur wenn etwas zu tun ist. */
  frist?: string
  /** Markdown-Zeilen für den Abschnitt „Einzelheiten“ des Issues. */
  einzelheiten?: string[]
}

export const ZUSTAND_TEXT: Record<Zustand, string> = {
  ok: 'in Ordnung',
  'zu-tun': 'zu tun',
  unbekannt: 'nicht ermittelt',
}

/** Hauptversion aus „v4“, „v4.1.2“, „2.121.0“, „^19.3.1“, „v2.x“; null bei Commit oder Branch. */
export function hauptversion(angabe: string): number | null {
  const m = /^[~^]?v?(\d+)(?:\.(?:\d+|x)){0,2}(?:[-+].*)?$/.exec(angabe.trim())
  return m ? Number(m[1]) : null
}

/** Zerlegt „1.2.3“ (auch mit Zusatz wie „-beta.1“); null, wenn es keine solche Version ist. */
export function versionsteile(version: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(version.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

export function mehrzahl(n: number, einzahl: string, mehr: string): string {
  return `${n} ${n === 1 ? einzahl : mehr}`
}
