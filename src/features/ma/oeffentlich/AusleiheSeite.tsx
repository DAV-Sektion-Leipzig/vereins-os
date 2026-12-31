import { useCallback, useEffect, useRef, useState } from 'react'
import { FormError } from '@/components/FormError'
import { Button } from '@/components/ui/button'
import { AngabenSchritt } from '@/features/ma/oeffentlich/AngabenSchritt'
import { loadAvailability, loadCatalog, type Details, type PublicFailure } from '@/features/ma/oeffentlich/api'
import { chosenRows, firstPeriod, NEEDS_NEW_CHOICE, publicMessage, tokenFromHash, type Availability, type Cart, type Catalog } from '@/features/ma/oeffentlich/auswahl'
import { BestaetigenAnsicht } from '@/features/ma/oeffentlich/BestaetigenAnsicht'
import { MaterialSchritt } from '@/features/ma/oeffentlich/MaterialSchritt'
import { Rahmen, Titel } from '@/features/ma/oeffentlich/Schritt'
import type { Period } from '@/features/ma/zeitraum'
import { formatDateTime } from '@/lib/format'

type Step = 'material' | 'angaben' | 'fertig'

const stepOf = (state: unknown): Step => {
  const step = (state as { schritt?: Step } | null)?.schritt
  return step === 'angaben' || step === 'fertig' ? step : 'material'
}

// Öffentliche Seite /ausleihe (spec.md MA D7.1, US-MA-37 bis US-MA-40): ansehen, reservieren, bestätigen.
export function AusleiheSeite() {
  const [token, setToken] = useState(() => tokenFromHash(window.location.hash))
  useEffect(() => {
    const read = () => setToken(tokenFromHash(window.location.hash))
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  return <Rahmen>{token === null ? <Reservieren /> : <BestaetigenAnsicht key={token} token={token} />}</Rahmen>
}

function Reservieren() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    const { data } = await loadCatalog()
    if (data) setCatalog(data)
    else setFailed(true)
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  if (catalog) return <Schritte catalog={catalog} />
  return (
    <>
      <Titel focus={false}>Material ausleihen</Titel>
      {failed ? (
        <div className="flex flex-col items-start gap-3">
          <FormError text="Das Material konnte nicht geladen werden. Bitte versuche es später noch einmal." />
          <Button variant="outline" className="h-11" onClick={() => void load()}>
            Noch einmal versuchen
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Wird geladen …
        </p>
      )}
    </>
  )
}

function Schritte({ catalog }: { catalog: Catalog }) {
  const [period, setPeriod] = useState<Period | null>(() => firstPeriod(catalog))
  const [cart, setCart] = useState<Cart>({})
  const [free, setFree] = useState<Availability[] | null>(null)
  const [freeFailed, setFreeFailed] = useState(false)
  const [details, setDetails] = useState<Details>({ name: '', email: '', memberNumber: '', terms: false, website: '' })
  const [message, setMessage] = useState<string | null>(null)
  const [confirmBy, setConfirmBy] = useState<string | null>(null)
  const [step, setStep] = useState<Step>('material')
  // Beim ersten Öffnen kein Sprung und kein Fokus: Die Seite steckt mitten in einer anderen
  const [moved, setMoved] = useState(false)
  const latest = useRef(0)

  const refresh = useCallback(async (p: Period) => {
    // Nur die Antwort zum zuletzt gewählten Zeitraum zählt
    const mine = ++latest.current
    setFree(null)
    setFreeFailed(false)
    const { data } = await loadAvailability(p)
    if (mine !== latest.current) return
    if (data) setFree(data)
    else setFreeFailed(true)
  }, [])
  useEffect(() => {
    if (period) void refresh(period)
  }, [period, refresh])

  // „Zurück“ im Browser geht einen Schritt zurück, statt die Homepage zu verlassen
  useEffect(() => {
    window.history.replaceState(null, '')
    const back = (event: PopStateEvent) => {
      const next = stepOf(event.state)
      setMoved(true)
      // Nach dem Absenden ist die Auswahl leer: „Vorwärts“ führt nicht mehr zu den Angaben
      setStep((current) => (next === 'angaben' && current === 'fertig' ? 'material' : next))
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  const rows = chosenRows(catalog.materials, cart)

  function toDetails() {
    setMessage(null)
    setMoved(true)
    window.history.pushState({ schritt: 'angaben' }, '')
    setStep('angaben')
  }

  /** Fehler, die eine andere Auswahl brauchen: zurück zu Schritt 1, die übrige Auswahl bleibt (US-MA-39 AK4). */
  function onFailure(error: PublicFailure): boolean {
    if (!NEEDS_NEW_CHOICE.includes(error.code)) return false
    setMessage(publicMessage(error, catalog))
    if (period) void refresh(period)
    // Nicht noch einmal zurück, wenn „Zurück“ schon während des Sendens gedrückt wurde
    if (stepOf(window.history.state) === 'angaben') window.history.back()
    return true
  }

  function onReserved(until: string) {
    setConfirmBy(until)
    setCart({})
    window.history.replaceState({ schritt: 'fertig' }, '')
    setStep('fertig')
    if (period) void refresh(period)
  }

  if (step === 'fertig' && confirmBy) return <Fertig email={details.email.trim()} confirmBy={confirmBy} />
  if (step === 'angaben' && period && rows.length > 0) {
    return (
      <AngabenSchritt
        catalog={catalog}
        period={period}
        rows={rows}
        details={details}
        onChange={(change) => setDetails((d) => ({ ...d, ...change }))}
        onBack={() => window.history.back()}
        onFailure={onFailure}
        onReserved={onReserved}
      />
    )
  }
  return (
    <MaterialSchritt
      focus={moved}
      catalog={catalog}
      period={period}
      onPeriod={(p) => {
        setMessage(null)
        setPeriod(p)
      }}
      free={free}
      freeFailed={freeFailed}
      onRetry={() => period && void refresh(period)}
      cart={cart}
      onCart={(next) => {
        setMessage(null)
        setCart(next)
      }}
      message={message}
      onNext={toDetails}
    />
  )
}

function Fertig({ email, confirmBy }: { email: string; confirmBy: string }) {
  return (
    <div className="flex max-w-prose flex-col gap-3">
      <Titel>Fast geschafft: Bitte bestätige deine E-Mail-Adresse innerhalb von 24 Stunden.</Titel>
      <p>
        Wir schicken eine E-Mail an <strong className="font-medium break-words">{email}</strong>. Klicke dort auf den Link und dann auf „Reservierung bestätigen“.
      </p>
      <p>Die E-Mail kommt in den nächsten 10 Minuten. Schau auch im Spam-Ordner nach.</p>
      <p>
        Bis {formatDateTime(confirmBy)} Uhr halten wir das Material für dich frei. Ohne Bestätigung verfällt die Anfrage, und deine Angaben werden gelöscht.
      </p>
    </div>
  )
}
