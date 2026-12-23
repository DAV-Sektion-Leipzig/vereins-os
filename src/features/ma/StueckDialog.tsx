import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { selectClassName } from '@/features/gr/shared/ui'
import type { StockPiece } from '@/features/ma/ausleihen'
import { CONDITION_LABELS, formatPeriod, pieceLabel } from '@/features/ma/labels'
import { checkboxClassName } from '@/features/ma/ui'
import { isUsable, type Occupancy, type Period } from '@/features/ma/zeitraum'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onClose: () => void
  stock: StockPiece[]
  taken: ReadonlyMap<string, Occupancy>
  period: Period
  chosen: string[]
  onToggle: (id: string) => void
}

// US-MA-16 (spec.md MA B6.3): Material wählen, dann freie Stücke; belegte und defekte ausgegraut mit Grund.
export function StueckDialog({ open, onClose, stock, taken, period, chosen, onToggle }: Props) {
  const [material, setMaterial] = useState('')
  const inStock = useMemo(() => stock.filter((p) => p.condition !== 'retired'), [stock])
  const isFree = (p: StockPiece) => isUsable(p.condition) && !taken.has(p.id)

  const categories = useMemo(() => {
    const map = new Map<string, Map<string, StockPiece[]>>()
    for (const p of inStock) {
      const own = map.get(p.category_name) ?? new Map<string, StockPiece[]>()
      own.set(p.material_id, [...(own.get(p.material_id) ?? []), p])
      map.set(p.category_name, own)
    }
    return map
  }, [inStock])

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Stück hinzufügen</DialogTitle>
          <DialogDescription>{formatPeriod(period.from, period.to)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-add-material">Material</Label>
          <select id="ma-add-material" className={cn(selectClassName, 'h-11 sm:h-8 sm:w-full sm:max-w-none')} value={material} onChange={(e) => setMaterial(e.target.value)}>
            <option value="">Bitte wählen</option>
            {[...categories].map(([name, materials]) => (
              <optgroup key={name} label={name}>
                {[...materials].map(([id, pieces]) => (
                  <option key={id} value={id}>
                    {pieces[0].material_name} (frei {pieces.filter(isFree).length} von {pieces.length})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        {material && (
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border" aria-label="Stücke">
            {inStock
              .filter((p) => p.material_id === material)
              .map((p) => {
                const other = taken.get(p.id)
                const inCart = chosen.includes(p.id)
                const free = isFree(p)
                return (
                  <li key={p.id}>
                    <label className={cn('flex min-h-11 items-center gap-3 px-3 py-1.5 text-sm', free || inCart ? 'cursor-pointer' : 'text-muted-foreground')}>
                      <input type="checkbox" className={checkboxClassName} disabled={!free && !inCart} checked={inCart} onChange={() => onToggle(p.id)} />
                      <span className="font-medium tabular-nums">{pieceLabel(p)}</span>
                      <span className="ml-auto text-right">
                        {!isUsable(p.condition) ? CONDITION_LABELS[p.condition] : other ? `belegt ${formatPeriod(other.starts_on, other.ends_on)}` : CONDITION_LABELS[p.condition]}
                      </span>
                    </label>
                  </li>
                )
              })}
          </ul>
        )}
        <DialogFooter>
          <Button onClick={onClose}>Fertig</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
