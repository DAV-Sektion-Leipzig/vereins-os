import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Mehrzeiliges Eingabefeld im Stil von Input. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-20 w-full rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:text-sm',
        className,
      )}
      {...props}
    />
  )
}
