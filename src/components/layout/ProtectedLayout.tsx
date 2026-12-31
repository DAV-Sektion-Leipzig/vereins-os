import { Link, Outlet, useLoaderData, useMatches, useNavigation } from 'react-router-dom'
import { AppHeader, type RouteHandle } from '@/components/layout/AppHeader'
import type { Me } from '@/lib/rights'
import { cn } from '@/lib/utils'
import { BUILD, UMGEBUNG_NAME, umgebung } from '@/lib/version'

// Gemeinsamer Rahmen der geschützten Seiten; der Loader prüft die Sitzung und lädt die eigene Person.
export function ProtectedLayout() {
  const { me } = useLoaderData() as { me: Me | null }
  const navigation = useNavigation()
  const loading = navigation.state === 'loading'
  const muted = useMatches().some((m) => (m.handle as RouteHandle | undefined)?.ground === 'muted')

  return (
    <div className={cn('flex flex-1 flex-col overflow-x-clip', muted && 'bg-muted')}>
      <AppHeader me={me} />
      {/* Beim Seitenwechsel bleibt der alte Inhalt gedämpft stehen, bis die neuen Daten da sind */}
      <main
        aria-busy={loading}
        className={cn('page-frame flex-1 py-6 transition-opacity', loading && 'opacity-60')}
      >
        {loading && (
          <p role="status" className="sr-only">
            Wird geladen …
          </p>
        )}
        <Outlet />
      </main>
      <footer className={cn('page-frame pb-6 text-xs', !muted && 'text-muted-foreground')}>
        <Link
          to="/ueber"
          className="rounded-sm tabular-nums underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          Vereins OS {BUILD.release?.version ?? ''} · {UMGEBUNG_NAME[umgebung()]} · Versionen
        </Link>
      </footer>
    </div>
  )
}
