import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

type Props = { piece: { id: string; number: string }; onClose: () => void; onDone: () => void }

// Nummer eines Stücks ändern (Product Owner 23.12.2026): frei wählbar, z. B. „KG-01“, im ganzen Bestand eindeutig.
export function NummerDialog({ piece, onClose, onDone }: Props) {
  const [number, setNumber] = useState(piece.number)
  const { pending, error, setError, run } = useAction()

  async function save() {
    const value = number.trim()
    if (!value) return setError(MA_MESSAGES.numberInvalid)
    if (value === piece.number) return onClose()
    const res = await run(() => maRpc<string>('ma_set_piece_number', { p_piece: piece.id, p_number: value }, 'piece-number'))
    if (!res) return
    toast.success(`Nummer geändert auf ${res.data}.`)
    onDone()
  }

  return (
    <FormDialog title="Nummer ändern" description={`Stück ${piece.number}`} submitLabel="Speichern" pending={pending} error={error} onSubmit={save} onClose={onClose}>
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
    </FormDialog>
  )
}
