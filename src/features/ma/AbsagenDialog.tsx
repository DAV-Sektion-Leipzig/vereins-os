import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { FormError } from '@/features/gr/shared/ui'
import { maRpc } from '@/features/ma/rpc'
import { textareaClassName } from '@/features/ma/ui'

// US-MA-18 (spec.md MA B6.3, R28): Ausleihe absagen, Grund optional; nicht umkehrbar.
export function AbsagenDialog({ loanId, open, onClose, onDone }: { loanId: string; open: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function cancel() {
    setBusy(true)
    const res = await maRpc('ma_cancel_loan', { p_id: loanId, p_reason: reason })
    setBusy(false)
    if (res.error !== null) return setError(res.error)
    toast.success('Ausleihe abgesagt.')
    onDone()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ausleihe absagen?</DialogTitle>
          <DialogDescription>Die Stücke werden wieder frei.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-cancel-reason">Grund (optional)</Label>
          <textarea id="ma-cancel-reason" className={textareaClassName} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <FormError text={error} />
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Zurück
          </Button>
          <Button variant="destructive" disabled={busy} onClick={() => void cancel()}>
            {busy ? 'Wird abgesagt …' : 'Absagen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
