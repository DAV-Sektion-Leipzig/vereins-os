import type { ReactNode } from 'react'
import { RotateCwIcon, TriangleAlertIcon } from 'lucide-react'
import { useRevalidator } from 'react-router-dom'
import { FormError } from '@/components/FormError'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MESSAGES } from '@/lib/errors'

// Eigene Datei, damit die Seite ohne Anmeldung (src/ausleihe.tsx) FormError ohne den Router nutzen kann
export { FormError }

/** Ladefehler mit „Erneut laden“; mit title, wenn die Seite sonst keine Überschrift hätte. */
export function LoadFailed({ text = MESSAGES.unexpected, title }: { text?: string; title?: string }) {
  const revalidator = useRevalidator()
  const loading = revalidator.state === 'loading'
  return (
    <div className="flex flex-col items-start gap-3">
      {title && <h1 className="text-xl font-semibold">{title}</h1>}
      <FormError text={text} />
      <Button variant="outline" onClick={() => revalidator.revalidate()} disabled={loading}>
        <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
        {loading ? 'Wird geladen …' : 'Erneut laden'}
      </Button>
    </div>
  )
}

/** Hinweis ohne Sperre, z. B. „Kein Notfallkontakt hinterlegt.“ */
export function HintBadge({ children }: { children: ReactNode }) {
  return (
    <Badge className="h-auto min-h-5 bg-destructive/10 text-left whitespace-normal text-destructive">
      <TriangleAlertIcon data-icon="inline-start" aria-hidden="true" />
      {children}
    </Badge>
  )
}
