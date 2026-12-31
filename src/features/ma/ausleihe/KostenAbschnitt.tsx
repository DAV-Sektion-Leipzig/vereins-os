import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/Section'
import type { Loan } from '@/features/ma/ausleihen'
import { BetragDialog } from '@/features/ma/ausleihe/BetragDialog'
import { EingangZeile } from '@/features/ma/ausleihe/EingangZeile'
import { DEPOSIT_STATE_LABELS, FEE_MISSING } from '@/features/ma/labels'
import { formatDate, formatEuro } from '@/lib/format'

// US-MA-25, -28, -30 (spec.md MA C6.3): Beträge, Eingänge, offener Betrag, Kaution und Rückzahlung einer Ausleihe.
export function KostenAbschnitt({ loan, busy, onChanged }: { loan: Loan; busy: boolean; onChanged: () => void }) {
  const [editing, setEditing] = useState(false)
  const { finance: f } = loan
  const cancelled = loan.status === 'cancelled'
  // Angefragt: noch nichts fällig und nichts änderbar (spec.md MA D4.2)
  const requested = loan.status === 'requested'
  const received = loan.fee_paid + loan.deposit_paid > 0
  if (cancelled && !received) return null

  const lateFee = loan.late_fee ?? 0
  const lateFeeCalc = loan.late_fee_calc ?? 0
  const editable = !cancelled && !requested && !loan.refunded_on && !(loan.status === 'returned' && f.is_settled)
  const lapsed = loan.status === 'reserved' && ((loan.fee_reason && !f.fee_is_manual) || (loan.deposit_reason && !f.deposit_is_manual))

  return (
    <Section id="ma-costs" title="Kosten">
      <dl className="divide-y rounded-xl border text-sm tabular-nums">
        {!cancelled && (
          <Zeile label="Ausleihgebühr">
            {f.fee_due === null ? <span className="text-destructive">{FEE_MISSING}</span> : formatEuro(f.fee_due)}
            {f.fee_is_manual && <Geaendert calculated={f.fee_calc} reason={loan.fee_reason} />}
            {f.late_fee_preview > 0 && <span>bei Rückgabe heute zusätzlich {formatEuro(f.late_fee_preview)} Überziehungsgebühr</span>}
          </Zeile>
        )}
        {(lateFee > 0 || lateFeeCalc > 0) && (
          <Zeile label="Überziehungsgebühr">
            {formatEuro(lateFee)}
            {lateFee !== lateFeeCalc && <Geaendert calculated={lateFeeCalc} reason={loan.late_fee_reason} />}
          </Zeile>
        )}
        {(loan.fee_paid > 0 || f.open_amount > 0) && (
          <Zeile label="Eingang Gebühr">
            <EingangZeile loan={loan} kind="fee" busy={busy} onChanged={onChanged} />
          </Zeile>
        )}
        <Zeile label="Kaution">
          <span>
            {!cancelled && f.deposit_due > 0 && formatEuro(f.deposit_due)}
            {!cancelled && !requested && f.deposit_due > 0 && ', '}
            {(!requested || f.deposit_due === 0) && DEPOSIT_STATE_LABELS[f.deposit_state]}
          </span>
          {!cancelled && f.deposit_is_manual && <Geaendert calculated={f.deposit_calc} reason={loan.deposit_reason} />}
        </Zeile>
        {(loan.deposit_paid > 0 || f.open_deposit > 0) && (
          <Zeile label="Eingang Kaution">
            <EingangZeile loan={loan} kind="deposit" busy={busy} onChanged={onChanged} />
          </Zeile>
        )}
        {!cancelled && !requested && (
          <Zeile label="Offener Betrag">
            <span className="font-medium">{f.fee_due === null ? FEE_MISSING : formatEuro(f.open_amount)}</span>
            {f.open_deposit > 0 && <span>dazu {formatEuro(f.open_deposit)} Kaution</span>}
          </Zeile>
        )}
        {loan.retained > 0 && (
          <Zeile label="Einbehalten">
            {formatEuro(loan.retained)}
            {loan.retained_reason && <span className="text-muted-foreground">{loan.retained_reason}</span>}
          </Zeile>
        )}
        {(f.refund_ready || loan.refunded_on) && (
          <Zeile label="Rückzahlung">
            <span className="font-medium">{formatEuro(f.refund_amount)}</span>
            <span>{loan.refunded_on ? `zurückgezahlt am ${formatDate(loan.refunded_on)}` : 'zurückzuzahlen'}</span>
          </Zeile>
        )}
      </dl>
      {lapsed && (
        <p role="status" className="text-sm">
          Ein von Hand geänderter Betrag gilt nicht mehr, weil sich der berechnete Betrag geändert hat.
        </p>
      )}
      {editable && (
        <Button variant="outline" className="h-11 self-start sm:h-8" disabled={busy} onClick={() => setEditing(true)}>
          Betrag ändern
        </Button>
      )}
      {editing && (
        <BetragDialog
          loan={loan}
          onClose={() => setEditing(false)}
          onDone={() => {
            setEditing(false)
            onChanged()
          }}
        />
      )}
    </Section>
  )
}

function Zeile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[11rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex flex-col gap-1">{children}</dd>
    </div>
  )
}

function Geaendert({ calculated, reason }: { calculated: number | null; reason: string | null }) {
  return (
    <span className="text-muted-foreground">
      von Hand geändert, berechnet {calculated === null ? 'nicht möglich' : formatEuro(calculated)}
      {reason && `: ${reason}`}
    </span>
  )
}
