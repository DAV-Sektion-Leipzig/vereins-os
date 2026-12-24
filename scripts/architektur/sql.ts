// Findet in Migrationen UPDATE und DELETE ohne WHERE und „heute“ in UTC (docs/architektur.md, Datenbank).
// Grenzen: SQL, das erst zur Laufzeit als Text zusammengesetzt wird (execute '…'), sieht die Prüfung nicht.

export type SqlFund = { datei: string; zeile: number; funktion: string | null; befehl: 'update' | 'delete'; tabelle: string }

const leer = (text: string) => text.replace(/[^\n]/g, ' ')

/** Kommentare und Zeichenketten durch Leerzeichen ersetzen; Funktionsrümpfe ($$ … $$) bleiben stehen, Zeilen auch. */
export function ohneTexte(sql: string): string {
  return sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|\be'(?:\\[\s\S]|''|[^'\\])*'|'(?:''|[^'])*'/gi, leer)
}

/** Rest der Anweisung ab `start`, ohne den Inhalt von Klammern: bis `;`, bis zum Ende des Rumpfs oder der umgebenden Klammer. */
function anweisung(sql: string, start: number): string {
  let tiefe = 0
  let text = ''
  for (let i = start; i < sql.length; i++) {
    const c = sql[i]
    // `$$` beendet den Rumpf; `$1` ist ein Parameter
    if (c === ';' || (c === '$' && /^\$\w*\$/.test(sql.slice(i, i + 64)))) break
    if (c === '(') tiefe++
    else if (c === ')') {
      if (tiefe === 0) break
      tiefe--
    } else if (tiefe === 0) text += c
  }
  return text
}

/** Name der Funktion, in deren Rumpf die Stelle liegt; null in do-Blöcken und auf oberster Ebene. */
function funktionBei(sql: string, stelle: number): string | null {
  for (const rumpf of sql.matchAll(/(\$\w*\$)[\s\S]*?\1/g)) {
    if (stelle < rumpf.index || stelle > rumpf.index + rumpf[0].length) continue
    const kopf = sql.slice(sql.lastIndexOf(';', rumpf.index) + 1, rumpf.index)
    return /\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\s+(?:public\.)?"?(\w+)/i.exec(kopf)?.[1] ?? null
  }
  return null
}

/** Alle UPDATE und DELETE ohne WHERE in einer Migration. */
export function ohneWhere(datei: string, quelltext: string): SqlFund[] {
  const sql = ohneTexte(quelltext)
  const funde: SqlFund[] = []
  const muster = /\bupdate\s+(?:only\s+)?([\w."]+)(?:\s+(?:as\s+)?\w+)?\s+set\b|\bdelete\s+from\s+(?:only\s+)?([\w."]+)/gi
  for (const treffer of sql.matchAll(muster)) {
    const tabelle = (treffer[1] ?? treffer[2]).toLowerCase()
    // „on conflict do update set …“ und „on update set null“ sind keine eigenen Anweisungen
    if (tabelle === 'set') continue
    if (/\bwhere\b/i.test(anweisung(sql, treffer.index))) continue
    funde.push({
      datei,
      zeile: sql.slice(0, treffer.index).split('\n').length,
      funktion: funktionBei(sql, treffer.index),
      befehl: treffer[1] ? 'update' : 'delete',
      tabelle,
    })
  }
  return funde
}

/**
 * Verstöße, die heute noch gelten: Hat eine spätere Migration die Funktion neu angelegt, zählt nur deren Fassung.
 * So verschwindet ein Altfall, sobald er mit einer neuen Migration behoben ist.
 */
export function geltendeOhneWhere(migrationen: Map<string, string>): SqlFund[] {
  const dateien = [...migrationen.keys()].sort()
  const letzteFassung = new Map<string, string>()
  for (const datei of dateien) {
    const koepfe = ohneTexte(migrationen.get(datei)!).matchAll(/\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\s+(?:public\.)?"?(\w+)/gi)
    for (const [, name] of koepfe) letzteFassung.set(name, datei)
  }
  return dateien
    .flatMap((datei) => ohneWhere(datei, migrationen.get(datei)!))
    .filter((f) => f.funktion === null || letzteFassung.get(f.funktion) === f.datei)
}

/** Erste Migration, in der überall `ad_today()` steht; ältere Fassungen sind damit ersetzt. */
const AB_HEUTE = '20270103000100'

/** „Heute“ über die Zeitzone der Datenbank (UTC) in neuen Migrationen, Tests und Testdaten. */
export function heuteInUtc(datei: string, quelltext: string): { datei: string; zeile: number }[] {
  const version = /^(\d{14})_/.exec(datei)?.[1]
  if (version && version < AB_HEUTE) return []
  const sql = ohneTexte(quelltext)
  return [...sql.matchAll(/\bcurrent_date\b|\bnow\(\)\s*::\s*date\b|\b\w+_at\s*::\s*date\b/gi)].map((m) => ({
    datei,
    zeile: sql.slice(0, m.index).split('\n').length,
  }))
}
