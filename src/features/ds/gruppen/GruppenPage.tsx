import { useState, type ReactNode } from 'react'
import { UsersIcon } from 'lucide-react'
import { Link, useLoaderData, useNavigate } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Button } from '@/components/ui/button'
import { useDsAccess } from '@/features/ds/access'
import { Bereich, Tile } from '@/features/ds/budget/ui'
import { groupHref, gruppenHref, type Extras, type GroupOverview, type GroupRow, type GruppenData } from '@/features/ds/gruppen/data'
import {
  approx,
  attendanceDelta,
  byStatus,
  count,
  delta,
  flaggedGroups,
  halfLabel,
  noParticipants,
  participantsDelta,
  percent,
  ratioText,
  timesText,
  totalAttendance,
} from '@/features/ds/gruppen/regeln'
import { DeltaText, EstimatedNote, HalfSelect, RatedValue, StatusBadge, StatusCounts, ToneBadge } from '@/features/ds/gruppen/ui'
import { SeitenKopf } from '@/features/ds/SeitenKopf'
import { formatDate } from '@/lib/format'

// US-DS-23, US-DS-24: Kennzahlen des Referats und Liste der Gruppen je Halbjahr.
export function GruppenPage() {
  const { referatId, groups } = useLoaderData() as GruppenData
  const { referate } = useDsAccess()
  const navigate = useNavigate()
  const o = groups?.overview
  return (
    <div className="flex flex-col gap-6">
      <SeitenKopf title={referate.find((r) => r.id === referatId)?.name ?? '–'} value={referatId} hrefFor={(id) => gruppenHref(id, o?.half)} />
      <Bereich
        id="gruppen"
        icon={UsersIcon}
        title="Gruppen"
        sub={o && o.groups.length > 0 && `bis ${formatDate(o.until)}, verglichen mit dem gleichen Zeitraum des Vorjahres`}
        actions={o && o.groups.length > 0 && <HalfSelect id="ds-half" half={o.half} current={o.current_half} onChange={(half) => navigate(gruppenHref(referatId, half))} inline />}
      >
        {o ? <Auswertung key={`${referatId} ${o.half}`} overview={o} /> : <LoadFailed text={groups?.error?.text} />}
      </Bereich>
    </div>
  )
}

function Auswertung({ overview: o }: { overview: GroupOverview }) {
  if (o.groups.length === 0) return <p className="text-sm text-muted-foreground">In diesem Referat gibt es keine Gruppen.</p>
  const empty = o.groups.every((g) => g.status === 'none')
  return (
    <>
      {(o.estimated || o.previous_estimated) && <EstimatedNote />}
      {empty ? (
        <p className="text-sm text-muted-foreground">Im {halfLabel(o.half)} gibt es noch keine Trainings.</p>
      ) : (
        <>
          <ReferatTiles overview={o} />
          <GruppenListe overview={o} />
        </>
      )}
    </>
  )
}

const TRIP_LABELS: [keyof Extras['trips'], string, string][] = [
  ['day_trip', 'Tagesausflug', 'Tagesausflüge'],
  ['multi_day_trip', 'Mehrtagesfahrt', 'Mehrtagesfahrten'],
  ['training_trip', 'Ausbildungsfahrt', 'Ausbildungsfahrten'],
  ['training_camp', 'Trainingslager', 'Trainingslager'],
  ['competition', 'Wettkampfbetreuung', 'Wettkampfbetreuungen'],
]

function tripSum(extras: Extras, key: 'count' | 'participants'): number {
  return Object.values(extras.trips).reduce((s, t) => s + t[key], 0)
}

function ReferatTiles({ overview: o }: { overview: GroupOverview }) {
  const mixed = o.previous_estimated && !o.estimated
  const attendance = totalAttendance(o.groups)
  const previous = o.groups.map((g) => g.previous)
  const trainings = o.groups.reduce((s, g) => s + g.trainings, 0)
  const cancelled = o.groups.reduce((s, g) => s + (g.cancelled ?? 0), 0)
  const trials = o.groups.reduce((s, g) => s + (g.trials ?? 0), 0)
  const trips = TRIP_LABELS.flatMap(([kind, one, many]) => {
    const t = o.total.trips[kind]
    return t ? [count(t.count, one, many)] : []
  })
  return (
    <div className="grid gap-3 in-data-bereich:grid-cols-2 in-data-bereich:gap-y-5 sm:grid-cols-2 lg:grid-cols-3 in-data-bereich:lg:grid-cols-3">
      <Tile label="Gruppen" value={o.groups.length} />
      <Tile label="Teilnehmer:innen" value={approx(String(o.total.participants), o.estimated)}>
        <DeltaText value={o.previous_total.participants > 0 ? delta(o.total.participants, o.previous_total.participants, mixed) : null} />
      </Tile>
      <Tile label="Anwesenheit" value={approx(percent(attendance), o.estimated)}>
        <DeltaText value={delta(attendance, totalAttendance(previous), mixed, ' Pkt.')} />
      </Tile>
      <Tile label="Trainings" value={trainings}>
        {o.estimated ? '' : `${cancelled} abgesagt · `}Vorjahr {previous.reduce((s, f) => s + f.trainings, 0)}
      </Tile>
      <Tile label="Probetrainings (3 Monate)" value={o.estimated ? '–' : trials}>
        {o.estimated && 'ab 2027 erfasst'}
      </Tile>
      <Tile label="Fahrten und Wettkämpfe" value={tripSum(o.total, 'count')}>
        {trips.length > 0 && `${trips.join(', ')} · ${count(tripSum(o.total, 'participants'), 'Teilnahme', 'Teilnahmen')} · `}Vorjahr{' '}
        {tripSum(o.previous_total, 'count')}
      </Tile>
    </div>
  )
}

function GruppenListe({ overview: o }: { overview: GroupOverview }) {
  const [all, setAll] = useState(false)
  const groups = byStatus(o.groups)
  // Gruppen ohne Daten stehen nur unter „Alle“, die Zählleiste nennt ihre Anzahl
  const flagged = flaggedGroups(groups)
  const rows = all ? groups : flagged
  const quiet = groups.length - flagged.length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusCounts groups={groups} estimated={o.estimated} />
        <div role="group" aria-label="Gruppen filtern" className="flex gap-2 print:hidden">
          <Button size="sm" variant={all ? 'outline' : 'secondary'} aria-pressed={!all} onClick={() => setAll(false)}>
            Mit Hinweis ({flagged.length})
          </Button>
          <Button size="sm" variant={all ? 'secondary' : 'outline'} aria-pressed={all} onClick={() => setAll(true)}>
            Alle ({groups.length})
          </Button>
        </div>
      </div>
      <ResponsiveTable
        inset
        rows={rows}
        rowKey={(g) => g.id}
        columns={columns(o)}
        card={(g) => <GroupCard group={g} half={o.half} />}
        empty="Keine Gruppe mit Hinweis."
        caption={`Gruppen im ${halfLabel(o.half)}`}
      />
      {!all && quiet > 0 && (
        <Button variant="outline" className="self-start print:hidden" onClick={() => setAll(true)}>
          {count(quiet, 'Gruppe', 'Gruppen')} ohne Hinweis anzeigen
        </Button>
      )}
      <Legend estimated={o.estimated} />
    </div>
  )
}

function Stack({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      {children}
      {sub}
    </span>
  )
}

function GroupLink({ group, half }: { group: GroupRow; half: string }) {
  return (
    <Stack sub={<span className="text-xs text-muted-foreground">{timesText(group.training_times)}</span>}>
      <Link to={groupHref(group.id, half)} className="font-medium text-primary hover:text-primary-hover">
        {group.name}
      </Link>
    </Stack>
  )
}

const NO_PARTICIPANTS = 'In dieser Gruppe sind keine Teilnehmer:innen erfasst.'

function Participants({ group: g }: { group: GroupRow }) {
  if (g.trainings === 0 && g.estimated) return <>–</>
  if (noParticipants(g)) return <span title={NO_PARTICIPANTS}>–</span>
  return <Stack sub={<DeltaText value={participantsDelta(g, g.previous)} />}>{approx(String(g.participants), g.estimated)}</Stack>
}

function Attendance({ group: g }: { group: GroupRow }) {
  if (noParticipants(g)) return <span className="text-xs whitespace-normal text-muted-foreground">{NO_PARTICIPANTS}</span>
  return (
    <Stack sub={<DeltaText value={attendanceDelta(g, g.previous)} />}>
      <RatedValue rating={g.rating_attendance}>{approx(percent(g.attendance), g.estimated)}</RatedValue>
    </Stack>
  )
}

function Trainings({ group: g }: { group: GroupRow }) {
  return (
    <Stack sub={g.cancelled !== null && g.rating_cancelled !== 'warn' && <span className="text-xs text-muted-foreground">{g.cancelled} abgesagt</span>}>
      {g.trainings}
      {g.rating_cancelled === 'warn' && <ToneBadge tone="warn">{g.cancelled} abgesagt</ToneBadge>}
    </Stack>
  )
}

function Ratio({ group: g }: { group: GroupRow }) {
  return (
    <Stack sub={(g.unchecked ?? 0) > 0 && g.unchecked !== g.trainings && <span className="text-xs text-muted-foreground">{g.unchecked} nicht prüfbar</span>}>
      <RatedValue rating={g.rating_ratio}>{ratioText(g)}</RatedValue>
    </Stack>
  )
}

function Support({ group: g }: { group: GroupRow }) {
  if (g.licensed === null) return <>–</>
  const text = `${g.licensed} / ${g.helpers}`
  return g.rating_licensed === 'bad' && g.status !== 'none' ? <RatedValue rating="bad">{text}</RatedValue> : <>{text}</>
}

function columns(o: GroupOverview): Column<GroupRow>[] {
  return [
    { key: 'status', header: 'Status', cell: (g) => <StatusBadge status={g.status} /> },
    { key: 'name', header: 'Gruppe', cell: (g) => <GroupLink group={g} half={o.half} />, className: 'whitespace-normal' },
    { key: 'tn', header: <abbr title="Teilnehmer:innen">TN</abbr>, cell: (g) => <Participants group={g} />, className: 'tabular-nums' },
    { key: 'attendance', header: <abbr title="Anwesenheitsquote">Anwesenheit</abbr>, cell: (g) => <Attendance group={g} />, className: 'tabular-nums' },
    { key: 'trainings', header: 'Trainings', cell: (g) => <Trainings group={g} />, className: 'tabular-nums' },
    { key: 'ratio', header: 'Betreuungsschlüssel', cell: (g) => <Ratio group={g} /> },
    { key: 'trials', header: <abbr title="Probetrainings der letzten 3 Monate">PT</abbr>, cell: (g) => g.trials ?? '–', className: 'tabular-nums' },
    { key: 'support', header: <abbr title="Trainer:innen mit Lizenz / Helfer:innen">Betreuung</abbr>, cell: (g) => <Support group={g} />, className: 'tabular-nums' },
  ]
}

function GroupCard({ group: g, half }: { group: GroupRow; half: string }) {
  const rows: [string, ReactNode][] = [
    ['Teilnehmer:innen', <Participants key="tn" group={g} />],
    ['Anwesenheit', <Attendance key="a" group={g} />],
    ['Trainings', <Trainings key="t" group={g} />],
    ['Betreuungsschlüssel', <Ratio key="r" group={g} />],
    ['Probetrainings', g.trials ?? '–'],
    ['Trainer:innen mit Lizenz / Helfer:innen', <Support key="s" group={g} />],
  ]
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <GroupLink group={g} half={half} />
        <StatusBadge status={g.status} />
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="max-w-44 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function Legend({ estimated }: { estimated: boolean }) {
  return (
    <details className="text-sm text-muted-foreground">
      <summary className="cursor-pointer font-medium text-foreground">Was bedeuten die Werte?</summary>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
        <li>TN: Teilnehmer:innen{estimated ? ', die im Halbjahr mindestens einmal da waren' : ' am letzten Tag des Zeitraums'}.</li>
        <li>Anwesenheit: Wie viele davon im Schnitt beim Training sind. ▲ unter 50 %, ■ unter 30 %.</li>
        {estimated ? (
          <li>Betreuungsschlüssel: Kinder je Betreuer:in im Schnitt, ohne Ampel. Absagen und Probetrainings gibt es erst ab 2027.</li>
        ) : (
          <>
            <li>Trainings: ▲ wenn mehr als 20 % abgesagt sind.</li>
            <li>
              Betreuungsschlüssel: Trainings mit zu wenig Betreuung. Nötig ist 1:3 bis 8 Jahre, 1:4 bis 14 Jahre, darüber 1:6. ▲ ab 1, ■ ab 3 Trainings.
            </li>
            <li>PT: Probetrainings der letzten 3 Monate. ◆ Nachfrage hoch ab 3 Probetrainings und 80 % Anwesenheit.</li>
          </>
        )}
        <li>Betreuung: Trainer:innen mit gültiger förderfähiger Lizenz / Helfer:innen. ■ ohne Trainer:in mit Lizenz.</li>
        <li>▲ ▼ unter einem Wert: Veränderung zum Vorjahr.</li>
      </ul>
    </details>
  )
}
