import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

// US-MA-18 (spec.md MA B6.3, R28): Ausleihe absagen, Grund optional; nicht umkehrbar.
export function AbsagenDialog({ loanId, open, onClose, onDone }: { loanId: string; open: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const { pending, error, setError, run } = useAction()

  async function cancel() {
    if (!(await run(() => maRpc('ma_cancel_loan', { p_id: loanId, p_reason: reason })))) return
    toast.success('Ausleihe abgesagt.')
    onDone()
  }

  return (
    <FormDialog
      open={open}
      title="Ausleihe absagen?"
      description="Die Stücke werden wieder frei."
      submitLabel="Absagen"
      pendingLabel="Wird abgesagt …"
      cancelLabel="Zurück"
      destructive
      pending={pending}
      error={error}
      onSubmit={cancel}
      onClose={() => {
        setError(null)
        onClose()
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-cancel-reason">Grund (optional)</Label>
        <Textarea id="ma-cancel-reason" className="min-h-24" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </FormDialog>
  )
}
