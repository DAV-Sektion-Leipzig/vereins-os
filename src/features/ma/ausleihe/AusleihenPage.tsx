import { PlusIcon, SearchIcon } from 'lucide-react'
import { Link, useLoaderData } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSearchDraft } from '@/features/ma/shared/adresse'
import { LIST_LIMIT, pieceFails, type Loan, type LoanListData } from '@/features/ma/ausleihen'
import { BORROWER_LABELS, formatPeriod, LOAN_STATUS_LABELS, pieceLabel } from '@/features/ma/labels'
import { FailsBadge, Toggle } from '@/features/ma/shared/ui'
import { cn } from '@/lib/utils'

const TIMES = [
  { value: '', label: 'laufend und künftig' },
  { value: 'vergangen', label: 'vergangen' },
]

const loanFails = (l: Loan) => l.pieces.some((p) => pieceFails(l, p))
const href = (l: Loan) => `/materialausleihe/ausleihen/${l.id}`

// US-MA-18 AK2, US-MA-19 (spec.md MA B6.2): Liste der Ausleihen mit Filtern in der Adresse und Suche nach Name.
export function AusleihenPage() {
  const { loans, failed } = useLoaderData() as LoanListData
  const [draft, goTo] = useSearchDraft()
  const params = new URLSearchParams(draft)
  const time = params.get('zeit') === 'vergangen' ? 'vergangen' : ''
  const cancelled = params.get('abgesagt') === '1'
  const onlyFailing = params.get('ausfall') === '1'
  const search = params.get('q') ?? ''

  function set(key: string, value: string) {
    const next = new URLSearchParams(draft)
    if (value) next.set(key, value)
    else next.delete(key)
    goTo(next.size > 0 ? `?${next}` : '')
  }

  const needle = search.trim().toLocaleLowerCase('de-DE')
  const rows = loans.filter(
    (l) => (cancelled || l.status !== 'cancelled') && (!onlyFailing || loanFails(l)) && (!needle || l.label.toLocaleLowerCase('de-DE').includes(needle)),
  )

  const columns: Column<Loan>[] = [
    {
      key: 'period',
      header: 'Zeitraum',
      className: 'whitespace-normal tabular-nums',
      cell: (l) => (
        <Link to={href(l)} className="font-medium underline-offset-4 hover:underline">
          {formatPeriod(l.starts_on, l.ends_on)}
        </Link>
      ),
    },
    { key: 'who', header: 'Ausleihende:r', className: 'whitespace-normal', cell: (l) => <Borrower l={l} /> },
    { key: 'pieces', header: 'Stücke', className: 'whitespace-normal', cell: (l) => <Pieces l={l} /> },
    { key: 'status', header: 'Status', cell: (l) => <Status l={l} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Ausleihen</h1>
          <p className="text-sm text-muted-foreground">Wer hat welche Stücke in welchem Zeitraum?</p>
        </div>
        <Link to="/materialausleihe/ausleihen/neu" className={buttonVariants()}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Ausleihe anlegen
        </Link>
      </div>

      {failed ? (
        <LoadFailed />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-3">
              <div role="group" aria-label="Zeit" className="flex rounded-lg border p-0.5">
                {TIMES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={time === t.value}
                    onClick={() => set('zeit', t.value)}
                    className={cn(
                      'h-10 rounded-md px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-7',
                      time === t.value ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:max-w-xs">
                <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" aria-label="Name suchen" placeholder="Name suchen" className="h-11 pl-8 sm:h-8" value={search} onChange={(e) => set('q', e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Toggle label="abgesagte zeigen" checked={cancelled} onChange={(v) => set('abgesagt', v ? '1' : '')} />
              {(time === '' || onlyFailing) && <Toggle label="nur mit ausgefallenem Stück" checked={onlyFailing} onChange={(v) => set('ausfall', v ? '1' : '')} />}
            </div>
          </div>

          <ResponsiveTable
            rows={rows}
            rowKey={(l) => l.id}
            columns={columns}
            caption="Ausleihen"
            empty={needle || onlyFailing ? 'Keine Ausleihe passt zu deiner Auswahl.' : time ? 'Keine vergangenen Ausleihen.' : 'Keine laufenden oder künftigen Ausleihen.'}
            card={(l) => (
              <Link to={href(l)} className="flex flex-col gap-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="font-medium tabular-nums">{formatPeriod(l.starts_on, l.ends_on)}</span>
                <Borrower l={l} />
                <Pieces l={l} />
                <Status l={l} />
              </Link>
            )}
          />
          {time && loans.length === LIST_LIMIT && <p className="text-sm text-muted-foreground">Gezeigt werden die letzten {LIST_LIMIT} Ausleihen.</p>}
        </>
      )}
    </div>
  )
}

function Borrower({ l }: { l: Loan }) {
  return (
    <span className="flex flex-col">
      <span>{l.label}</span>
      <span className="text-xs text-muted-foreground">{BORROWER_LABELS[l.borrower_kind]}</span>
    </span>
  )
}

function Pieces({ l }: { l: Loan }) {
  return <span>{l.pieces.map((p) => `${p.material_name} ${pieceLabel(p)}`).join(', ')}</span>
}

function Status({ l }: { l: Loan }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge variant={l.status === 'cancelled' ? 'secondary' : 'outline'}>{LOAN_STATUS_LABELS[l.status]}</Badge>
      {loanFails(l) && <FailsBadge />}
    </span>
  )
}
