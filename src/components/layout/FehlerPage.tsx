import { useEffect, useState } from 'react'
import { RotateCwIcon } from 'lucide-react'
import { useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { LoadingScreen } from '@/components/layout/LoadingScreen'
import { MESSAGES } from '@/lib/errors'
import { mayReload, reloadOnce } from '@/lib/lazyPages'

// Fehlerseite des Routers: fängt Fehler beim Laden und beim Anzeigen einer Seite ab. Ohne technische Einzelheiten.
// Fehlt nur der Code der Seite (neue Version ausgerollt), lädt sie einmal selbst neu.
// Der Link lädt die Anwendung neu (kein <Link>), damit nach einem Fehler kein alter Zustand übrig bleibt.
export function FehlerPage() {
  const error = useRouteError()
  const [reloading] = useState(() => mayReload(error))

  useEffect(() => {
    console.error(error)
    if (reloading) reloadOnce()
  }, [error, reloading])

  if (reloading) return <LoadingScreen />

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-start gap-4 px-6 py-6">
      <h1 className="text-xl font-semibold">Die Seite konnte nicht geladen werden</h1>
      <p role="alert">{MESSAGES.unexpected}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => window.location.reload()}>
          <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
          Neu laden
        </Button>
        <Button variant="outline" asChild>
          <a href="/">Zur Startseite</a>
        </Button>
      </div>
    </section>
  )
}
