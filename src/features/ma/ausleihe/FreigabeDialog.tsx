import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Loan } from '@/features/ma/ausleihen'
import { minus } from '@/features/ma/betraege'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { FormField } from '@/features/ma/shared/formular'
import { formatEuro } from '@/lib/format'
import { parseEuro } from '@/lib/money'
import { useAction } from '@/lib/useAction'

// US-MA-30 AK1 bis AK4 (spec.md MA C5.2, R40, R49): Kaution ganz oder mit Einbehalt freigeben; Offenes wird verrechnet.
export function FreigabeDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const { retain_max: max, open_amount: openAmount } = loan.finance
  // Rückzahlung = Eingänge − Gebühr − Überziehungsgebühr − Einbehalt (C5.2)
  const refund = Math.max(0, minus(loan.fee_paid + loan.deposit_paid, (loan.finance.fee_due ?? 0) + (loan.late_fee ?? 0)))
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const { pending, error, setError, run } = useAction()
  const retained = amount.trim() ? parseEuro(amount) : 0

  async function save() {
    if (retained === null) return setError(MA_MESSAGES.invalidAmount)
    if (retained > 0 && !reason.trim()) return setError(MA_MESSAGES.reasonRequired)
    const args = { p_id: loan.id, p_retained: retained, p_reason: retained > 0 ? reason.trim() : null }
    if (!(await run(() => maRpc('ma_release_deposit', args, 'amount')))) return
    toast.success('Kaution freigegeben.')
    onDone()
  }

  return (
    <FormDialog
      touch
      title="Kaution freigeben"
      description={`Eingegangen: ${formatEuro(loan.deposit_paid)} Kaution.${openAmount > 0 ? ` Offene Gebühren von ${formatEuro(openAmount)} werden verrechnet.` : ''}`}
      submitLabel="Kaution freigeben"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <FormField id="ma-retained" label="Einbehalten für Schaden oder Verlust (optional)" hint={`Höchstens ${formatEuro(max)}`}>
        <Input id="ma-retained" inputMode="decimal" autoComplete="off" placeholder="0,00" className="h-11 sm:h-8" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </FormField>
      {retained !== null && retained > 0 && (
        <FormField id="ma-retained-reason" label="Grund">
          <Textarea id="ma-retained-reason" className="min-h-20" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormField>
      )}
      {retained !== null && retained <= max && (
        <p role="status" className="text-sm font-medium">
          Zurückzuzahlen: {formatEuro(minus(refund, retained))}
        </p>
      )}
    </FormDialog>
  )
}
