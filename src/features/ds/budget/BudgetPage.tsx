import { useState } from 'react'
import { ArrowLeftRightIcon, EuroIcon } from 'lucide-react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { useDsAccess } from '@/features/ds/access'
import { budgetHref, type BudgetData, type OverviewItem } from '@/features/ds/budget/data'
import { NoteDialog, ReallocDialog } from '@/features/ds/budget/dialogs'
import { ItemTable } from '@/features/ds/budget/ItemTable'
import { DataStand, PrintHeader, prevDateOf, Tiles, YearAndPrint } from '@/features/ds/budget/teile'
import { Bereich, PrintLandscape } from '@/features/ds/budget/ui'
import { DS_MESSAGES } from '@/features/ds/errors'
import { SeitenKopf } from '@/features/ds/SeitenKopf'

// US-DS-07, -10, -11, -12, -16, -19: Budget eines Referats mit Kacheln und Zeilen je Budgetposten.
export function BudgetPage() {
  const { years, year, referatId, head, items, failed } = useLoaderData() as BudgetData
  const access = useDsAccess()
  const navigate = useNavigate()
  const [noteFor, setNoteFor] = useState<OverviewItem | null>(null)
  const [realloc, setRealloc] = useState(false)

  const name = access.referate.find((r) => r.id === referatId)?.name ?? '–'
  const own = access.myReferate.some((r) => r.id === referatId)
  const mine = items.filter((i) => i.referat_id === referatId && i.visibility === 'referat')
  const canRealloc = mine.some((i) => i.can_edit && i.kind === 'expense')
  const prevDate = prevDateOf(head)

  return (
    <div className="flex flex-col gap-6">
      <PrintLandscape />
      <PrintHeader title={`Budget · Referat ${name} · ${year}`} head={head} />
      <SeitenKopf title={name} value={referatId} hrefFor={(id) => budgetHref(year, id)} />
      {failed && <LoadFailed />}
      <Bereich
        id="budget"
        icon={EuroIcon}
        title={own ? 'Budget meines Referats' : 'Budget des Referats'}
        sub={<DataStand head={head} year={year} />}
        actions={<YearAndPrint years={years} year={year} onYear={(y) => navigate(budgetHref(y, referatId))} onPrint={() => window.print()} />}
      >
        {head?.has_plan && mine.length === 0 && <p className="text-sm text-muted-foreground">{DS_MESSAGES.noReferatBudget}</p>}
        {mine.length > 0 && (
          <>
            <Tiles items={mine} prevDate={prevDate} />
            <ItemTable items={mine} progress={head?.progress ?? null} prevDate={prevDate} showGroup={new Set(mine.map((i) => i.group_id)).size > 1} onNote={setNoteFor} />
            {canRealloc && (
              <div className="print:hidden">
                <Button variant="outline" onClick={() => setRealloc(true)}>
                  <ArrowLeftRightIcon data-icon="inline-start" aria-hidden="true" />
                  Umschichtung beantragen
                </Button>
              </div>
            )}
          </>
        )}
      </Bereich>
      {noteFor && <NoteDialog item={noteFor} onClose={() => setNoteFor(null)} />}
      {realloc && <ReallocDialog items={mine} onClose={() => setRealloc(false)} />}
    </div>
  )
}
