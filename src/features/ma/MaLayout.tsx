import { Link, Outlet, useLocation } from 'react-router-dom'
import { useMaAccess } from '@/features/ma/access'
import { cn } from '@/lib/utils'

const BASE = '/materialausleihe'
const PLAN = { to: `${BASE}/belegung`, label: 'Belegungsplan' }
const LOANS = { to: `${BASE}/ausleihen`, label: 'Ausleihen' }
const REPORT = { to: `${BASE}/auswertung`, label: 'Auswertung' }

// Rahmen der Materialausleihe (spec.md MA B6): Reiter; „Ausleihen“ nur mit MA bearbeiten. Der Loader prüft MA ≥ lesen.
export function MaLayout() {
  const { pathname } = useLocation()
  const { canEdit } = useMaAccess()
  const areas = canEdit ? [PLAN, LOANS, REPORT] : [PLAN, REPORT]
  const current = areas.find((a) => pathname.startsWith(a.to))?.to ?? BASE

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Materialausleihe" className="border-b pb-3">
        <ul className="flex flex-wrap gap-1">
          {[{ to: BASE, label: 'Bestand' }, ...areas].map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={item.to === current ? 'page' : undefined}
                className={cn(
                  'inline-flex h-11 items-center rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8',
                  item.to === current ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </div>
  )
}
