import { useEffect, useState } from 'react'
import { FormError, HintBadge } from '@/components/Meldungen'
import { Section } from '@/components/Section'
import { maRpc } from '@/features/ma/rpc'
import { formatDate } from '@/lib/format'

type Step = 'confirm_request' | 'confirmed' | 'cancelled' | 'not_collected' | 'before_return' | 'overdue_1' | 'overdue_8' | 'overdue_15' | 'overdue_22' | 'office_7'
type State = 'queued' | 'sent' | 'failed' | 'no_email' | 'rejected' | 'unknown'
type LoanMail = { step: Step; reference_on: string; happened_on: string; state: State; is_current: boolean }

const STEP_LABELS: Record<Step, string> = {
  confirm_request: 'Bitte um Bestätigung',
  confirmed: 'Bestätigung mit Bankverbindung',
  cancelled: 'Absage mit Grund',
  not_collected: 'Nachfrage, weil nicht abgeholt',
  before_return: 'Erinnerung vor der Rückgabe',
  overdue_1: 'Erinnerung, 1 Tag überfällig',
  overdue_8: 'Erinnerung, 8 Tage überfällig',
  overdue_15: 'Erinnerung, 15 Tage überfällig',
  overdue_22: 'Erinnerung, 22 Tage überfällig',
  office_7: 'Hinweis an die Geschäftsstelle, 7 Tage überfällig',
}

function stateText({ state, happened_on }: LoanMail): string {
  const date = formatDate(happened_on)
  switch (state) {
    case 'sent':
      return `verschickt am ${date}`
    case 'queued':
      return `wird verschickt, eingestellt am ${date}`
    case 'unknown':
      return `eingestellt am ${date}`
    case 'failed':
      return `am ${date} nicht zugestellt`
    case 'rejected':
      return `am ${date} nicht verschickt`
    case 'no_email':
      return 'keine E-Mail-Adresse'
  }
}

/** E-Mails zu Reservierungen von der Homepage; dort gibt es nichts zu erinnern. */
const HOMEPAGE_STEPS: Step[] = ['confirm_request', 'confirmed', 'cancelled']

/** Was jetzt zu tun ist; nur solange der Schritt noch gilt. */
function hint({ step, state, is_current }: LoanMail): string | null {
  if (!is_current) return null
  if (state === 'rejected') return 'Nicht verschickt. Bitte einen Admin prüfen lassen, ob die Materialausleihe für E-Mails freigegeben ist.'
  if (state !== 'no_email' && state !== 'failed') return null
  if (step === 'office_7') return 'Bitte die Adresse der Geschäftsstelle prüfen.'
  if (HOMEPAGE_STEPS.includes(step)) return state === 'no_email' ? 'Keine E-Mail-Adresse, bitte selbst Bescheid geben.' : 'Nicht zugestellt, bitte selbst Bescheid geben.'
  return state === 'no_email' ? 'Keine E-Mail-Adresse, bitte selbst erinnern.' : 'Nicht zugestellt, bitte selbst erinnern.'
}

// US-MA-31 AK6, AK7 und US-MA-36, -40, -41 (spec.md MA C5.4, C6.3, D7.2): E-Mails zu einer Ausleihe; ohne E-Mails nichts.
export function MailHinweise({ loanId }: { loanId: string }) {
  const [mails, setMails] = useState<LoanMail[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void maRpc<LoanMail[]>('ma_loan_mail_state', { p_loan: loanId }).then((res) => {
      if (!active) return
      setMails(res.data ?? [])
      setError(res.error === null ? null : 'Die E-Mails zu dieser Ausleihe konnten nicht geladen werden.')
    })
    return () => {
      active = false
    }
  }, [loanId])

  if (!error && mails.length === 0) return null
  return (
    <Section id="ma-loan-mails" title="E-Mails">
      <FormError text={error} />
      {mails.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {mails.map((m) => {
            const text = hint(m)
            return (
              <li key={`${m.step}:${m.reference_on}`} className="flex flex-col items-start gap-1">
                <span>
                  {STEP_LABELS[m.step]}: {stateText(m)}
                </span>
                {text && <HintBadge>{text}</HintBadge>}
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
