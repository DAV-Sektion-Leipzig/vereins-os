import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormError } from '@/features/gr/shared/ui'
import type { Condition } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { ConditionBadge } from '@/features/ma/ui'
import { formatDateTime } from '@/lib/format'

type Entry = { condition: Condition; note: string | null; recorded_at: string; recorded_by_name: string }

// US-MA-07 (spec.md MA 6.4, A11): Verlauf eines Stücks, neueste oben, mit Anzeigename der erfassenden Person.
export function VerlaufDialog({ piece, onClose }: { piece: { id: string; number: number } | null; onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!piece) return
    let active = true
    maRpc<Entry[]>('ma_piece_history', { p_piece: piece.id }).then((res) => {
      if (!active) return
      if (res.error !== null) setError(res.error)
      else setEntries(res.data)
    })
    return () => {
      active = false
    }
  }, [piece])

  return (
    <Dialog open={piece !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Verlauf Stück {piece?.number}</DialogTitle>
          <DialogDescription>Änderungen am Zustand, neueste oben.</DialogDescription>
        </DialogHeader>
        <FormError text={error} />
        {!entries && !error && (
          <p role="status" className="text-sm text-muted-foreground">
            Wird geladen …
          </p>
        )}
        {entries && (
          <ol className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
            {entries.map((e, i) => (
              <li key={i} className="flex flex-col gap-1 border-l-2 pl-3">
                <span className="flex flex-wrap items-center gap-2">
                  <ConditionBadge condition={e.condition} />
                  <span className="text-xs text-muted-foreground tabular-nums">{formatDateTime(e.recorded_at)}</span>
                </span>
                {e.note && <span className="text-sm">{e.note}</span>}
                <span className="text-xs text-muted-foreground">erfasst von {e.recorded_by_name}</span>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  )
}
