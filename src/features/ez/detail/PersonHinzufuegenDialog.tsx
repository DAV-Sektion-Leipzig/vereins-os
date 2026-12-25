import { useState } from 'react'
import { FormDialog } from '@/components/FormDialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { ROLE_LABELS, type EventKind, type Role } from '@/features/ez/labels'
import { AktivenSuche, type ActivePerson } from '@/features/ez/shared/AktivenSuche'
import type { EzResult } from '@/features/ez/shared/rpc'
import { personName } from '@/lib/format'
import { useAction } from '@/lib/useAction'

type Props = {
  kind: EventKind
  excludeIds: string[]
  onClose: () => void
  onAdd: (personId: string, role: Role) => Promise<EzResult<unknown>>
  onDone: () => void
}

// T029 (US-EZ-10): Spontane Person vor Ort ergänzen (Suche „Aktive“, R20); Rolle Helfer:in beim Arbeitseinsatz,
// Trainer:in bei Kurs und Tour vorbelegt und änderbar; Stand „anwesend“.
export function PersonHinzufuegenDialog({ kind, excludeIds, onClose, onAdd, onDone }: Props) {
  const [person, setPerson] = useState<ActivePerson | null>(null)
  const [role, setRole] = useState<Role>(kind === 'work_assignment' ? 'helper' : 'trainer')
  const { pending, error, run } = useAction()

  async function add() {
    if (person && (await run(() => onAdd(person.id, role)))) onDone()
  }

  return (
    <FormDialog
      title="Person hinzufügen"
      description="Die Person wird als anwesend eingetragen."
      submitLabel="Hinzufügen"
      pendingLabel="Wird eingetragen …"
      submitDisabled={!person}
      pending={pending}
      error={error}
      onSubmit={add}
      onClose={onClose}
    >
      {person ? (
        <>
          <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
            <span className="font-medium">{personName(person)}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPerson(null)} disabled={pending}>
              Ändern
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ez-add-role">Rolle</Label>
            <Select compact id="ez-add-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {(['trainer', 'helper'] as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>
        </>
      ) : (
        <AktivenSuche label="Person suchen" excludeIds={excludeIds} onSelect={setPerson} />
      )}
    </FormDialog>
  )
}
