import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { FormError, selectClassName } from '@/features/gr/shared/ui'
import { MA_MESSAGES } from '@/features/ma/errors'
import { ACTIVE_CONDITIONS, CONDITION_LABELS, type Condition } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { textareaClassName } from '@/features/ma/ui'

export type ConditionMode = 'change' | 'retire' | 'restore'

type Props = { mode: ConditionMode | null; pieceIds: string[]; numbers: number[]; onClose: () => void; onDone: () => void }

const TITLES: Record<ConditionMode, string> = { change: 'Zustand ändern', retire: 'Aussondern', restore: 'Zurückholen' }

// US-MA-07, -10 (spec.md MA 6.4, R12, A3): Zustand für ausgewählte Stücke; aussondern mit Grund; zurückholen (verwalten).
export function ZustandDialog({ mode, pieceIds, numbers, onClose, onDone }: Props) {
  const [condition, setCondition] = useState<Condition>('good')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const target: Condition = mode === 'retire' ? 'retired' : condition
  const noteRequired = mode !== 'change' || condition === 'defective'

  async function save() {
    if (noteRequired && !note.trim()) return setError(MA_MESSAGES.noteRequired)
    setBusy(true)
    const res = await maRpc('ma_set_condition', { p_pieces: pieceIds, p_condition: target, p_note: note })
    setBusy(false)
    if (res.error !== null) return setError(res.error)
    toast.success(mode === 'retire' ? 'Ausgesondert.' : mode === 'restore' ? 'Zurückgeholt.' : 'Zustand gespeichert.')
    onDone()
  }

  const which = numbers.length === 1 ? `Stück ${numbers[0]}` : `${numbers.length} Stücke (${numbers.join(', ')})`

  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <DialogHeader>
            <DialogTitle>{mode ? TITLES[mode] : ''}</DialogTitle>
            <DialogDescription>{which}</DialogDescription>
          </DialogHeader>
          {mode !== 'retire' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="ma-condition">Zustand</Label>
              <select id="ma-condition" className={selectClassName} value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
                {ACTIVE_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="ma-note">{mode === 'retire' ? 'Grund' : noteRequired ? 'Bemerkung' : 'Bemerkung (optional)'}</Label>
            <textarea id="ma-note" className={textareaClassName} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <FormError text={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Abbrechen
            </Button>
            <Button type="submit" variant={mode === 'retire' ? 'destructive' : 'default'} disabled={busy}>
              {busy ? 'Wird gespeichert …' : mode ? TITLES[mode] : ''}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
