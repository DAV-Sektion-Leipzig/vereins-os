import { useCallback, useMemo, useState } from 'react'
import { Link, Outlet, useLoaderData, useNavigation } from 'react-router-dom'
import { AppHeader } from '@/components/layout/AppHeader'
import {
  EXTRA_WIDTH_STORAGE_KEY,
  LAYOUT_WIDTH_CLASS,
  LayoutWidthContext,
  type LayoutWidthState,
} from '@/components/layout/layoutWidth'
import type { Me } from '@/lib/rights'
import { cn } from '@/lib/utils'
import { BUILD, UMGEBUNG_NAME, umgebung } from '@/lib/version'

// Gemeinsamer Rahmen der geschützten Seiten; der Loader prüft die Sitzung und lädt die eigene Person.
export function ProtectedLayout() {
  const { me } = useLoaderData() as { me: Me | null }
  const navigation = useNavigation()
  const loading = navigation.state === 'loading'
  const layoutWidth = useLayoutWidthState()
  const width = LAYOUT_WIDTH_CLASS[layoutWidth.width]

  return (
    <LayoutWidthContext.Provider value={layoutWidth}>
    <div className="flex flex-1 flex-col">
      <AppHeader me={me} />
      {/* Beim Seitenwechsel bleibt der alte Inhalt gedämpft stehen, bis die neuen Daten da sind */}
      <main
        aria-busy={loading}
        className={cn('mx-auto w-full flex-1 px-6 py-6 transition-opacity', width, loading && 'opacity-60')}
      >
        {loading && (
          <p role="status" className="sr-only">
            Wird geladen …
          </p>
        )}
        <Outlet />
      </main>
      <footer className={cn('mx-auto w-full px-6 pb-6 text-xs text-muted-foreground', width)}>
        <Link
          to="/ueber"
          className="rounded-sm tabular-nums underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          Vereins OS {BUILD.release?.version ?? ''} · {UMGEBUNG_NAME[umgebung()]} · Versionen
        </Link>
      </footer>
    </div>
    </LayoutWidthContext.Provider>
  )
}

function readExtra(): boolean {
  try {
    return window.localStorage.getItem(EXTRA_WIDTH_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

// Breite Tabellen melden sich an (useWideTable); „Breiter anzeigen“ merkt sich der Browser.
function useLayoutWidthState(): LayoutWidthState {
  const [wideTables, setWideTables] = useState(0)
  const [extra, setExtraState] = useState(readExtra)
  const requestWide = useCallback(() => {
    setWideTables((n) => n + 1)
    return () => setWideTables((n) => n - 1)
  }, [])
  const setExtra = useCallback((value: boolean) => {
    setExtraState(value)
    try {
      window.localStorage.setItem(EXTRA_WIDTH_STORAGE_KEY, value ? '1' : '0')
    } catch {
      // ohne Speicher gilt die Wahl nur bis zum Neuladen
    }
  }, [])
  return useMemo(
    () => ({ width: wideTables === 0 ? 'normal' : extra ? 'extra' : 'wide', requestWide, extra, setExtra }),
    [wideTables, extra, requestWide, setExtra],
  )
}
