import { useSyncExternalStore, type ReactNode } from 'react'
import { Maximize2Icon, Minimize2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  /** Links in der Zeile, z. B. die Anzahl der Einträge. */
  children?: ReactNode
}

// Zeile über einer breiten Tabelle mit „Breiter anzeigen“. Der Rahmen der Seite bleibt dabei stehen: index.css lässt nur
// das Element direkt nach dieser Zeile (die Tabelle, ein div) mittig bis 1512 px über den Rahmen hinauswachsen.
// Der Knopf erscheint erst ab 88rem Fensterbreite, darunter brächte er nichts.
export function WideTableBar({ children }: Props) {
  const extra = useSyncExternalStore(subscribe, isExtra)
  // Ohne Inhalt links nur dort zeigen, wo der Knopf erscheint, sonst bliebe eine leere Zeile
  return (
    <div
      data-extra-width={extra}
      className={children ? 'flex min-h-8 items-center justify-between gap-3' : 'hidden min-h-8 items-center justify-end gap-3 min-[88rem]:flex'}
    >
      <div className="text-sm text-muted-foreground tabular-nums">{children}</div>
      <Button type="button" variant="ghost" className="hidden min-[88rem]:inline-flex" aria-pressed={extra} onClick={() => setExtra(!extra)}>
        {extra ? (
          <Minimize2Icon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Maximize2Icon data-icon="inline-start" aria-hidden="true" />
        )}
        {extra ? 'Schmaler anzeigen' : 'Breiter anzeigen'}
      </Button>
    </div>
  )
}

// Die Wahl gilt für alle breiten Tabellen und bleibt im Browser gemerkt.
const STORAGE_KEY = 'vereins-os:tabellen-breit'
const listeners = new Set<() => void>()
let current = readExtra()

function readExtra(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function isExtra() {
  return current
}

function setExtra(extra: boolean) {
  current = extra
  try {
    window.localStorage.setItem(STORAGE_KEY, extra ? '1' : '0')
  } catch {
    // ohne Speicher gilt die Wahl nur bis zum Neuladen
  }
  listeners.forEach((listener) => listener())
}
