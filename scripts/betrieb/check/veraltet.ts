// Punkt 2: veraltete Abhängigkeiten und Werkzeuge. Wertet `npm outdated --json` und die Versionen in den Workflows aus.
import { hauptversion, mehrzahl, versionsteile, type Ergebnis } from './typen.ts'

export type Sprung = 'haupt' | 'unter' | 'korrektur' | 'unbekannt'
export type Veraltet = { paket: string; aktuell: string; neueste: string; sprung: Sprung; ausgeliefert: boolean }

type PackageJson = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }

export function sprung(aktuell: string, neueste: string): Sprung {
  const a = versionsteile(aktuell)
  const n = versionsteile(neueste)
  if (!a || !n) return 'unbekannt'
  if (n[0] !== a[0]) return 'haupt'
  if (n[1] !== a[1]) return 'unter'
  return 'korrektur'
}

/** Liste aus `npm outdated --json`; ausgeliefert = steht in `dependencies` der package.json. Hauptversionen zuerst. */
export function auswerteOutdated(json: unknown, pkg: PackageJson): Veraltet[] {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return []
  const liste: Veraltet[] = []
  for (const [paket, roh] of Object.entries(json as Record<string, unknown>)) {
    // Ist ein Paket mehrfach eingebunden, liefert npm eine Liste; der erste Eintrag ist der des Projekts.
    const eintrag = (Array.isArray(roh) ? roh[0] : roh) as { current?: unknown; latest?: unknown } | undefined
    if (typeof eintrag?.current !== 'string' || typeof eintrag.latest !== 'string') continue
    if (eintrag.current === eintrag.latest) continue
    liste.push({
      paket,
      aktuell: eintrag.current,
      neueste: eintrag.latest,
      sprung: sprung(eintrag.current, eintrag.latest),
      ausgeliefert: Boolean(pkg.dependencies?.[paket]),
    })
  }
  const rang: Record<Sprung, number> = { haupt: 0, unbekannt: 1, unter: 2, korrektur: 3 }
  return liste.sort((a, b) => rang[a.sprung] - rang[b.sprung] || a.paket.localeCompare(b.paket))
}

export type ActionVerweis = { action: string; ref: string; dateien: string[]; festAufCommit: boolean }

/** Eingebundene Actions (`uses: owner/repo@ref`) je Workflow-Datei; lokale Actions (./…) und Docker zählen nicht. */
export function leseActions(workflows: Record<string, string>): ActionVerweis[] {
  const gefunden = new Map<string, ActionVerweis>()
  for (const [datei, text] of Object.entries(workflows)) {
    for (const m of text.matchAll(/^\s*(?:-\s*)?uses:\s*["']?([\w.-]+\/[\w./-]+)@([\w./-]+)["']?/gm)) {
      const schluessel = `${m[1]}@${m[2]}`
      const eintrag = gefunden.get(schluessel) ?? { action: m[1], ref: m[2], dateien: [], festAufCommit: /^[0-9a-f]{40}$/.test(m[2]) }
      if (!eintrag.dateien.includes(datei)) eintrag.dateien.push(datei)
      gefunden.set(schluessel, eintrag)
    }
  }
  return [...gefunden.values()].sort((a, b) => a.action.localeCompare(b.action) || a.ref.localeCompare(b.ref))
}

/** Werte eines Schlüssels wie `node-version: 22` aus allen Workflows, ohne Doppelte. */
export function leseWerte(workflows: Record<string, string>, schluessel: string): string[] {
  const werte = new Set<string>()
  const muster = new RegExp(`^\\s*${schluessel}:\\s*["']?([\\w.^~-]+)["']?\\s*(?:#.*)?$`, 'gm')
  for (const text of Object.values(workflows)) for (const m of text.matchAll(muster)) werte.add(m[1])
  return [...werte].sort()
}

/** Supabase CLI: `version:` im Schritt nach `supabase/setup-cli`. */
export function leseSupabaseCli(workflows: Record<string, string>): string[] {
  const werte = new Set<string>()
  for (const text of Object.values(workflows)) {
    for (const m of text.matchAll(/uses:\s*supabase\/setup-cli@[^\n]*\n(?:\s+with:\s*\n)?\s+version:\s*["']?([\w.-]+)/g)) werte.add(m[1])
  }
  return [...werte].sort()
}

export type NodeAblauf = { hauptversion: number; ende: string | null; tageBisEnde: number | null }

/** Ende der Unterstützung je Node-Hauptversion aus dem Zeitplan von Node.js (schedule.json: { "v22": { "end": "2027-04-30" } }). */
export function nodeAblauf(zeitplan: unknown, versionen: string[], heute: string): NodeAblauf[] {
  const plan = (zeitplan && typeof zeitplan === 'object' ? zeitplan : {}) as Record<string, { end?: unknown }>
  const haupt = [...new Set(versionen.map(hauptversion).filter((n): n is number => n !== null))].sort((a, b) => a - b)
  return haupt.map((h) => {
    const ende = plan[`v${h}`]?.end
    if (typeof ende !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ende)) return { hauptversion: h, ende: null, tageBisEnde: null }
    return { hauptversion: h, ende, tageBisEnde: Math.round((Date.parse(ende) - Date.parse(heute)) / 86_400_000) }
  })
}

export type Werkzeuge = {
  /** Eingebundene Actions mit der neuesten veröffentlichten Version (null = nicht ermittelt). */
  actions: (ActionVerweis & { neueste: string | null })[]
  supabaseCli: { workflows: string[]; installiert: string | null; neueste: string | null }
  node: NodeAblauf[]
  deno: { workflows: string[]; neueste: string | null }
}

/** Node gilt als „zu tun“, wenn die Unterstützung in weniger als so vielen Tagen endet. */
export const NODE_VORLAUF_TAGE = 90

const datumDe = (iso: string) => iso.split('-').reverse().join('.')

function zeilenWerkzeuge(w: Werkzeuge): { zeilen: string[]; hinweise: string[] } {
  const hinweise: string[] = []
  const zeilen: string[] = ['| Werkzeug | Im Einsatz | Neueste | Hinweis |', '|---|---|---|---|']

  const cli = w.supabaseCli
  const cliHinweise: string[] = []
  const cliNeu = cli.neueste ? hauptversion(cli.neueste) : null
  if (cli.workflows.length > 1) cliHinweise.push('Workflows nutzen verschiedene Versionen')
  if (cli.installiert && cli.workflows.some((v) => v !== cli.installiert)) cliHinweise.push(`package-lock.json hat ${cli.installiert}: angleichen`)
  if (cliNeu !== null && cli.workflows.some((v) => (hauptversion(v) ?? cliNeu) < cliNeu)) cliHinweise.push('**neue Hauptversion**')
  if (cliHinweise.length) hinweise.push(`Supabase CLI: ${cliHinweise.join(', ').replaceAll('**', '')}`)
  zeilen.push(`| Supabase CLI (Workflows) | ${cli.workflows.join(', ') || '–'} | ${cli.neueste ?? 'nicht ermittelt'} | ${cliHinweise.join('; ') || '–'} |`)

  for (const n of w.node) {
    let hinweis = n.ende ? `Unterstützung bis ${datumDe(n.ende)}` : 'Ende der Unterstützung nicht ermittelt'
    if (n.tageBisEnde !== null && n.tageBisEnde < NODE_VORLAUF_TAGE) {
      hinweis = n.tageBisEnde < 0 ? `**ohne Unterstützung seit ${datumDe(n.ende!)}**` : `**Unterstützung endet am ${datumDe(n.ende!)}**`
      hinweise.push(`Node ${n.hauptversion}: ${hinweis.replaceAll('**', '')}`)
    }
    zeilen.push(`| Node (Workflows) | ${n.hauptversion} | – | ${hinweis} |`)
  }

  const denoNeu = w.deno.neueste ? hauptversion(w.deno.neueste) : null
  const denoAlt = denoNeu !== null && w.deno.workflows.some((v) => (hauptversion(v) ?? denoNeu) < denoNeu)
  if (denoAlt) hinweise.push('Deno: neue Hauptversion')
  zeilen.push(
    `| Deno (Workflows, Edge Functions) | ${w.deno.workflows.join(', ') || '–'} | ${w.deno.neueste ?? 'nicht ermittelt'} | ${denoAlt ? '**neue Hauptversion**' : '–'} |`,
  )
  return { zeilen, hinweise }
}

function zeilenActions(w: Werkzeuge): { zeilen: string[]; veraltet: number; unbekannt: number } {
  let veraltet = 0
  let unbekannt = 0
  const zeilen = ['| Action | Eingebunden | Neueste | Hinweis |', '|---|---|---|---|']
  for (const a of w.actions) {
    const alt = hauptversion(a.ref)
    const neu = a.neueste ? hauptversion(a.neueste) : null
    let hinweis = '–'
    if (a.festAufCommit) hinweis = 'auf Commit festgelegt, Stand von Hand prüfen'
    else if (neu === null || alt === null) {
      unbekannt++
      hinweis = 'nicht ermittelt'
    } else if (alt < neu) {
      veraltet++
      hinweis = '**neue Hauptversion**'
    }
    zeilen.push(`| \`${a.action}\` | ${a.festAufCommit ? a.ref.slice(0, 7) : a.ref} | ${a.neueste ?? '–'} | ${hinweis} |`)
  }
  return { zeilen, veraltet, unbekannt }
}

/** @param npm null = `npm outdated` ließ sich nicht auswerten */
export function bewerteVeraltet(npm: Veraltet[] | null, w: Werkzeuge): Ergebnis {
  const werkzeuge = zeilenWerkzeuge(w)
  const actions = zeilenActions(w)
  const einzelheiten: string[] = []

  const haupt = npm?.filter((v) => v.sprung === 'haupt') ?? []
  if (npm?.length) {
    einzelheiten.push('**npm-Pakete** (Hauptversionen zuerst)', '', '| Paket | Im Einsatz | Neueste | Sprung | Wo |', '|---|---|---|---|---|')
    const name: Record<Sprung, string> = { haupt: '**Hauptversion**', unter: 'Unterversion', korrektur: 'Korrektur', unbekannt: 'unklar' }
    for (const v of npm) {
      einzelheiten.push(`| \`${v.paket}\` | ${v.aktuell} | ${v.neueste} | ${name[v.sprung]} | ${v.ausgeliefert ? 'ausgelieferter Code' : 'Entwicklungswerkzeug'} |`)
    }
    einzelheiten.push('')
  }
  einzelheiten.push('**Werkzeuge**', '', ...werkzeuge.zeilen, '', '**GitHub Actions**', '', ...actions.zeilen)

  const teile: string[] = []
  if (npm === null) teile.push('`npm outdated` ließ sich nicht auswerten')
  else if (npm.length) teile.push(`${mehrzahl(npm.length, 'npm-Paket', 'npm-Pakete')} veraltet, davon ${mehrzahl(haupt.length, 'Hauptversion', 'Hauptversionen')}`)
  else teile.push('npm-Pakete aktuell')
  if (actions.veraltet) teile.push(`${mehrzahl(actions.veraltet, 'Action', 'Actions')} mit neuer Hauptversion`)
  teile.push(...werkzeuge.hinweise)

  const zuTun = Boolean(npm?.length) || actions.veraltet > 0 || werkzeuge.hinweise.length > 0
  if (zuTun) {
    const hauptAufgabe = haupt.length > 0 || actions.veraltet > 0 || werkzeuge.hinweise.length > 0
    return {
      zustand: 'zu-tun',
      befund: `${teile.join(' · ')}.`,
      frist: [
        'Unter- und Korrekturversionen: gesammelt, einmal im Monat (Pull Requests von Dependabot)',
        hauptAufgabe ? 'neue Hauptversion: eigene Aufgabe, erst Testsystem, Abnahme durch den Product Owner' : '',
      ]
        .filter(Boolean)
        .join('; '),
      einzelheiten,
    }
  }
  if (npm === null || actions.unbekannt > 0) return { zustand: 'unbekannt', befund: `${teile.join(' · ')}. Von Hand prüfen.`, einzelheiten }
  return { zustand: 'ok', befund: 'npm-Pakete, Werkzeuge und Actions ohne offenen Versionssprung.', einzelheiten }
}
