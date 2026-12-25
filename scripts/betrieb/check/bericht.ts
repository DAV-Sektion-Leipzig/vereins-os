// Text des Issues „Betriebs-Check JJJJ-MM“: Zusammenfassung, Checkliste mit allen 16 Punkten aus Betriebskonzept
// Abschnitt 6.2, Notizen, Einzelheiten. Reine Funktionen ohne Dateizugriff.
import { ZUSTAND_TEXT, type Ergebnis } from './typen.ts'

export const LABEL = 'betrieb'
export const LABEL_VERSENDET = 'protokoll-versendet'
/** Issues legt der Workflow mit dem Standard-Token an; nur solche Issues werden aktualisiert und versendet. */
export const AUTOR = 'github-actions[bot]'

export const titel = (monat: string) => `Betriebs-Check ${monat}`
export const TITEL_MUSTER = /^Betriebs-Check (\d{4})-(0[1-9]|1[0-2])$/

/** Monat „JJJJ-MM“ und Datum „TT.MM.JJJJ“ in Leipzig, nicht in UTC. */
export function monatUndDatum(jetzt: Date): { monat: string; datum: string; iso: string } {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(jetzt)
  const [jahr, monat, tag] = iso.split('-')
  return { monat: `${jahr}-${monat}`, datum: `${tag}.${monat}.${jahr}`, iso }
}

export function vormonat(monat: string): string {
  const [jahr, m] = monat.split('-').map(Number)
  return m === 1 ? `${jahr - 1}-12` : `${jahr}-${String(m - 1).padStart(2, '0')}`
}

export type Punkt = { nr: number; titel: string; wo: string; zuTunWenn: string; automatisch?: boolean }

/** Die 16 Prüfungen aus docs/betriebskonzept.md Abschnitt 6.2 (Wortlaut von dort). */
export const PUNKTE: Punkt[] = [
  { nr: 1, automatisch: true, titel: 'Sicherheitslücken in Abhängigkeiten', wo: '`npm audit`; GitHub → Security → Dependabot', zuTunWenn: 'ein Befund vorliegt' },
  {
    nr: 2,
    automatisch: true,
    titel: 'Veraltete Abhängigkeiten (React, Vite, supabase-js, wrangler, Supabase CLI, Deno, Node, GitHub Actions)',
    wo: '`npm outdated`; Versionen in `.github/workflows/`',
    zuTunWenn: 'eine Hauptversion ohne Unterstützung ist oder ein Sicherheitsupdate fehlt',
  },
  {
    nr: 3,
    titel: 'Supabase PROD: anstehende Upgrades (Postgres, Plattform), Wartungsfenster',
    wo: 'Supabase-Dashboard → Settings → Infrastructure; E-Mails von Supabase',
    zuTunWenn: 'ein Upgrade ansteht oder angekündigt ist',
  },
  { nr: 4, titel: 'Supabase PROD: Sicherheits- und Leistungshinweise', wo: 'Supabase-Dashboard → Advisors', zuTunWenn: 'ein Hinweis der Stufe „Error“ oder „Warn“ vorliegt' },
  { nr: 5, titel: 'Sicherung: tägliche Sicherungen der letzten 7 Tage vorhanden', wo: 'Supabase-Dashboard → Database → Backups', zuTunWenn: 'eine fehlt' },
  {
    nr: 6,
    titel: 'Zeitgesteuerte Läufe ohne Fehler (Betriebskonzept Abschnitt 2.5)',
    wo: 'Supabase-Dashboard → Integrations → Cron; Postausgang im Schnittstellen-Connector',
    zuTunWenn: 'ein Lauf fehlgeschlagen oder ausgeblieben ist',
  },
  {
    nr: 7,
    titel: 'Auslastung: Datenbankgröße, Storage, Edge Functions, Kosten des Monats',
    wo: 'Supabase-Dashboard → Usage, Billing',
    zuTunWenn: 'über 70 % einer Grenze oder Kosten über Plan',
  },
  {
    nr: 8,
    titel: 'Wöchentliche Abzüge vollständig (4 bis 5 Stände), ältere als 8 Wochen gelöscht; Zeilenzahlen in `inhalt.csv` plausibel',
    wo: 'Cloudflare R2',
    zuTunWenn: 'einer fehlt',
  },
  {
    nr: 9,
    titel: 'Ablaufende Schlüssel und Zugänge (Brevo, Stripe, Tokens in GitHub, App-Passwort)',
    wo: 'Schnittstellen-Connector → Anbindungen; GitHub-Umgebungen',
    zuTunWenn: 'Ablauf in weniger als 60 Tagen',
  },
  {
    nr: 10,
    titel: 'Nutzer und Rechte: Zugänge ausgeschiedener Personen gesperrt; Anmeldungen des Notfall-Admins plausibel',
    wo: 'Administration → Personen, Protokoll',
    zuTunWenn: 'ein Zugang zu viel oder eine unerklärte Anmeldung',
  },
  {
    nr: 11,
    automatisch: true,
    titel: 'Workflows grün (Produktiv ausrollen, TEST aktualisieren, Prüfungen); offene Pull Requests',
    wo: 'GitHub → Actions, Pull requests',
    zuTunWenn: 'ein Lauf rot ist',
  },
  {
    nr: 12,
    automatisch: true,
    titel: 'Unterschied Testsystem zu Produktiv: was wartet auf Übergabe?',
    wo: 'GitHub: Vergleich `produktiv...main`',
    zuTunWenn: 'Sicherheitskorrekturen warten',
  },
  {
    nr: 13,
    titel: 'Mitteilungen der Anbieter (Preis, Bedingungen, Abkündigungen): Supabase, Cloudflare, GitHub, Brevo, Stripe, INWX',
    wo: 'Postfach der Konten',
    zuTunWenn: 'eine Änderung das Vereins OS betrifft',
  },
  { nr: 14, titel: 'E-Mail-Zustellung: Fehler und Abweisungen', wo: 'Brevo; Postausgang im Schnittstellen-Connector', zuTunWenn: 'Quote auffällig' },
  { nr: 15, titel: 'Offene Punkte aus dem letzten Betriebs-Check', wo: 'Protokoll des Vormonats', zuTunWenn: 'noch offen' },
  {
    nr: 16,
    titel: 'Überwachung selbst: Prüfung der Erreichbarkeit läuft, Test-Alarm kommt an (Betriebskonzept Abschnitt 8.1)',
    wo: 'Überwachungsdienst (GitHub → Actions, Workflow „Erreichbarkeit“)',
    zuTunWenn: 'kein Alarm ankommt',
  },
]

export const AUTOMATISCH = PUNKTE.filter((p) => p.automatisch).map((p) => p.nr)

const NOTIZEN_ANFANG = '<!-- notizen:anfang -->'
const NOTIZEN_ENDE = '<!-- notizen:ende -->'
const NOTIZEN_VORGABE = '_Platz für Notizen. Keine Personendaten, keine Einzelheiten zu offenen Sicherheitslücken: Das Repository ist öffentlich und das Protokoll geht per E-Mail an die Geschäftsstelle._'
const ZEILE_PUNKT = /^- \[([ xX])\] \*\*(\d+) (.+?)\*\*(.*)$/

/** Tabellenzellen: kein Zeilenumbruch, kein senkrechter Strich. */
const zelle = (text: string) => text.replace(/\s*\n\s*/g, ' ').replaceAll('|', '/')

/** Nummern der abgehakten Punkte eines vorhandenen Issue-Texts. */
export function abgehakt(text: string): Set<number> {
  const nummern = new Set<number>()
  for (const zeile of text.split(/\r?\n/)) {
    const m = ZEILE_PUNKT.exec(zeile)
    if (m && m[1] !== ' ') nummern.add(Number(m[2]))
  }
  return nummern
}

/** Notizen des Product Owners aus einem vorhandenen Issue-Text; null, wenn der Abschnitt fehlt. */
export function notizen(text: string): string | null {
  const a = text.indexOf(NOTIZEN_ANFANG)
  const e = text.indexOf(NOTIZEN_ENDE)
  if (a < 0 || e < a) return null
  return text.slice(a + NOTIZEN_ANFANG.length, e).replace(/\r\n/g, '\n').trim()
}

export type Vormonat = { monat: string; url: string | null; offen: number | null }

export type Bericht = {
  monat: string
  /** „TT.MM.JJJJ“ */
  datum: string
  laufUrl: string | null
  /** Ergebnisse der automatisch vorbereiteten Punkte, Schlüssel = Nummer */
  ergebnisse: Record<number, Ergebnis>
  vormonat: Vormonat
}

/**
 * Issue-Text. `vorhanden` ist der bisherige Text desselben Monats: Haken der Handpunkte und Notizen bleiben erhalten, alles
 * andere wird neu geschrieben. Ein automatischer Punkt ist genau dann abgehakt, wenn er „in Ordnung“ ist.
 */
export function baueIssueText(b: Bericht, vorhanden?: string | null): string {
  const haken = vorhanden ? abgehakt(vorhanden) : new Set<number>()
  const alteNotizen = vorhanden ? notizen(vorhanden) : null
  const auto = PUNKTE.filter((p) => p.automatisch)
  const zuTun = auto.filter((p) => b.ergebnisse[p.nr]?.zustand === 'zu-tun')
  const unbekannt = auto.filter((p) => (b.ergebnisse[p.nr]?.zustand ?? 'unbekannt') === 'unbekannt')

  const z: string[] = [
    `<!-- betriebs-check:${b.monat} · erzeugt vom Workflow „Betriebs-Check“. Bei einem erneuten Lauf bleiben Notizen und die Haken der von Hand geprüften Punkte erhalten; die automatischen Punkte und der übrige Text werden neu geschrieben. -->`,
    `Monatlicher Betriebs-Check nach Betriebskonzept Abschnitt 6.2 (\`docs/betriebskonzept.md\`). Stand: ${b.datum}${b.laufUrl ? ` · [Lauf des Workflows](${b.laufUrl})` : ''}`,
    '',
    '## Zusammenfassung',
    '',
  ]
  if (zuTun.length) z.push(`**Zu tun: ${zuTun.length} von ${auto.length} automatisch geprüften Punkten** (${zuTun.map((p) => p.nr).join(', ')}).`)
  else if (unbekannt.length) z.push('**Automatisch geprüfte Punkte: nichts zu tun gefunden, aber nicht alles ermittelt.**')
  else z.push(`**Automatisch geprüfte Punkte: alle ${auto.length} in Ordnung.**`)
  if (unbekannt.length) z.push(`Nicht ermittelt, bitte von Hand prüfen: Punkt ${unbekannt.map((p) => p.nr).join(', ')}.`)
  z.push('', '| # | Prüfung | Ergebnis | Befund | Frist |', '|---|---|---|---|---|')
  for (const p of auto) {
    const e: Ergebnis = b.ergebnisse[p.nr] ?? { zustand: 'unbekannt', befund: 'Nicht ermittelt. Von Hand prüfen.' }
    const ergebnis = e.zustand === 'zu-tun' ? `**${ZUSTAND_TEXT[e.zustand]}**` : ZUSTAND_TEXT[e.zustand]
    z.push(`| ${p.nr} | ${zelle(kurztitel(p))} | ${ergebnis} | ${zelle(e.befund)} | ${e.zustand === 'zu-tun' && e.frist ? zelle(e.frist) : '–'} |`)
  }
  z.push('', `Die übrigen ${PUNKTE.length - auto.length} Punkte prüfst du von Hand. Ergebnis je Punkt: „in Ordnung“ (abhaken) oder „zu tun“ (offen lassen, Notiz mit Frist).`)

  z.push('', '## Checkliste', '')
  for (const p of PUNKTE) {
    const e = b.ergebnisse[p.nr]
    // Automatische Punkte zeigen immer den neuen Stand; nur bei Handpunkten bleibt der Haken des Product Owners.
    const fertig = p.automatisch ? e?.zustand === 'ok' : haken.has(p.nr)
    let zusatz: string
    if (p.automatisch) {
      zusatz = ` – automatisch: ${ZUSTAND_TEXT[e?.zustand ?? 'unbekannt']}. Wo: ${p.wo}. Zu tun, wenn ${p.zuTunWenn}.`
    } else {
      zusatz = ` – Wo: ${p.wo}. Zu tun, wenn ${p.zuTunWenn}.`
      if (p.nr === 15) zusatz += ` ${textVormonat(b.vormonat)}`
    }
    z.push(`- [${fertig ? 'x' : ' '}] **${p.nr} ${p.titel}**${zusatz}`)
  }

  z.push('', '## Notizen', '', NOTIZEN_ANFANG, alteNotizen || NOTIZEN_VORGABE, NOTIZEN_ENDE)

  z.push(
    '',
    '## Abschluss',
    '',
    'Wenn du alle Punkte geprüft hast: Issue mit „Close as completed“ schließen. Dann geht das Protokoll (Zusammenfassung, Checkliste, Notizen, Link) per E-Mail an die Geschäftsstelle.',
    'Vor dem Schließen lesen: Das Protokoll enthält keine Personendaten und keine Einzelheiten zu einer noch offenen Sicherheitslücke. Kommentare werden nicht verschickt.',
    'Fristen nach Betriebskonzept Abschnitt 7.2: kritisch sofort, höchstens 2 Werktage · hoch 7 Tage · mittel, niedrig und Entwicklungswerkzeuge mit dem nächsten Betriebs-Check · Updates ohne Sicherheitsbezug gesammelt, einmal im Monat · neue Hauptversion als eigene Aufgabe.',
  )

  z.push('', '## Einzelheiten')
  for (const p of auto) {
    const e = b.ergebnisse[p.nr]
    if (!e?.einzelheiten?.length) continue
    z.push('', `### ${p.nr} ${kurztitel(p)}`, '', ...e.einzelheiten)
  }
  return `${z.join('\n')}\n`
}

/** Titel ohne Klammerzusatz und Nachsatz, für Tabelle und Überschrift. */
function kurztitel(p: Punkt): string {
  return p.titel.replace(/ \(.*$/, '').replace(/[:;].*$/, '')
}

function textVormonat(v: Vormonat): string {
  if (!v.url) return `Protokoll ${v.monat}: kein Issue gefunden.`
  if (v.offen === null) return `Protokoll ${v.monat}: ${v.url}`
  return `Protokoll ${v.monat}: ${v.url} (${v.offen === 0 ? 'alle Punkte abgehakt' : `${v.offen} nicht abgehakt`}).`
}

/** Zahl der nicht abgehakten Punkte eines Issue-Texts; null, wenn er keine Checkliste enthält. */
export function offenePunkte(text: string): number | null {
  let alle = 0
  let offen = 0
  for (const zeile of text.split(/\r?\n/)) {
    const m = ZEILE_PUNKT.exec(zeile)
    if (!m) continue
    alle++
    if (m[1] === ' ') offen++
  }
  return alle ? offen : null
}

export type ZeileCheckliste = { nr: number; titel: string; abgehakt: boolean }
export type ZeileZusammenfassung = { nr: number; pruefung: string; ergebnis: string; befund: string; frist: string }

/** Liest Checkliste, Zusammenfassung und Notizen aus einem Issue-Text zurück (für das Protokoll per E-Mail). */
export function leseIssueText(text: string): { checkliste: ZeileCheckliste[]; zusammenfassung: ZeileZusammenfassung[]; notizen: string } {
  const checkliste: ZeileCheckliste[] = []
  const zusammenfassung: ZeileZusammenfassung[] = []
  let abschnitt = ''
  for (const zeile of text.split(/\r?\n/)) {
    const kopf = /^## (.+)$/.exec(zeile)
    if (kopf) {
      abschnitt = kopf[1].trim()
      continue
    }
    const punkt = ZEILE_PUNKT.exec(zeile)
    if (punkt && abschnitt === 'Checkliste') checkliste.push({ nr: Number(punkt[2]), titel: punkt[3], abgehakt: punkt[1] !== ' ' })
    const reihe = /^\| (\d+) \| (.*) \| (.*) \| (.*) \| (.*) \|$/.exec(zeile)
    if (reihe && abschnitt === 'Zusammenfassung') {
      zusammenfassung.push({ nr: Number(reihe[1]), pruefung: reihe[2], ergebnis: reihe[3].replaceAll('*', ''), befund: reihe[4], frist: reihe[5] })
    }
  }
  const n = notizen(text)
  return { checkliste, zusammenfassung, notizen: n && n !== NOTIZEN_VORGABE ? n : '' }
}
