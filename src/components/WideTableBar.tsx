import type { ReactNode } from 'react'
import { Maximize2Icon, Minimize2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLayoutWidth, useWideTable } from '@/components/layout/layoutWidth'

type Props = {
  /** Links in der Zeile, z. B. die Anzahl der Einträge. */
  children?: ReactNode
}

// Zeile über einer breiten Tabelle: meldet sie beim Rahmen an (80rem) und bietet „Breiter anzeigen“ bis 1512 px.
// Der Knopf erscheint erst ab 88rem Fensterbreite, darunter brächte er nichts.
export function WideTableBar({ children }: Props) {
  useWideTable()
  const ctx = useLayoutWidth()
  if (!children && !ctx) return null
  // Ohne Inhalt links nur dort zeigen, wo der Knopf erscheint, sonst bliebe eine leere Zeile
  return (
    <div className={children ? 'flex min-h-8 items-center justify-between gap-3' : 'hidden min-h-8 items-center justify-end gap-3 min-[88rem]:flex'}>
      <div className="text-sm text-muted-foreground tabular-nums">{children}</div>
      {ctx && (
        <Button
          type="button"
          variant="ghost"
          className="hidden min-[88rem]:inline-flex"
          aria-pressed={ctx.extra}
          onClick={() => ctx.setExtra(!ctx.extra)}
        >
          {ctx.extra ? (
            <Minimize2Icon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Maximize2Icon data-icon="inline-start" aria-hidden="true" />
          )}
          {ctx.extra ? 'Schmaler anzeigen' : 'Breiter anzeigen'}
        </Button>
      )}
    </div>
  )
}
