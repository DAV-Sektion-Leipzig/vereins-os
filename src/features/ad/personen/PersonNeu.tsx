import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { checkLoginEmail, createPerson, findSimilarPersons, type CreateResult } from '@/features/ad/personen/data'
import { DublettenDialog, type SimilarPerson } from '@/features/shared/DublettenDialog'
import { MESSAGES, toMessage } from '@/lib/errors'
import { useAction } from '@/lib/useAction'

// T074 (US-AD-07, US-AD-24, US-AD-25): Person anlegen mit Rufname, optionaler Login-Adresse und Dublettenprüfung.
export function PersonNeu() {
  const navigate = useNavigate()
  const [first, setFirst] = useState('')
  const [preferred, setPreferred] = useState('')
  const [last, setLast] = useState('')
  const [email, setEmail] = useState('')
  const [hits, setHits] = useState<SimilarPerson[] | null>(null)
  const { pending, error, setError, run } = useAction()
  const firstRef = useRef<HTMLInputElement>(null)

  const nameMissing = error === MESSAGES.nameRequired
  const emailError = error === MESSAGES.emailDomain || error === MESSAGES.emailTaken

  async function create() {
    const done = await run<CreateResult>(async () => {
      const result = await createPerson({ first, preferred, last, email })
      return result.id ? { data: result, error: null } : { data: null, error: toMessage(result.error) }
    }, { stayPending: true })
    if (!done) return setHits(null)
    const { id, error: accessError } = done.data
    if (!accessError) return navigate(`/ad/personen/${id}`, { replace: true })
    // Person ist angelegt, nur der Zugang fehlt: zur Person wechseln, dort lässt sich die Adresse korrigieren
    navigate(`/ad/personen/${id}`, { replace: true, state: { error: toMessage(accessError).text } })
    setHits(null)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!first.trim() || !last.trim()) {
      setError(MESSAGES.nameRequired)
      firstRef.current?.focus()
      return
    }
    const similar = await run<SimilarPerson[]>(async () => {
      // R1 und R2 vor der Dublettenprüfung, damit keine Person ohne Zugang stehen bleibt (AK5)
      const allowed = email.trim() ? await checkLoginEmail(email) : true
      if (!allowed) return { data: null, error: allowed === null ? MESSAGES.unexpected : MESSAGES.emailDomain }
      const { hits: found, error: searchError } = await findSimilarPersons(first, last, email)
      return searchError ? { data: null, error: searchError } : { data: found, error: null }
    })
    if (!similar) return
    if (similar.data.length > 0) return setHits(similar.data)
    await create()
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <BackLink to="/ad">Personen</BackLink>
        <h1 className="text-xl font-semibold">Person anlegen</h1>
      </div>

      <form className="flex max-w-md flex-col gap-6" onSubmit={onSubmit} noValidate>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="person-first">Vorname</Label>
            <Input
              id="person-first"
              ref={firstRef}
              required
              value={first}
              onChange={(event) => setFirst(event.target.value)}
              aria-invalid={nameMissing || undefined}
              aria-describedby={nameMissing ? 'person-error' : undefined}
              autoComplete="off"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="person-preferred">
              Rufname <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input id="person-preferred" value={preferred} onChange={(event) => setPreferred(event.target.value)} autoComplete="off" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="person-last">Nachname</Label>
            <Input
              id="person-last"
              required
              value={last}
              onChange={(event) => setLast(event.target.value)}
              aria-invalid={nameMissing || undefined}
              aria-describedby={nameMissing ? 'person-error' : undefined}
              autoComplete="off"
            />
          </div>
          {nameMissing && <ErrorMessage text={error!} />}
          <div className="flex flex-col gap-2">
            <Label htmlFor="person-email">
              Login-Adresse <span className="font-normal text-muted-foreground">(optional, @dav-leipzig.de)</span>
            </Label>
            <Input
              id="person-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={emailError || undefined}
              aria-describedby={emailError ? 'person-error' : undefined}
              autoComplete="off"
            />
            {emailError && <ErrorMessage text={error!} />}
          </div>
        </div>

        {error && !nameMissing && !emailError && <ErrorMessage text={error} />}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? 'Speichern …' : 'Speichern'}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/ad">Abbrechen</Link>
          </Button>
        </div>
      </form>

      <DublettenDialog
        open={hits !== null}
        hits={hits ?? []}
        pending={pending}
        onCreateAnyway={create}
        onCancel={() => setHits(null)}
        hitAction={(hit) =>
          // In AD nur bei sichtbaren Treffern (R40); der Admin sieht alle Personen (v0.7.1)
          hit.is_visible ? (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/ad/personen/${hit.person_id}`}>Vorhandene Person öffnen</Link>
            </Button>
          ) : null
        }
      />
    </section>
  )
}

function ErrorMessage({ text }: { text: string }) {
  return (
    <div id="person-error">
      <FormError text={text} />
    </div>
  )
}
