import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { loadUpcoming } from '@/features/ma/ausleihen'
import { formatDayMonth, MA_MESSAGES } from '@/features/ma/errors'
import { ACTIVE_CONDITIONS, CONDITION_LABELS, type Condition } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

export type ConditionMode = 'change' | 'retire' | 'restore'

type Props = { mode: ConditionMode; pieceIds: string[]; numbers: string[]; onClose: () => void; onDone: () => void }

const TITLES: Record<ConditionMode, string> = { change: 'Zustand ändern', retire: 'Aussondern', restore: 'Zurückholen' }

// US-MA-07, -10 (spec.md MA 6.4, R12, A3): Zustand für ausgewählte Stücke; aussondern mit Grund; zurückholen (verwalten).
export function ZustandDialog({ mode, pieceIds, numbers, onClose, onDone }: Props) {
  const [condition, setCondition] = useState<Condition>('good')
  const [note, setNote] = useState('')
  const { pending, error, setError, run } = useAction()

  // Hinweis auf laufende und künftige Ausleihen, wenn das Stück ausfällt (US-MA-19 AK3, A19); verhindert nichts
  const [upcoming, setUpcoming] = useState<Map<string, string> | null>(new Map())
  const idsKey = pieceIds.join(',')
  useEffect(() => {
    if (mode === 'restore') return
    let active = true
    void loadUpcoming(idsKey.split(',').filter(Boolean)).then((map) => active && setUpcoming(map))
    return () => {
      active = false
    }
  }, [mode, idsKey])

  const target: Condition = mode === 'retire' ? 'retired' : condition
  const noteRequired = mode !== 'change' || condition === 'defective'

  async function save() {
    if (noteRequired && !note.trim()) return setError(MA_MESSAGES.noteRequired)
    if (!(await run(() => maRpc('ma_set_condition', { p_pieces: pieceIds, p_condition: target, p_note: note })))) return
    toast.success(mode === 'retire' ? 'Ausgesondert.' : mode === 'restore' ? 'Zurückgeholt.' : 'Zustand gespeichert.')
    onDone()
  }

  const which = numbers.length === 1 ? `Stück ${numbers[0]}` : `${numbers.length} Stücke (${numbers.join(', ')})`

  return (
    <FormDialog title={TITLES[mode]} description={which} submitLabel={TITLES[mode]} destructive={mode === 'retire'} pending={pending} error={error} onSubmit={save} onClose={onClose}>
      {mode !== 'retire' && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-condition">Zustand</Label>
          <Select compact id="ma-condition" value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
            {ACTIVE_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-note">{mode === 'retire' ? 'Grund' : noteRequired ? 'Bemerkung' : 'Bemerkung (optional)'}</Label>
        <Textarea id="ma-note" className="min-h-24" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {(target === 'defective' || target === 'retired') && upcoming === null && (
        <FormError text="Laufende und künftige Ausleihen konnten nicht geprüft werden. Schau im Belegungsplan nach, ob das Stück ausgeliehen ist." />
      )}
      {(target === 'defective' || target === 'retired') && upcoming !== null && upcoming.size > 0 && (
        <ul role="status" className="flex flex-col gap-1 rounded-lg bg-status-locked-bg px-3 py-2 text-sm text-status-locked">
          {pieceIds.map((id, i) => {
            const start = upcoming.get(id)
            return start ? <li key={id}>{`Stück Nr. ${numbers[i]} ist ab ${formatDayMonth(start)} ausgeliehen.`}</li> : null
          })}
        </ul>
      )}
    </FormDialog>
  )
}
