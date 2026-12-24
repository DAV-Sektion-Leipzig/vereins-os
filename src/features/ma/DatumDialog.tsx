import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/features/gr/shared/ui'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { todayIso } from '@/lib/format'

export type DateKind = 'inspection' | 'purchase'

type Props = { kind: DateKind | null; pieceIds: string[]; numbers: string[]; onClose: () => void; onDone: () => void }

// US-MA-08 (spec.md MA 6.4, R13): Prüfung (Standard heute) bzw. Anschaffung für ausgewählte Stücke.
export function DatumDialog({ kind, pieceIds, numbers, onClose, onDone }: Props) {
  const [date, setDate] = useState(kind === 'inspection' ? todayIso() : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > todayIso()) return setError(kind === 'purchase' ? MA_MESSAGES.purchaseFuture : MA_MESSAGES.inspectionFuture)
    setBusy(true)
    const res = await maRpc(
      'ma_set_dates',
      {
        p_pieces: pieceIds,
        p_purchased_on: kind === 'purchase' ? date : null,
        p_last_inspection_on: kind === 'inspection' ? date : null,
        p_set_purchase: kind === 'purchase',
        p_set_inspection: kind === 'inspection',
      },
      kind ?? undefined,
    )
    setBusy(false)
    if (res.error !== null) return setError(res.error)
    toast.success(kind === 'inspection' ? 'Prüfung eingetragen.' : 'Anschaffung eingetragen.')
    onDone()
  }

  const title = kind === 'inspection' ? 'Prüfung eintragen' : 'Anschaffung eintragen'
  const which = numbers.length === 1 ? `Stück ${numbers[0]}` : `${numbers.length} Stücke (${numbers.join(', ')})`

  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{which}. Ausgesonderte Stücke werden übersprungen.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ma-date">{kind === 'inspection' ? 'Datum der Prüfung' : 'Angeschafft am'}</Label>
            <Input id="ma-date" type="date" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} className="h-11 w-44 sm:h-8" />
          </div>
          <FormError text={error} />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Wird gespeichert …' : 'Eintragen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
