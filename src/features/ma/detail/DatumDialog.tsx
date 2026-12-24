import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

export type DateKind = 'inspection' | 'purchase'

type Props = { kind: DateKind; pieceIds: string[]; numbers: string[]; onClose: () => void; onDone: () => void }

// US-MA-08 (spec.md MA 6.4, R13): Prüfung (Standard heute) bzw. Anschaffung für ausgewählte Stücke.
export function DatumDialog({ kind, pieceIds, numbers, onClose, onDone }: Props) {
  const [date, setDate] = useState(kind === 'inspection' ? todayIso() : '')
  const { pending, error, setError, run } = useAction()

  async function save() {
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > todayIso()) return setError(kind === 'purchase' ? MA_MESSAGES.purchaseFuture : MA_MESSAGES.inspectionFuture)
    const args = {
      p_pieces: pieceIds,
      p_purchased_on: kind === 'purchase' ? date : null,
      p_last_inspection_on: kind === 'inspection' ? date : null,
      p_set_purchase: kind === 'purchase',
      p_set_inspection: kind === 'inspection',
    }
    if (!(await run(() => maRpc('ma_set_dates', args, kind)))) return
    toast.success(kind === 'inspection' ? 'Prüfung eingetragen.' : 'Anschaffung eingetragen.')
    onDone()
  }

  const which = numbers.length === 1 ? `Stück ${numbers[0]}` : `${numbers.length} Stücke (${numbers.join(', ')})`

  return (
    <FormDialog
      title={kind === 'inspection' ? 'Prüfung eintragen' : 'Anschaffung eintragen'}
      description={`${which}. Ausgesonderte Stücke werden übersprungen.`}
      submitLabel="Eintragen"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-date">{kind === 'inspection' ? 'Datum der Prüfung' : 'Angeschafft am'}</Label>
        <Input id="ma-date" type="date" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} className="h-11 w-44 sm:h-8" />
      </div>
    </FormDialog>
  )
}
