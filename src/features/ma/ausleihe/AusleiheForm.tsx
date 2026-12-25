import { useEffect, useMemo, useState } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { AbsagenDialog } from '@/features/ma/ausleihe/AbsagenDialog'
import { AktiveSuche, type ChosenPerson } from '@/features/ma/ausleihe/AktiveSuche'
import { KostenVorschau } from '@/features/ma/ausleihe/KostenVorschau'
import { useQuote } from '@/features/ma/ausleihe/useQuote'
import { loadOccupancy, type LoanData, type StockPiece } from '@/features/ma/ausleihen'
import { movedPeriod } from '@/features/ma/betraege'
import { MA_MESSAGES, takenMessage } from '@/features/ma/errors'
import { FormField, Section } from '@/features/ma/shared/formular'
import { BORROWER_LABELS, formatPeriod, pieceLabel, type BorrowerKind } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { StueckDialog } from '@/features/ma/ausleihe/StueckDialog'
import { ConditionBadge, FailsBadge } from '@/features/ma/shared/ui'
import { addDays, dayCount, isUsable, MAX_DAYS, nextWednesday, takenBy, type Occupancy, type Period } from '@/features/ma/zeitraum'
import { todayIso } from '@/lib/format'
import { cn } from '@/lib/utils'

type Errors = Partial<Record<'person' | 'name' | 'email' | 'from' | 'to' | 'pieces' | 'form', string>>

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/
const FIELD_OF_CODE: Record<string, keyof Errors> = {
  MA_EMAIL_INVALID: 'email',
  MA_PERSON_NOT_ACTIVE: 'person',
  MA_PIECES_REQUIRED: 'pieces',
  MA_DATE_ORDER: 'to',
  MA_DATE_PAST: 'from',
  MA_LOAN_EXPIRED: 'to',
}

// US-MA-16, -17, -24, -25 (spec.md MA B6.3, C6.2): Ausleihe anlegen oder ändern: Für wen, Wann, Was, Kosten, Bemerkung. Belegung wird beim
// Ändern des Zeitraums neu geladen; verbindlich prüft die Datenbank beim Speichern (R21).
export function AusleiheForm({ data, onDone }: { data: LoanData; onDone: (id: string) => void }) {
  const { stock, loan, initial } = data
  const today = todayIso()
  const suggested = nextWednesday(today)
  // Rückgabedatum vorbei: nur noch mit neuem Zeitraum änderbar (C4)
  const expired = loan !== null && loan.ends_on < today
  const saved = loan && (expired ? movedPeriod(today, { from: loan.starts_on, to: loan.ends_on }) : { from: loan.starts_on, to: loan.ends_on })
  /** Ein vergangenes Ausgabedatum bleibt erlaubt, solange es unverändert ist. */
  const minFrom = loan && !expired && loan.starts_on < today ? loan.starts_on : today

  const [kind, setKind] = useState<BorrowerKind>(loan?.borrower_kind ?? 'member')
  const [person, setPerson] = useState<ChosenPerson | null>(loan?.person_id ? { id: loan.person_id, name: loan.label, functions: null } : null)
  const [name, setName] = useState(loan?.borrower_name ?? '')
  const [email, setEmail] = useState(loan?.borrower_email ?? '')
  const [from, setFrom] = useState(initial.period?.from ?? saved?.from ?? suggested)
  const [to, setTo] = useState(initial.period?.to ?? saved?.to ?? addDays(suggested, 7))
  const [pieceIds, setPieceIds] = useState<string[]>(
    loan ? loan.pieces.map((p) => p.id) : initial.pieces.filter((id) => stock.some((p) => p.id === id && isUsable(p.condition))),
  )
  const [note, setNote] = useState(loan?.note ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reload, setReload] = useState(0)
  const [occupancy, setOccupancy] = useState<{ key: string; rows: Occupancy[] | null } | null>(null)

  const period: Period | null = from && to && from <= to ? { from, to } : null
  // Sehr lange Zeiträume (über zwei Jahre) prüft erst die Datenbank beim Speichern
  const checkable = period !== null && dayCount(period) <= MAX_DAYS * 8
  const key = `${from}:${to}:${reload}`
  useEffect(() => {
    if (!checkable) return
    let active = true
    void loadOccupancy({ from, to }).then((rows) => active && setOccupancy({ key, rows }))
    return () => {
      active = false
    }
  }, [checkable, from, to, key])

  const known = occupancy?.key === key ? occupancy.rows : null
  const loading = checkable && occupancy?.key !== key
  const taken = useMemo(() => (known ? takenBy(known, { from, to }, loan?.id) : new Map<string, Occupancy>()), [known, from, to, loan?.id])

  const quote = useQuote(kind, period, pieceIds)
  const byId = useMemo(() => new Map(stock.map((p) => [p.id, p])), [stock])
  const cart = pieceIds.flatMap((id) => byId.get(id) ?? [])
  const togglePiece = (id: string) => setPieceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  function validate(): Errors {
    const e: Errors = {}
    if (kind === 'active' && !person) e.person = MA_MESSAGES.borrowerRequired
    if (kind !== 'active') {
      if (!name.trim()) e.name = MA_MESSAGES.borrowerRequired
      if (!EMAIL.test(email.trim())) e.email = MA_MESSAGES.emailInvalid
    }
    if (!from) e.from = MA_MESSAGES.invalidDate
    else if (from < today && (expired || from !== loan?.starts_on)) e.from = MA_MESSAGES.datePast
    if (!to) e.to = MA_MESSAGES.invalidDate
    else if (from && to < from) e.to = MA_MESSAGES.dateOrder
    else if (to < today) e.to = MA_MESSAGES.loanExpired
    if (cart.length === 0) e.pieces = MA_MESSAGES.piecesRequired
    return e
  }

  async function save() {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length > 0) return
    setSaving(true)
    const res = await maRpc<string>('ma_save_loan', {
      p_id: loan?.id ?? null,
      p_kind: kind,
      p_person: kind === 'active' ? person!.id : null,
      p_name: kind === 'active' ? null : name,
      p_email: kind === 'active' ? null : email,
      p_starts: from,
      p_ends: to,
      p_pieces: pieceIds,
      p_note: note,
    })
    if (res.error !== null) {
      setSaving(false)
      // Inzwischen belegt: Belegung neu laden, damit das Stück in der Liste markiert ist
      if (res.piece) {
        setReload((n) => n + 1)
        return setErrors({ pieces: `${res.piece.material}: ${res.error}` })
      }
      const at = res.code === 'MA_BORROWER_REQUIRED' ? (kind === 'active' ? 'person' : 'name') : (FIELD_OF_CODE[res.code] ?? 'form')
      return setErrors({ [at]: res.error })
    }
    toast.success(loan ? 'Ausleihe gespeichert.' : 'Ausleihe angelegt.')
    onDone(res.data)
  }

  const back = loan ? `/materialausleihe/ausleihen/${loan.id}` : '/materialausleihe/ausleihen'

  return (
    <form
      noValidate
      className="flex max-w-3xl flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="flex flex-col gap-2">
        <BackLink to={back}>{loan ? 'Zurück zur Ausleihe' : 'Zurück zu den Ausleihen'}</BackLink>
        <h1 className="text-2xl font-semibold tracking-tight">{loan ? 'Ausleihe ändern' : 'Ausleihe anlegen'}</h1>
      </div>

      <Section title="Für wen?">
        <div role="group" aria-label="Ausleihende:r" className="flex flex-wrap self-start rounded-lg border p-0.5">
          {(['member', 'active', 'family'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                'h-11 rounded-md px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-7',
                kind === k ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
              )}
            >
              {BORROWER_LABELS[k]}
            </button>
          ))}
        </div>
        {kind === 'active' ? (
          <>
            <p className="text-sm text-muted-foreground">Nur für die Person selbst. Für andere Aktive lege eine eigene Ausleihe an.</p>
            <AktiveSuche person={person} onChange={setPerson} error={errors.person} />
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ma-borrower-name" label="Name" error={errors.name}>
              <Input id="ma-borrower-name" autoComplete="off" maxLength={120} className="h-11 sm:h-8" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
            </FormField>
            <FormField id="ma-borrower-email" label="E-Mail" error={errors.email}>
              <Input id="ma-borrower-email" type="email" autoComplete="off" maxLength={254} className="h-11 sm:h-8" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
            </FormField>
          </div>
        )}
      </Section>

      <Section
        title="Wann?"
        description={
          expired
            ? `Der bisherige Zeitraum (${formatPeriod(loan.starts_on, loan.ends_on)}) ist vorbei. Vorgeschlagen ist der nächste Mittwoch mit gleicher Dauer.`
            : loan
              ? undefined
              : 'Vorgeschlagen ist der nächste Mittwoch. Du kannst jedes andere Datum wählen.'
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ma-from" label="Ausgabe" error={errors.from}>
            <Input id="ma-from" type="date" min={minFrom} className="h-11 sm:h-8 sm:w-44" value={from} onChange={(e) => setFrom(e.target.value)} aria-invalid={Boolean(errors.from)} />
          </FormField>
          <FormField id="ma-to" label="Rückgabe" error={errors.to ?? (from && to && to < from ? MA_MESSAGES.dateOrder : undefined)}>
            <Input id="ma-to" type="date" min={from > today ? from : today} className="h-11 sm:h-8 sm:w-44" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={Boolean(errors.to)} />
          </FormField>
        </div>
      </Section>

      <Section title="Was?">
        {cart.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch kein Stück gewählt.</p>
        ) : (
          <ul aria-label="Gewählte Stücke" className="divide-y rounded-xl border">
            {cart.map((p) => (
              <CartRow key={p.id} piece={p} other={taken.get(p.id)} onRemove={() => togglePiece(p.id)} />
            ))}
          </ul>
        )}
        <Button type="button" variant="outline" className="h-11 self-start sm:h-8" disabled={!period || loading} onClick={() => setAddOpen(true)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {loading ? 'Freie Stücke werden geladen …' : 'Stück hinzufügen'}
        </Button>
        {occupancy?.key === key && occupancy.rows === null && (
          <p className="text-sm text-muted-foreground">Die Belegung konnte nicht geladen werden. Geprüft wird beim Speichern.</p>
        )}
        <FormError text={errors.pieces} />
      </Section>

      <Section title="Kosten">
        <KostenVorschau pieces={cart} quote={quote} finance={loan?.finance} />
      </Section>

      <Section title="Bemerkung">
        <Textarea aria-label="Bemerkung (optional)" placeholder="optional" className="min-h-24" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </Section>

      <div className="sticky bottom-0 -mx-6 flex flex-col gap-2 border-t bg-background px-6 py-4 sm:static sm:mx-0 sm:border-0 sm:p-0">
        <FormError text={errors.form} />
        {Object.keys(errors).length > 0 && !errors.form && <p className="text-sm text-destructive">Bitte prüfe die markierten Angaben.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving} className="h-11 sm:h-8">
            {saving ? 'Wird gespeichert …' : loan ? 'Speichern' : 'Ausleihe anlegen'}
          </Button>
          <Link to={back} className="inline-flex h-11 items-center px-3 text-sm sm:h-8">
            Abbrechen
          </Link>
          {loan && (
            <Button type="button" variant="ghost" className="ml-auto h-11 sm:h-8" onClick={() => setCancelOpen(true)}>
              Absagen
            </Button>
          )}
        </div>
      </div>

      {period && <StueckDialog open={addOpen} onClose={() => setAddOpen(false)} stock={stock} taken={taken} period={period} chosen={pieceIds} onToggle={togglePiece} />}
      {loan && <AbsagenDialog loanId={loan.id} open={cancelOpen} onClose={() => setCancelOpen(false)} onDone={() => onDone(loan.id)} />}
    </form>
  )
}

/** Gewähltes Stück; markiert, wenn es im Zeitraum nicht mehr frei ist oder ausfällt (R21, R22). */
function CartRow({ piece: p, other, onRemove }: { piece: StockPiece; other: Occupancy | undefined; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2 text-sm">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium">
            {p.material_name} {pieceLabel(p)}
          </span>
          {!isUsable(p.condition) && (
            <>
              <FailsBadge />
              <ConditionBadge condition={p.condition} />
            </>
          )}
        </span>
        {other && <span className="text-destructive">{takenMessage(p.number, other.starts_on, other.ends_on)}</span>}
      </span>
      <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" aria-label={`${p.material_name} ${pieceLabel(p)} entfernen`} onClick={onRemove}>
        <XIcon aria-hidden="true" />
      </Button>
    </li>
  )
}
