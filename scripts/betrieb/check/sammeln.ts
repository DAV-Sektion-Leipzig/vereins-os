// Monatlicher Betriebs-Check (Workflow betriebs-check.yml): sammelt die automatisch prüfbaren Punkte und schreibt
// den Text des Issues „Betriebs-Check JJJJ-MM“.
// Aufruf: tsx scripts/betrieb/check/sammeln.ts <Ausgabedatei>
//
// Liest nur: npm-Registry (audit, outdated), Git, GitHub-API (über `gh`, Token aus GH_TOKEN). Greift auf keine
// Supabase-Umgebung und nicht auf Cloudflare zu. Schlägt eine Abfrage fehl, wird der Punkt „nicht ermittelt“ und
// bleibt Handarbeit; der Lauf bricht deshalb nicht ab.
// Öffentliches Repository: Die Ausgabe von `npm audit` und die Dependabot-Warnungen werden nie ausgegeben, nur gezählt.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Versionen } from '../../versionen/lib.ts'
import { bewerteAudit, zaehleAudit, zaehleWarnungen, type Schweregrade } from './audit.ts'
import { AUTOR, LABEL, baueIssueText, monatUndDatum, offenePunkte, titel, vormonat, type Vormonat } from './bericht.ts'
import { bewerteUebergabe, bewerteWorkflows, wartendeModule, type Lauf, type PullRequests } from './github.ts'
import { auswerteOutdated, bewerteVeraltet, leseActions, leseSupabaseCli, leseWerte, nodeAblauf, type Werkzeuge } from './veraltet.ts'

const ausgabe = process.argv[2] ?? 'betriebs-check.md'
const repo = process.env.GITHUB_REPOSITORY ?? ''
const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com'
const WORKFLOWS = '.github/workflows'

function hinweis(text: string): void {
  console.log(`::notice::${text}`)
}

/** Führt einen Befehl aus und liefert die Standardausgabe, auch wenn er mit Fehlercode endet (npm audit, npm outdated). */
function ausgabeVon(befehl: string, args: string[], env?: NodeJS.ProcessEnv): string {
  try {
    return execFileSync(befehl, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, env: env ?? process.env })
  } catch (fehler) {
    const stdout = (fehler as { stdout?: unknown }).stdout
    if (typeof stdout === 'string' && stdout.trim()) return stdout
    throw fehler
  }
}

function versuche<T>(was: string, tun: () => T): T | null {
  try {
    return tun()
  } catch {
    hinweis(`${was}: nicht ermittelt.`)
    return null
  }
}

/** GitHub-API über `gh`; wirft bei Fehler (z. B. 403, 404). */
function gh<T>(pfad: string, token?: string): T {
  const env = token ? { ...process.env, GH_TOKEN: token } : process.env
  return JSON.parse(execFileSync('gh', ['api', pfad], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, env })) as T
}

// --- Punkt 1: Sicherheitslücken ---------------------------------------------------------------------------------
const audit = (args: string[]): Schweregrade | null => versuche(`npm audit ${args.join(' ')}`.trim(), () => zaehleAudit(JSON.parse(ausgabeVon('npm', ['audit', '--json', ...args]))))
const auditAusgeliefert = audit(['--omit=dev'])
const auditAlle = audit([])

// Dependabot-Warnungen: nur die Zahl je Schweregrad. Das Standard-Token darf sie in der Regel nicht lesen; mit dem
// optionalen Secret BETRIEB_WARNUNGEN_TOKEN (nur Leserecht „Dependabot alerts“) klappt es, sonst bleibt es Handarbeit.
const warnungen: Schweregrade | null = repo
  ? versuche('Dependabot-Warnungen (mit diesem Token nicht lesbar, bleibt Handarbeit)', () => {
      const liste = gh<{ security_advisory?: { severity?: string } }[]>(
        `repos/${repo}/dependabot/alerts?state=open&per_page=100`,
        process.env.WARNUNGEN_TOKEN || undefined,
      )
      return zaehleWarnungen(liste.map((w) => w.security_advisory?.severity ?? ''))
    })
  : null

// --- Punkt 2: veraltete Abhängigkeiten und Werkzeuge -------------------------------------------------------------
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
const veraltet = versuche('npm outdated', () => auswerteOutdated(JSON.parse(ausgabeVon('npm', ['outdated', '--json']) || '{}'), pkg))

const workflows: Record<string, string> = {}
for (const datei of readdirSync(WORKFLOWS).filter((d) => /\.ya?ml$/.test(d))) workflows[datei] = readFileSync(path.join(WORKFLOWS, datei), 'utf8')

const neuesteVersion = (projekt: string): string | null =>
  repo ? versuche(`Neueste Version von ${projekt}`, () => gh<{ tag_name: string }>(`repos/${projekt}/releases/latest`).tag_name) : null

const { iso: heute, monat, datum } = monatUndDatum(new Date())
const nodeZeitplan = await (async () => {
  try {
    const res = await fetch('https://raw.githubusercontent.com/nodejs/Release/main/schedule.json', { signal: AbortSignal.timeout(15_000) })
    return res.ok ? ((await res.json()) as unknown) : null
  } catch {
    hinweis('Zeitplan von Node.js: nicht ermittelt.')
    return null
  }
})()

const werkzeuge: Werkzeuge = {
  actions: leseActions(workflows).map((a) => ({ ...a, neueste: neuesteVersion(a.action.split('/').slice(0, 2).join('/')) })),
  supabaseCli: {
    workflows: leseSupabaseCli(workflows),
    installiert: versuche('Supabase CLI in node_modules', () => (JSON.parse(readFileSync('node_modules/supabase/package.json', 'utf8')) as { version: string }).version),
    neueste: neuesteVersion('supabase/cli'),
  },
  node: nodeAblauf(nodeZeitplan, leseWerte(workflows, 'node-version'), heute),
  deno: { workflows: leseWerte(workflows, 'deno-version'), neueste: neuesteVersion('denoland/deno') },
}

// --- Punkt 11: Workflows und Pull Requests ------------------------------------------------------------------------
type Runs = { total_count: number; workflow_runs: { conclusion: string | null; created_at: string; html_url: string }[] }

function letzterLauf(name: string, datei: string): Lauf {
  if (!(datei in workflows)) return { name, vorhanden: false, ergebnis: null, datum: null, url: null }
  const lauf = repo ? versuche(`Letzter Lauf „${name}“`, () => gh<Runs>(`repos/${repo}/actions/workflows/${datei}/runs?status=completed&per_page=1`).workflow_runs[0]) : null
  if (!lauf) return { name, vorhanden: true, ergebnis: null, datum: null, url: null }
  return { name, vorhanden: true, ergebnis: lauf.conclusion, datum: monatUndDatum(new Date(lauf.created_at)).datum, url: lauf.html_url }
}

const laeufe = [
  letzterLauf('Produktiv ausrollen', 'produktiv-ausrollen.yml'),
  letzterLauf('TEST aktualisieren', 'test-aktualisieren.yml'),
  letzterLauf('Erreichbarkeit', 'erreichbarkeit.yml'),
]
const seit = new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10)
const roteLaeufe = repo ? versuche('Fehlgeschlagene Läufe auf main', () => gh<Runs>(`repos/${repo}/actions/runs?branch=main&status=failure&created=%3E%3D${seit}&per_page=1`).total_count) : null
const prs: PullRequests | null = repo
  ? versuche('Offene Pull Requests', () => {
      const autoren = execFileSync('gh', ['api', '--paginate', `repos/${repo}/pulls?state=open&per_page=100`, '--jq', '.[].user.login'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .split('\n')
        .filter(Boolean)
      return { gesamt: autoren.length, dependabot: autoren.filter((a) => a === 'dependabot[bot]').length }
    })
  : null

// --- Punkt 12: Unterschied produktiv...main -----------------------------------------------------------------------
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
const commits = versuche('Unterschied produktiv...main', () => Number(git('rev-list', '--count', 'origin/produktiv..origin/main')))
const module = versuche('Modulversionen beider Stände', () => {
  const main = JSON.parse(git('show', 'origin/main:versionen.json')) as Versionen
  let produktiv: Versionen | null = null
  try {
    produktiv = JSON.parse(git('show', 'origin/produktiv:versionen.json')) as Versionen
  } catch {
    produktiv = null // versionen.json gab es bei der letzten Übergabe noch nicht
  }
  return wartendeModule(produktiv, main)
})

// --- Issue des Monats und des Vormonats ---------------------------------------------------------------------------
type Issue = { number: number; title: string; body: string | null; html_url: string; user: { login: string } | null; pull_request?: unknown }
const issues = repo
  ? (versuche('Vorhandene Issues mit Label „betrieb“', () => gh<Issue[]>(`repos/${repo}/issues?labels=${LABEL}&state=all&per_page=100`)) ?? [])
  : []
// Nur Issues, die der Workflow selbst angelegt hat: Einen Titel kann in einem öffentlichen Repository jede Person vergeben.
const eigenes = (t: string) => issues.find((i) => !i.pull_request && i.user?.login === AUTOR && i.title === t)
const vorhanden = eigenes(titel(monat))
const letztes = eigenes(titel(vormonat(monat)))
const vor: Vormonat = { monat: vormonat(monat), url: letztes?.html_url ?? null, offen: letztes?.body ? offenePunkte(letztes.body) : null }

const text = baueIssueText(
  {
    monat,
    datum,
    laufUrl: repo && process.env.GITHUB_RUN_ID ? `${server}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}` : null,
    ergebnisse: {
      1: bewerteAudit(auditAusgeliefert, auditAlle, warnungen),
      2: bewerteVeraltet(veraltet, werkzeuge),
      11: bewerteWorkflows(laeufe, prs, roteLaeufe),
      12: bewerteUebergabe(commits !== null && Number.isInteger(commits) ? commits : null, module, `${server}/${repo}/compare/produktiv...main`),
    },
    vormonat: vor,
  },
  vorhanden?.body,
)

writeFileSync(ausgabe, text)
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `titel=${titel(monat)}\nnummer=${vorhanden?.number ?? ''}\n`)
console.log(`${titel(monat)}: Text geschrieben nach ${ausgabe}${vorhanden ? ` (Issue #${vorhanden.number} wird aktualisiert)` : ''}.`)
