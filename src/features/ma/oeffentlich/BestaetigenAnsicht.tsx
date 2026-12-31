import { useCallback, useEffect, useRef, useState } from 'react'
import { FormError } from '@/components/FormError'
import { Button } from '@/components/ui/button'
import { formatPeriod } from '@/features/ma/labels'
import { confirmRequest, loadRequest, type Request } from '@/features/ma/oeffentlich/api'
import { Titel } from '@/features/ma/oeffentlich/Schritt'
import { formatDateTime } from '@/lib/format'

const RESULTS: Record<Exclude<Request['state'], 'open'>, string> = {
  confirmed: 'Deine Reservierung gilt. Die Bankverbindung kommt per E-Mail.',
  already: 'Deine Reservierung ist schon bestätigt.',
  expired: 'Die Anfrage ist abgelaufen. Bitte reserviere noch einmal.',
  cancelled: 'Die Anfrage wurde abgesagt.',
  invalid: 'Der Link ist ungültig.',
}

// Link aus der E-Mail (US-MA-40): Erst der Klick bestätigt, weil Mailprogramme Links selbst aufrufen.
export function BestaetigenAnsicht({ token }: { token: string }) {
  const [request, setRequest] = useState<Request | null>(null)
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const running = useRef(false)

  const run = useCallback(async (call: typeof loadRequest) => {
    if (running.current) return
    running.current = true
    setPending(true)
    setFailed(false)
    const { data } = await call(token)
    running.current = false
    setPending(false)
    if (data) setRequest(data)
    else setFailed(true)
  }, [token])
  useEffect(() => {
    void run(loadRequest)
  }, [run])

  if (request && request.state !== 'open') {
    return (
      <div className="flex max-w-prose flex-col gap-4">
        <Titel key={request.state}>{RESULTS[request.state]}</Titel>
        <Auswahl request={request} />
        {request.state === 'confirmed' && <p className="text-sm">Die E-Mail kommt in den nächsten 10 Minuten. Schau auch im Spam-Ordner nach.</p>}
        {request.state === 'expired' && (
          <Button asChild className="h-11 self-start px-4">
            <a href="/ausleihe">Noch einmal reservieren</a>
          </Button>
        )}
      </div>
    )
  }
  return (
    <div className="flex max-w-prose flex-col gap-4">
      <Titel focus={false}>Reservierung bestätigen</Titel>
      {request && (
        <>
          <Auswahl request={request} />
          {request.confirm_by && <p className="text-sm">Bitte bestätige bis {formatDateTime(request.confirm_by)} Uhr. Danach wird das Material wieder frei.</p>}
        </>
      )}
      {failed && <FormError text="Das hat nicht geklappt. Bitte versuche es später noch einmal." />}
      {request ? (
        <Button className="h-11 self-start px-4" disabled={pending} onClick={() => void run(confirmRequest)}>
          {pending ? 'Wird bestätigt …' : 'Reservierung bestätigen'}
        </Button>
      ) : failed ? (
        <Button variant="outline" className="h-11 self-start" onClick={() => void run(loadRequest)}>
          Noch einmal versuchen
        </Button>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Wird geladen …
        </p>
      )}
    </div>
  )
}

function Auswahl({ request: r }: { request: Request }) {
  if (!r.starts_on || !r.ends_on) return null
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-4 text-sm">
      <p className="font-medium">{formatPeriod(r.starts_on, r.ends_on)}</p>
      <ul className="flex flex-col gap-1">
        {(r.items ?? []).map((i) => (
          <li key={`${i.name}|${i.size ?? ''}`}>
            {i.count} × {i.name}
            {i.size && `, Größe ${i.size}`}
          </li>
        ))}
      </ul>
    </div>
  )
}
