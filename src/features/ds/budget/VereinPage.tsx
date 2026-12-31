import { useState } from 'react'
import { CircleHelpIcon, ClipboardCheckIcon, LandmarkIcon, TriangleAlertIcon } from 'lucide-react'
import { useLoaderData, useNavigate, useSearchParams } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDsAccess } from '@/features/ds/access'
import { groupItems, vereinHref, type Checks, type OverviewItem, type VereinData } from '@/features/ds/budget/data'
import { NoteDialog } from '@/features/ds/budget/dialogs'
import { DataStand, GroupList, PrintHeader, prevDateOf, usePrintExpand, VereinTiles, YearAndPrint } from '@/features/ds/budget/teile'
import { Bereich, PrintLandscape } from '@/features/ds/budget/ui'
import { formatDate, formatDateTime, formatEuro } from '@/lib/format'

const AMPEL_ORDER = { no_plan: 0, over: 1, warn: 2, ok: 3 } as const

// US-DS-08, -18, -19: Sicht Verein mit Kopf, Gesamtbudgets nach Ampel, nicht zugeordneten Buchungen und Prüfung
// (die beiden letzten nur mit Reichweite „alle“ oder Budgetpflege, R14).
export function VereinPage() {
  const { years, year, head, items, unassigned, checks, failed } = useLoaderData() as VereinData
  const { scopeAll, myReferate } = useDsAccess()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [noteFor, setNoteFor] = useState<OverviewItem | null>(null)
  const [printing, print] = usePrintExpand()

  // Gesamtbudgets nach Ampel: ■ vor ▲ vor ●, dann wie im Finanzplan
  const groups = groupItems(items)
    .map((g, index) => {
      const ex = g.items.filter((i) => i.kind === 'expense')
      const plan = ex.reduce((s, i) => s + Number(i.plan_current), 0)
      const actual = ex.reduce((s, i) => s + Number(i.actual), 0)
      const ampel = plan <= 0 ? (actual > 0 ? 'no_plan' : 'ok') : actual / plan < 0.8 ? 'ok' : actual / plan <= 1 ? 'warn' : 'over'
      return { g, index, rank: ex.length === 0 ? 4 : AMPEL_ORDER[ampel] }
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((x) => x.g)

  return (
    <div className="flex flex-col gap-6">
      <PrintLandscape />
      <PrintHeader title={`Budget des Vereins · ${year}`} head={head} />
      <h1 className="text-xl font-semibold print:hidden">Verein</h1>
      {failed && <LoadFailed />}
      <Bereich
        id="verein"
        icon={LandmarkIcon}
        title="Budget des Vereins"
        sub={<DataStand head={head} year={year} />}
        actions={<YearAndPrint years={years} year={year} onYear={(y) => navigate(vereinHref(y, params.get('sicht')))} onPrint={print} />}
      >
        {head?.has_plan && <VereinTiles head={head} />}
        {groups.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-medium">Gesamtbudgets</h3>
              <p className="text-sm text-muted-foreground">
                Sortiert nach Ampel: ■ über Plan oder ohne Budget, ▲ knapp, ● im Plan.{!scopeAll && ' Einzelbuchungen siehst du nur für dein Referat.'}
              </p>
            </div>
            <GroupList
              groups={groups}
              progress={head?.progress ?? null}
              prevDate={prevDateOf(head)}
              highlight={myReferate.map((r) => r.id)}
              expandAll={printing}
              onNote={setNoteFor}
            />
          </div>
        )}
      </Bereich>

      {scopeAll && unassigned && (
        <Bereich id="unassigned" icon={CircleHelpIcon} title="Nicht zugeordnete Buchungen" sub="Erfolgskonten mit Regel, aber ohne Budgetposten. Betrag Soll − Haben.">
          {unassigned.length === 0 ? (
            <p className="text-sm text-muted-foreground">Alle Buchungen sind einem Budgetposten zugeordnet.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg">
              <Table className="min-w-[40rem]">
                <TableHeader>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableHead className="pl-4">Datum</TableHead>
                    <TableHead>Konto</TableHead>
                    <TableHead>Buchungstext</TableHead>
                    <TableHead>Beleg</TableHead>
                    <TableHead className="pr-4 text-right">Betrag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unassigned.map((u) => (
                    <TableRow key={u.booking_id}>
                      <TableCell className="pl-4 tabular-nums">{formatDate(u.booking_date)}</TableCell>
                      <TableCell className="tabular-nums">{u.account}</TableCell>
                      <TableCell className="max-w-80 whitespace-normal">{u.booking_text ?? '–'}</TableCell>
                      <TableCell>{u.receipt ?? '–'}</TableCell>
                      <TableCell className="pr-4 text-right tabular-nums">{formatEuro(u.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Bereich>
      )}

      {scopeAll && checks && <CheckSection checks={checks} />}
      {noteFor && <NoteDialog item={noteFor} onClose={() => setNoteFor(null)} />}
    </div>
  )
}

const WARNINGS: Record<string, string> = {
  incomplete: 'Export unvollständig',
  rekey_missing: 'Umgeschlüsselte Buchung nicht mehr im Export',
}

export function CheckSection({ checks }: { checks: Checks }) {
  const im = checks.import
  return (
    <Bereich id="check" icon={ClipboardCheckIcon} title="Prüfung">
      {!im ? (
        <p className="text-sm text-muted-foreground">Noch kein DATEV-Export eingespielt.</p>
      ) : (
        <>
          <p className="text-sm">
            Export „{im.file_name}“ vom {formatDateTime(im.imported_at)}: {im.rows_read} Zeilen gelesen, {im.rows_saved} ausgewertet,{' '}
            {im.rows_ignored} ohne Zuordnung (andere Konten), {im.rows_opening} Saldovorträge, {im.rows_other_year} aus anderen Jahren.
          </p>
          {im.warnings.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {im.warnings.map((w, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-status-locked">
                  <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {WARNINGS[w.type] ?? w.type}
                    {w.type === 'incomplete' && `: Konto ${w.konto} – Kontenübersicht ${formatEuro(w.overview)}, Einzelbuchungen ${formatEuro(w.rows)}`}
                    {w.type === 'rekey_missing' && `: ${w.konto} · ${w.date ? formatDate(w.date) : '–'} · ${formatEuro(w.amount)} ${w.side ?? ''}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-status-active">Summe je Konto stimmt mit der Kontenübersicht überein.</p>
          )}
        </>
      )}
      {checks.uncertain.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Unsichere oder offene Zuordnungen</p>
          <ul className="text-sm">
            {checks.uncertain.map((u) => (
              <li key={u.rule_id}>
                {u.account} → {u.item ?? 'ohne Budgetposten'} ({u.status === 'open' ? 'offen' : 'unsicher'}){u.note ? `: ${u.note}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {checks.rekeyed.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Umgeschlüsselte Buchungen</p>
          <ul className="text-sm">
            {checks.rekeyed.map((r) => (
              <li key={r.rule_id} className={r.found ? '' : 'text-status-locked'}>
                {r.date ? formatDate(r.date) : '–'} · {r.account} · {formatEuro(r.amount)} {r.side ?? ''} → {r.item ?? '–'}
                {r.reason ? ` (${r.reason})` : ''}
                {!r.found && ' · nicht im aktuellen Export'}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Bereich>
  )
}
