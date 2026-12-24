import { useState } from 'react'
import { FormDialog } from '@/components/FormDialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EZ_MESSAGES } from '@/features/ez/errors'
import { ezRpc } from '@/features/ez/shared/rpc'
import { useAction } from '@/lib/useAction'

const REASON_MAX = 500

// T031 (US-EZ-22, R22, R23): Absagen mit Pflichtfeld „Grund“ (1–500 Zeichen); nur ohne anwesende Personen.
export function AbsageDialog({ eventId, onClose, onDone }: { eventId: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const { pending, error, setError, run } = useAction()
  const trimmed = reason.trim()

  async function save() {
    if (!trimmed || trimmed.length > REASON_MAX) return setError(EZ_MESSAGES.cancelReason)
    if (await run(() => ezRpc('ez_cancel_event', { p_id: eventId, p_reason: trimmed }))) onDone()
  }

  return (
    <FormDialog
      title="Einsatz absagen"
      description="Der Einsatz bleibt mit dem Kennzeichen „abgesagt“ sichtbar und zählt nicht für die Abrechnung. Die Absage kann zurückgenommen werden."
      submitLabel="Absagen"
      pendingLabel="Wird abgesagt …"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="ez-cancel-reason">Grund</Label>
        <Textarea
          id="ez-cancel-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={REASON_MAX}
          rows={3}
          required
          aria-invalid={error ? true : undefined}
        />
        <span className="text-xs text-muted-foreground tabular-nums">
          {trimmed.length}/{REASON_MAX}
        </span>
      </div>
    </FormDialog>
  )
}
