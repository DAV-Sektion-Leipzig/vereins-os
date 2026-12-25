// Protokoll des Betriebs-Checks per E-Mail verschicken (Workflow betriebs-check-protokoll.yml), ausgelöst durch das
// Schließen des Issues „Betriebs-Check JJJJ-MM“.
// Aufruf ohne `npm ci`: node --experimental-strip-types scripts/betrieb/check/versenden.ts
// (In diesem Lauf liegen der Brevo-Key und der Empfänger; deshalb wird hier kein fremdes Paket installiert oder ausgeführt.)
//
// Liest das Ereignis aus der Datei GITHUB_EVENT_PATH, nie aus der Befehlszeile. Der Text der E-Mail entsteht aus dem
// Issue-Text, den nur der Workflow und Personen mit Schreibrecht ändern können; Kommentare werden nicht gelesen.
import { appendFileSync, readFileSync } from 'node:fs'
import { monatUndDatum } from './bericht.ts'
import { ablehnungsgrund, baueMail, hatSchreibrecht, leseEmpfaenger, sendeBrevo, type IssueEreignis } from './protokoll.ts'

const ereignis = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8')) as IssueEreignis
const repo = process.env.GITHUB_REPOSITORY ?? ''
const api = process.env.GITHUB_API_URL ?? 'https://api.github.com'
const token = process.env.GH_TOKEN ?? ''
const key = process.env.BREVO_API_KEY ?? ''

function ende(text: string, fehler = false): never {
  console.log(`::${fehler ? 'error' : 'notice'}::${text}`)
  process.exit(fehler ? 1 : 0)
}

const grund = ablehnungsgrund(ereignis)
if (grund) ende(`Kein Versand: ${grund}`)

async function github(pfad: string): Promise<unknown> {
  const res = await fetch(`${api}/${pfad}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// Schließen darf auch, wer nur Triage-Recht hat. Verschickt wird nur, wenn die Person Schreibrecht hat.
const person = encodeURIComponent(ereignis.sender!.login!)
let recht: unknown
try {
  recht = await github(`repos/${repo}/collaborators/${person}/permission`)
} catch {
  ende('Kein Versand: Das Recht der schließenden Person ließ sich nicht prüfen.', true)
}
if (!hatSchreibrecht(recht)) ende('Kein Versand: Die schließende Person hat kein Schreibrecht im Repository.')

if (!key || !process.env.EMPFAENGER || !process.env.ABSENDER) {
  ende('Kein Versand: Die Secrets BETRIEB_BREVO_API_KEY, BETRIEB_PROTOKOLL_EMPFAENGER und BETRIEB_ALARM_ABSENDER sind nicht alle gesetzt. Das Protokoll steht im Issue.')
}
const { adressen, ungueltig } = leseEmpfaenger(process.env.EMPFAENGER!)
if (!adressen.length || ungueltig) ende('BETRIEB_PROTOKOLL_EMPFAENGER enthält keine oder eine ungültige E-Mail-Adresse.', true)
const absender = leseEmpfaenger(process.env.ABSENDER!)
if (absender.adressen.length !== 1 || absender.ungueltig) ende('BETRIEB_ALARM_ABSENDER muss genau eine E-Mail-Adresse sein, ohne Namen und spitze Klammern.', true)

// Aktuellen Stand des Issues holen (das Ereignis kann älter sein als der letzte Haken).
let issue: { title: string; body: string | null; html_url: string }
try {
  issue = (await github(`repos/${repo}/issues/${ereignis.issue!.number}`)) as typeof issue
} catch {
  ende('Das Issue ließ sich nicht lesen.', true)
}

const mail = baueMail({ title: issue.title, body: issue.body ?? '', html_url: issue.html_url }, monatUndDatum(new Date()).datum)
const versand = await sendeBrevo(fetch, key, absender.adressen[0], adressen, mail)
if (!versand.ok) ende(`Versand über Brevo fehlgeschlagen: ${versand.meldung}`, true)

if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'versendet=true\n')
console.log(`::notice::Protokoll „${mail.betreff}“ verschickt (${adressen.length} Empfänger).`)
