import type { ReactNode } from 'react'
import { ChevronLeftIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

const className =
  'inline-flex min-h-11 items-center gap-1 self-start rounded-md text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid sm:min-h-0'

type Props = { children: ReactNode } & ({ to: string; onClick?: never } | { to?: never; onClick: () => void })

/** Zurück-Link über der Überschrift: mit `to` zu einer festen Seite, mit `onClick` z. B. zur vorherigen Seite. */
export function BackLink({ to, onClick, children }: Props) {
  const content = (
    <>
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {children}
    </>
  )
  return to !== undefined ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  )
}
