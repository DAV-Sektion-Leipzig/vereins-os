import { useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormDialog } from '@/components/FormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PRIVACY_CONFIRM_TEXT, PRIVACY_NOTICE_URL } from '@/features/ez/config'
import { DublettenDialog, type SimilarPerson } from '@/features/shared/DublettenDialog'
import { MESSAGES } from '@/lib/errors'
import { formatDate, personName } from '@/lib/format'
import { useAction } from '@/lib/useAction'

export type NewPersonValues = { first: string; last: string; preferred: string | null; email: string | null }

type Result<T> = { data: T; error: null } | { data: null; error: unknown }

type Props = {
  /** Präfix der Feld-IDs, z. B. „ez-np“. */
  idPrefix: string
  description: string
  /** Schon eingetragene Personen; sie erscheinen nicht als Treffer. */
  presentIds: string[]
  /** Meldung ohne Pflicht-Häkchen (contracts/error-codes.md des Moduls). */
  privacyMessage: string
  onSearch: (values: NewPersonValues) => PromiseLike<Result<SimilarPerson[]>>
  onCreate: (values: NewPersonValues) => PromiseLike<Result<unknown>>
  /** Vorhandene aktive Person übernehmen. */
  onTake: (hit: SimilarPerson) => PromiseLike<Result<unknown>>
  /** Ruhende, ausgeschiedene oder noch nicht geführte Person als aktiv eintragen und übernehmen. */
  onReactivate: (hit: SimilarPerson) => PromiseLike<Result<unknown>>
  onClose: () => void
}

/** Rückfrage nach R31 EZ (Wortlaut für Personen ohne Ehrenamtsstatus: Vorschlag, Abnahme bestätigt ihn). */
function reactivateQuestion(hit: SimilarPerson): string {
  if (hit.volunteer_status === 'dormant') return 'Diese Person ist ruhend. Wieder als aktiv eintragen?'
  if (hit.volunteer_status === 'left') {
    return `Diese Person ist ausgeschieden${hit.left_since ? ` seit ${formatDate(hit.left_since)}` : ''}. Wieder als aktiv eintragen?`
  }
  return 'Diese Person ist noch nicht als Aktive:r geführt. Als aktiv eintragen?'
}

/**
 * Neue Person als Helfer:in anlegen (US-EZ-11, R29, R31; US-TK-03 AK9, AK10, R23): Pflicht-Häkchen „Person informiert“ →
 * Dublettenprüfung → vorhandene Person übernehmen, wieder aktiv eintragen oder „Trotzdem anlegen“. Was nach dem Erfolg
 * passiert, entscheidet das Modul in seinen Aufrufen; der Dialog schließt sich nicht selbst.
 */
export function PersonAnlegenDialog({ idPrefix, description, presentIds, privacyMessage, onSearch, onCreate, onTake, onReactivate, onClose }: Props) {
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [preferred, setPreferred] = useState('')
  const [email, setEmail] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [step, setStep] = useState<'form' | 'duplicates' | 'reactivate'>('form')
  const [hits, setHits] = useState<SimilarPerson[]>([])
  const [chosen, setChosen] = useState<SimilarPerson | null>(null)
  const { pending, error, setError, run } = useAction()

  const values = (): NewPersonValues => ({
    first: first.trim(),
    last: last.trim(),
    preferred: preferred.trim() || null,
    email: email.trim() || null,
  })

  async function create() {
    // „Anlegen“ nur mit Häkchen (R29); für vorhandene Personen ist es nicht nötig
    if (!confirmed) {
      setStep('form')
      return setError(privacyMessage)
    }
    if (!(await run(() => onCreate(values())))) setStep('form')
  }

  async function submit() {
    if (!first.trim() || !last.trim()) return setError(MESSAGES.nameRequired)
    const res = await run(() => onSearch(values()))
    if (!res) return
    const found = (res.data ?? []).filter((h) => !presentIds.includes(h.person_id))
    if (found.length > 0) {
      setHits(found)
      return setStep('duplicates')
    }
    await create()
  }

  async function take(hit: SimilarPerson) {
    if (hit.volunteer_status !== 'active') {
      setChosen(hit)
      return setStep('reactivate')
    }
    if (!(await run(() => onTake(hit)))) setStep('form')
  }

  if (step === 'duplicates') {
    return (
      <DublettenDialog
        open
        hits={hits}
        pending={pending}
        onCreateAnyway={create}
        onCancel={() => setStep('form')}
        hitAction={(hit) => (
          <Button variant="outline" size="sm" onClick={() => take(hit)} disabled={pending} className="h-11 sm:h-7">
            Diese Person eintragen
          </Button>
        )}
      />
    )
  }

  if (step === 'reactivate' && chosen) {
    return (
      <ConfirmDialog
        title={personName(chosen)}
        confirmLabel="Als aktiv eintragen"
        pendingLabel="Wird eingetragen …"
        pending={pending}
        error={error}
        onConfirm={() => run(() => onReactivate(chosen))}
        onClose={() => {
          setError(null)
          setStep('duplicates')
        }}
      >
        {reactivateQuestion(chosen)}
      </ConfirmDialog>
    )
  }

  const fields = [
    { key: 'first', label: 'Vorname', value: first, set: setFirst, required: true },
    { key: 'last', label: 'Nachname', value: last, set: setLast, required: true },
    { key: 'preferred', label: 'Rufname (optional)', value: preferred, set: setPreferred },
    { key: 'email', label: 'E-Mail (optional)', value: email, set: setEmail, type: 'email' },
  ]

  return (
    <FormDialog
      title="Neue Person anlegen"
      description={description}
      submitLabel="Anlegen"
      pendingLabel="Wird geprüft …"
      pending={pending}
      error={error}
      onSubmit={submit}
      onClose={onClose}
    >
      {fields.map((f) => (
        <div key={f.key} className="flex flex-col gap-2">
          <Label htmlFor={`${idPrefix}-${f.key}`}>{f.label}</Label>
          <Input id={`${idPrefix}-${f.key}`} type={f.type} value={f.value} onChange={(e) => f.set(e.target.value)} autoComplete="off" required={f.required} />
        </div>
      ))}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
        <span>
          {PRIVACY_CONFIRM_TEXT}
          {PRIVACY_NOTICE_URL && (
            <>
              {' '}
              <a href={PRIVACY_NOTICE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Datenschutzhinweise
              </a>
            </>
          )}
        </span>
      </label>
    </FormDialog>
  )
}
