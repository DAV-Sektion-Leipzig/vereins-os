import { DownloadIcon } from 'lucide-react'
import { Link, useLoaderData, useSearchParams } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { downloadExpiryList } from '@/features/ea/ablauf/csv'
import type { ExpiryListResult, ExpiryListRow } from '@/features/ea/ablauf/data'
import { AblaufBadge } from '@/features/ea/shared/AblaufBadge'
import { formatDate, personName } from '@/lib/format'

const name = (r: ExpiryListRow) => personName({ first_name: r.firstName, preferred_name: r.preferredName, last_name: r.lastName })
const qualification = (r: ExpiryListRow) => (r.code ? `${r.code} – ${r.qualificationName}` : r.qualificationName)

// T047, T048 (US-EA-12): Stichtagsliste je Jahr mit CSV-Export (nur verwalten, R11).
export function AblaufPage() {
  const { year, years, rows, canExport, failed } = useLoaderData() as ExpiryListResult
  const [, setSearchParams] = useSearchParams()

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Ablauf</h1>
        {canExport && rows.length > 0 && (
          <Button variant="outline" onClick={() => downloadExpiryList(rows, year)}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            CSV exportieren
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <Label htmlFor="ea-ablauf-jahr">Ablauf im Jahr</Label>
        <Select
          id="ea-ablauf-jahr"
          compact
          value={year}
          onChange={(e) => setSearchParams({ jahr: e.target.value }, { replace: true })}
          className="sm:max-w-none"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </div>

      {failed ? (
        <LoadFailed />
      ) : (
        <ResponsiveTable
          rows={rows}
          rowKey={(r) => r.propertyId}
          columns={COLUMNS}
          card={(r) => <ExpiryCard row={r} />}
          empty={`Im Jahr ${year} läuft keine Qualifikation ab.`}
          caption={`Ablauf im Jahr ${year}`}
        />
      )}
    </section>
  )
}

function NameLink({ row }: { row: ExpiryListRow }) {
  return (
    <Link to={`/ea/aktive/${row.personId}`} className="font-medium underline-offset-4 hover:underline">
      {name(row)}
    </Link>
  )
}

const COLUMNS: Column<ExpiryListRow>[] = [
  { key: 'name', header: 'Name', cell: (r) => <NameLink row={r} />, className: 'whitespace-normal' },
  {
    key: 'referate',
    header: 'Referate',
    cell: (r) => (r.referate.length ? r.referate.join(', ') : <span className="text-muted-foreground">–</span>),
    className: 'whitespace-normal',
  },
  { key: 'qualification', header: 'Qualifikationsart', cell: qualification, className: 'whitespace-normal' },
  { key: 'until', header: 'gültig bis', cell: (r) => formatDate(r.validUntil) },
  { key: 'status', header: 'Ablauf', cell: (r) => <AblaufBadge status={r.status} /> },
]

function ExpiryCard({ row }: { row: ExpiryListRow }) {
  return (
    <div className="flex flex-col gap-1">
      <NameLink row={row} />
      <span className="text-sm">{qualification(row)}</span>
      {row.referate.length > 0 && <span className="text-sm text-muted-foreground">Referate: {row.referate.join(', ')}</span>}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>gültig bis {formatDate(row.validUntil)}</span>
        <AblaufBadge status={row.status} />
      </div>
    </div>
  )
}
