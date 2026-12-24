import { useState } from 'react'
import { useLoaderData, useNavigate, useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { FormError, LoadFailed } from '@/components/Meldungen'
import { ResponsiveTable } from '@/components/ResponsiveTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { climbingHref, type ClimbingCheck, type ClimbingResult } from '@/features/fi/kletterhalle/data'
import { fiRpc } from '@/features/fi/rpc'
import { KletterhalleFilter, KletterhalleTabelle } from '@/features/shared/Kletterhalle'
import { formatDate, formatDateTime } from '@/lib/format'
import { useAction } from '@/lib/useAction'

// FT15 (US-FI-17): Kontrollliste je Training (ohne Namen) mit Summen ohne/mit Probetrainings; Anzahl laut Rechnung,
// Rechnungsnummer und Bemerkung erfassen, Abweichung anzeigen, Abgleich speichern; gespeicherte Abgleiche.
export function KletterhallePage() {
  const { filter, locations, rows, checks, failed } = useLoaderData() as ClimbingResult
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [invoiced, setInvoiced] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [remark, setRemark] = useState('')
  const { pending, error, setError, run } = useAction()
  const set = (patch: Partial<typeof filter>) => navigate(climbingHref({ ...filter, ...patch }), { replace: true })
  const without = rows.reduce((s, r) => s + r.participants_present, 0)
  const withTrials = without + rows.reduce((s, r) => s + r.trial_count, 0)
  const invoicedNumber = invoiced.trim() === '' ? null : Number(invoiced)
  const valid = invoicedNumber !== null && Number.isInteger(invoicedNumber) && invoicedNumber >= 0

  async function save() {
    if (!valid) return setError('Bitte eine ganze Zahl ab 0 eingeben.')
    const saved = await run(() =>
      fiRpc('fi_save_climbing_check', {
        p_location: filter.location,
        p_from: filter.from,
        p_to: filter.to,
        p_invoiced: invoicedNumber,
        p_invoice_number: invoiceNumber.trim() || null,
        p_remark: remark.trim() || null,
      }),
    )
    if (!saved) return
    toast.success('Der Abgleich wurde gespeichert.')
    setInvoiced('')
    setInvoiceNumber('')
    setRemark('')
    revalidator.revalidate()
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Punktekonto Kletterhalle</h1>

      <KletterhalleFilter idPrefix="fi-kh" filter={filter} locations={locations} onChange={set} />

      {failed ? <LoadFailed /> : <KletterhalleTabelle rows={rows} />}

      {!failed && filter.location && (
        <section aria-labelledby="fi-kh-check" className="flex flex-col gap-4 rounded-xl border p-4">
          <h2 id="fi-kh-check" className="text-lg font-semibold">
            Abgleich mit der Rechnung
          </h2>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="text-muted-foreground">ohne Probetrainings</dt>
            <dd className="tabular-nums">{without}</dd>
            <dt className="text-muted-foreground">mit Probetrainings</dt>
            <dd className="tabular-nums">{withTrials}</dd>
          </dl>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
              <div className="flex flex-col gap-2">
                <Label htmlFor="fi-kh-invoiced">Anzahl laut Rechnung</Label>
                <Input id="fi-kh-invoiced" inputMode="numeric" value={invoiced} onChange={(e) => setInvoiced(e.target.value)} className="sm:w-32" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="fi-kh-number">Rechnungsnummer (optional)</Label>
                <Input id="fi-kh-number" value={invoiceNumber} maxLength={50} onChange={(e) => setInvoiceNumber(e.target.value)} className="sm:w-56" />
              </div>
            </div>
            {valid && (
              <p className="text-sm" role="status">
                Abweichung: {deviation(invoicedNumber - without)} gegenüber ohne Probetrainings, {deviation(invoicedNumber - withTrials)} gegenüber mit
                Probetrainings.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="fi-kh-remark">Bemerkung (optional)</Label>
              <Textarea id="fi-kh-remark" value={remark} maxLength={500} rows={2} onChange={(e) => setRemark(e.target.value)} />
            </div>
            <FormError text={error} />
            <Button type="submit" disabled={pending} className="self-start">
              {pending ? 'Wird gespeichert …' : 'Abgleich speichern'}
            </Button>
          </form>
        </section>
      )}

      {checks.length > 0 && (
        <section aria-labelledby="fi-kh-saved" className="flex flex-col gap-2">
          <h2 id="fi-kh-saved" className="text-lg font-semibold">
            Gespeicherte Abgleiche
          </h2>
          <ResponsiveTable
            rows={checks}
            rowKey={(c) => c.id}
            columns={[
              { key: 'period', header: 'Zeitraum', cell: (c: ClimbingCheck) => `${formatDate(c.period_from)} – ${formatDate(c.period_to)}`, className: 'tabular-nums' },
              { key: 'counted', header: 'ohne / mit Probetrainings', cell: (c: ClimbingCheck) => `${c.counted_without_trials} / ${c.counted_with_trials}`, className: 'tabular-nums' },
              { key: 'invoiced', header: 'laut Rechnung', cell: (c: ClimbingCheck) => c.invoiced, className: 'tabular-nums' },
              { key: 'number', header: 'Rechnung', cell: (c: ClimbingCheck) => c.invoice_number ?? '–' },
              { key: 'remark', header: 'Bemerkung', cell: (c: ClimbingCheck) => c.remark ?? '' },
              { key: 'by', header: 'Gespeichert', cell: (c: ClimbingCheck) => `${formatDateTime(c.created_at)}${c.created_by_name ? ` von ${c.created_by_name}` : ''}`, className: 'text-sm' },
            ]}
            card={(c) => (
              <div className="flex flex-col gap-1 text-sm">
                <span className="font-medium tabular-nums">
                  {formatDate(c.period_from)} – {formatDate(c.period_to)}
                </span>
                <span>
                  gezählt {c.counted_without_trials} / {c.counted_with_trials}, laut Rechnung {c.invoiced}
                  {c.invoice_number ? ` (${c.invoice_number})` : ''}
                </span>
                {c.remark && <span className="text-muted-foreground">{c.remark}</span>}
              </div>
            )}
            empty=""
            caption="Gespeicherte Abgleiche"
          />
        </section>
      )}
    </section>
  )
}

function deviation(n: number): string {
  return n === 0 ? 'keine' : n > 0 ? `+${n}` : String(n)
}
