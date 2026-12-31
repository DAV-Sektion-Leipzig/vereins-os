import { FlaskConicalIcon, TriangleAlertIcon } from 'lucide-react'
import { BUILD, formatDatum, umgebung, umgebungsfehler } from '@/lib/umgebung'

// Band ganz oben, damit niemand Testsystem und Produktiv verwechselt (auch auf der Anmeldung).
// Produktiv zeigt kein Band, sondern nur das Kennzeichen im Header.
// data-umgebung prüft scripts/anleitung/screenshots.ts (Bilder nur im Testsystem).
export function UmgebungsBand() {
  const fehler = umgebungsfehler()
  if (fehler) {
    return (
      <div role="alert" data-umgebung="unklar" className="bg-destructive px-6 py-1.5 text-center text-sm font-medium text-white">
        <TriangleAlertIcon className="mr-1.5 inline size-4 align-[-3px]" aria-hidden="true" />
        {fehler} Bitte dem Admin melden.
      </div>
    )
  }
  const u = umgebung()
  if (u === 'produktiv') return null
  const text =
    u === 'vorschau'
      ? `Vorschau „${BUILD.branch}“ · Testsystem: nur erfundene Testdaten`
      : u === 'lokal'
        ? 'Lokale Entwicklung · Testsystem: nur erfundene Testdaten'
        : 'Testsystem: nur erfundene Testdaten'
  return (
    <div data-umgebung={u} className="border-b border-status-locked/25 bg-status-locked-bg px-6 py-1.5 text-center text-sm text-status-locked">
      <FlaskConicalIcon className="mr-1.5 inline size-4 align-[-3px]" aria-hidden="true" />
      <span className="font-semibold">{text}</span>
      {BUILD.commit && (
        <span className="ml-2 hidden tabular-nums sm:inline">
          · Stand {BUILD.commit} vom {formatDatum(BUILD.gebaut)}
        </span>
      )}
    </div>
  )
}
