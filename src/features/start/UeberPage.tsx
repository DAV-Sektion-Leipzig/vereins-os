import { ResponsiveTable } from '@/components/ResponsiveTable'
import { MODULVERSIONEN, type Modulversion } from '@/lib/modulversionen'
import { BUILD, formatDatum, UMGEBUNG_NAME, umgebung } from '@/lib/version'

// Versionen und Umgebung: Gesamtversion (Jahr.Monat.Lauf) und Modulversionen (Haupt.Unter.Korrektur).
// Versionsnummern sind nicht vertraulich; die Seite zeigt alle Module, unabhängig von Rechten.
export function UeberPage() {
  const u = umgebung()

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-semibold">Über Vereins OS</h1>

      <dl className="grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Umgebung</dt>
        <dd className="font-medium">
          {UMGEBUNG_NAME[u]}
          {u !== 'produktiv' && <span className="font-normal text-muted-foreground"> · nur erfundene Testdaten</span>}
        </dd>
        <dt className="text-muted-foreground">Version Vereins OS</dt>
        <dd className="tabular-nums">
          {BUILD.release ? (
            <>
              <span className="font-medium">{BUILD.release.version}</span>
              <span className="text-muted-foreground"> · übergeben am {formatDatum(BUILD.release.datum)}</span>
            </>
          ) : (
            <span className="text-muted-foreground">noch nicht nach Produktiv übergeben</span>
          )}
        </dd>
        {u === 'vorschau' && (
          <>
            <dt className="text-muted-foreground">Branch</dt>
            <dd className="break-all">{BUILD.branch}</dd>
          </>
        )}
        {BUILD.commit && (
          <>
            <dt className="text-muted-foreground">Stand</dt>
            <dd className="tabular-nums">
              {BUILD.commit} vom {formatDatum(BUILD.gebaut)}
            </dd>
          </>
        )}
      </dl>

      <section aria-labelledby="module-heading" className="flex flex-col gap-3">
        <h2 id="module-heading" className="font-medium">
          Module
        </h2>
        <ResponsiveTable<Modulversion>
          rows={MODULVERSIONEN}
          rowKey={(m) => m.code}
          caption="Version je Modul"
          empty="Keine Module."
          columns={[
            { key: 'name', header: 'Modul', cell: (m) => m.name },
            { key: 'version', header: 'Version', cell: (m) => <span className="tabular-nums">{m.version}</span> },
            {
              key: 'aenderung',
              header: 'Letzte Änderung',
              cell: (m) => <LetzteAenderung m={m} />,
              className: 'whitespace-normal',
            },
          ]}
          card={(m) => (
            <div className="flex flex-col gap-1">
              <p className="font-medium">
                {m.name} <span className="font-normal tabular-nums text-muted-foreground">{m.version}</span>
              </p>
              <LetzteAenderung m={m} />
            </div>
          )}
        />
      </section>
    </div>
  )
}

function LetzteAenderung({ m }: { m: Modulversion }) {
  const a = m.aenderungen[0]
  if (!a) return null
  return (
    <span className="text-sm">
      <span className="text-muted-foreground tabular-nums">{formatDatum(a.datum)}:</span> {a.text}
    </span>
  )
}
