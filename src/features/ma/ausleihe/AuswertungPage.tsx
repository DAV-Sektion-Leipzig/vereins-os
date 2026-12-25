import { Fragment, useMemo, useState, type FormEvent } from 'react'
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon } from 'lucide-react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { FormError, LoadFailed } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { WideTableBar } from '@/components/WideTableBar'
import { yearPeriod, type ReportData } from '@/features/ma/ausleihen'
import { buildReport, sortRows, type ReportRow, type SortKey } from '@/features/ma/auswertung'
import { MA_MESSAGES } from '@/features/ma/errors'
import { formatPeriod } from '@/features/ma/labels'
import type { Period } from '@/features/ma/zeitraum'
import { currentYear, formatEuro } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Erstes Jahr mit Ausleihen im Vereins OS. */
const FIRST_YEAR = 2026
const decimal = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const pieces = (n: number) => `${n} ${n === 1 ? 'Stück' : 'Stücken'}`

const COLUMNS: { key: SortKey; label: string; cell: (r: ReportRow) => string; note?: (r: ReportRow) => string | false }[] = [
  { key: 'stock', label: 'Stücke im Bestand', cell: (r) => String(r.stock) },
  { key: 'loans', label: 'Ausleihen', cell: (r) => String(r.loans) },
  { key: 'days', label: 'Ausgeliehene Tage', cell: (r) => String(r.days) },
  { key: 'perPiece', label: 'Ausleihen je Stück', cell: (r) => (r.perPiece === null ? '–' : decimal.format(r.perPiece)) },
  { key: 'price', label: 'Anschaffungspreise', cell: (r) => formatEuro(r.price), note: (r) => r.priceMissing > 0 && `Preis fehlt bei ${pieces(r.priceMissing)}` },
  { key: 'income', label: 'Einnahmen', cell: (r) => formatEuro(r.income) },
  {
    key: 'surplus',
    label: 'Überschuss',
    cell: (r) => (r.surplus === null ? 'Preis fehlt' : formatEuro(r.surplus)),
    note: (r) => r.surplus !== null && r.surplusMissing > 0 && `ohne ${pieces(r.surplusMissing)} ohne Preis`,
  },
]

// US-MA-21, -32 (spec.md MA B6.6, C6.9, A22): Häufigkeit, Einnahmen und Überschuss je Kategorie, Material und Stück, ohne Namen.
export function AuswertungPage() {
  const { stock, stats, period, failed } = useLoaderData() as ReportData
  const navigate = useNavigate()
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'loans', descending: true })
  const [open, setOpen] = useState<Set<string>>(new Set())
  const report = useMemo(() => buildReport(stock, stats), [stock, stats])
  const rows = sortRows(report, sort.key, sort.descending)

  function sortBy(key: SortKey) {
    setSort((s) => (s.key === key ? { key, descending: !s.descending } : { key, descending: key !== 'name' }))
  }

  function toggle(id: string) {
    setOpen((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Auswertung</h1>
        <p className="text-sm text-muted-foreground">Wie oft und wie lange Material ausgeliehen war und was es eingebracht hat: {formatPeriod(period.from, period.to)}.</p>
      </div>
      <PeriodForm key={`${period.from}-${period.to}`} period={period} onChange={(p) => navigate(`/materialausleihe/auswertung?von=${p.from}&bis=${p.to}`)} />

      {failed ? (
        <LoadFailed />
      ) : stock.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6">{MA_MESSAGES.empty}</p>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <WideTableBar />
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <caption className="sr-only">Auswertung je Kategorie, Material und Stück</caption>
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <SortHead label="Kategorie / Material / Stück" active={sort.key === 'name'} descending={sort.descending} onSort={() => sortBy('name')} />
                    {COLUMNS.map((c) => (
                      <SortHead key={c.key} label={c.label} right active={sort.key === c.key} descending={sort.descending} onSort={() => sortBy(c.key)} />
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <Fragment key={r.id}>
                      <TableRow className="font-medium">
                        <TableCell>
                          <Expand name={r.name} open={open.has(r.id)} onToggle={() => toggle(r.id)} />
                        </TableCell>
                        <Values r={r} />
                      </TableRow>
                      {open.has(r.id) &&
                        sortRows(r.materials, sort.key, sort.descending).map((m) => (
                          <Fragment key={m.id}>
                            <TableRow>
                              <TableCell className="pl-8">
                                <Expand name={m.name} open={open.has(m.id)} onToggle={() => toggle(m.id)} />
                              </TableCell>
                              <Values r={m} />
                            </TableRow>
                            {open.has(m.id) &&
                              sortRows(m.pieces, sort.key, sort.descending).map((p) => (
                                <TableRow key={p.id} className="text-muted-foreground">
                                  <TableCell className="pl-14">{p.name}</TableCell>
                                  <Values r={p} />
                                </TableRow>
                              ))}
                          </Fragment>
                        ))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <div className="flex max-w-3xl flex-col gap-2 text-sm text-muted-foreground">
            <p>Gezählt wird je Stück: Eine Ausleihe mit drei Helmen zählt bei Helm dreimal. Sie zählt ab dem Tag der Ausgabe; reservierte und abgesagte zählen nicht.</p>
            <p>
              Einnahmen sind die Ausleihgebühren im Zeitraum, ohne Überziehungsgebühren und einbehaltene Kautionen. Der Überschuss zählt alle Einnahmen seit der
              Anschaffung minus Anschaffungspreis, auch für ausgesonderte Stücke. Stücke ohne Preis zählen im Überschuss nicht mit.
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function Expand({ name, open, onToggle }: { name: string; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-h-11 items-center gap-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-0"
    >
      <ChevronRightIcon aria-hidden="true" className={cn('size-4 shrink-0 transition-transform', open && 'rotate-90')} />
      {name}
    </button>
  )
}

function Values({ r }: { r: ReportRow }) {
  return COLUMNS.map((c) => (
    <TableCell key={c.key} className="text-right tabular-nums">
      {c.cell(r)}
      {c.note?.(r) && <span className="block text-xs font-normal text-muted-foreground">{c.note(r)}</span>}
    </TableCell>
  ))
}

function SortHead({ label, right, active, descending, onSort }: { label: string; right?: boolean; active: boolean; descending: boolean; onSort: () => void }) {
  const Icon = descending ? ArrowDownIcon : ArrowUpIcon
  return (
    <TableHead className={cn(right && 'text-right')} aria-sort={active ? (descending ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={onSort} className="inline-flex min-h-11 items-center gap-1 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-8">
        {label}
        {active && <Icon aria-hidden="true" className="size-3.5" />}
      </button>
    </TableHead>
  )
}

function PeriodForm({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  const now = currentYear()
  const years = Array.from({ length: now - FIRST_YEAR + 1 }, (_, i) => now - i)
  const year = years.find((y) => yearPeriod(y).from === period.from && yearPeriod(y).to === period.to)
  const [free, setFree] = useState(year === undefined)
  const [from, setFrom] = useState(period.from)
  const [to, setTo] = useState(period.to)
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!from || !to) return setError(MA_MESSAGES.invalidDate)
    if (to < from) return setError('Das Ende kann nicht vor dem Beginn liegen.')
    onChange({ from, to })
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ma-report-year">Zeitraum</Label>
          <Select
            compact
            id="ma-report-year"
            className="h-11 sm:h-8"
            value={free ? '' : String(year)}
            onChange={(e) => {
              if (!e.target.value) return setFree(true)
              setFree(false)
              onChange(yearPeriod(Number(e.target.value)))
            }}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            <option value="">von – bis …</option>
          </Select>
        </div>
        {free && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ma-report-from">von</Label>
              <Input id="ma-report-from" type="date" className="h-11 w-40 sm:h-8" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ma-report-to">bis</Label>
              <Input id="ma-report-to" type="date" className="h-11 w-40 sm:h-8" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" className="h-11 sm:h-8">
              Anzeigen
            </Button>
          </>
        )}
      </div>
      <FormError text={error} />
    </form>
  )
}
