// Seiten erst beim Öffnen laden (src/App.tsx). Nach einer neuen Version gibt es die alten Dateien nicht mehr: Eine noch
// offene App findet das Modul dann nicht. Die Fehlerseite erkennt das an LazyLoadError und lädt einmal selbst neu.

export class LazyLoadError extends Error {
  constructor(cause: unknown) {
    super('Seite konnte nicht nachgeladen werden', { cause })
    this.name = 'LazyLoadError'
  }
}

/** `const fi = lazyPages(() => import('@/features/fi/routes'))`, dann je Route `lazy: fi('abrechnungen')`. */
export function lazyPages<T extends object>(load: () => Promise<T>) {
  return <K extends keyof T>(page: K) =>
    async (): Promise<T[K]> => {
      try {
        return (await load())[page]
      } catch (error) {
        throw new LazyLoadError(error)
      }
    }
}

const KEY = 'neu-geladen'
const PAUSE_MS = 60_000

/** Höchstens einmal je Minute selbst neu laden, sonst dreht sich die Seite bei einer Störung im Kreis. */
export function mayReload(error: unknown): boolean {
  if (!(error instanceof LazyLoadError)) return false
  try {
    return Date.now() - Number(window.sessionStorage.getItem(KEY) ?? 0) > PAUSE_MS
  } catch {
    return false
  }
}

export function reloadOnce(): void {
  try {
    window.sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // Ohne Speicher keine Sperre gegen wiederholtes Neuladen, dann bleibt der Knopf „Neu laden“
    return
  }
  window.location.reload()
}
