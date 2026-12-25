import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { Input } from '@/components/ui/input'
import type { Loan } from '@/features/ma/ausleihen'
import { extraFeeText } from '@/features/ma/betraege'
import { MA_MESSAGES } from '@/features/ma/errors'
import { formatPeriod } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { FormField } from '@/features/ma/shared/formular'
import { addDays } from '@/features/ma/zeitraum'
import { useAction } from '@/lib/useAction'

// US-MA-27 (spec.md MA C6.6): Rückgabedatum nach hinten legen, mit Vorschau der zusätzlichen Gebühr.
export function VerlaengernDialog({ loan, onClose, onDone }: { loan: Loan; onClose: () => void; onDone: () => void }) {
  const first = addDays(loan.ends_on, 1)
  const [ends, setEnds] = useState(addDays(loan.ends_on, 7))
  const [preview, setPreview] = useState<{ ends: string; extra: number | null; error: string | null } | null>(null)
  const { pending, error, setError, run } = useAction()
  const valid = ends >= first

  useEffect(() => {
    if (!valid) return
    let active = true
    void maRpc<number>('ma_extension_preview', { p_id: loan.id, p_ends: ends }).then((res) => active && setPreview({ ends, extra: res.data, error: res.error }))
    return () => {
      active = false
    }
  }, [valid, loan.id, ends])

  const current = valid && preview?.ends === ends ? preview : null

  async function save() {
    if (!ends) return setError(MA_MESSAGES.invalidDate)
    if (!valid) return setError('Das neue Datum muss nach dem bisherigen liegen.')
    if (!(await run(() => maRpc('ma_extend_loan', { p_id: loan.id, p_ends: ends })))) return
    toast.success('Ausleihe verlängert.')
    onDone()
  }

  return (
    <FormDialog touch title="Ausleihe verlängern" description={`Bisher: ${formatPeriod(loan.starts_on, loan.ends_on)}`} submitLabel="Verlängern" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      <FormField id="ma-extend" label="Neue Rückgabe">
        <Input id="ma-extend" type="date" min={first} className="h-11 sm:h-8 sm:w-44" value={ends} onChange={(e) => setEnds(e.target.value)} />
      </FormField>
      {valid && (
        <div role="status" className="text-sm font-medium">
          {!current ? 'Kosten werden berechnet …' : current.extra !== null ? extraFeeText(current.extra) : <FormError text={current.error} />}
        </div>
      )}
    </FormDialog>
  )
}
