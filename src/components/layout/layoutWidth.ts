import { useMatches } from 'react-router-dom'

/** Breite des Rahmens: ganze Breite, wenn eine aufgerufene Route es per Handle `wide` verlangt (große Tabellen). */
export function useWideLayout(): boolean {
  const matches = useMatches()
  return matches.some((m) => (m.handle as { wide?: boolean } | undefined)?.wide === true)
}

/** Kopfzeile, Inhalt und Fußzeile nutzen dieselbe Breite (DESIGN.md Layout). */
export function layoutWidthClass(wide: boolean): string {
  return wide ? 'max-w-none' : 'max-w-5xl'
}
