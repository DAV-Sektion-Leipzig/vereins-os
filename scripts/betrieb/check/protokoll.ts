// Protokoll des Betriebs-Checks als E-Mail an die Geschäftsstelle (Betriebskonzept Abschnitt 6.2, Q-BK8).
// Reine Funktionen: Prüfung des Auslösers, Text der E-Mail, Aufruf der Brevo-API (Muster: supabase/functions/sc-send/brevo.ts).
// Läuft im Workflow ohne `npm ci` direkt mit Node; deshalb nur Importe aus diesem Ordner und nur Node-Bordmittel.
import { AUTOR, LABEL, LABEL_VERSENDET, TITEL_MUSTER, leseIssueText } from './bericht.ts'

export const BREVO_URL = 'https://api.brevo.com/v3/smtp/email'
/** Name des Absenders. Die Adresse kommt nur aus dem Secret BETRIEB_ALARM_ABSENDER, im Code steht keine Ersatzadresse. */
export const ABSENDER_NAME = 'Vereins OS'

export type IssueEreignis = {
  action?: string
  issue?: {
    number?: number
    title?: string
    body?: string | null
    html_url?: string
    state_reason?: string | null
    pull_request?: unknown
    user?: { login?: string } | null
    labels?: ({ name?: string } | string)[]
  }
  sender?: { login?: string } | null
}

/**
 * Darf für dieses Ereignis ein Protokoll verschickt werden? In einem öffentlichen Repository kann jede Person Issues
 * anlegen, benennen und das eigene Issue schließen. Deshalb zählt nur ein Issue, das der Workflow selbst angelegt hat
 * (Autor), mit dem Label (vergibt nur, wer mindestens Triage-Recht hat) und dem genauen Titel. Das Schreibrecht der
 * schließenden Person wird zusätzlich über die API geprüft (`hatSchreibrecht`).
 * Rückgabe: null = ja, sonst der Grund für das Überspringen.
 */
export function ablehnungsgrund(e: IssueEreignis): string | null {
  const issue = e.issue
  if (e.action !== 'closed' || !issue) return 'Kein geschlossenes Issue.'
  if (issue.pull_request) return 'Pull Request, kein Issue.'
  const labels = (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : (l.name ?? '')))
  if (!labels.includes(LABEL)) return `Label „${LABEL}“ fehlt.`
  if (!TITEL_MUSTER.test(issue.title ?? '')) return 'Titel ist nicht „Betriebs-Check JJJJ-MM“.'
  if (issue.user?.login !== AUTOR) return 'Issue wurde nicht vom Workflow „Betriebs-Check“ angelegt.'
  if (issue.state_reason !== 'completed') return 'Issue wurde nicht als erledigt geschlossen („Close as completed“).'
  if (labels.includes(LABEL_VERSENDET)) return `Protokoll wurde schon verschickt (Label „${LABEL_VERSENDET}“).`
  if (!e.sender?.login) return 'Schließende Person unbekannt.'
  return null
}

/** Antwort von GET /repos/{owner}/{repo}/collaborators/{username}/permission */
export function hatSchreibrecht(antwort: unknown): boolean {
  const recht = (antwort as { permission?: unknown } | null)?.permission
  return recht === 'admin' || recht === 'write'
}

/** Empfänger aus dem Secret: eine oder mehrere Adressen, getrennt durch Komma, Semikolon oder Leerraum. */
export function leseEmpfaenger(wert: string): { adressen: string[]; ungueltig: number } {
  const teile = wert.split(/[\s,;]+/).filter(Boolean)
  const adressen = teile.filter((t) => /^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(t))
  return { adressen: [...new Set(adressen)], ungueltig: teile.length - adressen.length }
}

/** Markdown aus dem Issue für eine reine Text-E-Mail vereinfachen. */
export function alsText(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)')
    .replace(/\*\*|`/g, '')
    .replace(/^_(.*)_$/gm, '$1')
    .trim()
}

export type Mail = { betreff: string; text: string }

export function baueMail(issue: { title: string; body: string; html_url: string }, datum: string): Mail {
  const monat = TITEL_MUSTER.exec(issue.title)?.slice(1, 3).join('-') ?? ''
  const { checkliste, zusammenfassung, notizen } = leseIssueText(issue.body)
  const offen = checkliste.filter((p) => !p.abgehakt)
  const z: string[] = [
    `Protokoll des monatlichen Betriebs-Checks ${monat} für das Vereins OS`,
    '',
    `Abgeschlossen am ${datum} durch den Product Owner.`,
    checkliste.length
      ? `Ergebnis: ${checkliste.length - offen.length} von ${checkliste.length} Punkten in Ordnung, ${offen.length} offen („zu tun“).`
      : 'Die Checkliste ließ sich nicht lesen; bitte das Protokoll über den Link unten ansehen.',
  ]
  if (offen.length) {
    z.push('', 'Offen („zu tun“):')
    for (const p of offen) z.push(`- ${p.nr} ${alsText(p.titel)}`)
  }
  if (zusammenfassung.length) {
    z.push('', 'Automatisch geprüft:')
    for (const r of zusammenfassung) {
      z.push(`- ${r.nr} ${alsText(r.pruefung)}: ${alsText(r.ergebnis)}. ${alsText(r.befund)}${r.frist && r.frist !== '–' ? ` Frist: ${alsText(r.frist)}.` : ''}`)
    }
  }
  if (checkliste.length) {
    z.push('', 'Checkliste ([x] = in Ordnung, [ ] = zu tun):')
    for (const p of checkliste) z.push(`[${p.abgehakt ? 'x' : ' '}] ${p.nr} ${alsText(p.titel)}`)
  }
  if (notizen) z.push('', 'Notizen:', alsText(notizen))
  z.push(
    '',
    `Protokoll mit allen Einzelheiten: ${issue.html_url}`,
    '',
    'Diese E-Mail wurde automatisch erstellt (Workflow „Betriebs-Check: Protokoll“). Sie enthält keine Personendaten und keine Einzelheiten zu offenen Sicherheitslücken. Rückfragen bitte an den Product Owner.',
  )
  return { betreff: `Vereins OS: Protokoll Betriebs-Check ${monat}`, text: z.join('\n') }
}

/** Meldung kürzen und den Key entfernen, bevor sie im (öffentlichen) Protokoll des Laufs landet. */
export function bereinige(meldung: string, key: string): string {
  const ohneKey = key ? meldung.split(key).join('***') : meldung
  return ohneKey.replace(/\s+/g, ' ').trim().slice(0, 200)
}

export type Versand = { ok: true } | { ok: false; meldung: string }

export async function sendeBrevo(fetchFn: typeof fetch, key: string, absender: string, empfaenger: string[], mail: Mail): Promise<Versand> {
  let res: Response
  try {
    res = await fetchFn(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: absender, name: ABSENDER_NAME }, to: empfaenger.map((email) => ({ email })), subject: mail.betreff, textContent: mail.text }),
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    return { ok: false, meldung: 'Brevo nicht erreichbar' }
  }
  if (res.status === 200 || res.status === 201) return { ok: true }
  // Nur Status und Fehlercode: Der Text der Antwort könnte die Empfängeradresse nennen.
  let code = ''
  try {
    const antwort = (await res.json()) as { code?: unknown }
    if (typeof antwort.code === 'string') code = antwort.code
  } catch {
    // leere oder ungültige Antwort
  }
  return { ok: false, meldung: bereinige(`HTTP ${res.status}${code ? ` ${code}` : ''}`, key) }
}
