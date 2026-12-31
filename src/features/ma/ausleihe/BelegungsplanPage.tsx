import { useMemo, useState, type FormEvent } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, PackageOpenIcon, PlusIcon, TriangleAlertIcon } from 'lucide-react'
import { Link, useLoaderData, useLocation } from 'react-router-dom'
import { FormError, LoadFailed } from '@/components/Meldungen'
import { WideTableBar } from '@/components/WideTableBar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useMaAccess } from '@/features/ma/access'
import { useSearchDraft } from '@/features/ma/shared/adresse'
import { checkProblem, type PlanData, type StockPiece } from '@/features/ma/ausleihen'
import { formatDayMonth, MA_MESSAGES } from '@/features/ma/errors'
import { confirmText, formatPeriod, PIECE_FAILS, pieceLabel } from '@/features/ma/labels'
import { CategoryChips, checkboxClassName, ConditionBadge, Toggle } from '@/features/ma/shared/ui'
import {
  barOf,
  dayCount,
  daysOf,
  freeGroups,
  isoWeekday,
  isUsable,
  monthsOf,
  newLoanHref,
  parsePlan,
  periodOf,
  planSearch,
  stepDate,
  takenBy,
  VIEW_DAYS,
  type Occupancy,
  type Period,
  type PlanQuery,
  type View,
} from '@/features/ma/zeitraum'
import { formatDate, weekdayShort } from '@/lib/format'
import { cn } from '@/lib/utils'

const NONE: Occupancy[] = []
const monthName = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
/** Name des Stücks bleibt beim waagrechten Scrollen stehen (A24); Hintergrund wie die Zeile (Wechsel, Maus). */
const nameClassName = 'sticky left-0 z-10 flex w-32 shrink-0 items-center gap-1.5 border-r bg-inherit px-2 text-sm sm:w-56 sm:px-3'
/** Zeilen im Wechsel hellgrau, Zeile unter der Maus hellgrün wie in den Tabellen (DESIGN.md Tables); deckend wegen der festen Namensspalte. */
const rowClassName = (zebra: boolean) => cn(zebra ? 'bg-[color-mix(in_srgb,var(--muted)_60%,white)]' : 'bg-background', 'hover:bg-status-active-bg')
const VIEW_LABELS: Record<View, string> = {
  woche: '1 Woche',
  '4-wochen': '4 Wochen',
  '8-wochen': '8 Wochen',
}

type Mark = { piece: StockPiece; first: string; last: string | null }

// US-MA-14, -15 (spec.md MA B6.1): Belegungsplan je Stück und Tag, 1, 4 oder 8 Wochen fortlaufend ab 3 Tagen vor dem
// Datum (Product Owner 23.12.2026); Zeitraum prüfen und freie Stücke auswählen. Ansicht, Datum, Filter und geprüfter Zeitraum stehen in der Adresse (A28).
export function BelegungsplanPage() {
  const { stock, occupancy, checked, today, narrow, failed } = useLoaderData() as PlanData
  const { canEdit } = useMaAccess()
  const location = useLocation()
  const [draft, goTo] = useSearchDraft()
  // Zeitraum des Rasters wie geladen, Schalter und Filter sofort nach dem Klick
  const loaded = parsePlan(new URLSearchParams(location.search), today, narrow)
  const query = { ...parsePlan(new URLSearchParams(draft), today, narrow), check: loaded.check }
  const visible = periodOf(loaded.view, loaded.date)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [mark, setMark] = useState<Mark | null>(null)

  /** Zeitraum und Ansicht als neuer Schritt im Verlauf („zurück“), Filter ohne. */
  function go(next: Partial<PlanQuery>, replace = false) {
    goTo(planSearch({ ...parsePlan(new URLSearchParams(draft), today, narrow), ...next }), { replace })
  }

  const categories = useMemo(() => [...new Map(stock.map((p) => [p.category_id, { id: p.category_id, name: p.category_name }])).values()], [stock])
  const materials = useMemo(
    () => [...new Map(stock.map((p) => [p.material_id, { id: p.material_id, name: p.material_name, category_id: p.category_id }])).values()],
    [stock],
  )
  const byPiece = useMemo(() => {
    const map = new Map<string, Occupancy[]>()
    // Nach Beginn sortiert: eine überfällige Ausleihe liegt unter der Reservierung, die ihr folgt
    for (const o of [...occupancy].sort((a, b) => a.starts_on.localeCompare(b.starts_on))) map.set(o.piece_id, [...(map.get(o.piece_id) ?? []), o])
    return map
  }, [occupancy])
  const taken = useMemo(() => (query.check && checked ? takenBy(checked, query.check) : null), [checked, query.check?.from, query.check?.to]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = stock.filter(
    (p) =>
      (query.showRetired || p.condition !== 'retired') &&
      (query.categories.length === 0 || query.categories.includes(p.category_id)) &&
      (query.materials.length === 0 || query.materials.includes(p.material_id)),
  )
  const isFree = (p: StockPiece) => taken !== null && isUsable(p.condition) && !taken.has(p.id)
  // Auswahl bleibt über Filter hinweg erhalten, zählt aber nur, solange die Stücke im Zeitraum frei sind
  const chosen = stock.filter((p) => selected.has(p.id) && isFree(p))

  function toggleCategory(id: string) {
    const next = query.categories.includes(id) ? query.categories.filter((c) => c !== id) : [...query.categories, id]
    const allowed = new Set(materials.filter((m) => next.length === 0 || next.includes(m.category_id)).map((m) => m.id))
    go({ categories: next, materials: query.materials.filter((m) => allowed.has(m)) }, true)
  }

  function togglePiece(id: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  /** Erster Klick = Ausgabe, zweiter Klick beim selben Stück = Rückgabe. */
  function markDay(piece: StockPiece, day: string) {
    setMark((m) => {
      if (!m || m.piece.id !== piece.id || m.last) return { piece, first: day, last: null }
      return day < m.first ? { piece, first: day, last: m.first } : { ...m, last: day }
    })
  }

  const showBar = canEdit && (mark !== null || chosen.length > 0)

  return (
    <div className={cn('flex flex-col gap-6', showBar && 'pb-36 sm:pb-0')}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Belegungsplan</h1>
          <p className="text-sm text-muted-foreground">Welches Stück wann ausgeliehen ist.</p>
        </div>
        {canEdit && stock.length > 0 && (
          <Link to="/materialausleihe/ausleihen/neu" className={buttonVariants()}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Ausleihe anlegen
          </Link>
        )}
      </div>

      {failed ? (
        <LoadFailed />
      ) : stock.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6">{MA_MESSAGES.empty}</p>
      ) : (
        <>
          <CheckForm
            key={`${query.check?.from}-${query.check?.to}`}
            check={query.check}
            onCheck={(check) => {
              setMark(null)
              go({ check, ...(check ? { date: check.from } : {}) })
            }}
          />
          {taken && query.check && <FreeSummary pieces={rows} taken={taken} period={query.check} />}

          <div className="flex flex-col gap-3">
            <PeriodNav query={query} visible={visible} today={today} onGo={go} />
            <CategoryChips categories={categories} active={query.categories} onToggle={toggleCategory} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <MaterialFilter
                materials={materials.filter((m) => query.categories.length === 0 || query.categories.includes(m.category_id))}
                active={query.materials}
                onChange={(ids) => go({ materials: ids }, true)}
              />
              <Toggle label="ausgesonderte zeigen" checked={query.showRetired} onChange={(v) => go({ showRetired: v }, true)} />
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{MA_MESSAGES.noMatch}</p>
          ) : (
            <Plan
              rows={rows}
              visible={visible}
              today={today}
              byPiece={byPiece}
              canEdit={canEdit}
              mark={mark}
              onDay={markDay}
              checkbox={canEdit && taken ? { selected, isFree, onToggle: togglePiece } : null}
            />
          )}
          {canEdit && (
            <p className="text-sm text-muted-foreground">
              Klicke bei einem Stück auf den Tag der Ausgabe und dann auf den Tag der Rückgabe. Für mehrere Stücke nutze „Zeitraum prüfen“.
            </p>
          )}
        </>
      )}

      {showBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t bg-background p-3 shadow-lg sm:sticky sm:bottom-4 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:border">
          {mark ? (
            <MarkBar mark={mark} byPiece={byPiece} today={today} onClear={() => setMark(null)} />
          ) : (
            <>
              <span className="text-sm font-medium">{chosen.length === 1 ? '1 Stück ausgewählt' : `${chosen.length} Stücke ausgewählt`}</span>
              <BarActions href={newLoanHref(query.check!, chosen.map((p) => p.id))} onClear={() => setSelected(new Set())} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

function PeriodNav({ query, visible, today, onGo }: { query: PlanQuery; visible: Period; today: string; onGo: (next: Partial<PlanQuery>) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Ansicht" className="flex rounded-lg border p-0.5">
        {(Object.keys(VIEW_LABELS) as View[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={query.view === v}
            onClick={() => onGo({ view: v })}
            className={cn(
              'h-10 rounded-md px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-7',
              query.view === v ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
              // 8 Wochen passen auf dem Handy nicht sinnvoll
              v === '8-wochen' && 'hidden sm:block',
            )}
          >
            {VIEW_LABELS[v]}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="icon"
          className="size-11 sm:size-8"
          aria-label="1 Woche zurück"
          onClick={() => onGo({ date: stepDate(query.date, -1) })}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <Button variant="outline" className="h-11 sm:h-8" onClick={() => onGo({ date: today })}>
          Heute
        </Button>
        <Button variant="outline" size="icon" className="size-11 sm:size-8" aria-label="1 Woche vor" onClick={() => onGo({ date: stepDate(query.date, 1) })}>
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
      <Input
        type="date"
        aria-label="Zum Datum springen"
        className="h-11 w-40 sm:h-8"
        value={query.date}
        onChange={(e) => e.target.value && onGo({ date: e.target.value })}
      />
      <h2 className="font-medium tabular-nums sm:ml-2" aria-live="polite">
        {formatDate(visible.from)} – {formatDate(visible.to)}
      </h2>
    </div>
  )
}

function MaterialFilter({ materials, active, onChange }: { materials: { id: string; name: string }[]; active: string[]; onChange: (ids: string[]) => void }) {
  const [text, setText] = useState('')
  const found = materials.filter((m) => m.name.toLocaleLowerCase('de-DE').includes(text.trim().toLocaleLowerCase('de-DE')))
  return (
    <details className="group relative">
      <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-lg border px-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8 [&::-webkit-details-marker]:hidden">
        {active.length === 0 ? 'Material: alle' : `Material: ${active.length} ausgewählt`}
        <ChevronDownIcon aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute left-0 z-30 mt-1 flex w-72 flex-col gap-2 rounded-xl border bg-popover p-3 shadow-lg">
        <Input type="search" aria-label="Material suchen" placeholder="Material suchen" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex max-h-64 flex-col overflow-y-auto">
          {found.map((m) => (
            <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-8">
              <input
                type="checkbox"
                className={checkboxClassName}
                checked={active.includes(m.id)}
                onChange={() => onChange(active.includes(m.id) ? active.filter((id) => id !== m.id) : [...active, m.id])}
              />
              {m.name}
            </label>
          ))}
          {found.length === 0 && <p className="text-muted-foreground">{MA_MESSAGES.noMatch}</p>}
        </div>
        {active.length > 0 && (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => onChange([])}>
            Alle Materialien zeigen
          </Button>
        )}
      </div>
    </details>
  )
}

function CheckForm({ check, onCheck }: { check: Period | null; onCheck: (check: Period | null) => void }) {
  const [from, setFrom] = useState(check?.from ?? '')
  const [to, setTo] = useState(check?.to ?? '')
  const [error, setError] = useState<string | null>(check ? checkProblem(check) : null)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!from || !to) return setError(MA_MESSAGES.invalidDate)
    const problem = checkProblem({ from, to })
    setError(problem)
    if (!problem) onCheck({ from, to })
  }

  return (
    <form noValidate onSubmit={submit} aria-labelledby="ma-check" className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 id="ma-check" className="font-medium">
        Zeitraum prüfen
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-check-from">Ausgabe</Label>
          <Input id="ma-check-from" type="date" className="h-11 w-40 sm:h-8" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-check-to">Rückgabe</Label>
          <Input id="ma-check-to" type="date" className="h-11 w-40 sm:h-8" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={Boolean(error)} />
        </div>
        <Button type="submit" variant="outline" className="h-11 sm:h-8">
          Freie Stücke zeigen
        </Button>
        {check && (
          <Button type="button" variant="ghost" className="h-11 sm:h-8" onClick={() => onCheck(null)}>
            Zurücksetzen
          </Button>
        )}
      </div>
      <FormError text={error} />
    </form>
  )
}

/** „frei x von y“ je Material und Größe (US-MA-15 AK1–AK3). */
function FreeSummary({ pieces, taken, period }: { pieces: StockPiece[]; taken: ReadonlyMap<string, Occupancy>; period: Period }) {
  const byMaterial = new Map<string, StockPiece[]>()
  for (const p of pieces) if (p.condition !== 'retired') byMaterial.set(p.material_id, [...(byMaterial.get(p.material_id) ?? []), p])
  return (
    <section aria-label="Freie Stücke" className="flex flex-col gap-2">
      <h2 className="font-medium">Frei: {formatPeriod(period.from, period.to)}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {[...byMaterial.values()].map((own) => {
          const groups = freeGroups(own, taken)
          const free = groups.reduce((n, g) => n + g.free.length, 0)
          const total = groups.reduce((n, g) => n + g.total, 0)
          return (
            <li key={own[0].material_id} className="flex flex-col gap-0.5 rounded-lg border px-3 py-2 text-sm">
              <span className="flex justify-between gap-3">
                <span className="font-medium">{own[0].material_name}</span>
                <span className={cn('shrink-0 tabular-nums', free === 0 && 'text-destructive')}>
                  frei {free} von {total}
                </span>
              </span>
              {groups.map((g) => (
                <span key={g.size ?? ''} className="text-muted-foreground tabular-nums">
                  {g.size && `${g.size}: ${g.free.length} von ${g.total}`}
                  {g.size && g.free.length > 0 && ', '}
                  {g.free.length > 0 && `Nr. ${g.free.join(', ')}`}
                </span>
              ))}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type Checkbox = { selected: Set<string>; isFree: (p: StockPiece) => boolean; onToggle: (id: string) => void }
type PlanProps = {
  rows: StockPiece[]
  visible: Period
  today: string
  byPiece: Map<string, Occupancy[]>
  canEdit: boolean
  mark: Mark | null
  onDay: (piece: StockPiece, day: string) => void
  checkbox: Checkbox | null
}

const pct = (i: number, n: number) => `${(i / n) * 100}%`

/**
 * Hintergrund der Tage als ein Verlauf für alle Zeilen (A29): Tageslinien, dunkler Strich am Monatswechsel, vergangene
 * Tage leicht schraffiert, Wochenende, Übergabetag Mittwoch, heute.
 */
function dayBackground(days: string[], today: string): string {
  const n = days.length
  const stops = days.map((d, i) => {
    const w = isoWeekday(d)
    const color =
      d === today
        ? 'var(--status-locked-bg)'
        : w >= 6
          ? 'color-mix(in srgb, var(--muted) 70%, transparent)'
          : w === 3
            ? 'color-mix(in srgb, var(--accent) 60%, transparent)'
            : 'transparent'
    return `${color} ${pct(i, n)} ${pct(i + 1, n)}`
  })
  const monthLines = days
    .map((d, i) =>
      i > 0 && d.endsWith('-01')
        ? `linear-gradient(to right, transparent calc(${pct(i, n)} - 1px), var(--foreground) calc(${pct(i, n)} - 1px) calc(${pct(i, n)} + 1px), transparent calc(${pct(i, n)} + 1px))`
        : null,
    )
    .filter(Boolean)
  return [
    ...monthLines,
    `repeating-linear-gradient(to right, var(--border) 0 1px, transparent 1px calc(100% / ${n}))`,
    `linear-gradient(to right, ${stops.join(', ')})`,
  ].join(', ')
}

/** Vergangene Tage leicht schraffiert, heute mit Strich am linken Rand; liegt über dem Hintergrund, unter den Balken. */
function PastAndToday({ days, today }: { days: string[]; today: string }) {
  const n = days.length
  const past = days.filter((d) => d < today).length
  const showToday = days.includes(today)
  return (
    <>
      {past > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--foreground)_6%,transparent)_0_4px,transparent_4px_8px)]"
          style={{ width: pct(past, n) }}
        />
      )}
      {showToday && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 bg-status-locked/60" style={{ left: pct(past, n) }} />}
    </>
  )
}

function Plan({ rows, visible, today, byPiece, canEdit, mark, onDay, checkbox }: PlanProps) {
  const days = daysOf(visible)
  const background = dayBackground(days, today)
  // 8 Wochen: schmale Tage, nur die Tageszahl und im Balken nur der Name
  const compact = days.length > VIEW_DAYS['4-wochen']
  const minWidth = `${days.length * (compact ? 1.1 : days.length > 7 ? 1.5 : 1.75)}rem`
  const pieceCount = rows.length === 1 ? '1 Stück' : `${rows.length} Stücke`

  return (
    <div className="flex flex-col gap-2">
      <WideTableBar>{pieceCount}</WideTableBar>
      <div
        role="table"
        aria-label="Belegungsplan"
        tabIndex={0}
        className="relative isolate max-h-[75vh] overflow-auto rounded-xl border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="w-max min-w-full">
          <div className="sticky top-0 z-20 border-b bg-background">
            {/* Monatsband: Monate über den Tagen, der Wechsel mit dunklem Strich wie im Raster */}
            <div aria-hidden="true" className="flex border-b">
              <div className={cn(nameClassName, 'z-20 py-1 text-xs text-muted-foreground tabular-nums')}>{days.length} Tage</div>
              <div className="flex flex-1" style={{ minWidth }}>
                {monthsOf(visible).map((m, i) => (
                  <span
                    key={m.month}
                    className={cn('truncate px-2 py-1 text-xs font-semibold', i > 0 && 'border-l-2 border-foreground')}
                    style={{ width: pct(dayCount(m), days.length) }}
                  >
                    {monthName.format(new Date(`${m.from}T12:00:00Z`))}
                  </span>
                ))}
              </div>
            </div>
            <div role="row" className="flex">
              <div role="columnheader" className={cn(nameClassName, 'z-20 font-medium')}>
                Stück
              </div>
              <div
                role="columnheader"
                aria-label={formatPeriod(visible.from, visible.to)}
                className="relative flex flex-1"
                style={{ minWidth, backgroundImage: background }}
              >
                <PastAndToday days={days} today={today} />
                {days.map((d) => (
                  <span
                    key={d}
                    aria-hidden="true"
                    className={cn(
                      'relative flex flex-1 flex-col items-center py-1 text-xs tabular-nums',
                      d === today ? 'font-semibold text-status-locked' : 'text-muted-foreground',
                    )}
                  >
                    {compact ? <span className="h-4 text-[0.625rem]">{d === today ? 'heute' : ''}</span> : <span>{weekdayShort(isoWeekday(d))}</span>}
                    <span>{Number(d.slice(8))}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          {rows.map((p, i) => (
            <div key={p.id} role="rowgroup">
              {p.category_id !== rows[i - 1]?.category_id && (
                <div role="row" className="border-b bg-muted">
                  <span role="rowheader" className="sticky left-0 inline-block px-2 py-1 text-xs font-medium text-muted-foreground sm:px-3">
                    {p.category_name}
                  </span>
                </div>
              )}
              <div role="row" className={cn('flex min-h-11 border-b sm:min-h-9', rowClassName(i % 2 === 1))}>
                <div role="rowheader" className={nameClassName}>
                  {checkbox && (
                    <input
                      type="checkbox"
                      className={checkboxClassName}
                      aria-label={`${p.material_name} ${pieceLabel(p)} auswählen`}
                      disabled={!checkbox.isFree(p)}
                      checked={checkbox.selected.has(p.id) && checkbox.isFree(p)}
                      onChange={() => checkbox.onToggle(p.id)}
                    />
                  )}
                  <span className="flex min-w-0 flex-col sm:flex-row sm:gap-1.5" title={`${p.material_name} ${pieceLabel(p)}`}>
                    <span className="truncate">{p.material_name}</span>
                    <span className="shrink-0 tabular-nums">{pieceLabel(p)}</span>
                  </span>
                  {!isUsable(p.condition) && (
                    <span className="ml-auto hidden sm:block">
                      <ConditionBadge condition={p.condition} />
                    </span>
                  )}
                </div>
                <Timeline
                  piece={p}
                  days={days}
                  visible={visible}
                  today={today}
                  own={byPiece.get(p.id) ?? NONE}
                  background={background}
                  minWidth={minWidth}
                  compact={compact}
                  canEdit={canEdit}
                  mark={mark?.piece.id === p.id ? mark : null}
                  onDay={onDay}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <Legend canEdit={canEdit} />
    </div>
  )
}

function Legend({ canEdit }: { canEdit: boolean }) {
  const swatch = 'inline-block h-2.5 w-3.5 rounded-sm align-middle'
  return (
    <p aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span>
        <i className={cn(swatch, 'bg-status-locked-bg')} /> heute
      </span>
      <span>
        <i className={cn(swatch, 'bg-accent')} /> Mittwoch (Übergabetag)
      </span>
      <span>
        <i className={cn(swatch, 'border bg-muted')} /> Wochenende
      </span>
      <span>
        <i className={cn(swatch, 'border bg-[repeating-linear-gradient(135deg,var(--border)_0_3px,transparent_3px_6px)]')} /> vergangen
      </span>
      <span>
        <i className="mr-1 inline-block h-3 w-0.5 bg-foreground align-middle" />
        Monatswechsel
      </span>
      {canEdit && (
        <>
          <span>
            <i className={cn(swatch, 'border border-dashed border-primary bg-background')} /> angefragt
          </span>
          <span>
            <i className={cn(swatch, 'bg-primary')} /> reserviert
          </span>
          <span>
            <PackageOpenIcon className="inline size-3.5 align-middle" /> <i className={cn(swatch, 'bg-foreground')} /> ausgegeben
          </span>
          <span>
            <CircleAlertIcon className="inline size-3.5 align-middle" /> <i className={cn(swatch, 'bg-destructive')} /> überfällig
          </span>
        </>
      )}
    </p>
  )
}

type TimelineProps = {
  piece: StockPiece
  days: string[]
  visible: Period
  today: string
  own: Occupancy[]
  background: string
  minWidth: string
  compact: boolean
  canEdit: boolean
  mark: Mark | null
  onDay: (piece: StockPiece, day: string) => void
}

function Timeline({ piece, days, visible, today, own, background, minWidth, compact, canEdit, mark, onDay }: TimelineProps) {
  const clickable = canEdit && isUsable(piece.condition) && visible.to >= today
  const marked = mark && { from: mark.first, to: mark.last ?? mark.first }
  const markBar =
    marked && marked.from <= visible.to && marked.to >= visible.from
      ? {
          from: marked.from < visible.from ? visible.from : marked.from,
          to: marked.to > visible.to ? visible.to : marked.to,
        }
      : null

  return (
    <div
      role="cell"
      className={cn('relative flex-1', clickable && 'cursor-pointer')}
      style={{ minWidth, backgroundImage: background }}
      onClick={(e) => {
        if (!clickable || (e.target as Element).closest('a')) return
        const box = e.currentTarget.getBoundingClientRect()
        const day = days[Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * days.length)))]
        if (day >= today) onDay(piece, day)
      }}
    >
      {!isUsable(piece.condition) && (
        <span className="absolute top-1/2 left-1 -translate-y-1/2 sm:hidden">
          <ConditionBadge condition={piece.condition} />
        </span>
      )}
      <PastAndToday days={days} today={today} />
      {own.length === 0 && <span className="sr-only">frei</span>}
      {own.map((o) => (
        <OccupancyBar key={o.loan_id} o={o} own={own} visible={visible} compact={compact} canEdit={canEdit} />
      ))}
      {markBar && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0.5 rounded-md border-2 border-dashed border-ring bg-ring/15"
          style={{ left: `${((dayCount({ from: visible.from, to: markBar.from }) - 1) / days.length) * 100}%`, width: `${(dayCount(markBar) / days.length) * 100}%` }}
        />
      )}
    </div>
  )
}

/** Datum im Balken: „von–bis“; angeschnitten „seit …“ bzw. „bis …“, damit die Dauer ohne Blättern zu sehen ist. */
function barDates(o: Occupancy, cutStart: boolean, cutEnd: boolean): string {
  if (o.is_overdue) return `seit ${formatDayMonth(o.starts_on)}`
  if (cutStart && !cutEnd) return `seit ${formatDayMonth(o.starts_on)}`
  if (cutEnd && !cutStart) return `bis ${formatDayMonth(o.ends_on)}`
  return o.starts_on === o.ends_on ? formatDayMonth(o.starts_on) : `${formatDayMonth(o.starts_on)}–${formatDayMonth(o.ends_on)}`
}

/** Aussehen und Text nach Zustand (C6.8, D7.2); ohne MA bearbeiten sind is_issued, is_overdue und is_requested leer. */
function barState(o: Occupancy) {
  if (o.is_overdue) return { text: 'überfällig', Icon: CircleAlertIcon, className: 'bg-destructive text-white' }
  if (o.piece_fails) return { text: PIECE_FAILS, Icon: TriangleAlertIcon, className: 'border border-destructive bg-background text-destructive' }
  if (o.is_issued) return { text: null, Icon: PackageOpenIcon, className: 'bg-foreground text-background' }
  if (o.is_requested) return { text: 'angefragt', Icon: null, className: 'border-2 border-dashed border-primary bg-background text-foreground' }
  return { text: null, Icon: null, className: 'bg-primary text-primary-foreground' }
}

function OccupancyBar({ o, own, visible, compact, canEdit }: { o: Occupancy; own: Occupancy[]; visible: Period; compact: boolean; canEdit: boolean }) {
  const bar = barOf(o, own, visible)
  const who = o.borrower_label ?? 'belegt'
  const { text: hint, Icon, className: stateClassName } = barState(o)
  const text = hint ? `${hint} · ${who}` : who
  const label = [who, o.is_overdue ? `ausgegeben seit ${formatDate(o.starts_on)}` : formatPeriod(o.starts_on, o.ends_on), hint ?? (o.is_issued && 'ausgegeben'), o.is_requested && o.confirm_by && confirmText(o.confirm_by)]
    .filter(Boolean)
    .join(', ')
  const className = cn(
    'absolute inset-y-1 flex items-center gap-1 overflow-hidden px-1.5 text-xs font-medium whitespace-nowrap outline-none',
    stateClassName,
    !bar.cutStart && 'rounded-l-md',
    !bar.cutEnd && 'rounded-r-md',
  )
  const style = { left: `calc(${bar.left}% + 1px)`, width: `calc(${bar.width}% - 1px)` }
  const content = (
    <>
      {bar.cutStart && <ChevronLeftIcon aria-hidden="true" className="-ml-1 size-3.5 shrink-0" />}
      {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      <span className="min-w-0 truncate">{text}</span>
      {/* Datum wird zuerst gekürzt, der Name bleibt */}
      {!compact && <span className="min-w-0 shrink-[100] truncate font-normal opacity-85 tabular-nums">{barDates(o, bar.cutStart, bar.cutEnd)}</span>}
      {bar.cutEnd && <ChevronRightIcon aria-hidden="true" className="-mr-1 ml-auto size-3.5 shrink-0" />}
    </>
  )
  if (!canEdit) {
    return (
      <span role="img" aria-label={label} title={label} className={className} style={style}>
        {content}
      </span>
    )
  }
  return (
    <Link to={`/materialausleihe/ausleihen/${o.loan_id}`} aria-label={label} title={label} className={cn(className, 'hover:opacity-90 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring')} style={style}>
      {content}
    </Link>
  )
}

function MarkBar({ mark, byPiece, today, onClear }: { mark: Mark; byPiece: Map<string, Occupancy[]>; today: string; onClear: () => void }) {
  const period = mark.last ? { from: mark.first, to: mark.last } : null
  const taken = period ? takenBy(byPiece.get(mark.piece.id) ?? NONE, period).get(mark.piece.id) : undefined
  const ready = period !== null && !taken && period.from >= today
  return (
    <>
      <span className="flex flex-col text-sm" role="status">
        <span className="font-medium">
          {mark.piece.material_name} {pieceLabel(mark.piece)}
        </span>
        <span className={cn(taken ? 'text-destructive' : 'text-muted-foreground')}>
          {taken
            ? `Schon ausgeliehen: ${formatPeriod(taken.starts_on, taken.ends_on)}`
            : period
              ? formatPeriod(period.from, period.to)
              : `Ausgabe ${formatDate(mark.first)}. Klicke auf den Tag der Rückgabe.`}
        </span>
      </span>
      <BarActions href={ready ? newLoanHref(period, [mark.piece.id]) : null} onClear={onClear} />
    </>
  )
}

function BarActions({ href, onClear }: { href: string | null; onClear: () => void }) {
  return (
    <span className="flex gap-2">
      {href && (
        <Link to={href} className={cn(buttonVariants(), 'h-11 sm:h-8')}>
          Ausleihe anlegen
        </Link>
      )}
      <Button variant="ghost" className="h-11 sm:h-8" onClick={onClear}>
        Auswahl aufheben
      </Button>
    </span>
  )
}
