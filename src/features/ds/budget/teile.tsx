// Teile, die mehrere Seiten des Dashboards und die Startseite nutzen: Datenstand, Kacheln, Gesamtbudgets, „Zu tun“, Druck.
import { useEffect, useState } from 'react'
import { ChevronDownIcon, PrinterIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { expenseTotals, type Group, type Head, type OverviewItem, type TodoEntry } from '@/features/ds/budget/data'
import { ItemTable } from '@/features/ds/budget/ItemTable'
import { AmpelBadge, BudgetBar, pct, PrevYear, Tile } from '@/features/ds/budget/ui'
import { DS_MESSAGES } from '@/features/ds/errors'
import { formatDate, formatDateTime, formatWholeEuro } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Alle Gesamtbudgets aufklappen, solange gedruckt wird (US-DS-19 AK1). */
export function usePrintExpand(): [boolean, () => void] {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    const before = () => setPrinting(true)
    const after = () => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])
  return [
    printing,
    () => {
      setPrinting(true)
      window.setTimeout(() => window.print(), 50)
    },
  ]
}

/** „Datenstand 30.09.2026 (letzte Buchung) · Strich = Jahresfortschritt 75 %“ */
export function DataStand({ head, year }: { head: Head | null; year: number }) {
  if (!head?.has_plan) return <p className="text-sm text-muted-foreground">{DS_MESSAGES.noPlan(year)}</p>
  if (!head.data_until) return <p className="text-sm text-muted-foreground">{DS_MESSAGES.noImport(year)}</p>
  return (
    <p className="text-sm text-muted-foreground">
      Datenstand {formatDate(head.data_until)} (letzte Buchung) · Strich = Jahresfortschritt {pct(head.progress)}
      {head.data_stale && ' · Datenstand älter als 6 Wochen'}
    </p>
  )
}

export function PrintHeader({ title, head }: { title: string; head: Head | null }) {
  const [printedAt] = useState(() => new Date())
  return (
    <div className="hidden print:block">
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-sm">
        {head?.data_until ? `Datenstand ${formatDate(head.data_until)} · ` : ''}gedruckt {formatDateTime(printedAt)}
      </p>
    </div>
  )
}

/** Datum des Vorjahres zum gleichen Stichtag („30.09.2025“). */
export function prevDateOf(head: Head | null): string | undefined {
  if (!head?.data_until) return undefined
  const [y, m, d] = head.data_until.split('-').map(Number)
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y - 1}`
}

/** Jahr und „Drucken“ in der Kopfzeile eines Bereichs. */
export function YearAndPrint({ years, year, onYear, onPrint }: { years: number[]; year: number; onYear: (year: number) => void; onPrint: () => void }) {
  return (
    <>
      {years.length > 1 && (
        <div className="flex items-center gap-2">
          <Label htmlFor="ds-year">Jahr</Label>
          <Select id="ds-year" compact value={year} onChange={(e) => onYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      )}
      <Button variant="outline" onClick={onPrint}>
        <PrinterIcon data-icon="inline-start" aria-hidden="true" />
        Drucken
      </Button>
    </>
  )
}

export function Tiles({ items, prevDate }: { items: OverviewItem[]; prevDate?: string }) {
  const t = expenseTotals(items)
  return (
    <div className="grid gap-3 in-data-bereich:grid-cols-2 in-data-bereich:gap-y-5 sm:grid-cols-2 lg:grid-cols-4 in-data-bereich:lg:grid-cols-4">
      <Tile label="Plan (aktuell)" value={formatWholeEuro(t.plan)}>
        beschlossen {formatWholeEuro(t.planDecided)}
      </Tile>
      <Tile label="verbraucht" value={formatWholeEuro(t.actual)}>
        <PrevYear value={t.prevSameDay} current={t.actual} found={t.prevSameDay !== null} date={prevDate} />
      </Tile>
      <Tile label="frei" value={formatWholeEuro(t.free)}>
        {t.preview > 0 ? `Vorschau: ${formatWholeEuro(t.preview)} abgerechnet, noch nicht gebucht` : 'ohne Vorschau'}
      </Tile>
      <Tile label="Verbrauch" value={pct(t.pct)}>
        <AmpelBadge ampel={t.ampel} />
      </Tile>
    </div>
  )
}

export function VereinTiles({ head }: { head: Head }) {
  const p = head.expense_plan > 0 ? (head.expense_actual / head.expense_plan) * 100 : null
  return (
    <div className="grid gap-3 in-data-bereich:grid-cols-2 in-data-bereich:gap-y-5 sm:grid-cols-2 lg:grid-cols-4 in-data-bereich:lg:grid-cols-4">
      <Tile label="Ausgaben Plan" value={formatWholeEuro(head.expense_plan)} />
      <Tile label="verbraucht" value={formatWholeEuro(head.expense_actual)}>
        {pct(p)} des Plans
      </Tile>
      <Tile label="frei" value={formatWholeEuro(head.expense_free)} />
      <Tile label="Einnahmen erreicht" value={formatWholeEuro(head.income_actual)}>
        Plan {formatWholeEuro(head.income_plan)} · fehlt noch {formatWholeEuro(head.income_missing)}
      </Tile>
    </div>
  )
}

type GroupListProps = {
  groups: Group[]
  progress: number | null
  prevDate?: string
  /** Eigene Referate, hervorgehoben (US-DS-08). */
  highlight: string[]
  expandAll: boolean
  onNote?: (item: OverviewItem) => void
}

/** Gesamtbudgets zugeklappt; Klick klappt die Budgetposten auf. */
export function GroupList({ groups, progress, prevDate, highlight, expandAll, onNote }: GroupListProps) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  return (
    <ul className="flex flex-col gap-2">
      {groups.map((g) => {
        const t = expenseTotals(g.items)
        const isOpen = expandAll || open.has(g.id)
        const own = g.referat_id !== null && highlight.includes(g.referat_id)
        const incomeOnly = g.items.every((i) => i.kind === 'income')
        const income = g.items.filter((i) => i.kind === 'income').reduce((s, i) => s + Number(i.actual), 0)
        return (
          <li key={g.id} className={cn('rounded-xl border bg-card', own && 'border-primary')}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() =>
                setOpen((s) => {
                  const next = new Set(s)
                  if (next.has(g.id)) next.delete(g.id)
                  else next.add(g.id)
                  return next
                })
              }
              className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[minmax(10rem,1.6fr)_7rem_7rem_minmax(8rem,1.4fr)_7.5rem_1.5rem]"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{g.name}</span>
                <span className="text-xs text-muted-foreground">
                  {g.visibility === 'referat' ? `Referat ${g.referat_name}` : g.visibility === 'all' ? 'alle' : 'ohne Referat'}
                  {own && ' · dein Referat'}
                </span>
              </span>
              <ChevronDownIcon aria-hidden="true" className={cn('size-4 shrink-0 justify-self-end transition-transform sm:order-last', isOpen && 'rotate-180', 'print:hidden')} />
              {incomeOnly ? (
                <span className="col-span-2 text-sm tabular-nums sm:col-span-4">Einnahmen erreicht {formatWholeEuro(income)}</span>
              ) : (
                <>
                  <span className="text-sm tabular-nums sm:text-right">
                    <span className="text-muted-foreground sm:hidden">Plan </span>
                    {formatWholeEuro(t.plan)}
                  </span>
                  <span className="text-sm tabular-nums sm:text-right">
                    <span className="text-muted-foreground sm:hidden">verbraucht </span>
                    {formatWholeEuro(t.actual)}
                  </span>
                  <span className="col-span-2 sm:col-span-1">
                    <BudgetBar plan={t.plan} actual={t.actual} preview={t.preview} progress={progress} ampel={t.ampel} label={`${g.name}: ${formatWholeEuro(t.actual)} von ${formatWholeEuro(t.plan)}`} />
                  </span>
                  <span>
                    <AmpelBadge ampel={t.ampel} />
                  </span>
                </>
              )}
            </button>
            {isOpen && (
              <div className="border-t p-3">
                <ItemTable items={g.items} progress={progress} prevDate={prevDate} onNote={onNote} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------------------------

const REQUEST_STATUS: Record<string, string> = {
  requested: 'beantragt',
  proposed: 'vorgeschlagen',
  confirmed: 'bestätigt',
  accepted: 'angenommen',
  rejected: 'abgelehnt',
  withdrawn: 'zurückgezogen',
  obsolete: 'gegenstandslos',
}

function todoText(t: TodoEntry): { tag: string; text: string; link?: { to: string; label: string } } | null {
  switch (t.type) {
    case 'settlements_confirm':
      return {
        tag: 'Finanzen',
        text: `${t.count} Abrechnung${t.count === 1 ? '' : 'en'} zur Bestätigung${t.deadline ? ` · Frist ${formatDate(t.deadline)}` : ''}`,
        link: { to: '/fi?bestaetigen=1', label: 'Abrechnungen' },
      }
    case 'own_reallocation':
      return {
        tag: 'Umschichtung',
        text: `${t.from_name} → ${t.to_name}, ${formatWholeEuro(t.amount)}: ${REQUEST_STATUS[t.status ?? ''] ?? t.status}${t.decision_reason ? ` (${t.decision_reason})` : ''}`,
      }
    case 'own_proposal':
      return {
        tag: 'Vorschlag',
        text: `Umschlüsselung ${t.from_name ?? ''} → ${t.to_name}, ${formatWholeEuro(t.amount)}: ${REQUEST_STATUS[t.status ?? ''] ?? t.status}${t.decision_reason ? ` (${t.decision_reason})` : ''}`,
      }
    case 'reallocations_open':
      return { tag: 'Budgetpflege', text: `${t.count} Umschichtung${t.count === 1 ? '' : 'en'} zu bestätigen`, link: { to: '/dashboard/budget/pflege?reiter=antraege', label: 'Anträge' } }
    case 'proposals_open':
      return { tag: 'Budgetpflege', text: `${t.count} Umschlüsselungs-Vorschl${t.count === 1 ? 'ag' : 'äge'} zu entscheiden`, link: { to: '/dashboard/budget/pflege?reiter=antraege', label: 'Anträge' } }
    case 'unassigned':
      return { tag: 'Budgetpflege', text: `${t.count} nicht zugeordnete Buchung${t.count === 1 ? '' : 'en'}`, link: { to: '/dashboard/verein', label: 'Verein' } }
    case 'rules_uncertain':
      return { tag: 'Budgetpflege', text: `${t.count} unsichere oder offene Zuordnung${t.count === 1 ? '' : 'en'}`, link: { to: '/dashboard/budget/pflege?reiter=zuordnung', label: 'Zuordnung' } }
    case 'data_stale':
      return {
        tag: 'Budgetpflege',
        text: `Neuen DATEV-Export einspielen${t.data_until ? ` (Datenstand ${formatDate(t.data_until)})` : ''}`,
        link: { to: '/dashboard/budget/pflege?reiter=import', label: 'Import' },
      }
    case 'purge_failed':
      return { tag: 'Budgetpflege', text: 'Der Löschlauf der Einzelbuchungen ist fehlgeschlagen. Bitte den Admin informieren.' }
    default:
      return null
  }
}

export function TodoList({ entries, year }: { entries: TodoEntry[]; year: number }) {
  const rows = entries.map(todoText).filter((t) => t !== null)
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Gerade steht nichts an.</p>
  return (
    <ul className="flex flex-col divide-y rounded-xl border in-data-bereich:-my-2.5 in-data-bereich:rounded-none in-data-bereich:border-0" data-year={year}>
      {rows.map((t, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm in-data-bereich:px-0">
          <span className="inline-flex h-5 items-center rounded-full bg-status-invited-bg px-2 text-xs font-medium text-status-invited">{t.tag}</span>
          <span className="min-w-0 flex-1">{t.text}</span>
          {t.link && (
            <Link to={t.link.to} className="font-medium text-primary hover:text-primary-hover">
              {t.link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
