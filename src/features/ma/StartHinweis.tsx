import { useEffect, useState } from 'react'
import { ChevronRightIcon, CircleAlertIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadOverdueCount } from '@/features/ma/data'
import { hasLevel } from '@/lib/rights'

// A13 (spec.md MA 6.5, plan.md P13): Hinweis auf der Startseite für MA ≥ bearbeiten, wenn Prüfungen überfällig sind.
export function StartHinweis() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let active = true
    hasLevel('MA', 'edit').then(async (canEdit) => {
      if (!canEdit) return
      const n = await loadOverdueCount()
      if (active) setCount(n)
    })
    return () => {
      active = false
    }
  }, [])

  if (count === 0) return null
  return (
    <section aria-label="Hinweis zur Materialausleihe">
      <Link
        to="/materialausleihe?pruefung=1"
        className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm outline-none hover:border-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />
        <span className="flex-1">
          Materialausleihe: {count === 1 ? '1 Stück überfällig zur Prüfung' : `${count} Stücke überfällig zur Prüfung`}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </section>
  )
}
