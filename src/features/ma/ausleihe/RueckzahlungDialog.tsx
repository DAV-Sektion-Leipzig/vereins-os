import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MA_MESSAGES } from '@/features/ma/errors'
import { maRpc } from '@/features/ma/rpc'
import { formatEuro, todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

type Props = { loanId: string; amount: number; open: boolean; onClose: () => void; onDone: () => void }

// US-MA-30 AK5 (spec.md MA C6.7): Rückzahlung bestätigen, nur mit MA verwalten.
export function RueckzahlungDialog({ loanId, amount, open, onClose, onDone }: Props) {
  const [date, setDate] = useState(todayIso())
  const { pending, error, setError, run } = useAction()

  async function confirm() {
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (!(await run(() => maRpc('ma_confirm_refund', { p_id: loanId, p_on: date }, 'loan')))) return
    toast.success('Rückzahlung bestätigt.')
    onDone()
  }

  return (
    <FormDialog
      open={open}
      title="Rückzahlung bestätigen"
      description={`Du hast ${formatEuro(amount)} überwiesen.`}
      submitLabel="Zurückgezahlt"
      pending={pending}
      error={error}
      onSubmit={confirm}
      onClose={() => {
        setError(null)
        onClose()
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-refund-date">Überwiesen am</Label>
        <Input id="ma-refund-date" type="date" className="h-11 sm:h-8" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
    </FormDialog>
  )
}
