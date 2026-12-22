import { useState } from 'react'
import { FolderTreeIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { Link, useLoaderData, useLocation, useNavigate } from 'react-router-dom'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadFailed } from '@/features/gr/shared/ui'
import { useMaAccess } from '@/features/ma/access'
import type { MaterialRow, OverviewData } from '@/features/ma/data'
import { MA_MESSAGES } from '@/features/ma/errors'
import { filterMaterials, overviewSearch, parseOverviewFilter, type OverviewFilter } from '@/features/ma/filter'
import { KategorienDialog } from '@/features/ma/KategorienDialog'
import { formatEuro } from '@/features/ma/labels'
import { checkboxClassName, HintBadges, Photo } from '@/features/ma/ui'
import { cn } from '@/lib/utils'

// US-MA-01, -09 (spec.md MA 6.1): Übersicht mit Suche, Filtern in der Adresse, Tabelle bzw. Karten, leere Zustände.
export function UebersichtPage() {
  const { materials, categories, photos, failed } = useLoaderData() as OverviewData
  const { canEdit } = useMaAccess()
  const location = useLocation()
  const navigate = useNavigate()
  const filter = parseOverviewFilter(new URLSearchParams(location.search))
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const rows = filterMaterials(materials, filter)

  function go(next: Partial<OverviewFilter>) {
    navigate(`/materialausleihe${overviewSearch({ ...filter, ...next })}`, { replace: true })
  }

  function toggleCategory(id: string) {
    go({ categories: filter.categories.includes(id) ? filter.categories.filter((c) => c !== id) : [...filter.categories, id] })
  }

  const detailHref = (m: MaterialRow) => `/materialausleihe/${m.id}`

  const columns: Column<MaterialRow>[] = [
    {
      key: 'photo',
      header: <span className="sr-only">Foto</span>,
      className: 'w-14',
      cell: (m) => <Photo url={m.photo_path ? photos[m.photo_path] : null} name={m.name} className="size-10" />,
    },
    {
      key: 'name',
      header: 'Material',
      className: 'whitespace-normal',
      cell: (m) => (
        <span className="flex flex-col gap-1">
          <Link to={detailHref(m)} className="font-medium underline-offset-4 hover:underline">
            {m.name}
          </Link>
          <span className="text-xs text-muted-foreground">{m.category_name}</span>
        </span>
      ),
    },
    { key: 'available', header: 'Verfügbar', cell: (m) => <Availability m={m} /> },
    {
      key: 'sizes',
      header: 'Größen',
      className: 'whitespace-normal',
      cell: (m) => <Sizes m={m} />,
    },
    {
      key: 'fees',
      header: 'Gebühr Tag / Woche',
      headerClassName: 'text-right',
      className: 'text-right tabular-nums',
      cell: (m) => `${formatEuro(m.fee_day)} / ${formatEuro(m.fee_week)}`,
    },
    {
      key: 'deposit',
      header: 'Kaution',
      headerClassName: 'text-right',
      className: 'text-right tabular-nums',
      cell: (m) => (m.deposit === null ? 'keine' : formatEuro(m.deposit)),
    },
    {
      key: 'hints',
      header: 'Prüfung',
      className: 'whitespace-normal',
      cell: (m) => <HintBadges overdue={m.pieces_overdue} dueSoon={m.pieces_due_soon} notInspected={m.pieces_not_inspected} />,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Materialausleihe</h1>
          <p className="text-sm text-muted-foreground">Bestand mit Zustand, Prüfung und Gebühren.</p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setCategoriesOpen(true)}>
              <FolderTreeIcon data-icon="inline-start" aria-hidden="true" />
              Kategorien
            </Button>
            <Link to="/materialausleihe/neu" className={buttonVariants()}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Material anlegen
            </Link>
          </div>
        )}
      </div>

      {failed ? (
        <LoadFailed />
      ) : materials.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-6">
          <p>{MA_MESSAGES.empty}</p>
          {canEdit && (
            <Link to="/materialausleihe/neu" className={buttonVariants({ variant: 'outline' })}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Material anlegen
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="relative sm:max-w-md">
              <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Material suchen"
                placeholder="Material suchen"
                className="h-11 pl-8 sm:h-8"
                value={filter.q}
                onChange={(e) => go({ q: e.target.value })}
              />
            </div>
            {categories.length > 0 && (
              <div role="group" aria-label="Kategorien" className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const active = filter.categories.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCategory(c.id)}
                      className={cn(
                        'inline-flex h-11 items-center rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-7',
                        active ? 'border-primary bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
                      )}
                    >
                      {c.name}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Toggle label="nur verfügbare" checked={filter.onlyAvailable} onChange={(v) => go({ onlyAvailable: v })} />
              <Toggle label="Prüfung fällig" checked={filter.inspectionDue} onChange={(v) => go({ inspectionDue: v })} />
              <Toggle label="ausgesondertes Material anzeigen" checked={filter.showRetired} onChange={(v) => go({ showRetired: v })} />
            </div>
          </div>

          <ResponsiveTable
            rows={rows}
            rowKey={(m) => m.id}
            columns={columns}
            caption="Material"
            empty={MA_MESSAGES.noMatch}
            card={(m) => (
              <Link to={detailHref(m)} className="flex gap-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <Photo url={m.photo_path ? photos[m.photo_path] : null} name={m.name} className="size-16 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-xs text-muted-foreground">{m.category_name}</span>
                  <Availability m={m} />
                  {m.sizes.length > 0 && <Sizes m={m} />}
                  <span className="text-sm tabular-nums">
                    {formatEuro(m.fee_day)} / Tag · {formatEuro(m.fee_week)} / Woche · Kaution {m.deposit === null ? 'keine' : formatEuro(m.deposit)}
                  </span>
                  <HintBadges overdue={m.pieces_overdue} dueSoon={m.pieces_due_soon} notInspected={m.pieces_not_inspected} />
                </span>
              </Link>
            )}
          />
        </>
      )}

      {canEdit && <KategorienDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} materials={materials} categories={categories} />}
    </div>
  )
}

function Availability({ m }: { m: MaterialRow }) {
  if (m.all_retired) return <span className="text-sm text-muted-foreground">alle Stücke ausgesondert</span>
  return (
    <span className="text-sm tabular-nums">
      verfügbar {m.pieces_available} von {m.pieces_in_stock}
    </span>
  )
}

function Sizes({ m }: { m: MaterialRow }) {
  if (m.sizes.length === 0) return <span className="text-sm text-muted-foreground">–</span>
  return (
    <span className="text-sm text-muted-foreground tabular-nums">
      {m.sizes.map((s) => `${s.name}: ${s.available} von ${s.in_stock}`).join(' · ')}
    </span>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-0">
      <input type="checkbox" className={checkboxClassName} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
