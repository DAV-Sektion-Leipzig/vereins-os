// Punkte 11 und 12: Zustand der Workflows, offene Pull Requests, Unterschied produktiv...main.
import type { Versionen } from '../../versionen/lib.ts'
import { mehrzahl, type Ergebnis } from './typen.ts'

export type Lauf = {
  name: string
  /** false = den Workflow gibt es (noch) nicht */
  vorhanden: boolean
  /** Ergebnis des letzten abgeschlossenen Laufs (success, failure …); null = noch kein Lauf oder nicht ermittelt */
  ergebnis: string | null
  datum: string | null
  url: string | null
}

export type PullRequests = { gesamt: number; dependabot: number }

const GRUEN = new Set(['success', 'skipped', 'neutral'])
const ERGEBNIS_TEXT: Record<string, string> = {
  success: 'erfolgreich',
  skipped: 'übersprungen',
  neutral: 'neutral',
  failure: '**fehlgeschlagen**',
  timed_out: '**Zeit überschritten**',
  cancelled: '**abgebrochen**',
  startup_failure: '**nicht gestartet**',
  action_required: '**wartet auf Eingriff**',
}

/**
 * @param laeufe letzter abgeschlossener Lauf je Workflow
 * @param prs offene Pull Requests, null = nicht ermittelt
 * @param roteLaeufeMain fehlgeschlagene Läufe auf main in den letzten 31 Tagen (nur zur Information), null = nicht ermittelt
 */
export function bewerteWorkflows(laeufe: Lauf[], prs: PullRequests | null, roteLaeufeMain: number | null): Ergebnis {
  const vorhanden = laeufe.filter((l) => l.vorhanden)
  const rot = vorhanden.filter((l) => l.ergebnis !== null && !GRUEN.has(l.ergebnis))
  const offen = vorhanden.filter((l) => l.ergebnis === null)

  const einzelheiten = ['| Workflow | Letzter abgeschlossener Lauf | Ergebnis |', '|---|---|---|']
  for (const l of laeufe) {
    if (!l.vorhanden) einzelheiten.push(`| ${l.name} | – | noch nicht eingerichtet |`)
    else if (l.ergebnis === null) einzelheiten.push(`| ${l.name} | – | kein Lauf gefunden |`)
    else einzelheiten.push(`| ${l.name} | ${l.url ? `[${l.datum ?? 'Lauf'}](${l.url})` : (l.datum ?? '–')} | ${ERGEBNIS_TEXT[l.ergebnis] ?? l.ergebnis} |`)
  }
  einzelheiten.push('')
  if (roteLaeufeMain !== null) {
    einzelheiten.push(`Fehlgeschlagene Läufe auf \`main\` in den letzten 31 Tagen (alle Workflows): ${roteLaeufeMain}. Ansehen: GitHub → Actions.`)
  }
  if (prs) einzelheiten.push(`Offene Pull Requests: ${prs.gesamt}, davon von Dependabot: ${prs.dependabot}.`)

  const teile: string[] = []
  if (rot.length) teile.push(`Letzter Lauf nicht grün: ${rot.map((l) => l.name).join(', ')}`)
  else if (vorhanden.length) teile.push('Letzte Läufe grün')
  if (offen.length) teile.push(`ohne Lauf: ${offen.map((l) => l.name).join(', ')}`)
  teile.push(prs ? `${mehrzahl(prs.gesamt, 'offener Pull Request', 'offene Pull Requests')}, davon ${prs.dependabot} von Dependabot` : 'offene Pull Requests nicht ermittelt')

  if (rot.length || (prs?.dependabot ?? 0) > 0) {
    return {
      zustand: 'zu-tun',
      befund: `${teile.join(' · ')}.`,
      frist: rot.length ? 'Ursache klären; Störung ohne Ausfall: 3 Werktage (Betriebskonzept Abschnitt 8.4)' : 'Pull Requests von Dependabot: gesammelt, einmal im Monat',
      einzelheiten,
    }
  }
  if (!prs || offen.length || !vorhanden.length) return { zustand: 'unbekannt', befund: `${teile.join(' · ')}. Von Hand prüfen (GitHub → Actions).`, einzelheiten }
  return { zustand: 'ok', befund: `${teile.join(' · ')}.`, einzelheiten }
}

export type WartendesModul = { code: string; name: string; von: string | null; nach: string }

/** Module, deren Version auf main von der auf produktiv abweicht (versionen.json beider Stände). */
export function wartendeModule(produktiv: Versionen | null, main: Versionen): WartendesModul[] {
  const liste: WartendesModul[] = []
  for (const [code, m] of Object.entries(main.module ?? {})) {
    const von = produktiv?.module?.[code]?.version ?? null
    if (von !== m.version) liste.push({ code, name: m.name, von, nach: m.version })
  }
  return liste
}

/** @param commits Commits auf main, die auf produktiv fehlen; null = nicht ermittelt */
export function bewerteUebergabe(commits: number | null, module: WartendesModul[] | null, vergleichUrl: string): Ergebnis {
  if (commits === null) {
    return { zustand: 'unbekannt', befund: `Unterschied \`produktiv...main\` nicht ermittelt. Von Hand prüfen: ${vergleichUrl}` }
  }
  if (commits === 0) return { zustand: 'ok', befund: 'Produktiv ist auf dem Stand von `main`; nichts wartet auf Übergabe.' }
  const einzelheiten = [`${mehrzahl(commits, 'Commit wartet', 'Commits warten')} auf Übergabe nach Produktiv: ${vergleichUrl}`, '']
  if (module?.length) {
    einzelheiten.push('| Modul | Produktiv | Testsystem (`main`) |', '|---|---|---|')
    for (const m of module) einzelheiten.push(`| ${m.name} (${m.code}) | ${m.von ?? '–'} | ${m.nach} |`)
  } else if (module) {
    einzelheiten.push('Keine Modulversion geändert (z. B. nur Dokumente, Werkzeuge oder Abhängigkeiten).')
  }
  const moduleText = module === null ? 'Module nicht ermittelt' : module.length ? `geänderte Module: ${module.map((m) => m.code).join(', ')}` : 'keine Modulversion geändert'
  return {
    zustand: 'zu-tun',
    befund: `${mehrzahl(commits, 'Commit wartet', 'Commits warten')} auf Übergabe nach Produktiv (${moduleText}). Prüfen, ob Sicherheitskorrekturen dabei sind.`,
    frist: 'Sicherheitskorrekturen nach Schwere (Abschnitt 7.2: 2 Werktage bzw. 7 Tage), sonst gesammelt, einmal im Monat',
    einzelheiten,
  }
}
