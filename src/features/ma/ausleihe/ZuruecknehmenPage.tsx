import { useState } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { AktionsLeiste } from '@/features/ma/ausleihe/AktionsLeiste'
import { loanHref, type ReturnData, type StockPiece } from '@/features/ma/ausleihen'
import { MA_MESSAGES } from '@/features/ma/errors'
import { ACTIVE_CONDITIONS, CONDITION_LABELS, euroInput, formatPeriod, pieceLabel } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { lateDays, lateFee, lateFeeText, noteMissing, returnEntries, type PieceCheck, type PieceResult } from '@/features/ma/ruecknahme'
import { FormField } from '@/features/ma/shared/formular'
import { formatEuro, todayIso } from '@/lib/format'
import { parseEuro } from '@/lib/money'
import { useAction } from '@/lib/useAction'
import { cn } from '@/lib/utils'

// US-MA-28 (spec.md MA C5.3, C6.5): alle Stücke prüfen und zurücknehmen, für das Handy.
export function ZuruecknehmenPage() {
  const { loan, settings } = useLoaderData() as ReturnData
  const navigate = useNavigate()
  const today = todayIso()
  const [checks, setChecks] = useState<ReadonlyMap<string, PieceCheck>>(new Map())
  const [date, setDate] = useState(today)
  /** Überziehungsgebühr von Hand; null = wie berechnet. */
  const [manual, setManual] = useState<{ amount: string; reason: string } | null>(null)
  const { pending, error, setError, run } = useAction()

  const { finance } = loan
  const count = loan.pieces.length
  const days = date && date <= today ? lateDays(loan.ends_on, date) : 0
  const calculated = date === today ? finance.late_fee_preview : lateFee(days, count, settings.late_fee_rate)

  function setCheck(id: string, check: PieceCheck) {
    setError(null)
    setChecks((m) => new Map(m).set(id, check))
  }

  async function takeBack() {
    if (loan.pieces.some((p) => !checks.has(p.id))) return setError(MA_MESSAGES.piecesUncheckedReturn)
    if ([...checks.values()].some(noteMissing)) return setError(MA_MESSAGES.noteRequired)
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > today) return setError(MA_MESSAGES.loanDateFuture)
    if (loan.issued_on && date < loan.issued_on) return setError(MA_MESSAGES.returnBeforeIssue)
    const amount = manual && days > 0 ? parseEuro(manual.amount) : null
    if (manual && days > 0) {
      if (amount === null) return setError(MA_MESSAGES.invalidAmount)
      if (amount !== calculated && !manual.reason.trim()) return setError(MA_MESSAGES.reasonRequired)
    }
    const differs = amount !== null && amount !== calculated
    const args = {
      p_id: loan.id,
      p_on: date,
      p_pieces: returnEntries(checks),
      p_late_fee: differs ? amount : null,
      p_late_fee_reason: differs ? manual!.reason.trim() : null,
    }
    if (!(await run(() => maRpc('ma_return_loan', args, 'return'), { stayPending: true }))) return
    toast.success('Ausleihe zurückgenommen.')
    // Direkt weiter zu „Kaution freigeben“ (C6.5)
    navigate(`${loanHref(loan.id)}${finance.deposit_state === 'received' ? '?kaution=1' : ''}`, { replace: true })
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6 pb-28 sm:pb-0">
      <div className="flex flex-col gap-2">
        <BackLink to={loanHref(loan.id)}>Zurück zur Ausleihe</BackLink>
        <h1 className="text-2xl font-semibold tracking-tight">Zurücknehmen: {loan.label}</h1>
        <p className="text-sm">{formatPeriod(loan.starts_on, loan.ends_on)}</p>
      </div>

      <Section id="ma-return-pieces" title="Stücke prüfen">
        <ul className="divide-y rounded-xl border">
          {loan.pieces.map((p) => (
            <PieceRow key={p.id} piece={p} check={checks.get(p.id)} onChange={(check) => setCheck(p.id, check)} />
          ))}
        </ul>
      </Section>

      <Section id="ma-return-date" title="Datum">
        <FormField id="ma-return-on" label="Zurückgenommen am">
          <Input
            id="ma-return-on"
            type="date"
            min={loan.issued_on ?? undefined}
            max={today}
            className="h-11 sm:h-8 sm:w-44"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>
      </Section>

      {days > 0 && (
        <Section id="ma-return-late" title="Überziehungsgebühr">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="flex flex-col">
              <span className="text-base font-medium tabular-nums">{formatEuro(calculated)}</span>
              <span className="text-muted-foreground tabular-nums">{lateFeeText(days, count, settings.late_fee_rate)}</span>
            </span>
            <Button variant="outline" className="h-11 sm:h-8" onClick={() => setManual(manual ? null : { amount: euroInput(calculated), reason: '' })}>
              {manual ? 'wie berechnet' : 'ändern'}
            </Button>
          </div>
          {manual && (
            <>
              <FormField id="ma-late-fee" label="Überziehungsgebühr in Euro">
                <Input
                  id="ma-late-fee"
                  inputMode="decimal"
                  autoComplete="off"
                  className="h-11 sm:h-8 sm:w-44"
                  value={manual.amount}
                  onChange={(e) => setManual({ ...manual, amount: e.target.value })}
                />
              </FormField>
              <FormField id="ma-late-reason" label="Grund">
                <Textarea id="ma-late-reason" className="min-h-20" maxLength={500} value={manual.reason} onChange={(e) => setManual({ ...manual, reason: e.target.value })} />
              </FormField>
            </>
          )}
        </Section>
      )}

      {finance.open_amount > 0 && (
        <p className="text-sm">
          Von der Ausleihgebühr sind noch {formatEuro(finance.open_amount)} offen. Den Eingang bestätigst du an der Ausleihe.
          {finance.deposit_state === 'received' && ' Sonst wird der Betrag mit der Kaution verrechnet.'}
        </p>
      )}

      <AktionsLeiste error={error}>
        <Button className="h-12 text-base sm:h-8 sm:text-sm" disabled={pending} onClick={takeBack}>
          {pending ? 'Wird zurückgenommen …' : 'Zurücknehmen'}
        </Button>
      </AktionsLeiste>
    </div>
  )
}

const resultLabel = (r: PieceResult) => (r === 'unchanged' ? 'unverändert' : r === 'lost' ? 'verloren' : CONDITION_LABELS[r])

/** Zustand eines Stücks; nichts ist vorgewählt, damit jedes Stück angesehen wird (US-MA-28 AK6). */
function PieceRow({ piece: p, check, onChange }: { piece: StockPiece; check: PieceCheck | undefined; onChange: (check: PieceCheck) => void }) {
  // Während der Ausleihe schon ausgesondert: bleibt so
  const options: PieceResult[] = p.condition === 'retired' ? ['unchanged'] : ['unchanged', ...ACTIVE_CONDITIONS.filter((c) => c !== p.condition), 'lost']
  const name = `${p.material_name} ${pieceLabel(p)}`
  const noteId = `ma-return-note-${p.id}`
  const withNote = check && check.result !== 'unchanged' && check.result !== 'lost'
  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <span className="flex flex-col">
        <span className="font-medium">{pieceLabel(p)}</span>
        <span className="text-sm text-muted-foreground">
          {p.material_name}, bisher {CONDITION_LABELS[p.condition]}
        </span>
      </span>
      <div role="group" aria-label={`Zustand von ${name}`} className="flex flex-wrap gap-2">
        {options.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={check?.result === r}
            onClick={() => onChange({ result: r, note: check?.note ?? '' })}
            className={cn(
              'h-11 rounded-lg border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              check?.result === r ? 'border-primary bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
            )}
          >
            {resultLabel(r)}
          </button>
        ))}
      </div>
      {check?.result === 'lost' && <p className="text-sm text-muted-foreground">Das Stück wird mit der Bemerkung „verloren“ ausgesondert.</p>}
      {withNote && (
        <FormField id={noteId} label={check.result === 'defective' ? 'Bemerkung' : 'Bemerkung (optional)'}>
          <Textarea id={noteId} className="min-h-20" maxLength={500} value={check.note} onChange={(e) => onChange({ ...check, note: e.target.value })} />
        </FormField>
      )}
    </li>
  )
}
