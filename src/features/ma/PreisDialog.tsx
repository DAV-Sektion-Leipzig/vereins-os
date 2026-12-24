import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/features/gr/shared/ui'
import { MA_MESSAGES } from '@/features/ma/errors'
import { euroInput } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { parseEuro } from '@/lib/money'

type Props = { open: boolean; pieces: { id: string; number: string; purchase_price: number | null }[]; onClose: () => void; onDone: () => void }

// US-MA-20 (spec.md MA B6.5, R26): Anschaffungspreis für ausgewählte Stücke; leer löscht den Preis.
export function PreisDialog({ open, pieces, onClose, onDone }: Props) {
  const same = new Set(pieces.map((p) => p.purchase_price)).size === 1
  const [price, setPrice] = useState(same ? euroInput(pieces[0].purchase_price) : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    const value = price.trim() ? parseEuro(price) : null
    if (price.trim() && value === null) return setError(MA_MESSAGES.invalidPrice)
    setBusy(true)
    const res = await maRpc('ma_set_purchase_price', { p_pieces: pieces.map((p) => p.id), p_price: value }, 'amount')
    setBusy(false)
    if (res.error !== null) return setError(res.error)
    toast.success(value === null ? 'Anschaffungspreis entfernt.' : 'Anschaffungspreis eingetragen.')
    onDone()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <DialogHeader>
            <DialogTitle>Anschaffungspreis eintragen</DialogTitle>
            <DialogDescription>{pieces.length === 1 ? `Stück ${pieces[0].number}` : `${pieces.length} Stücke (${pieces.map((p) => p.number).join(', ')})`}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ma-price">Preis je Stück (€)</Label>
            <Input id="ma-price" inputMode="decimal" className="h-11 w-32 sm:h-8" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(error)} />
            <p className="text-xs text-muted-foreground">leer = kein Preis</p>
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
