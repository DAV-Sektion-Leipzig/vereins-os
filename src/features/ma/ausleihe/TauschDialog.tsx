import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { Select } from '@/components/ui/select'
import { changeLoan, loadOccupancy, type Loan, type StockPiece } from '@/features/ma/ausleihen'
import { formatPeriod, pieceLabel } from '@/features/ma/labels'
import { FormField } from '@/features/ma/shared/formular'
import { isUsable, takenBy, type Occupancy } from '@/features/ma/zeitraum'
import { useAction } from '@/lib/useAction'

type Props = { loan: Loan; piece: StockPiece; stock: StockPiece[]; onClose: () => void; onDone: () => void }

// US-MA-26 AK4 (spec.md MA C5.3): ein Stück der reservierten Ausleihe gegen ein freies tauschen, gleiches Material zuerst.
export function TauschDialog({ loan, piece, stock, onClose, onDone }: Props) {
  const [occupancy, setOccupancy] = useState<Occupancy[] | null | undefined>(undefined)
  const [next, setNext] = useState('')
  const { pending, error, setError, run } = useAction()
  const { id, starts_on: from, ends_on: to } = loan

  useEffect(() => {
    let active = true
    void loadOccupancy({ from, to }).then((rows) => active && setOccupancy(rows))
    return () => {
      active = false
    }
  }, [from, to])

  const groups = useMemo(() => {
    if (!occupancy) return []
    const taken = takenBy(occupancy, { from, to }, id)
    const own = new Set(loan.pieces.map((p) => p.id))
    const map = new Map<string, StockPiece[]>()
    for (const p of stock) {
      if (isUsable(p.condition) && !taken.has(p.id) && !own.has(p.id)) map.set(p.material_id, [...(map.get(p.material_id) ?? []), p])
    }
    return [...map].sort(([a], [b]) => Number(b === piece.material_id) - Number(a === piece.material_id)).map(([, pieces]) => pieces)
  }, [occupancy, stock, loan.pieces, id, from, to, piece.material_id])

  async function save() {
    if (!next) return setError('Bitte wähle ein Stück.')
    if (!(await run(() => changeLoan(loan, { pieces: loan.pieces.map((p) => (p.id === piece.id ? next : p.id)) })))) return
    toast.success('Stück getauscht.')
    onDone()
  }

  return (
    <FormDialog
      touch
      title="Stück tauschen"
      description={`Statt ${piece.material_name} ${pieceLabel(piece)}, ${formatPeriod(from, to)}`}
      submitLabel="Tauschen"
      pending={pending}
      error={error}
      submitDisabled={groups.length === 0}
      onSubmit={save}
      onClose={onClose}
    >
      {occupancy === null ? (
        <FormError text="Die freien Stücke konnten nicht geladen werden. Bitte versuche es erneut." />
      ) : occupancy === undefined ? (
        <p className="text-sm text-muted-foreground">Freie Stücke werden geladen …</p>
      ) : groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">In diesem Zeitraum ist kein anderes Stück frei.</p>
      ) : (
        <FormField id="ma-swap" label="Neues Stück">
          <Select id="ma-swap" className="h-11 sm:h-8" value={next} onChange={(e) => setNext(e.target.value)}>
            <option value="">Bitte wählen</option>
            {groups.map((pieces) => (
              <optgroup key={pieces[0].material_id} label={pieces[0].material_name}>
                {pieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {pieceLabel(p)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </FormField>
      )}
    </FormDialog>
  )
}
