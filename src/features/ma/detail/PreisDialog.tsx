import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MA_MESSAGES } from '@/features/ma/errors'
import { euroInput } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { parseEuro } from '@/lib/money'
import { useAction } from '@/lib/useAction'

type Props = { pieces: { id: string; number: string; purchase_price: number | null }[]; onClose: () => void; onDone: () => void }

// US-MA-20 (spec.md MA B6.5, R26): Anschaffungspreis für ausgewählte Stücke; leer löscht den Preis.
export function PreisDialog({ pieces, onClose, onDone }: Props) {
  const same = new Set(pieces.map((p) => p.purchase_price)).size === 1
  const [price, setPrice] = useState(same ? euroInput(pieces[0].purchase_price) : '')
  const { pending, error, setError, run } = useAction()

  async function save() {
    const value = price.trim() ? parseEuro(price) : null
    if (price.trim() && value === null) return setError(MA_MESSAGES.invalidPrice)
    if (!(await run(() => maRpc('ma_set_purchase_price', { p_pieces: pieces.map((p) => p.id), p_price: value }, 'amount')))) return
    toast.success(value === null ? 'Anschaffungspreis entfernt.' : 'Anschaffungspreis eingetragen.')
    onDone()
  }

  return (
    <FormDialog
      title="Anschaffungspreis eintragen"
      description={pieces.length === 1 ? `Stück ${pieces[0].number}` : `${pieces.length} Stücke (${pieces.map((p) => p.number).join(', ')})`}
      submitLabel="Eintragen"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-price">Preis je Stück (€)</Label>
        <Input id="ma-price" inputMode="decimal" className="h-11 w-32 sm:h-8" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(error)} />
        <p className="text-xs text-muted-foreground">leer = kein Preis</p>
      </div>
    </FormDialog>
  )
}
