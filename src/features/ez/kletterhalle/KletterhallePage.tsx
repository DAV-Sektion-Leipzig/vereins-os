import { useLoaderData, useNavigate } from 'react-router-dom'
import { LoadFailed } from '@/components/Meldungen'
import { reportHref, type ReportResult } from '@/features/ez/kletterhalle/data'
import { KletterhalleFilter, KletterhalleTabelle } from '@/features/shared/Kletterhalle'

// T032 (US-EZ-16): Anzahl anwesender Kinder je Training an Orten mit Punktekonto (aktive und inaktive), Zeitraum
// Standard Vormonat; Probetrainings getrennt, Summenzeile; abgesagte Trainings zählen nicht (R22). Keine Namen.
export function KletterhallePage() {
  const { filter, locations, rows, failed } = useLoaderData() as ReportResult
  const navigate = useNavigate()

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Kontrolle Kletterhalle</h1>
      <KletterhalleFilter
        idPrefix="ez-kh"
        filter={filter}
        locations={locations}
        onChange={(patch) => navigate(reportHref({ ...filter, ...patch }), { replace: true })}
      />
      {failed ? <LoadFailed /> : <KletterhalleTabelle rows={rows} eventHref={(id) => `/ez/${id}`} />}
    </section>
  )
}
