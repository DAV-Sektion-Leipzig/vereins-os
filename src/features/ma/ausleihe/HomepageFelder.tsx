import { useState } from 'react'
import { CopyIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MA_MESSAGES } from '@/features/ma/errors'
import { addClosedDay, embedCode, type PublicForm } from '@/features/ma/homepage'
import { formatDay } from '@/features/ma/labels'
import { FormField } from '@/features/ma/shared/formular'
import { checkboxClassName } from '@/features/ma/shared/ui'

type Props = { form: PublicForm; onChange: (change: Partial<PublicForm>) => void }

// US-MA-43 AK3 bis AK5 (spec.md MA D3, D7.2): Abschnitt „Homepage“ der Einstellungen.
export function HomepageFelder({ form: f, onChange }: Props) {
  const code = embedCode(window.location.origin)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Der Code ist kopiert.')
    } catch {
      toast.error('Kopieren ist nicht möglich. Bitte markiere den Code.')
    }
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 border-t pt-4">
      <legend className="sr-only">Homepage</legend>
      <h3 aria-hidden="true" className="font-medium">
        Homepage
      </h3>
      <div className="flex flex-col gap-1 text-sm">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-0">
          <input type="checkbox" className={checkboxClassName} checked={f.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} />
          Reservieren über die Homepage
        </label>
        <p className="text-xs text-muted-foreground">
          Die Seite für Mitglieder folgt mit der nächsten Version. Ist das Reservieren ausgeschaltet, zeigt sie das Material und die Adresse der Geschäftsstelle.
        </p>
      </div>
      <FormField id="ma-bank-recipient" label="Empfänger der Überweisung">
        <Input id="ma-bank-recipient" maxLength={70} value={f.recipient} onChange={(e) => onChange({ recipient: e.target.value })} />
      </FormField>
      <FormField id="ma-bank-iban" label="IBAN der Sektion">
        <Input id="ma-bank-iban" maxLength={42} autoComplete="off" value={f.iban} onChange={(e) => onChange({ iban: e.target.value })} />
      </FormField>
      <FormField id="ma-rules-url" label="Link zur Ausleihordnung">
        <Input id="ma-rules-url" type="url" maxLength={500} placeholder="https://" value={f.rulesUrl} onChange={(e) => onChange({ rulesUrl: e.target.value })} />
      </FormField>
      <FormField id="ma-privacy-url" label="Link zum Datenschutzhinweis">
        <Input id="ma-privacy-url" type="url" maxLength={500} placeholder="https://" value={f.privacyUrl} onChange={(e) => onChange({ privacyUrl: e.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ma-lead-days" label="Vorlauf in Tagen" hint="So viele Tage vor der Ausgabe geht es spätestens.">
          <Input id="ma-lead-days" inputMode="numeric" maxLength={3} value={f.leadDays} onChange={(e) => onChange({ leadDays: e.target.value })} />
        </FormField>
        <FormField id="ma-max-weeks" label="Längste Dauer in Wochen">
          <Input id="ma-max-weeks" inputMode="numeric" maxLength={3} value={f.maxWeeks} onChange={(e) => onChange({ maxWeeks: e.target.value })} />
        </FormField>
      </div>
      <TageOhneUebergabe days={f.closedDays} day={f.newDay} onChange={onChange} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-embed">Code zum Einbetten in die Homepage</Label>
        <Textarea id="ma-embed" readOnly className="min-h-20 font-mono text-xs break-all" value={code} onFocus={(e) => e.target.select()} />
        <Button type="button" variant="outline" className="h-11 self-start sm:h-8" onClick={() => void copy()}>
          <CopyIcon data-icon="inline-start" aria-hidden="true" />
          Code kopieren
        </Button>
      </div>
    </fieldset>
  )
}

/** Mittwoche, an denen niemand Material ausgibt oder annimmt (A69). */
function TageOhneUebergabe({ days, day, onChange }: { days: string[]; day: string; onChange: Props['onChange'] }) {
  const [error, setError] = useState<string | null>(null)

  function add() {
    const next = addClosedDay(days, day)
    setError(next ? null : MA_MESSAGES.notWednesday)
    if (next) onChange({ closedDays: next, newDay: '' })
  }

  return (
    <div className="flex flex-col gap-2">
      <FormField id="ma-closed-day" label="Mittwoche ohne Übergabe" hint="Zum Beispiel Feiertage. Online sind sie nicht wählbar." error={error ?? undefined}>
        <div className="flex gap-2">
          <Input
            id="ma-closed-day"
            type="date"
            className="h-11 w-40 sm:h-8"
            value={day}
            aria-invalid={Boolean(error)}
            onChange={(e) => onChange({ newDay: e.target.value })}
            onKeyDown={(e) => {
              // Enter fügt den Tag hinzu, statt den Dialog zu speichern
              if (e.key !== 'Enter') return
              e.preventDefault()
              add()
            }}
          />
          <Button type="button" variant="outline" className="h-11 sm:h-8" onClick={add}>
            Hinzufügen
          </Button>
        </div>
      </FormField>
      {days.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm">
          {days.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-lg border pl-3 tabular-nums">
              {formatDay(d)}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11 sm:size-8"
                aria-label={`${formatDay(d)} entfernen`}
                onClick={() => onChange({ closedDays: days.filter((x) => x !== d) })}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
