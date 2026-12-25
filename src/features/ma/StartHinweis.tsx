import { useEffect, useState } from 'react'
import { ChevronRightIcon, CircleAlertIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadStartCounts, type StartCounts } from '@/features/ma/hinweise'
import { hasLevel } from '@/lib/rights'

const LOANS = '/materialausleihe/ausleihen'

// A13 (spec.md MA 6.5, P13), US-MA-19 (B6.7) und US-MA-29, -30 (C6.10): Hinweise auf der Startseite für MA ≥ bearbeiten;
// Rückzahlungen nur für MA verwalten.
export function StartHinweis() {
  const [state, setState] = useState<{ counts: StartCounts; canManage: boolean } | null>(null)

  useEffect(() => {
    let active = true
    hasLevel('MA', 'edit').then(async (canEdit) => {
      if (!canEdit) return
      const [counts, canManage] = await Promise.all([loadStartCounts(), hasLevel('MA', 'manage')])
      if (active) setState({ counts, canManage })
    }).catch(() => {
      // Ohne Rechteprüfung kein Hinweis; die Startseite bleibt nutzbar
    })
    return () => {
      active = false
    }
  }, [])

  if (!state) return null
  const { overdue, refunds, failing, notBack, inspections } = state.counts
  const hints = [
    { n: overdue, to: LOANS, one: 'Ausleihe überfällig', many: 'Ausleihen überfällig' },
    { n: state.canManage ? refunds : 0, to: '/materialausleihe/rueckzahlungen', one: 'Kaution zurückzuzahlen', many: 'Kautionen zurückzuzahlen' },
    { n: failing, to: `${LOANS}?ausfall=1`, one: 'Ausleihe mit ausgefallenem Stück', many: 'Ausleihen mit ausgefallenem Stück' },
    { n: notBack, to: `${LOANS}?ausfall=1`, one: 'Ausleihe, deren Stück noch nicht zurück ist', many: 'Ausleihen, deren Stück noch nicht zurück ist' },
    { n: inspections, to: '/materialausleihe?pruefung=1', one: 'Stück überfällig zur Prüfung', many: 'Stücke überfällig zur Prüfung' },
  ].filter((h) => h.n > 0)
  if (hints.length === 0) return null

  return (
    <section aria-label="Hinweise zur Materialausleihe" className="flex flex-col gap-2">
      {hints.map((h) => (
        <Link
          key={h.many}
          to={h.to}
          className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm outline-none hover:border-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />
          <span className="flex-1">
            Materialausleihe: {h.n} {h.n === 1 ? h.one : h.many}
          </span>
          <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      ))}
    </section>
  )
}
