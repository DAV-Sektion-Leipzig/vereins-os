import { useState } from 'react'
import { PlusIcon, SearchIcon, SettingsIcon } from 'lucide-react'
import { Link, useLoaderData, useRevalidator } from 'react-router-dom'
import { HintBadge, LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Section } from '@/components/Section'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMaAccess } from '@/features/ma/access'
import { amountTexts, matchesSearch, overdueText, taskGroups } from '@/features/ma/aufgaben'
import { EinstellungenDialog } from '@/features/ma/ausleihe/EinstellungenDialog'
import { useSearchDraft } from '@/features/ma/shared/adresse'
import { isNotCollected, isOverdue, type Loan } from '@/features/ma/ausleihen'
import { BORROWER_LABELS, confirmText, formatPeriod, LOAN_STATUS_LABELS, pieceLabel } from '@/features/ma/labels'
import { LIST_LIMIT, type FailedLoan, type LoanListData } from '@/features/ma/listen'
import { FailsBadge, HomepageBadge, Toggle } from '@/features/ma/shared/ui'
import { cn } from '@/lib/utils'

const TIMES = [
  { value: '', label: 'laufend, künftig und offen' },
  { value: 'vergangen', label: 'vergangen' },
]

const href = (l: Loan) => `/materialausleihe/ausleihen/${l.id}`

// US-MA-18 AK2, -19, -29 (spec.md MA B6.2, C6.1): oben, was heute ansteht, darunter die Liste der Ausleihen mit Filtern in
// der Adresse und Suche nach Name, Mitgliedsnummer oder Verwendungszweck. US-MA-41 AK1: Reservierungen von der Homepage.
export function AusleihenPage() {
  const { current, past, failing, settings, today, failed } = useLoaderData() as LoanListData
  const { canManage } = useMaAccess()
  const revalidator = useRevalidator()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, goTo] = useSearchDraft()
  const params = new URLSearchParams(draft)
  const time = params.get('zeit') === 'vergangen' ? 'vergangen' : ''
  const cancelled = params.get('abgesagt') === '1'
  const onlyFailing = params.get('ausfall') === '1'
  const onlyOpen = params.get('offen') === '1'
  const onlyRefunds = params.get('rueckzahlung') === '1'
  const onlyHomepage = params.get('homepage') === '1'
  const onlyRequested = params.get('angefragt') === '1'
  const search = params.get('q') ?? ''

  function set(key: string, value: string) {
    const next = new URLSearchParams(draft)
    if (value) next.set(key, value)
    else next.delete(key)
    goTo(next.size > 0 ? `?${next}` : '')
  }

  // Während des Wechsels zu „vergangen“ steht noch die alte Liste da
  const loans = past ?? current
  const rows = loans.filter(
    (l) =>
      // Abgesagte mit offener Rückzahlung sind nicht erledigt und bleiben sichtbar
      (cancelled || l.status !== 'cancelled' || !l.finance.is_settled) &&
      (!onlyFailing || failing.some((f) => f.loan_id === l.id)) &&
      (!onlyOpen || l.finance.open_amount > 0 || l.finance.open_deposit > 0) &&
      (!onlyRefunds || l.finance.refund_ready) &&
      (!onlyHomepage || l.source === 'homepage') &&
      (!onlyRequested || l.status === 'requested') &&
      matchesSearch(l, search),
  )
  const filtered = Boolean(search.trim()) || onlyFailing || onlyOpen || onlyRefunds || onlyHomepage || onlyRequested
  const groups = taskGroups(current, today)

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
    { key: 'status', header: 'Status', className: 'whitespace-normal', cell: (l) => <Status l={l} today={today} failing={failing} /> },
    { key: 'amount', header: 'Offener Betrag', className: 'whitespace-normal tabular-nums', cell: (l) => <Amounts l={l} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Ausleihen</h1>
          <p className="text-sm text-muted-foreground">Wer hat welche Stücke in welchem Zeitraum?</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && settings && (
            // Nach dem Speichern erst mit den neuen Werten wieder öffnen
            <Button variant="outline" disabled={revalidator.state !== 'idle'} onClick={() => setSettingsOpen(true)}>
              <SettingsIcon data-icon="inline-start" aria-hidden="true" />
              Einstellungen
            </Button>
          )}
          <Link to="/materialausleihe/ausleihen/neu" className={buttonVariants()}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Ausleihe anlegen
          </Link>
        </div>
      </div>

      {failed ? (
        <LoadFailed />
      ) : (
        <>
          {groups.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm">Heute steht nichts an.</p>}
          {groups.map((g) => (
            <Section key={g.key} id={`ma-${g.key}`} title={`${g.title} (${g.loans.length})`}>
              <ul className="divide-y rounded-xl border">
                {g.loans.map((l) => (
                  <li key={l.id}>
                    <Link
                      to={href(l)}
                      className="grid gap-x-4 gap-y-2 px-4 py-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[1fr_2fr_1fr]"
                    >
                      <Borrower l={l} />
                      <span className="flex flex-col gap-1">
                        <Pieces l={l} />
                        <span className="text-xs text-muted-foreground tabular-nums">{formatPeriod(l.starts_on, l.ends_on)}</span>
                      </span>
                      <span className="flex flex-col items-start gap-1 tabular-nums">
                        <Hints l={l} today={today} failing={failing} />
                        <Amounts l={l} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ))}

          <div className="flex flex-col gap-3">
            <h2 className="font-medium">Alle Ausleihen</h2>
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
                <Input type="search" aria-label="Name, Mitgliedsnummer oder Verwendungszweck suchen" placeholder="Name oder Nummer suchen" className="h-11 pl-8 sm:h-8" value={search} onChange={(e) => set('q', e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Toggle label="abgesagte zeigen" checked={cancelled} onChange={(v) => set('abgesagt', v ? '1' : '')} />
              {(time === '' || onlyFailing) && (
                <Toggle label="Stück fällt aus oder fehlt noch" checked={onlyFailing} onChange={(v) => set('ausfall', v ? '1' : '')} />
              )}
              <Toggle label="offene Beträge" checked={onlyOpen} onChange={(v) => set('offen', v ? '1' : '')} />
              <Toggle label="Kaution zurückzuzahlen" checked={onlyRefunds} onChange={(v) => set('rueckzahlung', v ? '1' : '')} />
              <Toggle label="von der Homepage" checked={onlyHomepage} onChange={(v) => set('homepage', v ? '1' : '')} />
              {(time === '' || onlyRequested) && <Toggle label="angefragt" checked={onlyRequested} onChange={(v) => set('angefragt', v ? '1' : '')} />}
            </div>
          </div>

          <ResponsiveTable
            rows={rows}
            rowKey={(l) => l.id}
            columns={columns}
            caption="Ausleihen"
            empty={filtered ? 'Keine Ausleihe passt zu deiner Auswahl.' : time ? 'Keine vergangenen Ausleihen.' : 'Keine laufenden, künftigen oder offenen Ausleihen.'}
            card={(l) => (
              <Link to={href(l)} className="flex flex-col gap-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="font-medium tabular-nums">{formatPeriod(l.starts_on, l.ends_on)}</span>
                <Borrower l={l} />
                <Pieces l={l} />
                <Status l={l} today={today} failing={failing} />
                <Amounts l={l} />
              </Link>
            )}
          />
          {past?.length === LIST_LIMIT && <p className="text-sm text-muted-foreground">Gezeigt werden die letzten {LIST_LIMIT} Ausleihen.</p>}
        </>
      )}
      {settingsOpen && settings && (
        <EinstellungenDialog
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onDone={() => {
            setSettingsOpen(false)
            void revalidator.revalidate()
          }}
        />
      )}
    </div>
  )
}

function Borrower({ l }: { l: Loan }) {
  return (
    <span className="flex flex-col items-start">
      <span>{l.label}</span>
      <span className="text-xs text-muted-foreground">{BORROWER_LABELS[l.borrower_kind]}</span>
      {l.source === 'homepage' && <HomepageBadge />}
    </span>
  )
}

function Pieces({ l }: { l: Loan }) {
  return <span>{l.pieces.map((p) => `${p.material_name} ${pieceLabel(p)}`).join(', ')}</span>
}

type HintProps = { l: Loan; today: string; failing: FailedLoan[] }

function Status(props: HintProps) {
  const { l } = props
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Badge variant={l.status === 'cancelled' ? 'secondary' : 'outline'}>{LOAN_STATUS_LABELS[l.status]}</Badge>
      {l.confirm_by && l.status === 'requested' && <span className="text-xs tabular-nums">{confirmText(l.confirm_by)}</span>}
      {isNotCollected(l) && <Badge variant="secondary">nicht abgeholt</Badge>}
      <Hints {...props} />
    </span>
  )
}

/** „3 Tage überfällig“, „Stück fällt aus“, „Stück LVS-01 ist noch nicht zurück“ (R22, US-MA-29 AK2, AK3). */
function Hints({ l, today, failing }: HintProps) {
  const own = failing.filter((f) => f.loan_id === l.id)
  const missing = own.filter((f) => f.reason === 'not_back').flatMap((f) => l.pieces.filter((p) => f.piece_ids.includes(p.id)))
  return (
    <>
      {isOverdue(l) && <HintBadge>{overdueText(l.ends_on, today)}</HintBadge>}
      {own.some((f) => f.reason === 'condition') && <FailsBadge />}
      {missing.map((p) => (
        <HintBadge key={p.id}>Stück {p.number} ist noch nicht zurück</HintBadge>
      ))}
    </>
  )
}

function Amounts({ l }: { l: Loan }) {
  const texts = amountTexts(l)
  if (texts.length === 0) return null
  return (
    <span className="flex flex-col">
      {texts.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </span>
  )
}
