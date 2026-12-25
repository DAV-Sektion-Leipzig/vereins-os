import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import type { Loan } from '@/features/ma/ausleihen'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

// US-MA-34 (spec.md MA C4, A47, A56): versehentliche Ausgabe oder Rücknahme zurücksetzen.
export function ZuruecksetzenDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const { pending, error, run } = useAction()
  const issued = loan.status === 'issued'

  async function reset() {
    if (!(await run(() => maRpc(issued ? 'ma_reset_issue' : 'ma_reset_return', { p_id: loan.id })))) return
    toast.success(issued ? 'Ausgabe zurückgesetzt.' : 'Rücknahme zurückgesetzt.')
    onDone()
  }

  return (
    <ConfirmDialog
      title={issued ? 'Ausgabe zurücksetzen?' : 'Rücknahme zurücksetzen?'}
      confirmLabel="Zurücksetzen"
      pendingLabel="Wird zurückgesetzt …"
      pending={pending}
      error={error}
      onConfirm={reset}
      onClose={onClose}
    >
      {issued
        ? 'Die Ausleihe ist danach wieder reserviert. Bestätigte Eingänge bleiben, die Beträge werden neu berechnet.'
        : 'Die Ausleihe ist danach wieder ausgegeben. Überziehungsgebühr, Einbehalt und Freigabe der Kaution werden gelöscht. Geänderte Zustände der Stücke bleiben bestehen.'}
    </ConfirmDialog>
  )
}
