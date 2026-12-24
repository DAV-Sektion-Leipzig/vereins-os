import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/features/gr/shared/ui'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'

type Props = { piece: { id: string; number: string } | null; onClose: () => void; onDone: () => void }

// Nummer eines Stücks ändern (Product Owner 23.12.2026): frei wählbar, z. B. „KG-01“, im ganzen Bestand eindeutig.
export function NummerDialog({ piece, onClose, onDone }: Props) {
  const [number, setNumber] = useState(piece?.number ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!piece) return
    const value = number.trim()
    if (!value) return setError(MA_MESSAGES.numberInvalid)
    if (value === piece.number) return onClose()
    setBusy(true)
    const res = await maRpc<string>('ma_set_piece_number', { p_piece: piece.id, p_number: value }, 'piece-number')
    setBusy(false)
    if (res.error !== null) return setError(res.error)
    toast.success(`Nummer geändert auf ${res.data}.`)
    onDone()
  }

  return (
    <Dialog open={piece !== null} onOpenChange={(o) => !o && !busy && onClose()}>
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
            <DialogTitle>Nummer ändern</DialogTitle>
            <DialogDescription>Stück {piece?.number}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ma-piece-number">Neue Nummer</Label>
            <Input
              id="ma-piece-number"
              autoFocus
              maxLength={20}
              className="h-11 w-40 sm:h-8"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby="ma-piece-number-hint"
            />
            <p id="ma-piece-number-hint" className="text-xs text-muted-foreground">
              z. B. KG-01; jede Nummer gibt es im ganzen Bestand nur einmal
            </p>
          </div>
          <FormError text={error} />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Wird gespeichert …' : 'Speichern'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
