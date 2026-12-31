import { CircleAlertIcon } from 'lucide-react'

/** Fehlermeldung in Formularen, Dialogen und Seiten; ohne Text nichts. Module nehmen sie aus `Meldungen`. */
export function FormError({ text, id }: { text: string | null | undefined; id?: string }) {
  if (!text) return null
  return (
    <p role="alert" id={id} className="flex items-center gap-2 text-sm text-destructive">
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
      {text}
    </p>
  )
}
