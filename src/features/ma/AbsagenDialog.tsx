import { useState } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

// US-MA-18 (spec.md MA B6.3, R28): Ausleihe absagen, Grund optional; nicht umkehrbar.
// Eigene Hülle statt FormDialog: Die Aktion heißt selbst „Absagen“, deshalb „Zurück“ statt „Abbrechen“.
export function AbsagenDialog({ loanId, open, onClose, onDone }: { loanId: string; open: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const { pending, error, run } = useAction()

  async function cancel() {
    if (!(await run(() => maRpc('ma_cancel_loan', { p_id: loanId, p_reason: reason })))) return
    toast.success('Ausleihe abgesagt.')
    onDone()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ausleihe absagen?</DialogTitle>
          <DialogDescription>Die Stücke werden wieder frei.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-cancel-reason">Grund (optional)</Label>
          <Textarea id="ma-cancel-reason" className="min-h-24" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <FormError text={error} />
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Zurück
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => void cancel()}>
            {pending ? 'Wird abgesagt …' : 'Absagen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
