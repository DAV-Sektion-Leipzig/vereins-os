import { useState } from 'react'
import { Link, useLoaderData, useRevalidator } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Button } from '@/components/ui/button'
import { useMaAccess } from '@/features/ma/access'
import { refundSteps } from '@/features/ma/aufgaben'
import { RueckzahlungDialog } from '@/features/ma/ausleihe/RueckzahlungDialog'
import type { Loan } from '@/features/ma/ausleihen'
import { BORROWER_LABELS, formatPeriod } from '@/features/ma/labels'
import { refundSince, type RefundData } from '@/features/ma/listen'
import { formatDate, formatEuro } from '@/lib/format'

// US-MA-30 (spec.md MA C6.7): was zurückzuzahlen ist, mit Rechenweg; bestätigen nur mit MA verwalten.
export function RueckzahlungenPage() {
  const { loans, failed } = useLoaderData() as RefundData
  const { canManage } = useMaAccess()
  const revalidator = useRevalidator()
  const [paying, setPaying] = useState<Loan | null>(null)

  const confirmButton = (l: Loan) => (
    <Button variant="outline" className="h-11 sm:h-8" onClick={() => setPaying(l)}>
      Zurückgezahlt …
    </Button>
  )
  const columns: Column<Loan>[] = [
    { key: 'who', header: 'Ausleihende:r', className: 'align-top whitespace-normal', cell: (l) => <Borrower l={l} /> },
    { key: 'period', header: 'Zeitraum', className: 'align-top whitespace-normal tabular-nums', cell: (l) => formatPeriod(l.starts_on, l.ends_on) },
    { key: 'amount', header: 'Rückzahlung', className: 'align-top whitespace-normal', cell: (l) => <Refund l={l} /> },
    { key: 'since', header: 'Freigegeben', className: 'align-top whitespace-normal tabular-nums', cell: sinceText },
    ...(canManage ? [{ key: 'action', header: <span className="sr-only">Aktion</span>, className: 'align-top text-right', cell: confirmButton }] : []),
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Kaution zurückzuzahlen</h1>
        <p className="text-sm text-muted-foreground">Die Bankverbindung findest du in der eingegangenen Überweisung.</p>
      </div>
      {failed ? (
        <LoadFailed />
      ) : (
        <ResponsiveTable
          rows={loans}
          rowKey={(l) => l.id}
          columns={columns}
          caption="Kaution zurückzuzahlen"
          empty="Es ist nichts zurückzuzahlen."
          card={(l) => (
            <div className="flex flex-col gap-3 text-sm">
              <Borrower l={l} />
              <span className="tabular-nums">{formatPeriod(l.starts_on, l.ends_on)}</span>
              <Refund l={l} />
              <span className="text-muted-foreground tabular-nums">{sinceText(l)}</span>
              {canManage && confirmButton(l)}
            </div>
          )}
        />
      )}
      {paying && (
        <RueckzahlungDialog
          loanId={paying.id}
          amount={paying.finance.refund_amount}
          open
          onClose={() => setPaying(null)}
          onDone={() => {
            setPaying(null)
            void revalidator.revalidate()
          }}
        />
      )}
    </div>
  )
}

function sinceText(l: Loan): string {
  const verb = l.released_at ? 'freigegeben' : l.cancelled_at ? 'abgesagt' : 'zurückgegeben'
  return `${verb} am ${formatDate(refundSince(l))}`
}

function Borrower({ l }: { l: Loan }) {
  return (
    <span className="flex flex-col">
      <Link to={`/materialausleihe/ausleihen/${l.id}`} className="font-medium underline-offset-4 hover:underline">
        {l.label}
      </Link>
      <span className="text-xs text-muted-foreground">{BORROWER_LABELS[l.borrower_kind]}</span>
    </span>
  )
}

function Refund({ l }: { l: Loan }) {
  return (
    <div className="flex max-w-sm flex-col gap-1">
      <span className="font-medium tabular-nums">{formatEuro(l.finance.refund_amount)}</span>
      <ul aria-label="Rechenweg" className="flex flex-col text-xs text-muted-foreground">
        {refundSteps(l).map((s) => (
          <li key={s.label} className="flex justify-between gap-3">
            <span>{s.label}</span>
            <span className="shrink-0 tabular-nums">
              {s.minus ? '−' : '+'} {formatEuro(s.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
