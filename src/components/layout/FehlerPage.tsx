import { useEffect } from 'react'
import { RotateCwIcon } from 'lucide-react'
import { useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { MESSAGES } from '@/lib/errors'

// Fehlerseite des Routers: fängt Fehler beim Laden und beim Anzeigen einer Seite ab. Ohne technische Einzelheiten.
// Der Link lädt die Anwendung neu (kein <Link>), damit nach einem Fehler kein alter Zustand übrig bleibt.
export function FehlerPage() {
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
  }, [error])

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
