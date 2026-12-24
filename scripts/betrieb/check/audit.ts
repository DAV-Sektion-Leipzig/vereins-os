// Punkt 1: Sicherheitslücken in Abhängigkeiten. Wertet `npm audit --json` aus.
// Das Repository ist öffentlich: Es werden nur Zahlen je Schweregrad ausgegeben, nie Paket, Kennung oder Beschreibung.
import { mehrzahl, type Ergebnis } from './typen.ts'

export type Schweregrade = { kritisch: number; hoch: number; mittel: number; niedrig: number }

const zahl = (wert: unknown): number => (typeof wert === 'number' && Number.isFinite(wert) && wert > 0 ? wert : 0)

/** Zahlen aus `npm audit --json` (metadata.vulnerabilities); null, wenn die Ausgabe nicht passt. */
export function zaehleAudit(json: unknown): Schweregrade | null {
  const v = (json as { metadata?: { vulnerabilities?: Record<string, unknown> } } | null)?.metadata?.vulnerabilities
  if (!v || typeof v !== 'object') return null
  return { kritisch: zahl(v.critical), hoch: zahl(v.high), mittel: zahl(v.moderate), niedrig: zahl(v.low) + zahl(v.info) }
}

/** Zahlen der offenen Dependabot-Warnungen aus deren Schweregraden (critical, high, medium, low). */
export function zaehleWarnungen(schweregrade: string[]): Schweregrade {
  const z: Schweregrade = { kritisch: 0, hoch: 0, mittel: 0, niedrig: 0 }
  for (const s of schweregrade) {
    if (s === 'critical') z.kritisch++
    else if (s === 'high') z.hoch++
    else if (s === 'medium' || s === 'moderate') z.mittel++
    else z.niedrig++
  }
  return z
}

export const summe = (z: Schweregrade): number => z.kritisch + z.hoch + z.mittel + z.niedrig

/** Nur in Entwicklungswerkzeugen: alle Befunde abzüglich derer im ausgelieferten Code. */
export function nurWerkzeuge(alle: Schweregrade, ausgeliefert: Schweregrade): Schweregrade {
  const rest = (a: number, b: number) => Math.max(0, a - b)
  return {
    kritisch: rest(alle.kritisch, ausgeliefert.kritisch),
    hoch: rest(alle.hoch, ausgeliefert.hoch),
    mittel: rest(alle.mittel, ausgeliefert.mittel),
    niedrig: rest(alle.niedrig, ausgeliefert.niedrig),
  }
}

export function zahlenText(z: Schweregrade): string {
  const teile = [
    z.kritisch ? `${z.kritisch} kritisch` : '',
    z.hoch ? `${z.hoch} hoch` : '',
    z.mittel ? `${z.mittel} mittel` : '',
    z.niedrig ? `${z.niedrig} niedrig` : '',
  ].filter(Boolean)
  return teile.length ? teile.join(', ') : 'keine'
}

const FRIST_KRITISCH =
  'Schweregrad kritisch: sofort einordnen. Erlaubt die Lücke Zugriff auf Daten oder wird sie ausgenutzt: höchstens 2 Werktage, bis dahin Betriebskonzept Abschnitt 9, N5 prüfen; sonst 7 Tage'
const FRIST_HOCH = '7 Tage bis Produktiv (Lücke im ausgelieferten Code)'
const FRIST_REST = 'mit diesem Betriebs-Check'

/**
 * @param ausgeliefert `npm audit --omit=dev`, null = nicht ermittelt
 * @param alle `npm audit` mit Entwicklungswerkzeugen, null = nicht ermittelt
 * @param warnungen offene Dependabot-Warnungen, null = mit dem Token nicht lesbar
 */
export function bewerteAudit(ausgeliefert: Schweregrade | null, alle: Schweregrade | null, warnungen: Schweregrade | null): Ergebnis {
  const handarbeit = 'Dependabot-Warnungen von Hand ansehen (GitHub → Security → Dependabot)'
  if (!ausgeliefert || !alle) {
    return {
      zustand: 'unbekannt',
      befund: `\`npm audit\` ließ sich nicht auswerten. Von Hand ausführen; ${warnungen ? `Dependabot-Warnungen offen: ${zahlenText(warnungen)}` : handarbeit}.`,
    }
  }
  const werkzeuge = nurWerkzeuge(alle, ausgeliefert)
  const teile = [`Ausgelieferter Code: ${zahlenText(ausgeliefert)}`, `Entwicklungswerkzeuge: ${zahlenText(werkzeuge)}`]
  teile.push(warnungen ? `Dependabot-Warnungen offen: ${zahlenText(warnungen)}` : handarbeit)

  const offen = summe(alle) + (warnungen ? summe(warnungen) : 0)
  if (offen === 0) {
    return {
      zustand: warnungen ? 'ok' : 'unbekannt',
      befund: warnungen ? 'Keine bekannten Sicherheitslücken (npm audit und Dependabot).' : `\`npm audit\`: keine bekannten Sicherheitslücken. ${handarbeit}.`,
    }
  }
  // Dependabot unterscheidet hier nicht zwischen ausgeliefertem Code und Werkzeugen: vorsichtig wie ausgeliefert behandeln.
  const kritisch = ausgeliefert.kritisch + (warnungen?.kritisch ?? 0)
  const hoch = ausgeliefert.hoch + (warnungen?.hoch ?? 0)
  return {
    zustand: 'zu-tun',
    befund: `Sicherheitsupdate offen. ${teile.join(' · ')}.`,
    frist: kritisch ? FRIST_KRITISCH : hoch ? FRIST_HOCH : FRIST_REST,
    einzelheiten: [
      'Einzelheiten stehen bewusst nicht hier (öffentliches Repository). Ansehen:',
      '',
      '- lokal `npm audit` bzw. `npm audit --omit=dev` (nur ausgelieferter Code)',
      '- GitHub → Security → Dependabot',
      '',
      `Gezählt: ${mehrzahl(summe(alle), 'Befund', 'Befunde')} laut \`npm audit\`${warnungen ? `, ${mehrzahl(summe(warnungen), 'offene Dependabot-Warnung', 'offene Dependabot-Warnungen')}` : ''}.`,
    ],
  }
}
