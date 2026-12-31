import { Link, useLoaderData, useNavigate } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Section } from '@/components/Section'
import { DS_MESSAGES } from '@/features/ds/errors'
import { Tile } from '@/features/ds/budget/ui'
import { groupHref, type GroupDetail, type GroupDetailData, type Participant } from '@/features/ds/gruppen/data'
import {
  approx,
  attendanceDelta,
  count,
  halfLabel,
  halfParam,
  hints,
  noParticipants,
  oneDecimal,
  participantsDelta,
  percent,
  ratioText,
  timesText,
  type Supervisor,
  type Training,
} from '@/features/ds/gruppen/regeln'
import { DeltaText, EstimatedNote, HalfSelect, StatusBadge, ToneBadge } from '@/features/ds/gruppen/ui'
import { formatDate, personName } from '@/lib/format'
import { hrefWith } from '@/lib/url'
import { cn } from '@/lib/utils'

const ROLE_LABELS: Record<Supervisor['role'], string> = { group_lead: 'Gruppenleitung', trainer: 'Trainer:in', helper: 'Helfer:in' }

// US-DS-25, US-DS-26: Gruppendetail im Dashboard. Zeigt nur an, ändert keine Daten.
export function GruppePage() {
  const { detail, error } = useLoaderData() as GroupDetailData
  if (error) {
    const known = error.code.startsWith('DS_')
    return (
      <div className="flex flex-col gap-4">
        <BackLink to="/dashboard">Dashboard</BackLink>
        <h1 className="text-xl font-semibold">Gruppe</h1>
        {known ? <p className="text-sm text-muted-foreground">{error.text}</p> : <LoadFailed />}
      </div>
    )
  }
  return <Detail d={detail} />
}

function Detail({ d }: { d: GroupDetail }) {
  const navigate = useNavigate()
  const f = d.figures
  const back = hrefWith('/dashboard', { sicht: d.referat_id, halbjahr: halfParam(d.half) })
  const list = hints(f, d.supervisors, d.trainings)
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <BackLink to={back}>Dashboard · {d.referat_name}</BackLink>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-semibold">{d.name}</h1>
              <StatusBadge status={f.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {timesText(d.training_times)} · {halfLabel(d.half)} bis {formatDate(d.until)}
            </p>
          </div>
          <HalfSelect id="gruppe-half" half={d.half} current={d.current_half} onChange={(h) => navigate(groupHref(d.id, h))} />
        </div>
        {(f.estimated || d.previous.estimated) && <EstimatedNote />}
      </div>

      {f.status === 'none' ? (
        <p className="text-sm text-muted-foreground">Im {halfLabel(d.half)} gibt es noch keine Trainings.</p>
      ) : (
        <Section id="hinweise" title="Was die Zahlen nahelegen">
          {list.length === 0 ? (
            <p className="text-sm text-muted-foreground">Kein Hinweis. Die Werte liegen im grünen Bereich.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border">
              {list.map((h, i) => (
                <li key={i} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
                  <span className="sm:w-44 sm:shrink-0">
                    <ToneBadge tone={h.rating}>{h.tag}</ToneBadge>
                  </span>
                  <span className="flex flex-col gap-0.5 text-sm">
                    <span className="font-medium">{h.advice}</span>
                    <span className="text-muted-foreground">{h.reason}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section id="kennzahlen" title="Kennzahlen">
        <Kennzahlen d={d} />
        {d.history.length > 0 && <Verlauf history={d.history} />}
      </Section>

      <Section id="betreuung" title="Betreuung">
        <Betreuung supervisors={d.supervisors} />
      </Section>

      <Section id="teilnehmer" title="Teilnehmer:innen">
        <Teilnehmer d={d} />
      </Section>

      <Section id="trainings" title="Trainings">
        <Trainings d={d} />
      </Section>
    </div>
  )
}

function Kennzahlen({ d }: { d: GroupDetail }) {
  const f = d.figures
  const p = d.previous
  const missing = noParticipants(f)
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Tile label="Teilnehmer:innen" value={missing ? '–' : approx(String(f.participants), f.estimated)}>
        {missing ? 'In dieser Gruppe sind keine Teilnehmer:innen erfasst.' : <DeltaText value={participantsDelta(f, p)} />}
      </Tile>
      <Tile label="Anwesenheit" value={<RatedTile rating={f.rating_attendance}>{approx(percent(f.attendance), f.estimated)}</RatedTile>}>
        <DeltaText value={attendanceDelta(f, p)} />
      </Tile>
      <Tile label="Trainings" value={f.trainings}>
        {f.cancelled !== null && `${f.cancelled} abgesagt · `}Vorjahr {p.trainings}
      </Tile>
      {f.estimated ? (
        <Tile label="Kinder je Betreuer:in" value={approx(oneDecimal(f.kids_per_supervisor), true)}>
          im Schnitt, ohne Ampel
        </Tile>
      ) : (
        <Tile label="Betreuungsschlüssel" value={<RatedTile rating={f.rating_ratio}>{ratioText(f)}</RatedTile>}>
          {(f.unchecked ?? 0) > 0 && `${count(f.unchecked ?? 0, 'Training', 'Trainings')} nicht prüfbar, Geburtsdatum fehlt`}
        </Tile>
      )}
      <Tile label="Probetrainings (3 Monate)" value={f.trials ?? '–'}>
        {f.trials === null && 'ab 2027 erfasst'}
      </Tile>
      <Tile label="Trainer:innen mit Lizenz / Helfer:innen" value={f.licensed === null ? '–' : <RatedTile rating={f.status === 'none' ? null : f.rating_licensed}>{`${f.licensed} / ${f.helpers}`}</RatedTile>} />
    </div>
  )
}

/** Große Zahl mit Form der Ampel daneben, nur bei Auffälligkeiten. */
function RatedTile({ rating, children }: { rating: 'ok' | 'warn' | 'bad' | null; children: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {children}
      {(rating === 'warn' || rating === 'bad') && <StatusBadge status={rating} />}
    </span>
  )
}

function Bar({ value, label, low }: { value: number; label: string; low: boolean }) {
  return (
    <span role="img" aria-label={label} className="relative block h-2 w-full min-w-16 rounded-full bg-status-none-bg">
      <span className={cn('absolute inset-y-0 left-0 rounded-full', low ? 'bg-chart-3' : 'bg-primary-hover')} style={{ width: `${Math.min(100, value)}%` }} />
    </span>
  )
}

function Verlauf({ history }: { history: GroupDetail['history'] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Verlauf</h3>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {history.map((h) => (
          <li key={h.half} className="flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm">
            <span className="font-medium">{halfLabel(h.half)}</span>
            {h.attendance !== null && <Bar value={h.attendance} low={h.attendance < 50} label={`Anwesenheit ${percent(h.attendance)}`} />}
            <span>Anwesenheit {approx(percent(h.attendance), h.estimated)}</span>
            <span className="text-muted-foreground">
              {approx(String(h.participants), h.estimated)} TN · {count(h.trainings, 'Training', 'Trainings')}
            </span>
            <span className="text-muted-foreground">
              {h.estimated ? ratioText(h) : `Schlüssel ${ratioText(h)}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Betreuung({ supervisors }: { supervisors: Supervisor[] | null }) {
  if (supervisors === null) return <p className="text-sm text-muted-foreground">Funktionen in Gruppen sind erst seit dem 2. Halbjahr 2026 eingetragen.</p>
  if (supervisors.length === 0) return <p className="text-sm text-muted-foreground">Für diese Gruppe sind keine Trainer:innen und Helfer:innen eingetragen.</p>
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {supervisors.map((s, i) => (
        <li key={i} className="flex flex-col gap-1 rounded-xl border px-4 py-3 text-sm">
          <span className="font-medium">{personName(s)}</span>
          <span className="text-muted-foreground">
            {ROLE_LABELS[s.role]}, eingetragen seit {formatDate(s.since)}
          </span>
          <span>
            {s.license_name ? `${s.license_name}, ${s.license_until ? `gültig bis ${formatDate(s.license_until)}` : 'unbefristet gültig'}` : 'keine gültige förderfähige Lizenz'}
          </span>
          {s.expires_soon && (
            <span>
              <ToneBadge tone="warn">läuft bald ab</ToneBadge>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function PresentBar({ person: p }: { person: Participant }) {
  const share = p.total > 0 ? (p.present / p.total) * 100 : 0
  return (
    <span className="flex items-center gap-3">
      <span className="w-16 shrink-0 tabular-nums">
        {p.present} von {p.total}
      </span>
      <Bar value={share} low={share < 30} label={`${percent(share)} der Trainings`} />
    </span>
  )
}

function PersonHints({ person: p }: { person: Participant }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {p.clarify && <ToneBadge tone="warn">Teilnahme klären</ToneBadge>}
      {p.no_emergency && <ToneBadge tone="bad">kein Notfallkontakt</ToneBadge>}
      {p.no_guardian && <ToneBadge tone="bad">keine erziehungsberechtigte Person</ToneBadge>}
    </span>
  )
}

const PERSON_COLUMNS: Column<Participant>[] = [
  { key: 'name', header: 'Name', cell: (p) => personName(p) },
  { key: 'since', header: 'dabei seit', cell: (p) => (p.joined_on ? formatDate(p.joined_on) : '–') },
  { key: 'present', header: 'anwesend', cell: (p) => <PresentBar person={p} />, className: 'w-1/3' },
  { key: 'hints', header: 'Hinweis', cell: (p) => <PersonHints person={p} />, className: 'whitespace-normal' },
]

function Teilnehmer({ d }: { d: GroupDetail }) {
  if (d.persons === null) {
    return (
      <p className="text-sm text-muted-foreground">
        {approx(count(d.figures.participants, 'Teilnehmer:in', 'Teilnehmer:innen'), d.figures.estimated)}. {DS_MESSAGES.namesHidden}
      </p>
    )
  }
  return (
    <ResponsiveTable
      rows={d.persons}
      rowKey={(p) => p.id}
      columns={PERSON_COLUMNS}
      card={(p) => (
        <>
          <span className="flex flex-col">
            <span className="font-medium">{personName(p)}</span>
            {p.joined_on && <span className="text-sm text-muted-foreground">dabei seit {formatDate(p.joined_on)}</span>}
          </span>
          <span className="text-sm">
            <PresentBar person={p} />
          </span>
          <PersonHints person={p} />
        </>
      )}
      empty="In dieser Gruppe sind keine Teilnehmer:innen erfasst."
      caption="Teilnehmer:innen mit Anwesenheit"
      summary={`${count(d.persons.length, 'Person', 'Personen')}, Hinweise zuerst, dann nach Anwesenheit`}
    />
  )
}

function TrainingRatio({ training: t }: { training: Training }) {
  if (t.cancelled) return <ToneBadge tone="none">abgesagt</ToneBadge>
  if (t.ratio === 'ok') return <ToneBadge tone="ok">eingehalten</ToneBadge>
  if (t.ratio === 'under') return <ToneBadge tone="bad">zu wenig, nötig {t.need}</ToneBadge>
  if (t.ratio === 'unchecked') return <ToneBadge tone="none">nicht prüfbar</ToneBadge>
  return <>{t.supervisors > 0 ? `${oneDecimal(t.participants / t.supervisors)} Kinder je Betreuer:in` : '–'}</>
}

function participantsText(t: Training): string {
  return t.cancelled ? '–' : `${t.participants}${t.trials > 0 ? ` + ${t.trials} PT` : ''}`
}

function Trainings({ d }: { d: GroupDetail }) {
  const date = (t: Training) =>
    d.can_open_events ? (
      <Link to={`/ez/${t.id}`} className="font-medium text-primary hover:text-primary-hover">
        {formatDate(t.date)}
      </Link>
    ) : (
      formatDate(t.date)
    )
  const columns: Column<Training>[] = [
    { key: 'date', header: 'Datum', cell: date, className: 'tabular-nums' },
    { key: 'tn', header: <abbr title="anwesende Teilnehmer:innen, PT = Probetrainings">TN</abbr>, cell: participantsText, className: 'tabular-nums' },
    { key: 'supervisors', header: 'Betreuer:innen', cell: (t) => (t.cancelled ? '–' : t.supervisors), className: 'tabular-nums' },
    { key: 'ratio', header: 'Betreuungsschlüssel', cell: (t) => <TrainingRatio training={t} /> },
    { key: 'reason', header: 'Grund der Absage', cell: (t) => t.cancel_reason, className: 'whitespace-normal' },
  ]
  return (
    <ResponsiveTable
      rows={d.trainings}
      rowKey={(t) => t.id}
      columns={d.trainings.some((t) => t.cancelled) ? columns : columns.slice(0, 4)}
      card={(t) => (
        <>
          <span className="flex items-center justify-between gap-3 text-sm">
            {date(t)}
            <TrainingRatio training={t} />
          </span>
          <span className="text-sm text-muted-foreground">
            {t.cancelled ? t.cancel_reason : `${participantsText(t)} TN · ${count(t.supervisors, 'Betreuer:in', 'Betreuer:innen')}`}
          </span>
        </>
      )}
      empty={`Im ${halfLabel(d.half)} gibt es noch keine Trainings.`}
      caption="Trainings mit Betreuungsschlüssel"
    />
  )
}
