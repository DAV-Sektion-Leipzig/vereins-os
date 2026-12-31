import { useState } from 'react'
import { PencilIcon } from 'lucide-react'
import { Link, useLoaderData, useNavigate, useRevalidator, useSearchParams } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { useMaAccess } from '@/features/ma/access'
import { AbsagenDialog } from '@/features/ma/ausleihe/AbsagenDialog'
import { AusleiheForm } from '@/features/ma/ausleihe/AusleiheForm'
import { FreigabeDialog } from '@/features/ma/ausleihe/FreigabeDialog'
import { KostenAbschnitt } from '@/features/ma/ausleihe/KostenAbschnitt'
import { MailHinweise } from '@/features/ma/ausleihe/MailHinweise'
import { RueckzahlungDialog } from '@/features/ma/ausleihe/RueckzahlungDialog'
import { VerlaengernDialog } from '@/features/ma/ausleihe/VerlaengernDialog'
import { VerschiebenDialog } from '@/features/ma/ausleihe/VerschiebenDialog'
import { ZuruecksetzenDialog } from '@/features/ma/ausleihe/ZuruecksetzenDialog'
import { isNotCollected, isOpen, isOverdue, loanHref, pieceFails, type Loan, type LoanData } from '@/features/ma/ausleihen'
import { BORROWER_LABELS, formatPeriod, LOAN_STATUS_LABELS, pieceLabel } from '@/features/ma/labels'
import { ConditionBadge, FailsBadge, HomepageBadge } from '@/features/ma/shared/ui'
import { formatDate, formatDateTime, formatEuro, todayIso } from '@/lib/format'
import { cn } from '@/lib/utils'

// US-MA-16 bis -19, -25 bis -30, -34, -36 (spec.md MA B6.3, B6.4, C6.3), US-MA-41 (D7.2): anlegen, ansehen und mit ?bearbeiten=1 ändern,
// solange reserviert; danach Ausgabe, Rücknahme, Kaution und Rückzahlung.
export function AusleihePage() {
  const data = useLoaderData() as LoanData
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { loan } = data

  if (!loan) return <AusleiheForm key="neu" data={data} onDone={(id) => navigate(`/materialausleihe/ausleihen/${id}`, { replace: true })} />
  if (params.get('bearbeiten') === '1' && isOpen(loan)) {
    const view = `/materialausleihe/ausleihen/${loan.id}`
    return <AusleiheForm key={loan.id} data={data} onDone={() => navigate(view, { replace: true })} />
  }
  return <Ansicht loan={loan} />
}

type DialogName = 'cancel' | 'move' | 'extend' | 'release' | 'refund' | 'reset'

function Ansicht({ loan }: { loan: Loan }) {
  const { canManage } = useMaAccess()
  const [params, setParams] = useSearchParams()
  const revalidator = useRevalidator()
  const busy = revalidator.state !== 'idle'
  const canRelease = loan.status === 'returned' && loan.finance.deposit_state === 'received'
  // Nach der Rücknahme öffnet ?kaution=1 gleich die Freigabe (C6.5)
  const [dialog, setDialog] = useState<DialogName | null>(params.has('kaution') && canRelease ? 'release' : null)

  function close() {
    setDialog(null)
    if (params.has('kaution')) setParams({}, { replace: true })
  }
  const reload = () => void revalidator.revalidate()
  const dialogProps = {
    loan,
    onClose: close,
    onDone: () => {
      close()
      reload()
    },
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackLink to="/materialausleihe/ausleihen">Zurück zu den Ausleihen</BackLink>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Ausleihe: {loan.label}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {formatPeriod(loan.starts_on, loan.ends_on)}
            <Badge variant={loan.status === 'cancelled' ? 'secondary' : 'outline'}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
            {loan.source === 'homepage' && <HomepageBadge />}
            {isNotCollected(loan) && <Badge className="border-transparent bg-status-locked-bg text-status-locked">nicht abgeholt</Badge>}
            {isOverdue(loan) && <Badge className="border-transparent bg-destructive/10 text-destructive">überfällig</Badge>}
          </p>
        </div>
        {loan.status === 'requested' && loan.confirm_by && (
          <p className="text-sm">
            Das Mitglied muss die Reservierung bis {formatDateTime(loan.confirm_by)} Uhr bestätigen, sonst verfällt sie. Bis dahin ist das Material blockiert. Ausgeben oder ändern kannst du sie erst danach.
          </p>
        )}
        <Aktionen loan={loan} canRelease={canRelease} canManage={canManage} busy={busy} onOpen={setDialog} />
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="ma-loan-pieces">
        <h2 id="ma-loan-pieces" className="font-medium">
          Stücke
        </h2>
        <ul className="divide-y rounded-xl border">
          {loan.pieces.map((p) => {
            const fails = pieceFails(loan, p)
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
                <Link to={`/materialausleihe/${p.material_id}`} className="font-medium underline-offset-4 hover:underline">
                  {p.material_name} {pieceLabel(p)}
                </Link>
                {fails && (
                  <>
                    <FailsBadge />
                    <ConditionBadge condition={p.condition} />
                    <Link to="?bearbeiten=1" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'ml-auto' })}>
                      Stück tauschen
                    </Link>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <KostenAbschnitt loan={loan} busy={busy} onChanged={reload} />

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Ausleihende:r</dt>
        <dd>
          {loan.label} ({BORROWER_LABELS[loan.borrower_kind]})
        </dd>
        {loan.borrower_email && (
          <>
            <dt className="text-muted-foreground">E-Mail</dt>
            <dd className="break-all">
              <a href={`mailto:${loan.borrower_email}`} className="underline underline-offset-4">
                {loan.borrower_email}
              </a>
            </dd>
          </>
        )}
        {loan.member_number && (
          <>
            <dt className="text-muted-foreground">Mitgliedsnummer</dt>
            <dd className="tabular-nums">{loan.member_number}</dd>
          </>
        )}
        {loan.reference && (
          <>
            <dt className="text-muted-foreground">Verwendungszweck</dt>
            <dd>{loan.reference}</dd>
          </>
        )}
        {loan.note && (
          <>
            <dt className="text-muted-foreground">Bemerkung</dt>
            <dd className="whitespace-pre-line">{loan.note}</dd>
          </>
        )}
        <Wann label="Ausgegeben" on={loan.issued_on} by={loan.issued_by_name} />
        <Wann label="Zurückgenommen" on={loan.returned_on} by={loan.returned_by_name} />
        <Wann label="Kaution freigegeben" on={loan.released_at} by={loan.released_by_name} />
        <Wann label="Zurückgezahlt" on={loan.refunded_on} by={loan.refunded_by_name} />
        {loan.cancelled_at && (
          <>
            <dt className="text-muted-foreground">Abgesagt</dt>
            <dd>
              am {formatDate(loan.cancelled_at)}
              {loan.cancel_reason && `: ${loan.cancel_reason}`}
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Angelegt</dt>
        <dd>
          am {formatDateTime(loan.created_at)} {loan.source === 'homepage' ? 'über die Homepage' : `von ${loan.created_by_name}`}
        </dd>
        {loan.updated_at && (
          <>
            <dt className="text-muted-foreground">Geändert</dt>
            <dd>
              am {formatDateTime(loan.updated_at)} von {loan.updated_by_name ?? 'unbekannt'}
            </dd>
          </>
        )}
      </dl>

      {/* Nach einer Absage neu laden, damit die E-Mail dazu erscheint */}
      <MailHinweise key={loan.status} loanId={loan.id} />

      {dialog === 'cancel' && <AbsagenDialog {...dialogProps} />}
      <RueckzahlungDialog loanId={loan.id} amount={loan.finance.refund_amount} open={dialog === 'refund'} onClose={close} onDone={dialogProps.onDone} />
      {dialog === 'move' && <VerschiebenDialog {...dialogProps} />}
      {dialog === 'extend' && <VerlaengernDialog {...dialogProps} />}
      {dialog === 'release' && <FreigabeDialog {...dialogProps} />}
      {dialog === 'reset' && <ZuruecksetzenDialog {...dialogProps} />}
    </div>
  )
}

type AktionenProps = { loan: Loan; canRelease: boolean; canManage: boolean; busy: boolean; onOpen: (dialog: DialogName) => void }

/** Hauptaktion und weitere Aktionen je nach Zustand (spec.md MA C4, C6.3). */
function Aktionen({ loan, canRelease, canManage, busy, onOpen }: AktionenProps) {
  const size = 'h-11 sm:h-8'
  const action = (name: DialogName, label: string, variant: 'default' | 'outline' | 'ghost') => (
    <Button variant={variant} className={size} disabled={busy} onClick={() => onOpen(name)}>
      {label}
    </Button>
  )
  const { refund_ready: refundReady, refund_amount: refund } = loan.finance

  // Angefragt: Alles andere geht erst nach der Bestätigung (D4.2)
  if (loan.status === 'requested') return <div>{action('cancel', 'Absagen', 'outline')}</div>
  if (loan.status === 'reserved') {
    const expired = loan.ends_on < todayIso()
    const issue = (
      <Link to={`${loanHref(loan.id)}/ausgeben`} className={cn(buttonVariants({ variant: expired ? 'outline' : 'default' }), size)}>
        Ausgeben
      </Link>
    )
    return (
      <div className="flex flex-wrap gap-2">
        {!expired && issue}
        {isNotCollected(loan) && action('move', 'Verschieben', expired ? 'default' : 'outline')}
        {expired && issue}
        <Link to="?bearbeiten=1" className={cn(buttonVariants({ variant: 'outline' }), size)}>
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          Ändern
        </Link>
        {action('cancel', 'Absagen', 'ghost')}
      </div>
    )
  }
  if (loan.status === 'issued') {
    return (
      <div className="flex flex-wrap gap-2">
        <Link to={`${loanHref(loan.id)}/zuruecknehmen`} className={cn(buttonVariants(), size)}>
          Zurücknehmen
        </Link>
        {!isOverdue(loan) && action('extend', 'Verlängern', 'outline')}
        {action('reset', 'Ausgabe zurücksetzen', 'ghost')}
      </div>
    )
  }
  return (
    <>
      {refundReady && !canManage && <p className="text-sm">{formatEuro(refund)} sind zurückzuzahlen. Die Rückzahlung bestätigt die Geschäftsstelle.</p>}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {canRelease && action('release', 'Kaution freigeben', 'default')}
        {refundReady && canManage && action('refund', 'Rückzahlung bestätigen', 'default')}
        {loan.status === 'returned' && !loan.refunded_on && action('reset', 'Rücknahme zurücksetzen', 'ghost')}
      </div>
    </>
  )
}

/** Wann und durch wen ein Schritt geschah; ohne Datum nichts. */
function Wann({ label, on, by }: { label: string; on: string | null; by: string | null }) {
  if (!on) return null
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        am {formatDate(on)}
        {by && ` von ${by}`}
      </dd>
    </>
  )
}
