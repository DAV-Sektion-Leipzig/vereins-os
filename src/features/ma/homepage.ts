// Eingaben der Homepage-Einstellungen (spec.md MA D3, A69, A72). Ohne Zugriff auf die Datenbank, damit die Tests unter
// scripts/ma mit tsx laufen; die Datenbank prüft erneut.
import { MA_MESSAGES } from '@/features/ma/errors'
import { isoWeekday, parseIso } from '@/features/ma/zeitraum'

export type PublicForm = {
  enabled: boolean
  leadDays: string
  maxWeeks: string
  closedDays: string[]
  /** Gewählter Tag, noch nicht hinzugefügt; zählt beim Speichern mit. */
  newDay: string
  recipient: string
  iban: string
  rulesUrl: string
  privacyUrl: string
}

/** Ganze Zahl im Bereich, sonst null. */
function wholeNumber(text: string, min: number, max: number): number | null {
  const n = /^\d{1,3}$/.test(text.trim()) ? Number(text) : NaN
  return n >= min && n <= max ? n : null
}

/** Tag ohne Übergabe ergänzen; null, wenn es kein Mittwoch ist. */
export function addClosedDay(days: string[], day: string): string[] | null {
  if (!parseIso(day) || isoWeekday(day) !== 3) return null
  return [...new Set([...days, day])].sort()
}

/** Werte für ma_save_public_settings oder die Meldung zur ersten falschen Eingabe. */
export function publicArgs(f: PublicForm): { args: Record<string, unknown>; error: null } | { args: null; error: string } {
  const fail = (error: string) => ({ args: null, error })
  const lead = wholeNumber(f.leadDays, 0, 30)
  if (lead === null) return fail(MA_MESSAGES.leadDays)
  const weeks = wholeNumber(f.maxWeeks, 1, 12)
  if (weeks === null) return fail(MA_MESSAGES.maxWeeks)
  const closed = f.newDay ? addClosedDay(f.closedDays, f.newDay) : f.closedDays
  if (!closed) return fail(MA_MESSAGES.notWednesday)
  const [recipient, iban, rules, privacy] = [f.recipient, f.iban, f.rulesUrl, f.privacyUrl].map((t) => t.trim())
  if ([rules, privacy].some((url) => url && !/^https:\/\/\S+$/.test(url))) return fail(MA_MESSAGES.urlInvalid)
  if (f.enabled && !(recipient && iban && rules && privacy)) return fail(MA_MESSAGES.publicSettings)
  return {
    args: {
      p_enabled: f.enabled,
      p_lead_days: lead,
      p_max_weeks: weeks,
      p_closed_days: closed,
      p_bank_recipient: recipient,
      p_bank_iban: iban,
      p_rules_url: rules,
      p_privacy_url: privacy,
    },
    error: null,
  }
}

/** „DE89 3704 0044 …“ */
export const ibanGroups = (iban: string | null): string => (iban ?? '').replace(/(.{4})(?=.)/g, '$1 ')

/** Code für die Seite „Materialausleihe“ der Homepage, mit Link für den Fall, dass das Fenster leer bleibt (spec.md MA D2.1). */
export const embedCode = (origin: string): string =>
  `<iframe src="${origin}/ausleihe" width="100%" height="900" style="border:0" title="Materialausleihe"></iframe>
<p><a href="${origin}/ausleihe" target="_blank">Materialausleihe in eigenem Fenster öffnen</a></p>`
