import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Loan } from '@/features/ma/ausleihen'
import { MA_MESSAGES } from '@/features/ma/errors'
import { euroInput, FEE_MISSING } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { FormField } from '@/features/ma/shared/formular'
import { formatEuro } from '@/lib/format'
import { parseEuro } from '@/lib/money'
import { useAction } from '@/lib/useAction'

type Draft = { amount: string; reason: string }

/** Betrag und Grund für die Datenbank; leer oder wie berechnet = kein Betrag von Hand. Bei einem Fehler die Meldung. */
function read({ amount, reason }: Draft, calculated: number | null): { amount: number | null; reason: string | null } | string {
  if (!amount.trim()) return { amount: null, reason: null }
  const value = parseEuro(amount)
  if (value === null) return MA_MESSAGES.invalidAmount
  if (value === calculated) return { amount: null, reason: null }
  return reason.trim() ? { amount: value, reason: reason.trim() } : MA_MESSAGES.reasonRequired
}

// US-MA-25 AK4, AK5 (spec.md MA C6.3, R37, R39): Ausleihgebühr und bis zur Ausgabe auch die Kaution von Hand ändern.
export function BetragDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const { finance } = loan
  const [fee, setFee] = useState<Draft>({ amount: euroInput(finance.fee_due), reason: finance.fee_is_manual ? (loan.fee_reason ?? '') : '' })
  const [deposit, setDeposit] = useState<Draft>({ amount: euroInput(finance.deposit_due), reason: finance.deposit_is_manual ? (loan.deposit_reason ?? '') : '' })
  const { pending, error, setError, run } = useAction()
  const withDeposit = loan.status === 'reserved' && finance.deposit_calc > 0

  async function save() {
    const f = read(fee, finance.fee_calc)
    if (typeof f === 'string') return setError(f)
    const d = withDeposit ? read(deposit, finance.deposit_calc) : { amount: null, reason: null }
    if (typeof d === 'string') return setError(d)
    const args = { p_id: loan.id, p_fee: f.amount, p_fee_reason: f.reason, p_deposit: d.amount, p_deposit_reason: d.reason }
    if (!(await run(() => maRpc('ma_set_loan_amounts', args, 'amount')))) return
    toast.success('Beträge gespeichert.')
    onDone()
  }

  return (
    <FormDialog
      touch
      title="Betrag ändern"
      description="Ein geänderter Betrag braucht einen Grund. Leer gilt der berechnete Betrag."
      submitLabel="Speichern"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <Fields id="ma-fee" label="Ausleihgebühr" calculated={finance.fee_calc} draft={fee} onChange={setFee} />
      {withDeposit && <Fields id="ma-deposit" label="Kaution" calculated={finance.deposit_calc} draft={deposit} onChange={setDeposit} />}
    </FormDialog>
  )
}

function Fields({ id, label, calculated, draft, onChange }: { id: string; label: string; calculated: number | null; draft: Draft; onChange: (d: Draft) => void }) {
  const amount = parseEuro(draft.amount)
  return (
    <>
      <FormField id={id} label={`${label} in Euro`} hint={calculated === null ? FEE_MISSING : `Berechnet: ${formatEuro(calculated)}`}>
        <Input id={id} inputMode="decimal" autoComplete="off" className="h-11 sm:h-8" value={draft.amount} onChange={(e) => onChange({ ...draft, amount: e.target.value })} />
      </FormField>
      {amount !== null && amount !== calculated && (
        <FormField id={`${id}-reason`} label={`Grund (${label})`}>
          <Textarea id={`${id}-reason`} className="min-h-20" maxLength={500} value={draft.reason} onChange={(e) => onChange({ ...draft, reason: e.target.value })} />
        </FormField>
      )}
    </>
  )
}
