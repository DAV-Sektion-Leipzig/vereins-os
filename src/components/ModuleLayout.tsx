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
  /** Navigation als weißes Band mit Unterstrich, wenn Seiten des Moduls grauen Grund haben (`RouteHandle.ground`). */
  band?: boolean
}

// Weiße Fläche über die ganze Fensterbreite, schließt oben an die Kopfzeile an (py-6 von ProtectedLayout)
const BAND =
  'relative isolate -mt-6 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-b before:border-border before:bg-background'

/** Rahmen eines Moduls: Navigation oben, darunter die Seite. */
export function ModuleLayout({ label, items, className, band = false }: Props) {
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={label} className={cn(band ? BAND : 'border-b pb-3', className)}>
        <ul className={cn('flex flex-wrap', band ? 'gap-x-6' : 'gap-1')}>
          {items.map((item) => {
            const active = item.isActive ? item.isActive(pathname) : pathname === item.to || pathname.startsWith(`${item.to}/`)
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-11 items-center text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring focus-visible:outline-solid',
                    band
                      ? cn('border-b-2 font-medium', active ? 'border-primary text-primary' : 'border-transparent hover:text-primary-hover')
                      : cn('rounded-lg px-3 sm:h-8', active ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted'),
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
