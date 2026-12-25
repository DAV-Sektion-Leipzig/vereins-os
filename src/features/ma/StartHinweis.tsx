import { useEffect, useState } from 'react'
import { ChevronRightIcon, CircleAlertIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadFailedCount } from '@/features/ma/ausleihen'
import { loadOverdueCount } from '@/features/ma/data'
import { hasLevel } from '@/lib/rights'

// A13 (spec.md MA 6.5, P13) und US-MA-19 (B6.7): Hinweise auf der Startseite für MA ≥ bearbeiten – überfällige Prüfungen
// und Ausleihen mit ausgefallenem Stück.
export function StartHinweis() {
  const [counts, setCounts] = useState({ overdue: 0, failed: 0 })

  useEffect(() => {
    let active = true
    hasLevel('MA', 'edit').then(async (canEdit) => {
      if (!canEdit) return
      const [overdue, failed] = await Promise.all([loadOverdueCount(), loadFailedCount()])
      if (active) setCounts({ overdue, failed })
    }).catch(() => {
      // Ohne Rechteprüfung kein Hinweis; die Startseite bleibt nutzbar
    })
    return () => {
      active = false
    }
  }, [])

  const { overdue, failed } = counts
  if (overdue + failed === 0) return null
  return (
    <section aria-label="Hinweise zur Materialausleihe" className="flex flex-col gap-2">
      {failed > 0 && (
        <Hint to="/materialausleihe/ausleihen?ausfall=1" text={failed === 1 ? '1 Ausleihe mit ausgefallenem Stück' : `${failed} Ausleihen mit ausgefallenem Stück`} />
      )}
      {overdue > 0 && (
        <Hint to="/materialausleihe?pruefung=1" text={overdue === 1 ? '1 Stück überfällig zur Prüfung' : `${overdue} Stücke überfällig zur Prüfung`} />
      )}
    </section>
  )
}

function Hint({ to, text }: { to: string; text: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm outline-none hover:border-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />
      <span className="flex-1">Materialausleihe: {text}</span>
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
