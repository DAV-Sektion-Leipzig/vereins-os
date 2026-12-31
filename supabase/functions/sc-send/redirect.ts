// Umleitung im Testsystem (Product Owner 25.12.2026): Die Testzugänge haben keine Postfächer. In Supabase TEST geht deshalb jede
// E-Mail an die Adresse aus dem Secret MAIL_REDIRECT_TO. Fehlt sie, wird nichts versendet. In PROD wirkt das Secret nie.
import type { Mail } from './types.ts'

// Project Ref von vereins-os-test (kein Secret; steht auch in .github/workflows/test-aktualisieren.yml)
const TEST_PROJECT_REF = 'zskpywhanbthaytmiqxe'

export const REDIRECT_MISSING = 'Testsystem: Umleitungsadresse fehlt oder ist ungültig (Secret MAIL_REDIRECT_TO)'

/** direct = an die Empfänger, redirect = alles an eine Adresse, blocked = kein Versand */
export type MailRoute = { kind: 'direct' } | { kind: 'redirect'; to: string } | { kind: 'blocked' }

export function mailRoute(supabaseUrl: string, redirectTo: string | undefined): MailRoute {
  if (!supabaseUrl.includes(TEST_PROJECT_REF)) return { kind: 'direct' }
  const to = (redirectTo ?? '').trim()
  return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(to) ? { kind: 'redirect', to } : { kind: 'blocked' }
}

/** E-Mail mit neuer Adresse; der eigentliche Empfänger steht oben im Text, „TEST“ im Absendernamen. */
export function redirectMail<T extends Mail>(mail: T, to: string): T {
  return {
    ...mail,
    recipient_email: to,
    sender_name: /\btest\b/i.test(mail.sender_name) ? mail.sender_name : `${mail.sender_name} (TEST)`,
    body: `[Testsystem] Eigentlich an: ${mail.recipient_email}\n\n${mail.body}`,
  }
}
