import { useState } from 'react'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { timeLabel, type TrainingTime } from '@/features/gr/gruppen/detail'
import { TrainingTimeFields } from '@/features/gr/gruppen/GruppeFormular'
import { grRpc } from '@/features/gr/shared/rpc'
import { MESSAGES } from '@/lib/errors'
import { formatClock, formatDate, todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

export type TrainingTimeMode = { kind: 'add' } | { kind: 'change'; time: TrainingTime } | { kind: 'end'; time: TrainingTime }

// T029, T056 (US-GR-18, R18, R19, A13): Trainingszeit hinzufügen, „Ändern ab“ oder beenden. Je Wochentag höchstens
// eine gültige Trainingszeit; die Datenbank lehnt eine zweite ab (GR_TRAINING_TIME_WEEKDAY_EXISTS). Wochentag und Uhrzeit
// einer gespeicherten Trainingszeit sind nicht änderbar; „Ändern ab“ beendet sie am Vortag und legt eine neue an.
export function TrainingszeitDialog({
  groupId,
  mode,
  onClose,
  onDone,
}: {
  groupId: string
  mode: TrainingTimeMode
  onClose: () => void
  onDone: () => void
}) {
  const old = mode.kind === 'add' ? null : mode.time
  const [weekday, setWeekday] = useState(old ? String(old.weekday) : '')
  const [starts, setStarts] = useState(old ? formatClock(old.starts_at) : '')
  const [ends, setEnds] = useState(old ? formatClock(old.ends_at) : '')
  const [validFrom, setValidFrom] = useState(todayIso())
  const [validTo, setValidTo] = useState(mode.kind === 'end' ? (mode.time.valid_to ?? todayIso()) : '')
  const { pending, error, setError, run } = useAction()

  async function save() {
    if (mode.kind !== 'end') {
      if (!weekday || !starts || !ends || !validFrom) return setError(MESSAGES.grTrainingTimeRequired)
      if (ends <= starts) return setError(MESSAGES.grTrainingTimeEnd)
    }
    if (mode.kind === 'add' && validTo && validTo < validFrom) return setError(MESSAGES.validRange)

    const send = () =>
      mode.kind === 'add'
        ? grRpc('gr_add_training_time', {
            p_group: groupId,
            p_weekday: Number(weekday),
            p_starts: starts,
            p_ends: ends,
            p_valid_from: validFrom,
            p_valid_to: validTo || null,
          })
        : mode.kind === 'change'
          ? grRpc('gr_change_training_time', {
              p_id: mode.time.id,
              p_from: validFrom,
              p_weekday: Number(weekday),
              p_starts: starts,
              p_ends: ends,
            })
          : grRpc('gr_end_training_time', { p_id: mode.time.id, p_valid_to: validTo || null })
    if (await run(send)) onDone()
  }

  const title = mode.kind === 'add' ? 'Trainingszeit hinzufügen' : mode.kind === 'change' ? 'Trainingszeit ändern ab' : 'Trainingszeit beenden'
  const description =
    mode.kind === 'add'
      ? 'Wochentag und Uhrzeit sind nach dem Speichern nicht mehr änderbar, nur über „Ändern ab“.'
      : mode.kind === 'change'
        ? `${timeLabel(mode.time)} (gültig von ${formatDate(mode.time.valid_from)}) endet am Vortag; ab dem Datum gilt die neue Zeit.`
        : `${timeLabel(mode.time)} (gültig von ${formatDate(mode.time.valid_from)})`

  return (
    <FormDialog title={title} description={description} size="lg" submitLabel="Speichern" pendingLabel="Speichern …" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      {mode.kind !== 'end' && (
        <TrainingTimeFields
          weekday={weekday}
          setWeekday={setWeekday}
          starts={starts}
          setStarts={setStarts}
          ends={ends}
          setEnds={setEnds}
          validFrom={validFrom}
          setValidFrom={setValidFrom}
          validFromLabel={mode.kind === 'change' ? 'ändern ab' : 'gültig von'}
        />
      )}
      {mode.kind !== 'change' && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="gr-tt-to">{mode.kind === 'add' ? 'gültig bis (optional)' : 'gültig bis'}</Label>
          <Input id="gr-tt-to" type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="sm:w-44" />
        </div>
      )}
    </FormDialog>
  )
}
