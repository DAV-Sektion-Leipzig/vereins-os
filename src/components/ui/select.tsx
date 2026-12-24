import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * Natives Auswahlfeld, mobil gut bedienbar. Standard: volle Breite (Formulare). `compact`: ab Tablet nur so breit wie
 * der Inhalt (Filterleisten). Abweichungen über className, z. B. `sm:max-w-none`.
 */
export function Select({ className, compact = false, ...props }: ComponentProps<'select'> & { compact?: boolean }) {
  return (
    <select
      className={cn(
        'h-8 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:text-sm',
        compact && 'sm:w-auto sm:max-w-56',
        className,
      )}
      {...props}
    />
  )
}
