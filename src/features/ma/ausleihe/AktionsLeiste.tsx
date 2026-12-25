import type { ReactNode } from 'react'
import { FormError } from '@/components/Meldungen'

/** Haupt-Schaltfläche der Übergabe: am Handy fest am unteren Rand (spec.md MA C6.4, C6.5). Die Seite braucht dort `pb-28`. */
export function AktionsLeiste({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t bg-background px-6 py-3 sm:static sm:items-start sm:border-0 sm:p-0">
      <FormError text={error} />
      {children}
    </div>
  )
}
