import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Loan } from '@/features/ma/ausleihen'
import { MA_MESSAGES } from '@/features/ma/errors'
import { FormField } from '@/features/ma/shared/formular'
import { maRpc } from '@/features/ma/rpc'
import { formatDate, formatEuro, todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

export type ReceiptKind = 'fee' | 'deposit'

const TITLES: Record<ReceiptKind, string> = { fee: 'Eingang der Gebühr', deposit: 'Eingang der Kaution' }

// US-MA-25, -26 AK11 (spec.md MA C6.3): Eingang per Überweisung bestätigen; zurücknehmen nur vor der Ausgabe.
export function EingangZeile({ loan, kind, busy, onChanged }: { loan: Loan; kind: ReceiptKind; busy: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const { pending, error, run } = useAction()
  const paid = kind === 'fee' ? loan.fee_paid : loan.deposit_paid
  const paidOn = kind === 'fee' ? loan.fee_paid_on : loan.deposit_paid_on
  const due = kind === 'fee' ? loan.finance.open_amount : loan.finance.open_deposit

  async function undo() {
    if (!(await run(() => maRpc('ma_undo_receipt', { p_id: loan.id, p_kind: kind })))) return
    toast.success('Eingang zurückgenommen.')
    onChanged()
  }

  return (
    <div className="flex flex-col gap-1">
      {paid > 0 && (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {formatEuro(paid)} eingegangen{paidOn && ` am ${formatDate(paidOn)}`}
          </span>
          {loan.status === 'reserved' && (
            <Button variant="outline" className="h-11 sm:h-7" disabled={pending || busy} aria-label={`${TITLES[kind]} zurücknehmen`} onClick={undo}>
              zurücknehmen
            </Button>
          )}
        </span>
      )}
      {due > 0 && loan.status !== 'cancelled' && (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium">{formatEuro(due)} offen</span>
          <Button variant="outline" className="h-11 sm:h-7" disabled={busy} aria-label={`${TITLES[kind]} bestätigen`} onClick={() => setOpen(true)}>
            Eingang bestätigen
          </Button>
        </span>
      )}
      <FormError text={error} />
      {open && (
        <EingangDialog
          loanId={loan.id}
          kind={kind}
          amount={due}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false)
            onChanged()
          }}
        />
      )}
    </div>
  )
}

function EingangDialog({ loanId, kind, amount, onClose, onDone }: { loanId: string; kind: ReceiptKind; amount: number; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(todayIso())
  const { pending, error, setError, run } = useAction()

  async function save() {
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > todayIso()) return setError(MA_MESSAGES.loanDateFuture)
    if (!(await run(() => maRpc('ma_confirm_receipt', { p_id: loanId, p_kind: kind, p_on: date }, 'loan')))) return
    toast.success('Eingang bestätigt.')
    onDone()
  }

  return (
    <FormDialog touch title={`${TITLES[kind]} bestätigen`} description={`${formatEuro(amount)} sind eingegangen.`} submitLabel="Bestätigen" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      <FormField id="ma-receipt-date" label="Eingegangen am">
        <Input id="ma-receipt-date" type="date" max={todayIso()} className="h-11 sm:h-8 sm:w-44" value={date} onChange={(e) => setDate(e.target.value)} />
      </FormField>
    </FormDialog>
  )
}
