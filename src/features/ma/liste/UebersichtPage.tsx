import { useState } from 'react'
import { FolderTreeIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { Link, useLoaderData } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMaAccess } from '@/features/ma/access'
import { useSearchDraft } from '@/features/ma/shared/adresse'
import type { MaterialRow, OverviewData } from '@/features/ma/data'
import { MA_MESSAGES } from '@/features/ma/errors'
import { loanFeeText } from '@/features/ma/labels'
import { filterMaterials, overviewSearch, parseOverviewFilter, type OverviewFilter } from '@/features/ma/filter'
import { KategorienDialog } from '@/features/ma/liste/KategorienDialog'
import { CategoryChips, HintBadges, HomepageBadge, Photo, Toggle } from '@/features/ma/shared/ui'
import { formatEuro } from '@/lib/format'

// US-MA-01, -09 (spec.md MA 6.1): Übersicht mit Suche, Filtern in der Adresse, Tabelle bzw. Karten, leere Zustände.
export function UebersichtPage() {
  const { materials, categories, photos, failed } = useLoaderData() as OverviewData
  const { canEdit } = useMaAccess()
  const [search, goTo] = useSearchDraft()
  const filter = parseOverviewFilter(new URLSearchParams(search))
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const rows = filterMaterials(materials, filter)

  function go(next: Partial<OverviewFilter>) {
    goTo(overviewSearch({ ...filter, ...next }))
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
          {m.is_public && <HomepageBadge />}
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
      header: 'Ausleihgebühr (3 Wochen)',
      headerClassName: 'text-right',
      className: 'text-right tabular-nums',
      cell: (m) => loanFeeText(m.loan_fee),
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
            <CategoryChips categories={categories} active={filter.categories} onToggle={toggleCategory} />
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Toggle label="nur verfügbare" checked={filter.onlyAvailable} onChange={(v) => go({ onlyAvailable: v })} />
              <Toggle label="Prüfung fällig" checked={filter.inspectionDue} onChange={(v) => go({ inspectionDue: v })} />
              <Toggle label="Homepage" checked={filter.onlyPublic} onChange={(v) => go({ onlyPublic: v })} />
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
                  {m.is_public && <HomepageBadge />}
                  <Availability m={m} />
                  {m.sizes.length > 0 && <Sizes m={m} />}
                  <span className="text-sm tabular-nums">
                    Ausleihgebühr (3 Wochen) {loanFeeText(m.loan_fee)} · Kaution {m.deposit === null ? 'keine' : formatEuro(m.deposit)}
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
