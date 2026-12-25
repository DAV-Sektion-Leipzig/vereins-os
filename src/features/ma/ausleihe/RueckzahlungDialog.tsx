import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { FormField } from '@/features/ma/shared/formular'
import { formatEuro, todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

type Props = { loanId: string; amount: number; open: boolean; onClose: () => void; onDone: () => void }

// US-MA-30 AK5 (spec.md MA C6.3, C6.7): Rückzahlung bestätigen, nur mit MA verwalten.
export function RueckzahlungDialog({ loanId, amount, open, onClose, onDone }: Props) {
  const [date, setDate] = useState(todayIso())
  const { pending, error, setError, run } = useAction()

  async function save() {
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > todayIso()) return setError(MA_MESSAGES.loanDateFuture)
    if (!(await run(() => maRpc('ma_confirm_refund', { p_id: loanId, p_on: date }, 'loan')))) return
    toast.success('Rückzahlung bestätigt.')
    onDone()
  }

  return (
    <FormDialog
      touch
      open={open}
      title="Rückzahlung bestätigen"
      description={`${formatEuro(amount)} wurden überwiesen. Danach lassen sich die Beträge nicht mehr ändern.`}
      submitLabel="Bestätigen"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={() => {
        setError(null)
        onClose()
      }}
    >
      <FormField id="ma-refund-date" label="Zurückgezahlt am">
        <Input id="ma-refund-date" type="date" max={todayIso()} className="h-11 sm:h-8 sm:w-44" value={date} onChange={(e) => setDate(e.target.value)} />
      </FormField>
    </FormDialog>
  )
}
