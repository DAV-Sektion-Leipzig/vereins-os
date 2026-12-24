import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { weekdayOf } from '@/lib/dates'
import { formatDate } from '@/lib/format'

// Gemeinsame Teile der Kontrolle Kletterhalle (US-EZ-16) und des Punktekontos (US-FI-17).

export type HallFilter = { location: string; from: string; to: string }
export type HallLocation = { id: string; name: string; is_active: boolean }
export type HallRow = { event_id: string; start_date: string; group_name: string; participants_present: number; trial_count: number }

/** Ort und Zeitraum; der Zeitraum gilt beim Verlassen des Feldes oder mit Enter. */
export function KletterhalleFilter({
  idPrefix,
  filter,
  locations,
  onChange,
}: {
  idPrefix: string
  filter: HallFilter
  locations: HallLocation[]
  onChange: (patch: Partial<HallFilter>) => void
}) {
  const [from, setFrom] = useState(filter.from)
  const [to, setTo] = useState(filter.to)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onChange({ from, to })
      }}
      className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-location`}>Ort</Label>
        <Select compact id={`${idPrefix}-location`} value={filter.location} onChange={(e) => onChange({ location: e.target.value })}>
          {locations.length === 0 && <option value="">Kein Ort mit Punktekonto</option>}
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.is_active ? l.name : `${l.name} (nicht mehr aktiv)`}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-from`}>von</Label>
        <Input id={`${idPrefix}-from`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => onChange({ from, to })} className="sm:w-44" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-to`}>bis</Label>
        <Input id={`${idPrefix}-to`} type="date" value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => onChange({ from, to })} className="sm:w-44" />
      </div>
    </form>
  )
}

/** Trainings ohne Namen mit Summenzeile; mit eventHref ist das Datum ein Link zum Einsatz. */
export function KletterhalleTabelle({ rows, eventHref }: { rows: HallRow[]; eventHref?: (id: string) => string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Keine Trainings im Zeitraum.</p>
  return (
    <div className="overflow-hidden rounded-xl border">
      <Table>
        <caption className="sr-only">Trainings mit anwesenden Teilnehmer:innen und Probetrainings</caption>
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead className="pl-4">Datum</TableHead>
            <TableHead className="whitespace-normal">Gruppe</TableHead>
            <TableHead className="text-right whitespace-normal">Teilnehmer:innen</TableHead>
            <TableHead className="pr-4 text-right whitespace-normal">Probetraining</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const date = `${weekdayOf(r.start_date)} ${formatDate(r.start_date)}`
            return (
              <TableRow key={r.event_id} className="hover:bg-transparent">
                <TableCell className="pl-4 tabular-nums">
                  {eventHref ? (
                    <Link to={eventHref(r.event_id)} className="underline-offset-4 hover:underline">
                      {date}
                    </Link>
                  ) : (
                    date
                  )}
                </TableCell>
                <TableCell className="whitespace-normal">{r.group_name}</TableCell>
                <TableCell className="text-right tabular-nums">{r.participants_present}</TableCell>
                <TableCell className="pr-4 text-right tabular-nums">{r.trial_count}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow className="font-medium hover:bg-transparent">
            <TableCell className="pl-4" colSpan={2}>
              Summe ({rows.length} {rows.length === 1 ? 'Training' : 'Trainings'})
            </TableCell>
            <TableCell className="text-right tabular-nums">{rows.reduce((s, r) => s + r.participants_present, 0)}</TableCell>
            <TableCell className="pr-4 text-right tabular-nums">{rows.reduce((s, r) => s + r.trial_count, 0)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}
