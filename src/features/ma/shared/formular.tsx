import type { ReactNode } from 'react'
import { FormError } from '@/components/FormError'
import { Label } from '@/components/ui/label'

// Abschnitte und Felder der Formulare der Materialausleihe (Material, Ausleihe).
export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 border-b pb-2">
        <h2 className="font-medium">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/** `error` bekommt die Kennung `<id>-fehler`, damit das Feld mit aria-describedby darauf verweisen kann. */
export function FormField({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FormError id={`${id}-fehler`} text={error} />
    </div>
  )
}
