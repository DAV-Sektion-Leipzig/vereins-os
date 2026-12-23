// Modulversionen (versionen.json) und Gesamtversion des Vereins OS (Jahr.Monat.Lauf).
// Reine Funktionen ohne Dateizugriff, damit sie sich testen lassen.

export type Aenderung = { version: string; datum: string; text: string }
export type ModulEintrag = { name: string; version: string; aenderungen: Aenderung[] }
export type Versionen = { module: Record<string, ModulEintrag> }

// Umgesetzte und geplante Module (ModuleCode in src/lib/rights.ts). Neue Ordner unter src/features/ mit
// zweistelligem Kürzel zählen auch ohne Eintrag hier als Modul, damit ein neues Modul nicht durchrutscht.
const MODULE = ['ad', 'sc', 'ea', 'gr', 'ez', 'tk', 'fi', 'ds', 'ma', 'oa', 'pm', 'gs', 'am'] as const

// Anmeldung, Passwort und Startseite gehören fachlich zur Administration (US-AD-02, US-AD-05).
const ORDNER_ZU_MODUL: Record<string, string> = { auth: 'AD', start: 'AD' }

/**
 * Welche Module eine geänderte Datei betrifft. Tests, gemeinsame Bausteine (src/components, src/lib,
 * src/features/shared) und Dokumente zählen nicht: Sie erhöhen keine Modulversion.
 */
export function moduleOfPath(pfad: string): string[] {
  const feature = /^src\/features\/([^/]+)\//.exec(pfad)
  if (feature) {
    const ordner = feature[1]
    if (ORDNER_ZU_MODUL[ordner]) return [ORDNER_ZU_MODUL[ordner]]
    if ((MODULE as readonly string[]).includes(ordner) || /^[a-z]{2}$/.test(ordner)) return [ordner.toUpperCase()]
    return []
  }
  const funktion = /^supabase\/functions\/([a-z]+)-[^/]+\//.exec(pfad)
  if (funktion && (MODULE as readonly string[]).includes(funktion[1])) return [funktion[1].toUpperCase()]
  // Migrationen: 20261101000100_gr_ez_fi_available.sql betrifft GR, EZ und FI
  const migration = /^supabase\/migrations\/\d+_(.+)\.sql$/.exec(pfad)
  if (migration) {
    const treffer: string[] = []
    for (const teil of migration[1].split('_')) {
      if (!(MODULE as readonly string[]).includes(teil)) break
      treffer.push(teil.toUpperCase())
    }
    return treffer
  }
  return []
}

export function parseSemver(version: string): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

export function compareSemver(a: string, b: string): number {
  const x = parseSemver(a)
  const y = parseSemver(b)
  if (!x || !y) throw new Error(`Keine gültige Version: ${!x ? a : b}`)
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

/** Aufbau von versionen.json prüfen: Version gültig, Änderungen absteigend, oberste Zeile = aktuelle Version. */
export function pruefeAufbau(v: Versionen): string[] {
  const fehler: string[] = []
  for (const [code, m] of Object.entries(v.module ?? {})) {
    if (!parseSemver(m.version)) {
      fehler.push(`${code}: „${m.version}“ ist keine Version der Form Haupt.Unter.Korrektur.`)
      continue
    }
    if (!m.aenderungen?.length || m.aenderungen[0].version !== m.version) {
      fehler.push(`${code}: Die erste Zeile in „aenderungen“ muss Version ${m.version} beschreiben.`)
    }
    for (const a of m.aenderungen ?? []) {
      if (!parseSemver(a.version) || !/^\d{4}-\d{2}-\d{2}$/.test(a.datum) || !a.text?.trim()) {
        fehler.push(`${code}: Änderung ${a.version} braucht Version, Datum (JJJJ-MM-TT) und Text.`)
      }
    }
  }
  return fehler
}

/**
 * Prüft einen Pull Request: Jedes geänderte Modul braucht eine höhere Version als auf dem Zielbranch.
 * `basis` ist null, wenn versionen.json dort noch nicht existiert.
 */
export function pruefeAenderung(basis: Versionen | null, kopf: Versionen, geaendert: string[]): string[] {
  const fehler = pruefeAufbau(kopf)
  if (!basis) return fehler
  const betroffen = new Set(geaendert.flatMap(moduleOfPath))
  for (const code of [...betroffen].sort()) {
    const alt = basis.module[code]?.version
    const neu = kopf.module[code]?.version
    if (!neu) {
      fehler.push(`${code}: Modul fehlt in versionen.json.`)
    } else if (alt && parseSemver(neu) && compareSemver(neu, alt) <= 0) {
      const dateien = geaendert.filter((p) => moduleOfPath(p).includes(code))
      fehler.push(
        `${code} (${kopf.module[code].name}) wurde geändert, die Version ist aber noch ${alt}. ` +
          `Bitte in versionen.json erhöhen und eine Zeile in „aenderungen“ ergänzen. Dateien: ${dateien.join(', ')}`,
      )
    }
  }
  for (const [code, m] of Object.entries(kopf.module)) {
    const alt = basis.module[code]?.version
    if (alt && parseSemver(m.version) && compareSemver(m.version, alt) < 0) {
      fehler.push(`${code}: Version ${m.version} ist kleiner als ${alt}.`)
    }
  }
  return fehler
}

/** Nächste Gesamtversion Jahr.Monat.Lauf aus den vorhandenen Tags `vereins-os-<Version>`. */
export function naechsteGesamtversion(tags: string[], jahr: number, monat: number): string {
  const praefix = `vereins-os-${jahr}.${monat}.`
  const laeufe = tags
    .filter((t) => t.startsWith(praefix))
    .map((t) => Number(t.slice(praefix.length)))
    .filter((n) => Number.isInteger(n) && n > 0)
  return `${jahr}.${monat}.${Math.max(0, ...laeufe) + 1}`
}

/** Text des Releases: welche Module sich seit der letzten Übergabe geändert haben. */
export function releaseText(vorher: Versionen | null, jetzt: Versionen): string {
  const zeilen: string[] = []
  for (const [code, m] of Object.entries(jetzt.module)) {
    const alt = vorher?.module[code]?.version
    if (alt === m.version) continue
    zeilen.push(`### ${m.name} (${code}) ${alt ? `${alt} → ` : ''}${m.version}`)
    for (const a of m.aenderungen) {
      if (alt && compareSemver(a.version, alt) <= 0) break
      zeilen.push(`- ${a.version}: ${a.text}`)
    }
    zeilen.push('')
  }
  const tabelle = Object.entries(jetzt.module).map(([code, m]) => `| ${m.name} | ${code} | ${m.version} |`)
  return [
    zeilen.length ? '## Geänderte Module\n' : '## Keine Modulversion geändert\n',
    ...zeilen,
    '## Alle Module',
    '',
    '| Modul | Kürzel | Version |',
    '|---|---|---|',
    ...tabelle,
  ].join('\n')
}
