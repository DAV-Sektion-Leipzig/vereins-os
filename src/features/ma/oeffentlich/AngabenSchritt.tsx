import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FormError } from '@/components/FormError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatPeriod } from '@/features/ma/labels'
import { loadPublicQuote, reserve, type Details, type PublicFailure } from '@/features/ma/oeffentlich/api'
import { checkDetails, fieldErrorOf, itemsOf, publicMessage, rowKey, rowName, type Catalog, type FieldErrors, type PublicQuote, type Row } from '@/features/ma/oeffentlich/auswahl'
import { Geschaeftsstelle, NeuesFenster, Titel } from '@/features/ma/oeffentlich/Schritt'
import { FormField } from '@/features/ma/shared/formular'
import type { Period } from '@/features/ma/zeitraum'
import { formatEuro } from '@/lib/format'

type Props = {
  catalog: Catalog
  period: Period
  rows: (Row & { count: number })[]
  details: Details
  onChange: (change: Partial<Details>) => void
  onBack: () => void
  /** true, wenn die Seite zu Schritt 1 zurückgeht. */
  onFailure: (error: PublicFailure) => boolean
  onReserved: (confirmBy: string) => void
}

const FIELD_IDS: Record<keyof FieldErrors, string> = { name: 'name', email: 'email', memberNumber: 'mitgliedsnummer', terms: 'ausleihordnung' }

// Schritt 2: Deine Angaben (US-MA-39). Ohne useAction, weil der Fehlercode für die Meldung am Feld gebraucht wird.
export function AngabenSchritt({ catalog, period, rows, details, onChange, onBack, onFailure, onReserved }: Props) {
  const [quote, setQuote] = useState<PublicQuote | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const running = useRef(false)
  // Auswahl und Zeitraum ändern sich in diesem Schritt nicht; einmal laden genügt
  const start = useRef({ catalog, period, items: itemsOf(rows), onFailure })

  useEffect(() => {
    let active = true
    const { catalog: c, period: p, items, onFailure: fail } = start.current
    void loadPublicQuote(p, items).then((res) => {
      if (!active) return
      if (res.data) setQuote(res.data)
      else if (!fail(res.error)) setQuoteError(publicMessage(res.error, c))
    })
    return () => {
      active = false
    }
  }, [])

  function showErrors(next: FieldErrors) {
    setErrors(next)
    const first = (Object.keys(FIELD_IDS) as (keyof FieldErrors)[]).find((key) => next[key])
    if (first) document.getElementById(FIELD_IDS[first])?.focus()
  }

  function change(field: keyof FieldErrors, value: Partial<Details>) {
    setErrors((e) => ({ ...e, [field]: undefined }))
    onChange(value)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (running.current) return
    setError(null)
    const found = checkDetails(details)
    if (Object.keys(found).length > 0) return showErrors(found)
    running.current = true
    setPending(true)
    const res = await reserve(period, itemsOf(rows), details)
    if (res.data) return onReserved(res.data.confirm_by)
    running.current = false
    setPending(false)
    if (onFailure(res.error)) return
    const atField = fieldErrorOf(res.error.code)
    if (atField) showErrors(atField)
    else setError(publicMessage(res.error, catalog))
  }

  const describe = (field: keyof FieldErrors) => ({
    id: FIELD_IDS[field],
    required: true,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${FIELD_IDS[field]}-fehler` : undefined,
  })
  const priceOf = (row: Row) => quote?.items.find((i) => rowKey(i.material_id, i.size_id) === row.key)

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <Titel>Deine Angaben</Titel>
      <section aria-label="Deine Auswahl" className="flex flex-col gap-3 rounded-xl border p-4 text-sm">
        <p className="font-medium">{formatPeriod(period.from, period.to)}</p>
        <ul className="flex flex-col gap-1">
          {rows.map((row) => (
            <li key={row.key} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">
                {row.count} × {rowName(row)}
              </span>
              <span className="shrink-0 tabular-nums">{formatEuro(priceOf(row)?.fee)}</span>
            </li>
          ))}
        </ul>
        {quoteError ? (
          <FormError text={quoteError} />
        ) : (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t pt-3">
            <dt>Ausleihgebühr</dt>
            <dd className="text-right tabular-nums">{formatEuro(quote?.fee)}</dd>
            <dt>Kaution (bekommst du zurück)</dt>
            <dd className="text-right tabular-nums">{formatEuro(quote?.deposit)}</dd>
            <dt className="font-medium">Zu überweisen</dt>
            <dd className="text-right font-medium tabular-nums">{formatEuro(quote?.total)}</dd>
          </dl>
        )}
        <p className="text-muted-foreground">Bezahlt wird per Überweisung. Die Bankverbindung bekommst du nach der Bestätigung per E-Mail.</p>
      </section>

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormField id={FIELD_IDS.name} label="Name" error={errors.name}>
          <Input {...describe('name')} className="h-11" maxLength={120} autoComplete="name" value={details.name} onChange={(e) => change('name', { name: e.target.value })} />
        </FormField>
        <FormField id={FIELD_IDS.email} label="E-Mail-Adresse" error={errors.email}>
          <Input {...describe('email')} type="email" className="h-11" maxLength={254} autoComplete="email" value={details.email} onChange={(e) => change('email', { email: e.target.value })} />
        </FormField>
        <FormField id={FIELD_IDS.memberNumber} label="Mitgliedsnummer" hint="Sie steht auf deinem Mitgliedsausweis." error={errors.memberNumber}>
          <Input {...describe('memberNumber')} className="h-11" maxLength={30} autoComplete="off" value={details.memberNumber} onChange={(e) => change('memberNumber', { memberNumber: e.target.value })} />
        </FormField>
        {/* Unsichtbares Feld gegen einfache Programme (spec.md MA D5.5); Menschen erreichen es nicht */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="website">Webseite</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={details.website} onChange={(e) => onChange({ website: e.target.value })} />
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input {...describe('terms')} type="checkbox" className="size-5 shrink-0 accent-primary" checked={details.terms} onChange={(e) => change('terms', { terms: e.target.checked })} />
            Ich habe die Ausleihordnung gelesen und halte sie ein.
          </label>
          <FormError id={`${FIELD_IDS.terms}-fehler`} text={errors.terms} />
          {catalog.rules_url && (
            <p>
              <NeuesFenster href={catalog.rules_url}>Ausleihordnung lesen</NeuesFenster>
            </p>
          )}
          {catalog.privacy_url && (
            <p>
              Was mit deinen Angaben passiert: <NeuesFenster href={catalog.privacy_url}>Datenschutzhinweis</NeuesFenster>
            </p>
          )}
        </div>
        <p className="rounded-xl border p-4 text-sm">
          Du bist ehrenamtlich aktiv? Dann melde dich bei der Geschäftsstelle: <Geschaeftsstelle email={catalog.office_email} />
        </p>
        <FormError text={error} />
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" className="h-11 px-4" disabled={pending} onClick={onBack}>
            Zurück
          </Button>
          <Button type="submit" className="h-11 px-4" disabled={pending || quote === null}>
            {pending ? 'Wird gesendet …' : 'Kostenpflichtig reservieren'}
          </Button>
        </div>
      </form>
    </div>
  )
}
