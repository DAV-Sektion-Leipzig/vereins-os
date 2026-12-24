import { Fragment, useMemo, useState } from 'react'
import { ArrowLeftIcon, ChevronDownIcon, HistoryIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { Link, useLoaderData, useNavigate, useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { WideTableBar } from '@/components/WideTableBar'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FormError, selectClassName } from '@/features/gr/shared/ui'
import type { DetailData, FieldValue, Piece } from '@/features/ma/data'
import { DatumDialog, type DateKind } from '@/features/ma/DatumDialog'
import { NummerDialog } from '@/features/ma/NummerDialog'
import { PreisDialog } from '@/features/ma/PreisDialog'
import { removePhotoFile } from '@/features/ma/photo'
import { maRpc } from '@/features/ma/rpc'
import { checkboxClassName, ConditionBadge, HintBadge, HintBadges, Photo } from '@/features/ma/ui'
import { VerlaufDialog } from '@/features/ma/VerlaufDialog'
import { fieldText, loanCountText } from '@/features/ma/labels'
import { ZusatzfeldZelle } from '@/features/ma/ZusatzfeldZelle'
import { ZustandDialog, type ConditionMode } from '@/features/ma/ZustandDialog'
import type { MaAccess } from '@/features/ma/access'
import { formatDate, formatEuro } from '@/lib/format'
import { cn } from '@/lib/utils'

// US-MA-06, -07, -08, -10, -11 (spec.md MA 6.4): Kopf mit Kennzahlen, Stücke mit Mehrfachauswahl und Aktionen,
// Zusatzfelder je Stück, Verlauf; mobil aufklappbare Liste und feste Aktionsleiste unten.
export function DetailPage() {
  const { material: m, pieces, fields, values, photoUrl, stats, access } = useLoaderData() as DetailData & { access: MaAccess }
  const { canEdit, canManage } = access
  const revalidator = useRevalidator()
  const navigate = useNavigate()
  const [sizeFilter, setSizeFilter] = useState('')
  const [showRetired, setShowRetired] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [conditionMode, setConditionMode] = useState<ConditionMode | null>(null)
  const [dateKind, setDateKind] = useState<DateKind | null>(null)
  const [history, setHistory] = useState<{ id: string; number: string } | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; number: string } | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [priceOpen, setPriceOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const valueOf = useMemo(() => {
    const map = new Map<string, FieldValue>()
    for (const v of values) map.set(`${v.piece_id}:${v.field_id}`, v)
    return (pieceId: string, fieldId: string) => map.get(`${pieceId}:${fieldId}`)
  }, [values])

  const loansOf = useMemo(() => {
    const map = new Map(stats.map((s) => [s.piece_id, s]))
    return (pieceId: string) => loanCountText(map.get(pieceId)?.loan_count ?? 0, map.get(pieceId)?.loan_days ?? 0)
  }, [stats])

  const sizeOptions = useMemo(() => {
    const seen = new Map<string, { name: string; sort: number }>()
    for (const p of pieces) if (p.size_id && p.size_name) seen.set(p.size_id, { name: p.size_name, sort: p.size_sort ?? 999 })
    return [...seen.entries()].sort((a, b) => (a[1].sort < 0 ? 999 : a[1].sort) - (b[1].sort < 0 ? 999 : b[1].sort))
  }, [pieces])

  const retiredCount = pieces.filter((p) => p.condition === 'retired').length
  const visible = pieces.filter((p) => (showRetired || p.condition !== 'retired') && (!sizeFilter || p.size_id === sizeFilter))
  const chosen = visible.filter((p) => selected.has(p.id))
  const chosenRetired = chosen.filter((p) => p.condition === 'retired')
  const chosenActive = chosen.filter((p) => p.condition !== 'retired')
  const allChosen = visible.length > 0 && chosen.length === visible.length

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function done() {
    setConditionMode(null)
    setDateKind(null)
    setPriceOpen(false)
    setRenaming(null)
    setSelected(new Set())
    revalidator.revalidate()
  }

  async function deleteMaterial() {
    setDeleting(true)
    const res = await maRpc<string | null>('ma_delete_material', { p_id: m.id })
    setDeleting(false)
    if (res.error !== null) return setDeleteError(res.error)
    await removePhotoFile(res.data)
    toast.success('Material gelöscht.')
    navigate('/materialausleihe')
  }

  const actionPieces = conditionMode === 'restore' ? chosenRetired : chosenActive
  const hasSizes = sizeOptions.length > 0

  return (
    <div className={cn('flex flex-col gap-6', canEdit && chosen.length > 0 && 'pb-40 sm:pb-0')}>
      <Link to="/materialausleihe" className="inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        Zurück zur Übersicht
      </Link>

      <section className="flex flex-col gap-4 sm:flex-row">
        <Photo url={photoUrl} name={m.name} className="aspect-[4/3] w-full sm:size-40 sm:shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">{m.name}</h1>
              <p className="text-sm text-muted-foreground">{m.category_name}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canEdit && (
                <Link to={`/materialausleihe/${m.id}/bearbeiten`} className={buttonVariants({ variant: 'outline' })}>
                  <PencilIcon data-icon="inline-start" aria-hidden="true" />
                  Bearbeiten
                </Link>
              )}
              {canManage && (
                <Button variant="ghost" onClick={() => setDeleteOpen(true)}>
                  <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                  Löschen
                </Button>
              )}
            </div>
          </div>
          {m.description && <p className="text-sm whitespace-pre-line">{m.description}</p>}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            <Fact label="Gebühr je Tag" value={formatEuro(m.fee_day)} />
            <Fact label="Gebühr je Woche" value={formatEuro(m.fee_week)} />
            <Fact label="Kaution" value={m.deposit === null ? 'keine' : formatEuro(m.deposit)} />
            <Fact label="Prüfabstand" value={m.inspection_interval_months ? `${m.inspection_interval_months} Monate` : 'keine Prüfung'} />
            <Fact label="Im Bestand" value={String(m.pieces_in_stock)} />
            <Fact label="Verfügbar" value={String(m.pieces_available)} />
          </dl>
          <HintBadges overdue={m.pieces_overdue} dueSoon={m.pieces_due_soon} notInspected={m.pieces_not_inspected} />
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="ma-pieces">
        <h2 id="ma-pieces" className="font-medium">
          Stücke
        </h2>
        <div className="flex flex-wrap items-end gap-4">
          {hasSizes && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="ma-size-filter">Größe</Label>
              <select id="ma-size-filter" className={selectClassName} value={sizeFilter} onChange={(e) => setSizeFilter(e.target.value)}>
                <option value="">alle</option>
                {sizeOptions.map(([id, s]) => (
                  <option key={id} value={id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {retiredCount > 0 && (
            <label className="inline-flex min-h-11 items-center gap-2 text-sm sm:min-h-8">
              <input type="checkbox" className={checkboxClassName} checked={showRetired} onChange={(e) => setShowRetired(e.target.checked)} />
              ausgesonderte Stücke anzeigen ({retiredCount})
            </label>
          )}
        </div>

        {canEdit && chosen.length > 0 && (
          <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t bg-background p-3 shadow-lg sm:static sm:flex-row sm:flex-wrap sm:items-center sm:rounded-xl sm:border sm:shadow-none">
            <span className="text-sm font-medium">{chosen.length === 1 ? '1 Stück ausgewählt' : `${chosen.length} Stücke ausgewählt`}</span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button size="sm" variant="outline" className="h-11 sm:h-7" disabled={chosenActive.length === 0} onClick={() => setConditionMode('change')}>
                Zustand ändern
              </Button>
              <Button size="sm" variant="outline" className="h-11 sm:h-7" disabled={chosenActive.length === 0} onClick={() => setDateKind('inspection')}>
                Prüfung eintragen
              </Button>
              <Button size="sm" variant="outline" className="h-11 sm:h-7" disabled={chosenActive.length === 0} onClick={() => setDateKind('purchase')}>
                Anschaffung eintragen
              </Button>
              <Button size="sm" variant="outline" className="h-11 leading-tight whitespace-normal sm:h-7" disabled={chosenActive.length === 0} onClick={() => setPriceOpen(true)}>
                Anschaffungspreis eintragen
              </Button>
              <Button size="sm" variant="outline" className="h-11 sm:h-7" disabled={chosenActive.length === 0} onClick={() => setConditionMode('retire')}>
                Aussondern
              </Button>
              {canManage && chosenRetired.length > 0 && (
                <Button size="sm" variant="outline" className="h-11 sm:h-7" onClick={() => setConditionMode('restore')}>
                  Zurückholen
                </Button>
              )}
              <Button size="sm" variant="ghost" className="h-11 sm:h-7" onClick={() => setSelected(new Set())}>
                Auswahl aufheben
              </Button>
            </div>
            {chosenRetired.length > 0 && chosenActive.length > 0 && (
              <p className="text-xs text-muted-foreground">Ausgesonderte Stücke werden beim Ändern von Zustand und Datum übersprungen.</p>
            )}
          </div>
        )}

        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">Keine Stücke im Bestand.</p>
        ) : (
          <>
            {/* Desktop: Tabelle */}
            <div className="hidden md:block">
              <WideTableBar />
            </div>
            <div className="hidden overflow-x-auto rounded-xl border md:block">
              <Table>
                <caption className="sr-only">Stücke von {m.name}</caption>
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    {canEdit && (
                      <TableHead className="w-10 pl-4">
                        <input
                          type="checkbox"
                          className={checkboxClassName}
                          aria-label="Alle Stücke auswählen"
                          checked={allChosen}
                          onChange={() => setSelected(allChosen ? new Set() : new Set(visible.map((p) => p.id)))}
                        />
                      </TableHead>
                    )}
                    <TableHead className={cn(!canEdit && 'pl-4')}>Nr.</TableHead>
                    {hasSizes && <TableHead>Größe</TableHead>}
                    <TableHead>Zustand</TableHead>
                    <TableHead>Anschaffung</TableHead>
                    <TableHead className="text-right">Anschaffungspreis</TableHead>
                    <TableHead>Letzte Prüfung</TableHead>
                    <TableHead>Nächste Prüfung</TableHead>
                    <TableHead>Ausleihen dieses Jahr</TableHead>
                    {fields.map((f) => (
                      <TableHead key={f.id}>{f.name}</TableHead>
                    ))}
                    <TableHead className="pr-4">
                      <span className="sr-only">{canEdit ? 'Nummer ändern, Verlauf' : 'Verlauf'}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((p) => (
                    <TableRow key={p.id} className="last:border-0" data-state={selected.has(p.id) ? 'selected' : undefined}>
                      {canEdit && (
                        <TableCell className="pl-4">
                          <input type="checkbox" className={checkboxClassName} aria-label={`Stück ${p.number} auswählen`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                        </TableCell>
                      )}
                      <TableCell className={cn('font-medium tabular-nums', !canEdit && 'pl-4')}>{p.number}</TableCell>
                      {hasSizes && <TableCell>{p.size_name ?? '–'}</TableCell>}
                      <TableCell>
                        <ConditionBadge condition={p.condition} />
                      </TableCell>
                      <TableCell className="tabular-nums">{p.purchased_on ? formatDate(p.purchased_on) : '–'}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatEuro(p.purchase_price)}</TableCell>
                      <TableCell className="tabular-nums">{p.last_inspection_on ? formatDate(p.last_inspection_on) : '–'}</TableCell>
                      <TableCell>
                        <NextInspection p={p} />
                      </TableCell>
                      <TableCell className="tabular-nums">{loansOf(p.id)}</TableCell>
                      {fields.map((f) => (
                        <TableCell key={f.id}>
                          {canEdit && p.condition !== 'retired' ? (
                            <ZusatzfeldZelle pieceId={p.id} pieceNumber={p.number} field={f} value={valueOf(p.id, f.id)} onSaved={() => revalidator.revalidate()} />
                          ) : (
                            fieldText(f, valueOf(p.id, f.id))
                          )}
                        </TableCell>
                      ))}
                      <TableCell className="whitespace-nowrap pr-4 text-right">
                        {canEdit && (
                          <Button size="icon-sm" variant="ghost" onClick={() => setRenaming({ id: p.id, number: p.number })} aria-label={`Nummer ändern Stück ${p.number}`} title="Nummer ändern">
                            <PencilIcon aria-hidden="true" />
                          </Button>
                        )}
                        <Button size="icon-sm" variant="ghost" onClick={() => setHistory({ id: p.id, number: p.number })} aria-label={`Verlauf Stück ${p.number}`}>
                          <HistoryIcon aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobil: aufklappbare Liste */}
            <ul className="flex flex-col divide-y rounded-xl border md:hidden">
              {canEdit && (
                <li className="flex items-center gap-3 px-3 py-2">
                  <label className="inline-flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className={checkboxClassName}
                      checked={allChosen}
                      onChange={() => setSelected(allChosen ? new Set() : new Set(visible.map((p) => p.id)))}
                    />
                    alle auswählen
                  </label>
                </li>
              )}
              {visible.map((p) => {
                const open = expanded === p.id
                return (
                  <li key={p.id} className="flex flex-col">
                    <div className="flex items-center gap-3 px-3">
                      {canEdit && (
                        <input type="checkbox" className={checkboxClassName} aria-label={`Stück ${p.number} auswählen`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                      )}
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? null : p.id)}
                        className="flex min-h-12 flex-1 items-center gap-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <span className="min-w-8 font-medium tabular-nums">{p.number}</span>
                        {hasSizes && <span className="w-10 text-sm">{p.size_name ?? '–'}</span>}
                        <ConditionBadge condition={p.condition} />
                        <HintBadge hint={p.inspection_hint} />
                        <ChevronDownIcon aria-hidden="true" className={cn('ml-auto size-4 shrink-0 transition-transform', open && 'rotate-180')} />
                      </button>
                    </div>
                    {open && (
                      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-3 pb-3 text-sm">
                        <dt className="text-muted-foreground">Anschaffung</dt>
                        <dd className="tabular-nums">{p.purchased_on ? formatDate(p.purchased_on) : '–'}</dd>
                        <dt className="text-muted-foreground">Anschaffungspreis</dt>
                        <dd className="tabular-nums">{formatEuro(p.purchase_price)}</dd>
                        <dt className="text-muted-foreground">Dieses Jahr</dt>
                        <dd className="tabular-nums">{loansOf(p.id)}</dd>
                        <dt className="text-muted-foreground">Letzte Prüfung</dt>
                        <dd className="tabular-nums">{p.last_inspection_on ? formatDate(p.last_inspection_on) : '–'}</dd>
                        <dt className="text-muted-foreground">Nächste Prüfung</dt>
                        <dd>
                          <NextInspection p={p} />
                        </dd>
                        {fields.map((f) => (
                          <Fragment key={f.id}>
                            <dt className="text-muted-foreground">{f.name}</dt>
                            <dd>
                              {canEdit && p.condition !== 'retired' ? (
                                <ZusatzfeldZelle pieceId={p.id} pieceNumber={p.number} field={f} value={valueOf(p.id, f.id)} onSaved={() => revalidator.revalidate()} />
                              ) : (
                                fieldText(f, valueOf(p.id, f.id))
                              )}
                            </dd>
                          </Fragment>
                        ))}
                        <dd className="col-span-2 flex flex-wrap gap-2">
                          {canEdit && (
                            <Button variant="outline" size="sm" className="h-11" onClick={() => setRenaming({ id: p.id, number: p.number })}>
                              <PencilIcon data-icon="inline-start" aria-hidden="true" />
                              Nummer ändern
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="h-11" onClick={() => setHistory({ id: p.id, number: p.number })}>
                            <HistoryIcon data-icon="inline-start" aria-hidden="true" />
                            Verlauf
                          </Button>
                        </dd>
                      </dl>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      <ZustandDialog
        key={`zustand-${conditionMode ?? ''}`}
        mode={conditionMode}
        pieceIds={actionPieces.map((p) => p.id)}
        numbers={actionPieces.map((p) => p.number)}
        onClose={() => setConditionMode(null)}
        onDone={done}
      />
      <DatumDialog key={`datum-${dateKind ?? ''}`} kind={dateKind} pieceIds={chosenActive.map((p) => p.id)} numbers={chosenActive.map((p) => p.number)} onClose={() => setDateKind(null)} onDone={done} />
      {chosenActive.length > 0 && <PreisDialog key={`preis-${priceOpen}`} open={priceOpen} pieces={chosenActive} onClose={() => setPriceOpen(false)} onDone={done} />}
      <VerlaufDialog key={`verlauf-${history?.id ?? ''}`} piece={history} onClose={() => setHistory(null)} />
      <NummerDialog key={`nummer-${renaming?.id ?? ''}`} piece={renaming} onClose={() => setRenaming(null)} onDone={done} />

      <Dialog open={deleteOpen} onOpenChange={(o) => !deleting && (setDeleteOpen(o), setDeleteError(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Material löschen</DialogTitle>
            <DialogDescription>Material und alle Stücke endgültig löschen?</DialogDescription>
          </DialogHeader>
          <p className="text-sm">
            „{m.name}“ mit {m.pieces_total === 1 ? '1 Stück' : `${m.pieces_total} Stücken`}, Verlauf und Zusatzfeldern wird gelöscht. Das lässt sich nicht rückgängig machen.
          </p>
          <FormError text={deleteError} />
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteOpen(false)}>
              Abbrechen
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void deleteMaterial()}>
              {deleting ? 'Wird gelöscht …' : 'Endgültig löschen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  )
}

function NextInspection({ p }: { p: Piece }) {
  if (p.condition === 'retired') return <span className="text-muted-foreground">–</span>
  return (
    <span className="flex flex-wrap items-center gap-1">
      {p.next_inspection_on && <span className="tabular-nums">{formatDate(p.next_inspection_on)}</span>}
      {!p.next_inspection_on && p.inspection_hint === 'none' && <span className="text-muted-foreground">–</span>}
      <HintBadge hint={p.inspection_hint} />
    </span>
  )
}
