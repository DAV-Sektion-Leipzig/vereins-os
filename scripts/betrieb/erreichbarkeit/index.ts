// Erreichbarkeitsprüfung für Produktiv: Einstieg für den Workflow „Erreichbarkeit“ (.github/workflows/erreichbarkeit.yml).
// Aufruf: node scripts/betrieb/erreichbarkeit/index.ts (Node 22, ohne npm ci). Einrichtung: README.md in diesem Ordner.
// Endet rot (Exit 1) im Lauf, der den Alarm auslöst, und wenn Issue oder E-Mail nicht geklappt haben.
import { appendFileSync } from 'node:fs'
import { setTimeout as schlafen } from 'node:timers/promises'
import { github, mailSenden, pruefen } from './anbindung.ts'
import { lauf, type Ausgang } from './lauf.ts'
import { leseEinstellungen, mailEingerichtet, ZIEL_NAME, type Verweise } from './logik.ts'

const env = process.env
const e = leseEinstellungen(env)

const repo = env.GITHUB_REPOSITORY ?? ''
const token = env.GITHUB_TOKEN ?? ''
if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) {
  console.error('::error::GITHUB_REPOSITORY oder GITHUB_TOKEN fehlt. Dieses Skript läuft nur im Workflow „Erreichbarkeit“.')
  process.exit(1)
}
const server = env.GITHUB_SERVER_URL ?? 'https://github.com'
const verweise: Verweise = {
  betriebskonzept: `${server}/${repo}/blob/main/docs/betriebskonzept.md`,
  lauf: `${server}/${repo}/actions/runs/${env.GITHUB_RUN_ID ?? ''}`,
}

const gh = github(fetch, { apiUrl: env.GITHUB_API_URL ?? 'https://api.github.com', repo, token }, e.zustaendig)

const ergebnis = await lauf(
  {
    pruefen: async () => {
      const befunde = await pruefen(fetch, e)
      console.log(`${new Date().toISOString()} ${befunde.map((b) => `${b.ziel}: ${b.ok ? 'ok' : 'FEHLER'} (${b.grund})`).join(' | ')}`)
      return befunde
    },
    jetzt: () => new Date(),
    warten: async (ms) => {
      await schlafen(ms)
    },
    ...gh,
    mailSenden: (mail) => mailSenden(fetch, e, mail),
  },
  {
    fristMs: e.fristMs,
    intervallMs: e.intervallMs,
    bestaetigungMs: 30_000,
    mailEingerichtet: mailEingerichtet(e),
    testalarm: e.testalarm,
    verweise,
  },
)

const UEBERSCHRIFT: Record<Ausgang, string> = {
  'in-ordnung': 'Vereins OS ist erreichbar',
  erholt: 'Vereins OS war kurz nicht erreichbar, kein Alarm',
  alarm: 'Alarm: Vereins OS nicht erreichbar',
  'dauert-an': 'Störung dauert an',
  entwarnung: 'Entwarnung: Vereins OS wieder erreichbar',
  testalarm: 'Test-Alarm',
}

const hinweise = [...e.hinweise, ...ergebnis.befunde.flatMap((b) => (b.hinweis ? [b.hinweis] : []))]
const zeilen = [
  `### ${UEBERSCHRIFT[ergebnis.ausgang]}`,
  '',
  ...ergebnis.befunde.map((b) => `- ${ZIEL_NAME[b.ziel]}: ${b.ok ? 'erreichbar' : '**nicht erreichbar**'} (${b.grund})`),
  ...(ergebnis.meldungen.length ? ['', ...ergebnis.meldungen.map((m) => `- ${m}`)] : []),
  ...(hinweise.length ? ['', '**Hinweise zur Einrichtung**', '', ...hinweise.map((h) => `- ⚠️ ${h}`)] : []),
  ...(ergebnis.fehler.length ? ['', '**Fehler**', '', ...ergebnis.fehler.map((f) => `- ${f}`)] : []),
  '',
]
console.log(zeilen.join('\n'))
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${zeilen.join('\n')}\n`)

// Nur eigene, feste Texte: nichts aus Antworten oder aus dem Issue gelangt in Workflow-Kommandos.
for (const h of hinweise) console.log(`::warning title=Erreichbarkeit::${h}`)
for (const f of ergebnis.fehler) console.log(`::error title=Erreichbarkeit::${f.replace(/[\r\n]+/g, ' ')}`)
if (ergebnis.ausgang === 'alarm') console.log('::error title=Erreichbarkeit::Vereins OS ist seit mehr als 30 Minuten nicht erreichbar.')

process.exit(ergebnis.ausgang === 'alarm' || ergebnis.fehler.length ? 1 : 0)
