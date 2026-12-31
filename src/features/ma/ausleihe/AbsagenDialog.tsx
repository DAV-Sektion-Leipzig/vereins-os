import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { checkboxClassName } from '@/features/ma/shared/ui'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { Loan } from '@/features/ma/ausleihen'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

// US-MA-18 (spec.md MA B6.3, R28): Ausleihe absagen, Grund optional; nicht umkehrbar. US-MA-41 AK3, AK4 (D7.2): bei
// Reservierungen von der Homepage mit E-Mail und Grund; eine unbestätigte Anfrage wird gelöscht, ohne E-Mail (A73).
export function AbsagenDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const requested = loan.status === 'requested'
  const canNotify = !requested && loan.source === 'homepage' && Boolean(loan.borrower_email)
  const [reason, setReason] = useState('')
  const [notify, setNotify] = useState(canNotify)
  const { pending, error, setError, run } = useAction()

  async function cancel() {
    if (notify && !reason.trim()) return setError(MA_MESSAGES.reasonRequired)
    if (!(await run(() => maRpc('ma_cancel_loan', { p_id: loan.id, p_reason: reason, p_notify: notify })))) return
    toast.success(requested ? 'Anfrage abgesagt und gelöscht.' : 'Ausleihe abgesagt.')
    onDone()
  }

  return (
    <FormDialog
      title={requested ? 'Anfrage absagen?' : 'Ausleihe absagen?'}
      description={
        requested
          ? 'Die Stücke werden wieder frei. Die Anfrage wird mit allen Angaben gelöscht. Das Mitglied bekommt keine E-Mail.'
          : 'Die Stücke werden wieder frei.'
      }
      submitLabel="Absagen"
      pendingLabel="Wird abgesagt …"
      cancelLabel="Zurück"
      destructive
      pending={pending}
      error={error}
      onSubmit={cancel}
      onClose={onClose}
    >
      {canNotify && (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:min-h-0">
          <input type="checkbox" className={checkboxClassName} checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          Per E-Mail Bescheid geben
        </label>
      )}
      {!requested && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-cancel-reason">{notify ? 'Grund' : 'Grund (optional)'}</Label>
          <Textarea
            id="ma-cancel-reason"
            className="min-h-24"
            maxLength={500}
            value={reason}
            aria-describedby={notify ? 'ma-cancel-hint' : undefined}
            onChange={(e) => setReason(e.target.value)}
          />
          {notify && (
            <p id="ma-cancel-hint" className="text-xs text-muted-foreground">
              Das Mitglied liest den Grund in der E-Mail.
            </p>
          )}
        </div>
      )}
    </FormDialog>
  )
}
