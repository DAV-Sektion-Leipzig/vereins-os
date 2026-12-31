import { useState } from 'react'
import { ArrowRightIcon, MinusIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { FormError } from '@/components/FormError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatDay } from '@/features/ma/labels'
import {
  cartCount,
  chosenRows,
  daysRule,
  endsFor,
  filterMaterials,
  MAX_PIECES,
  periodFrom,
  rowKey,
  rowName,
  rowsOf,
  setCount,
  TOO_MANY,
  weeksText,
  type Availability,
  type Cart,
  type Catalog,
  type PublicMaterial,
  type Row,
} from '@/features/ma/oeffentlich/auswahl'
import { Geschaeftsstelle, Titel } from '@/features/ma/oeffentlich/Schritt'
import { FormField } from '@/features/ma/shared/formular'
import { CategoryChips, Photo } from '@/features/ma/shared/ui'
import { diffDays, type Period } from '@/features/ma/zeitraum'
import { formatEuro } from '@/lib/format'

type Props = {
  focus: boolean
  catalog: Catalog
  period: Period | null
  onPeriod: (p: Period) => void
  /** null = wird geladen */
  free: Availability[] | null
  freeFailed: boolean
  onRetry: () => void
  cart: Cart
  onCart: (cart: Cart) => void
  message: string | null
  onNext: () => void
}

// Schritt 1: Zeitraum und Material (US-MA-37, US-MA-38).
export function MaterialSchritt({ focus, catalog, period, onPeriod, free, freeFailed, onRetry, cart, onCart, message, onNext }: Props) {
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState<string[]>([])

  const freeByRow = free && new Map(free.map((a) => [rowKey(a.material_id, a.size_id), a]))
  const names = [...new Set(catalog.materials.map((m) => m.category))]
  // Nach Kategorie geordnet kommt das Material schon vom Server
  const found = filterMaterials(catalog.materials, search, categories)
  const canReserve = catalog.enabled && period !== null
  const count = cartCount(cart)
  const tooMany = freeByRow !== null && chosenRows(catalog.materials, cart).some((r) => r.count > (freeByRow.get(r.key)?.free ?? 0))

  return (
    <>
      <div className="flex flex-col gap-2">
        <Titel focus={focus}>Material ausleihen</Titel>
        <p className="max-w-prose text-sm text-muted-foreground">Für Mitglieder der Sektion Leipzig. Übergabe: {catalog.handover}.</p>
      </div>
      <FormError text={message} />
      {!catalog.enabled && (
        <p className="max-w-prose rounded-xl border p-4 text-sm">
          Online reservieren geht gerade nicht. Möchtest du etwas ausleihen, schreib an <Geschaeftsstelle email={catalog.office_email} />.
        </p>
      )}
      {period ? (
        <div className="flex flex-col gap-2">
          <div className="grid max-w-xl gap-4 sm:grid-cols-2">
            <FormField id="ausgabe" label="Ausgabe">
              <Select
                id="ausgabe"
                className="h-11"
                value={period.from}
                onChange={(e) => {
                  const next = periodFrom(catalog, e.target.value, diffDays(period.from, period.to))
                  if (next) onPeriod(next)
                }}
              >
                {catalog.starts.filter((d) => endsFor(catalog, d).length > 0).map((d) => (
                  <option key={d} value={d}>
                    {formatDay(d)}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="rueckgabe" label="Rückgabe">
              <Select id="rueckgabe" className="h-11" value={period.to} onChange={(e) => onPeriod({ from: period.from, to: e.target.value })}>
                {endsFor(catalog, period.from).map((d) => (
                  <option key={d} value={d}>
                    {formatDay(d)} ({weeksText({ from: period.from, to: d })})
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <p className="max-w-prose text-xs text-muted-foreground">{daysRule(catalog)}</p>
        </div>
      ) : (
        catalog.enabled && (
          <p className="max-w-prose text-sm">
            Gerade gibt es keine wählbaren Tage. Bitte schreib an <Geschaeftsstelle email={catalog.office_email} />.
          </p>
        )
      )}
      {freeFailed && (
        <div className="flex flex-col items-start gap-3">
          <FormError text="Die freien Zeiträume konnten nicht geladen werden. Bitte versuche es später noch einmal." />
          <Button variant="outline" className="h-11" onClick={onRetry}>
            Noch einmal versuchen
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="relative max-w-xl">
          <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label="Material suchen" placeholder="Material suchen" className="h-11 pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {names.length > 1 && (
          <CategoryChips
            categories={names.map((name) => ({ id: name, name }))}
            active={categories}
            onToggle={(name) => setCategories((list) => (list.includes(name) ? list.filter((c) => c !== name) : [...list, name]))}
          />
        )}
      </div>

      <div className="flex-1">
        {found.length === 0 ? (
          <p role="status" className="text-sm text-muted-foreground">
            Kein Material gefunden.
          </p>
        ) : (
          <ul aria-label="Material" className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {found.map((m) => (
              <MaterialKarte
                key={m.id}
                material={m}
                freeByRow={freeByRow}
                showFree={period !== null && !freeFailed}
                canReserve={canReserve}
                cart={cart}
                full={count >= MAX_PIECES}
                onCart={onCart}
              />
            ))}
          </ul>
        )}
      </div>

      {canReserve && (
        <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6">
          {count >= MAX_PIECES && (
            <p className="text-sm">
              Mehr als {MAX_PIECES} Stücke gehen online nicht. {TOO_MANY}
            </p>
          )}
          {tooMany && <FormError text="Ein Teil deiner Auswahl ist in diesem Zeitraum nicht frei. Bitte ändere die markierten Zeilen." />}
          <div className="flex items-center justify-between gap-4">
            <p role="status" className="text-sm font-medium">
              {count === 0 ? 'Noch nichts ausgewählt' : count === 1 ? '1 Stück' : `${count} Stücke`}
            </p>
            <Button className="h-11 px-4" disabled={count === 0 || tooMany || free === null} onClick={onNext}>
              weiter
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

type KarteProps = {
  material: PublicMaterial
  freeByRow: Map<string, Availability> | null
  showFree: boolean
  canReserve: boolean
  cart: Cart
  /** Obergrenze je Reservierung erreicht */
  full: boolean
  onCart: (cart: Cart) => void
}

function MaterialKarte({ material: m, freeByRow, showFree, canReserve, cart, full, onCart }: KarteProps) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border p-4">
      <div className="flex gap-4">
        <Photo url={m.photo_url} name={m.name} className="size-20 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-medium break-words">{m.name}</h2>
          <p className="text-xs text-muted-foreground">{m.category}</p>
          <p className="text-sm">{formatEuro(m.fee)} für 3 Wochen</p>
          <p className="text-sm text-muted-foreground">{m.deposit > 0 ? `Kaution ${formatEuro(m.deposit)}` : 'ohne Kaution'}</p>
        </div>
      </div>
      <ul className="flex flex-col divide-y border-t">
        {rowsOf(m).map((row) => (
          <Zeile
            key={row.key}
            row={row}
            free={freeByRow ? (freeByRow.get(row.key) ?? { material_id: m.id, size_id: null, free: 0, next_starts_on: null }) : null}
            showFree={showFree}
            canReserve={canReserve}
            count={cart[row.key] ?? 0}
            full={full}
            onCount={(n) => onCart(setCount(cart, row.key, n))}
          />
        ))}
      </ul>
    </li>
  )
}

type ZeileProps = { row: Row; free: Availability | null; showFree: boolean; canReserve: boolean; count: number; full: boolean; onCount: (n: number) => void }

function Zeile({ row, free, showFree, canReserve, count, full, onCount }: ZeileProps) {
  const missing = free !== null && count > free.free
  const name = rowName(row)
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 py-1.5 last:pb-0">
      <div className="flex min-w-0 flex-col text-sm">
        {row.size && <span className="font-medium">Größe {row.size.name}</span>}
        {!showFree ? null : free === null ? (
          <span className="text-muted-foreground">Wird geladen …</span>
        ) : missing ? (
          <FormError text={free.free === 0 ? 'nicht mehr frei' : `nur noch ${free.free} frei`} />
        ) : free.free > 0 ? (
          <span>{free.free} frei</span>
        ) : (
          <span>In diesem Zeitraum nicht frei</span>
        )}
        {showFree && free?.free === 0 && (
          <span className="text-muted-foreground">
            {free.next_starts_on ? `wieder frei ab ${formatDay(free.next_starts_on)}` : 'In den nächsten 6 Monaten nicht frei'}
          </span>
        )}
      </div>
      {canReserve && (count > 0 || free === null || free.free > 0) && (
        <div role="group" aria-label={`Anzahl ${name}`} className="flex shrink-0 items-center gap-1">
          <Button variant="outline" className="size-11" aria-label={`${name}: eins weniger`} disabled={count === 0} onClick={() => onCount(count - 1)}>
            <MinusIcon aria-hidden="true" />
          </Button>
          <span role="status" className="w-7 text-center text-sm font-medium tabular-nums">
            {count}
          </span>
          <Button variant="outline" className="size-11" aria-label={`${name}: eins mehr`} disabled={free === null || full || count >= free.free} onClick={() => onCount(count + 1)}>
            <PlusIcon aria-hidden="true" />
          </Button>
        </div>
      )}
    </li>
  )
}
