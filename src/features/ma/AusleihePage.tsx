import { useState } from 'react'
import { ArrowLeftIcon, PencilIcon } from 'lucide-react'
import { Link, useLoaderData, useNavigate, useRevalidator, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { AbsagenDialog } from '@/features/ma/AbsagenDialog'
import { AusleiheForm } from '@/features/ma/AusleiheForm'
import { isOpen, pieceFails, type Loan, type LoanData } from '@/features/ma/ausleihen'
import { BORROWER_LABELS, formatPeriod, LOAN_STATUS_LABELS, pieceLabel } from '@/features/ma/labels'
import { ConditionBadge, FailsBadge } from '@/features/ma/ui'
import { formatDate, formatDateTime } from '@/lib/format'

// US-MA-16 bis -19 (spec.md MA B6.3, B6.4): anlegen, ansehen und mit ?bearbeiten=1 ändern; abgesagte und vergangene
// Ausleihen nur lesend (R28).
export function AusleihePage() {
  const data = useLoaderData() as LoanData
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const { loan } = data

  if (!loan) return <AusleiheForm key="neu" data={data} onDone={(id) => navigate(`/materialausleihe/ausleihen/${id}`, { replace: true })} />
  if (params.get('bearbeiten') === '1' && isOpen(loan)) {
    const view = `/materialausleihe/ausleihen/${loan.id}`
    return <AusleiheForm key={loan.id} data={data} onDone={() => navigate(view, { replace: true })} />
  }
  return <Ansicht loan={loan} onChanged={() => void revalidator.revalidate()} />
}

function Ansicht({ loan, onChanged }: { loan: Loan; onChanged: () => void }) {
  const [cancelOpen, setCancelOpen] = useState(false)
  const open = isOpen(loan)
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link to="/materialausleihe/ausleihen" className="inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          Zurück zu den Ausleihen
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">Ausleihe: {loan.label}</h1>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              {formatPeriod(loan.starts_on, loan.ends_on)}
              <Badge variant={loan.status === 'cancelled' ? 'secondary' : 'outline'}>{LOAN_STATUS_LABELS[loan.status]}</Badge>
            </p>
          </div>
          {open && (
            <div className="flex flex-wrap gap-2">
              <Link to="?bearbeiten=1" className={buttonVariants({ variant: 'outline' })}>
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                Ändern
              </Link>
              <Button variant="ghost" onClick={() => setCancelOpen(true)}>
                Absagen
              </Button>
            </div>
          )}
        </div>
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
        {loan.note && (
          <>
            <dt className="text-muted-foreground">Bemerkung</dt>
            <dd className="whitespace-pre-line">{loan.note}</dd>
          </>
        )}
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
          am {formatDateTime(loan.created_at)} von {loan.created_by_name}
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

      <AbsagenDialog
        loanId={loan.id}
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onDone={() => {
          setCancelOpen(false)
          onChanged()
        }}
      />
    </div>
  )
}
