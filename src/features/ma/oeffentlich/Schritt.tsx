import { useEffect, useRef, type ReactNode } from 'react'
import logoUrl from '@/assets/brand/DAVLogo-lg_Leipzig-1378_RGB.svg'

/** Eingebettet zeigt schon dav-leipzig.de das Logo; im eigenen Fenster (Link aus der E-Mail) fehlt es sonst. */
const embedded = window.self !== window.top

/** Rahmen der öffentlichen Seite, ohne Kopf und Navigation des Vereins OS (spec.md MA D7.1). */
export function Rahmen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-page flex-1 flex-col gap-6 px-4 py-4 sm:px-6">
      {!embedded && <img src={logoUrl} alt="DAV Sektion Leipzig" className="h-14 w-auto self-start" />}
      {children}
    </main>
  )
}

/** Überschrift eines Schritts. Mit `focus` springt die Seite nach oben und der Fokus auf die Überschrift. */
export function Titel({ focus = true, children }: { focus?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!focus) return
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [focus])
  return (
    <h1 ref={ref} tabIndex={-1} className="text-xl font-semibold outline-none">
      {children}
    </h1>
  )
}

/** Links nach außen immer in einem neuen Fenster, sonst öffnen sie sich im eingebetteten Fenster (spec.md MA D2.1). */
export function NeuesFenster({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
      {children}
      <span className="sr-only"> (öffnet ein neues Fenster)</span>
    </a>
  )
}

export function Geschaeftsstelle({ email }: { email: string }) {
  return (
    <a href={`mailto:${email}`} className="font-medium break-words text-primary underline underline-offset-4">
      {email}
    </a>
  )
}
