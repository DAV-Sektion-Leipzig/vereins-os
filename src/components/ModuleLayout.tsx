import { Link, Outlet, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type NavItem = {
  to: string
  label: string
  /** Standard: die Seite selbst und alles darunter. */
  isActive?: (pathname: string) => boolean
}

type Props = {
  /** Name des Moduls für Vorleseprogramme. */
  label: string
  /** Nur Einträge, die der Nutzer sehen darf. */
  items: NavItem[]
  className?: string
}

/** Rahmen eines Moduls: Navigation oben, darunter die Seite. */
export function ModuleLayout({ label, items, className }: Props) {
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={label} className={cn('border-b pb-3', className)}>
        <ul className="flex flex-wrap gap-1">
          {items.map((item) => {
            const active = item.isActive ? item.isActive(pathname) : pathname === item.to || pathname.startsWith(`${item.to}/`)
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-11 items-center rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring focus-visible:outline-solid sm:h-8',
                    active ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <Outlet />
    </div>
  )
}
