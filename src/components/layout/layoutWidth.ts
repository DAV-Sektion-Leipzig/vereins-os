import { createContext, useContext, useLayoutEffect } from 'react'

// Breite des Rahmens (DESIGN.md Layout): Kopfzeile, Inhalt und Fußzeile nutzen dieselbe Breite.
// normal 64rem; Seiten mit einer Tabelle ab WIDE_TABLE_COLUMNS Spalten 80rem (auf einem 14-Zoll-MacBook bleibt ein
// weißer Rand); auf Wunsch („Breiter anzeigen“) bis 94.5rem = 1512 px, die Breite des 14-Zoll-MacBooks.
export type LayoutWidth = 'normal' | 'wide' | 'extra'

export const WIDE_TABLE_COLUMNS = 7

export const LAYOUT_WIDTH_CLASS: Record<LayoutWidth, string> = {
  normal: 'max-w-5xl',
  wide: 'max-w-7xl',
  extra: 'max-w-[94.5rem]',
}

export const EXTRA_WIDTH_STORAGE_KEY = 'vereins-os:tabellen-breit'

export type LayoutWidthState = {
  width: LayoutWidth
  /** Meldet eine breite Tabelle an; Rückgabe meldet sie wieder ab. */
  requestWide: () => () => void
  extra: boolean
  setExtra: (extra: boolean) => void
}

export const LayoutWidthContext = createContext<LayoutWidthState | null>(null)

export function useLayoutWidth(): LayoutWidthState | null {
  return useContext(LayoutWidthContext)
}

/** Breite Tabelle auf der Seite: Rahmen auf 80rem (bzw. 94.5rem auf Wunsch), solange die Tabelle zu sehen ist. */
export function useWideTable(active = true) {
  const ctx = useContext(LayoutWidthContext)
  const requestWide = ctx?.requestWide
  // Layout-Effekt, damit die Seite nicht erst schmal gezeichnet wird und dann springt
  useLayoutEffect(() => (active && requestWide ? requestWide() : undefined), [active, requestWide])
}
