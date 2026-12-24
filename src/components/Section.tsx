import type { ReactNode } from 'react'

/** Abschnitt einer Seite mit Überschrift; `id` benennt den Abschnitt für Vorleseprogramme und Anker. */
export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
      <h2 id={`${id}-heading`} className="font-medium">
        {title}
      </h2>
      {children}
    </section>
  )
}
