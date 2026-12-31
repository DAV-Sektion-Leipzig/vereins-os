import { useState } from 'react'
import { useLoaderData, useNavigate, useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { FormError } from '@/components/Meldungen'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AktionsLeiste } from '@/features/ma/ausleihe/AktionsLeiste'
import { EingangZeile } from '@/features/ma/ausleihe/EingangZeile'
import { TauschDialog } from '@/features/ma/ausleihe/TauschDialog'
import { useQuote } from '@/features/ma/ausleihe/useQuote'
import { loanHref, pieceFails, type ExistingLoanData, type StockPiece } from '@/features/ma/ausleihen'
import { sumQuote } from '@/features/ma/betraege'
import { MA_MESSAGES } from '@/features/ma/errors'
import { FEE_MISSING, formatPeriod, pieceLabel } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { FormField } from '@/features/ma/shared/formular'
import { ConditionBadge, FailsBadge } from '@/features/ma/shared/ui'
import { formatDate, formatEuro, todayIso } from '@/lib/format'
import { useAction } from '@/lib/useAction'

// US-MA-26 (spec.md MA C5.3, C6.4): reservierte Ausleihe in der Übergabezeit ausgeben, für das Handy.
export function AusgebenPage() {
  const { loan, stock } = useLoaderData() as ExistingLoanData
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const today = todayIso()
  const expired = loan.ends_on < today
  const [checked, setChecked] = useState<Set<string>>(new Set())
  // Ist der Zeitraum vorbei, geht nur noch der Nachtrag mit dem tatsächlichen Datum
  const [date, setDate] = useState(expired ? '' : today)
  const [swap, setSwap] = useState<StockPiece | null>(null)
  const { pending, error, setError, run } = useAction()
  const busy = pending || revalidator.state !== 'idle'
  const { finance } = loan

  // Die Gebühr rechnet ab der tatsächlichen Ausgabe (A35)
  const otherDate = date && date !== loan.starts_on && date <= today && date <= loan.ends_on ? date : null
  const quote = useQuote(loan.borrower_kind, otherDate ? { from: otherDate, to: loan.ends_on } : null, loan.pieces.map((p) => p.id))
  const newFee = quote.rows ? sumQuote(quote.rows).fee : null
  const feeChanges = newFee !== null && newFee !== finance.fee_calc

  function toggle(id: string) {
    setError(null)
    setChecked((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  async function issue() {
    if (loan.pieces.some((p) => !checked.has(p.id))) return setError(MA_MESSAGES.piecesUnchecked)
    if (!date) return setError(MA_MESSAGES.invalidDate)
    if (date > today) return setError(MA_MESSAGES.loanDateFuture)
    if (date > loan.ends_on) return setError(MA_MESSAGES.loanExpired)
    const args = { p_id: loan.id, p_on: date, p_pieces: loan.pieces.map((p) => p.id) }
    if (!(await run(() => maRpc('ma_issue_loan', args, 'loan'), { stayPending: true }))) return
    toast.success('Ausleihe ausgegeben.')
    navigate(loanHref(loan.id), { replace: true })
  }

  const reload = () => void revalidator.revalidate()

  // Steigt die Gebühr, muss der Beginn schon vor der Ausgabe stimmen, damit sich der ganze Betrag bestätigen lässt (R47)
  async function moveStart() {
    if (!(await run(() => maRpc('ma_set_issue_day', { p_id: loan.id, p_on: date }, 'loan')))) return
    toast.success('Beginn geändert. Bestätige jetzt den Eingang.')
    reload()
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6 pb-28 sm:pb-0">
      <div className="flex flex-col gap-2">
        <BackLink to={loanHref(loan.id)}>Zurück zur Ausleihe</BackLink>
        <h1 className="text-2xl font-semibold tracking-tight">Ausgeben: {loan.label}</h1>
        <p className="text-sm">{formatPeriod(loan.starts_on, loan.ends_on)}</p>
      </div>

      {expired && (
        <p role="status" className="rounded-lg bg-status-locked-bg px-3 py-2 text-sm text-status-locked">
          Der Zeitraum ist vorbei. Wurde das Material abgeholt, trage das tatsächliche Datum der Ausgabe ein. Sonst verschiebe die Ausleihe.
        </p>
      )}

      <Section id="ma-issue-pieces" title="Stücke abhaken">
        <ul className="divide-y rounded-xl border">
          {loan.pieces.map((p) => (
            <li key={p.id} className="flex items-center gap-2 pr-2">
              <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2">
                <input type="checkbox" className="size-6 shrink-0 accent-primary" checked={checked.has(p.id)} onChange={() => toggle(p.id)} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">{pieceLabel(p)}</span>
                  <span className="text-sm text-muted-foreground">{p.material_name}</span>
                  {pieceFails(loan, p) && (
                    <span className="flex flex-wrap gap-1">
                      <FailsBadge />
                      <ConditionBadge condition={p.condition} />
                    </span>
                  )}
                </span>
              </label>
              {!expired && (
                <Button variant="ghost" className="h-11" disabled={busy} aria-label={`${p.material_name} ${pieceLabel(p)} tauschen`} onClick={() => setSwap(p)}>
                  tauschen
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="ma-issue-payment" title="Eingänge">
        {finance.fee_due === null && <p className="text-sm text-destructive">{FEE_MISSING}. Trage sie beim Material ein oder ändere den Betrag an der Ausleihe.</p>}
        {finance.fee_due === 0 && finance.deposit_due === 0 && <p className="text-sm">Diese Ausleihe ist kostenfrei.</p>}
        {finance.fee_due !== null && finance.fee_due > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <h3>Ausleihgebühr {formatEuro(finance.fee_due)}</h3>
            <EingangZeile loan={loan} kind="fee" busy={busy} onChanged={reload} />
          </div>
        )}
        {finance.deposit_due > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <h3>Kaution {formatEuro(finance.deposit_due)}</h3>
            <EingangZeile loan={loan} kind="deposit" busy={busy} onChanged={reload} />
          </div>
        )}
      </Section>

      <Section id="ma-issue-date" title="Datum">
        <FormField id="ma-issue-on" label="Ausgegeben am">
          <Input
            id="ma-issue-on"
            type="date"
            max={expired ? loan.ends_on : today}
            className="h-11 sm:h-8 sm:w-44"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>
        <FormError text={quote.error} />
        {feeChanges && (
          <div className="flex flex-col items-start gap-2 text-sm">
            <p role="status">
              Mit diesem Datum beträgt die Ausleihgebühr {formatEuro(newFee)}.
              {newFee > loan.fee_paid && ' Setze zuerst den Beginn auf dieses Datum, dann kannst du den Eingang bestätigen.'}
            </p>
            {newFee > loan.fee_paid && (
              <Button variant="outline" className="h-11 sm:h-8" disabled={busy} onClick={moveStart}>
                Beginn auf {formatDate(date)} setzen
              </Button>
            )}
          </div>
        )}
      </Section>

      <AktionsLeiste error={error}>
        <Button className="h-12 text-base sm:h-8 sm:text-sm" disabled={busy} onClick={issue}>
          {pending ? 'Wird ausgegeben …' : 'Ausgeben'}
        </Button>
      </AktionsLeiste>

      {swap && (
        <TauschDialog
          loan={loan}
          piece={swap}
          stock={stock}
          onClose={() => setSwap(null)}
          onDone={() => {
            setSwap(null)
            reload()
          }}
        />
      )}
    </div>
  )
}
