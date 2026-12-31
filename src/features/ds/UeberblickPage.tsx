import type { ReactNode } from 'react'
import { ChevronRightIcon, EuroIcon, LandmarkIcon, ListChecksIcon, UsersIcon } from 'lucide-react'
import { Link, useLoaderData } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { useDsAccess } from '@/features/ds/access'
import { budgetHref, dashboardHref, expenseTotals, vereinHref, type Head, type OverviewItem, type UeberblickData } from '@/features/ds/budget/data'
import { TodoList, VereinTiles } from '@/features/ds/budget/teile'
import { AmpelBadge, Bereich, BudgetBar, pct } from '@/features/ds/budget/ui'
import { DS_MESSAGES } from '@/features/ds/errors'
import { groupHref, gruppenHref, type GroupsData } from '@/features/ds/gruppen/data'
import { byStatus, count, flaggedGroups, halfLabel, reasonText } from '@/features/ds/gruppen/regeln'
import { StatusBadge, StatusCounts } from '@/features/ds/gruppen/ui'
import { SeitenKopf } from '@/features/ds/SeitenKopf'
import { formatDate, formatWholeEuro } from '@/lib/format'

/** So viele Budgetposten bzw. Gruppen nennt der Überblick einzeln. */
const MAX_ROWS = 5

// Überblick des Dashboards (US-DS-07, -08, -17, -23): nur, was Aufmerksamkeit braucht; Einzelheiten auf den Unterseiten.
export function UeberblickPage() {
  const { year, view, head, items, todo, groups, failed } = useLoaderData() as UeberblickData
  const access = useDsAccess()
  const referatId = view.kind === 'referat' ? view.referatId : null
  const referat = access.referate.find((r) => r.id === referatId)
  const mine = items.filter((i) => referatId !== null && i.referat_id === referatId && i.visibility === 'referat')
  const showGroups = groups !== null && (groups.error !== null || groups.overview.groups.length > 0)

  return (
    <div className="flex flex-col gap-6">
      <SeitenKopf
        title={referat?.name ?? 'Verein'}
        value={referatId ?? 'verein'}
        withVerein
        hrefFor={(v) => dashboardHref(v === 'verein' ? { kind: 'verein' } : { kind: 'referat', referatId: v })}
      />
      {failed && <LoadFailed />}

      <Bereich id="todo" icon={ListChecksIcon} title="Zu tun">
        <TodoList entries={todo} year={year} />
      </Bereich>

      {referatId && (
        <div className={showGroups ? 'grid gap-6 lg:grid-cols-2' : 'grid gap-6'}>
          <BudgetKarte year={year} referatId={referatId} head={head} items={mine} />
          {showGroups && <GruppenKarte referatId={referatId} data={groups} />}
        </div>
      )}

      <Bereich
        id="verein"
        icon={LandmarkIcon}
        title={`Verein ${year}`}
        sub="alle Referate zusammen"
        footer={<MoreLink to={vereinHref(year, referatId)}>Zum Verein</MoreLink>}
      >
        {head?.has_plan ? <VereinTiles head={head} /> : <Muted>{DS_MESSAGES.noPlan(year)}</Muted>}
      </Bereich>
    </div>
  )
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}

function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover">
      {children}
      <ChevronRightIcon aria-hidden="true" className="size-4" />
    </Link>
  )
}

function Row({ to, name, sub, badge }: { to: string; name: string; sub: string; badge: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span className="flex min-w-0 flex-col">
        <Link to={to} className="font-medium text-primary hover:text-primary-hover">
          {name}
        </Link>
        <span className="text-muted-foreground">{sub}</span>
      </span>
      <span className="shrink-0">{badge}</span>
    </li>
  )
}

function BudgetKarte({ year, referatId, head, items }: { year: number; referatId: string; head: Head | null; items: OverviewItem[] }) {
  const t = expenseTotals(items)
  const expense = items.filter((i) => i.kind === 'expense')
  const flagged = expense
    .filter((i) => i.ampel !== null && i.ampel !== 'ok')
    .sort((a, b) => (b.pct ?? Infinity) - (a.pct ?? Infinity))
  const shown = flagged.slice(0, MAX_ROWS)
  const progress = head?.progress ?? null
  return (
    <Bereich
      id="budget"
      icon={EuroIcon}
      title={`Budget ${year}`}
      sub={head?.data_until ? `Datenstand ${formatDate(head.data_until)}${head.data_stale ? ' · älter als 6 Wochen' : ''}` : undefined}
      footer={<MoreLink to={budgetHref(year, referatId)}>Zum Budget</MoreLink>}
    >
      {!head?.has_plan ? (
        <Muted>{DS_MESSAGES.noPlan(year)}</Muted>
      ) : items.length === 0 ? (
        <Muted>{DS_MESSAGES.noReferatBudget}</Muted>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold tabular-nums">{formatWholeEuro(t.free)}</span>
              <span className="text-sm text-muted-foreground">frei von {formatWholeEuro(t.plan)}</span>
            </p>
            <BudgetBar plan={t.plan} actual={t.actual} preview={t.preview} progress={progress} ampel={t.ampel} label={`Verbraucht ${formatWholeEuro(t.actual)} von ${formatWholeEuro(t.plan)}`} />
            <Muted>
              {pct(t.pct)} verbraucht{progress !== null && `, ${pct(progress)} des Jahres vorbei (Strich)`}
              {t.preview > 0 && ` · Vorschau ${formatWholeEuro(t.preview)}, noch nicht gebucht`}
            </Muted>
          </div>
          {shown.length > 0 ? (
            <ul className="-my-2.5 flex flex-col divide-y">
              {shown.map((i) => (
                <Row
                  key={i.item_id}
                  to={`/dashboard/budget/posten/${i.item_id}`}
                  name={i.name}
                  sub={`${formatWholeEuro(i.actual)} von ${formatWholeEuro(i.plan_current)} verbraucht`}
                  badge={<AmpelBadge ampel={i.ampel} />}
                />
              ))}
            </ul>
          ) : (
            <Muted>Kein Budgetposten ist knapp oder über Plan.</Muted>
          )}
          {flagged.length > shown.length && <Muted>und {count(flagged.length - shown.length, 'weiterer Budgetposten', 'weitere Budgetposten')}</Muted>}
        </>
      )}
    </Bereich>
  )
}

function GruppenKarte({ referatId, data }: { referatId: string; data: NonNullable<GroupsData> }) {
  const o = data.overview
  const flagged = o ? byStatus(flaggedGroups(o.groups)) : []
  const shown = flagged.slice(0, MAX_ROWS)
  return (
    <Bereich
      id="gruppen"
      icon={UsersIcon}
      title="Gruppen"
      sub={o ? halfLabel(o.half) : undefined}
      footer={<MoreLink to={gruppenHref(referatId)}>Zu den Gruppen</MoreLink>}
    >
      {!o ? (
        <LoadFailed text={data.error?.text} />
      ) : o.groups.every((g) => g.status === 'none') ? (
        <Muted>Im {halfLabel(o.half)} gibt es noch keine Trainings.</Muted>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold">{count(flagged.length, 'Gruppe', 'Gruppen')}</span>
              <span className="text-sm text-muted-foreground">{flagged.length === 1 ? 'braucht' : 'brauchen'} deinen Blick</span>
            </p>
            <StatusCounts groups={o.groups} estimated={o.estimated} />
          </div>
          {shown.length > 0 && (
            <ul className="-my-2.5 flex flex-col divide-y">
              {shown.map((g) => (
                <Row key={g.id} to={groupHref(g.id, o.half)} name={g.name} sub={reasonText(g)} badge={<StatusBadge status={g.status} />} />
              ))}
            </ul>
          )}
          {flagged.length > shown.length && <Muted>und {count(flagged.length - shown.length, 'weitere Gruppe', 'weitere Gruppen')}</Muted>}
        </>
      )}
    </Bereich>
  )
}
