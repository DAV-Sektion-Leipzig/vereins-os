import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { Input } from '@/components/ui/input'
import { changeLoan, type Loan } from '@/features/ma/ausleihen'
import { useQuote } from '@/features/ma/ausleihe/useQuote'
import { extraFee, extraFeeText, movedPeriod, sumQuote } from '@/features/ma/betraege'
import { MA_MESSAGES } from '@/features/ma/errors'
import { FEE_MISSING, formatPeriod } from '@/features/ma/labels'
import { FormField } from '@/features/ma/shared/formular'
import { todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

// US-MA-36 (spec.md MA C6.6, R51): nicht abgeholte Ausleihe verschieben; Eingänge gelten weiter.
export function VerschiebenDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const today = todayIso()
  const [period, setPeriod] = useState(() => movedPeriod(today, { from: loan.starts_on, to: loan.ends_on }))
  const [taken, setTaken] = useState(false)
  const { pending, error, setError, run } = useAction()
  const { from, to } = period
  const valid = Boolean(from && to) && from >= today && from <= to
  const quote = useQuote(loan.borrower_kind, valid ? period : null, loan.pieces.map((p) => p.id))
  const nextFee = quote.rows ? sumQuote(quote.rows).fee : null
  const extra = extraFee(loan.finance, nextFee)

  function change(next: Partial<typeof period>) {
    setPeriod({ ...period, ...next })
    setTaken(false)
  }

  async function save() {
    if (!from || !to) return setError(MA_MESSAGES.invalidDate)
    if (from < today) return setError(MA_MESSAGES.datePast)
    if (to < from) return setError(MA_MESSAGES.dateOrder)
    const done = await run(async () => {
      const res = await changeLoan(loan, { period })
      setTaken(res.error !== null && res.code === 'MA_PIECE_TAKEN')
      return res
    })
    if (!done) return
    toast.success('Ausleihe verschoben.')
    onDone()
  }

  return (
    <FormDialog touch title="Ausleihe verschieben" description={`Bisher: ${formatPeriod(loan.starts_on, loan.ends_on)}`} submitLabel="Verschieben" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ma-move-from" label="Ausgabe">
          <Input id="ma-move-from" type="date" min={today} className="h-11 sm:h-8" value={from} onChange={(e) => change({ from: e.target.value })} />
        </FormField>
        <FormField id="ma-move-to" label="Rückgabe">
          <Input id="ma-move-to" type="date" min={from || today} className="h-11 sm:h-8" value={to} onChange={(e) => change({ to: e.target.value })} />
        </FormField>
      </div>
      {valid && (
        <div role="status" className="flex flex-col gap-1 text-sm">
          {quote.loading && 'Kosten werden berechnet …'}
          <FormError text={quote.error} />
          {quote.rows && <span className="font-medium">{extra !== null ? extraFeeText(extra) : FEE_MISSING}</span>}
          {quote.rows && loan.finance.fee_is_manual && nextFee !== loan.finance.fee_calc && <span>Der von Hand geänderte Betrag gilt dann nicht mehr.</span>}
        </div>
      )}
      {taken && (
        <Link to={`?bearbeiten=1&von=${from}&bis=${to}`} className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4 sm:min-h-0">
          Stück tauschen
        </Link>
      )}
    </FormDialog>
  )
}
