// Prüfbare Architekturregeln der Oberfläche (docs/architektur.md). Bewusst einfache Textsuche ohne Parser: Aufgenommen
// ist nur, was sich so ohne Fehlalarm erkennen lässt. Alles andere steht in docs/architektur.md zum Lesen.
import { posix } from 'node:path'

/** Pfad ab der Wurzel des Repositorys → Inhalt. */
export type Dateien = Map<string, string>

/** `ort` ist das, was in der Ausnahmeliste steht: die Datei oder bei Importen „modul → ziel“. */
export type Fund = { regel: string; ort: string; stelle: string; meldung: string }

const leer = (text: string) => text.replace(/[^\n]/g, ' ')

/** Kommentare durch Leerzeichen ersetzen, Zeilennummern bleiben. `accept="image/*"` und Adressen sind keine Kommentare. */
export function ohneKommentare(code: string): string {
  return code.replace(/(?<=^|[\s{(,;])(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, leer)
}

const zeileVon = (code: string, stelle: number) => code.slice(0, stelle).split('\n').length

// ---------------------------------------------------------------- Importe

type Import = { ziel: string; zeile: number }

/** Alle Importe aus src (statisch, nur Typ, Weitergabe, `import()`), als Pfad ohne Endung. */
export function importe(datei: string, quelltext: string): Import[] {
  const code = ohneKommentare(quelltext)
  const muster = /^\s*(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm
  return [...code.matchAll(muster)].flatMap((m) => {
    const name = m[1] ?? m[2] ?? m[3]
    const zeile = zeileVon(code, m.index + m[0].length)
    if (name.startsWith('@/')) return [{ ziel: `src/${name.slice(2)}`.replace(/\.tsx?$/, ''), zeile }]
    if (name.startsWith('.')) return [{ ziel: posix.join(posix.dirname(datei), name).replace(/\.tsx?$/, ''), zeile }]
    return [{ ziel: name, zeile }]
  })
}

const modulVon = (pfad: string) => /^src\/features\/([^/]+)\//.exec(pfad)?.[1]

/** Ordner und erlaubte Richtungen: lib ← components ← features/shared ← features/<modul> ← features/start, App. */
export function importrichtung(dateien: Dateien): Fund[] {
  const funde: Fund[] = []
  for (const [datei, code] of dateien) {
    const modul = modulVon(datei)
    for (const { ziel, zeile } of importe(datei, code)) {
      const zielModul = modulVon(ziel)
      const fund = (ort: string, meldung: string) => funde.push({ regel: 'importrichtung', ort, stelle: `${datei}:${zeile}`, meldung })
      if (datei.startsWith('src/lib/') && /^src\/(components|features)\//.test(ziel)) {
        fund(`lib → ${ziel.slice(4)}`, 'src/lib enthält nur Helfer ohne Oberfläche und kennt weder Bausteine noch Module.')
      } else if (datei.startsWith('src/components/') && zielModul) {
        fund(`components → ${ziel.slice(13)}`, 'Bausteine in src/components kennen keine Module. Fachliches gehört nach src/features/shared.')
      } else if (modul && zielModul && modul !== zielModul && zielModul !== 'shared' && modul !== 'start') {
        fund(
          `${modul} → ${ziel.slice(13)}`,
          `Modul „${modul}“ holt etwas aus Modul „${zielModul}“. Gemeinsames gehört nach src/components (Oberfläche), src/lib (Helfer) oder src/features/shared (fachlich).`,
        )
      }
    }
  }
  return funde
}

/** Einstiege des Builds: das Vereins OS und die öffentliche Seite der Materialausleihe. */
export const EINSTIEGE = ['src/main.tsx', 'src/ausleihe.tsx']

/** Dateien, die von keinem Einstieg aus erreicht werden. */
export function ungenutzteDateien(dateien: Dateien): Fund[] {
  const erreicht = new Set<string>()
  const offen = [...EINSTIEGE]
  while (offen.length) {
    const datei = offen.pop()!
    if (erreicht.has(datei) || !dateien.has(datei)) continue
    erreicht.add(datei)
    for (const { ziel } of importe(datei, dateien.get(datei)!)) offen.push(`${ziel}.ts`, `${ziel}.tsx`, `${ziel}/index.ts`, `${ziel}/index.tsx`)
  }
  return [...dateien.keys()]
    .filter((datei) => !erreicht.has(datei) && !datei.endsWith('.d.ts'))
    .map((datei) => ({ regel: 'ungenutzt', ort: datei, stelle: datei, meldung: 'Die Datei wird nirgends in der App verwendet. Bitte löschen; die Historie steht in Git.' }))
}

// ---------------------------------------------------------------- Seite ohne Anmeldung

const NUR_TYPEN = /^\s*(?:import|export)\s+type\b[^'"]*['"][^'"]+['"]/gm
/** Anmeldung, Datenbank-Client, Router und Speicher im Browser haben auf der öffentlichen Seite nichts zu suchen. */
const NICHT_OEFFENTLICH = /^(?:src\/App|src\/lib\/(?:supabase|functions|rights|rpc|draft)|@supabase\/.*|react-router-dom)$/

/** Importe, über die die öffentliche Seite (spec.md MA D2) Code der Anmeldung laden würde; reine Typen zählen nicht. */
export function oeffentlicheSeite(dateien: Dateien): Fund[] {
  const funde: Fund[] = []
  const gesehen = new Set<string>()
  const offen = ['src/ausleihe.tsx']
  while (offen.length) {
    const datei = offen.pop()!
    if (gesehen.has(datei) || !dateien.has(datei)) continue
    gesehen.add(datei)
    for (const { ziel, zeile } of importe(datei, dateien.get(datei)!.replace(NUR_TYPEN, leer))) {
      if (NICHT_OEFFENTLICH.test(ziel)) {
        funde.push({ regel: 'oeffentlich', ort: datei, stelle: `${datei}:${zeile}`, meldung: `Die Seite /ausleihe läuft ohne Anmeldung und darf „${ziel}“ nicht laden.` })
      }
      offen.push(`${ziel}.ts`, `${ziel}.tsx`)
    }
  }
  return funde
}

// ---------------------------------------------------------------- Doppelte Helfer und Bausteine

const FUNKTION = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s+(\w+)|const\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:\(|<\w+[^>\n]*>\s*\())/gm

/** Funktionen und Bausteine in Modulen, die so heißen wie eine gemeinsame aus src/lib, src/components oder features/shared. */
export function doppelteHelfer(dateien: Dateien): Fund[] {
  const gemeinsam = new Map<string, string>()
  const istGemeinsam = (datei: string) => /^src\/(lib|components|features\/shared)\//.test(datei)
  for (const [datei, code] of dateien) {
    if (!istGemeinsam(datei)) continue
    for (const m of ohneKommentare(code).matchAll(FUNKTION)) if (m[0].startsWith('export')) gemeinsam.set(m[1] ?? m[2], datei)
  }
  const funde: Fund[] = []
  for (const [datei, quelltext] of dateien) {
    if (!datei.startsWith('src/features/') || istGemeinsam(datei)) continue
    const code = ohneKommentare(quelltext)
    for (const m of code.matchAll(FUNKTION)) {
      const name = m[1] ?? m[2]
      const vorhanden = gemeinsam.get(name)
      if (!vorhanden) continue
      funde.push({
        regel: 'doppelt',
        ort: `${datei}: ${name}`,
        stelle: `${datei}:${zeileVon(code, m.index)}`,
        meldung: `„${name}“ gibt es schon in ${vorhanden}. Bitte das nehmen; ist etwas anderes gemeint, einen anderen Namen wählen.`,
      })
    }
  }
  return funde
}

// ---------------------------------------------------------------- Muster, für die es einen Baustein oder Helfer gibt

type Muster = {
  regel: string
  muster: RegExp
  /** Hier gilt die Regel; ohne Angabe in ganz src. */
  in?: RegExp
  /** Der Baustein oder Helfer selbst. */
  heimat?: string
  meldung: string
}

const FEATURES = /^src\/features\//

export const MUSTER: Muster[] = [
  {
    regel: 'dialog',
    in: FEATURES,
    muster: /from\s*['"](?:[^'"]*\/ui\/dialog|radix-ui|@radix-ui\/[^'"]+)['"]|<dialog\b|\brole=["'](?:alert)?dialog["']/,
    meldung: 'Dialoge mit Eingaben über FormDialog, Rückfragen über ConfirmDialog (src/components).',
  },
  {
    regel: 'browserfenster',
    muster: /\bwindow\.(?:alert|confirm|prompt)\(/,
    meldung: 'Keine Fenster des Browsers. Rückfragen über ConfirmDialog, Meldungen über FormError oder toast.',
  },
  { regel: 'auswahlfeld', in: FEATURES, muster: /<select\b/, meldung: 'Auswahlfelder über Select aus src/components/ui/select (compact in Filterleisten).' },
  { regel: 'textfeld', in: FEATURES, muster: /<textarea\b/, meldung: 'Mehrzeilige Felder über Textarea aus src/components/ui/textarea.' },
  {
    regel: 'zurueck-link',
    in: FEATURES,
    // Pfeil nach links mit Text dahinter; Schaltflächen nur mit Symbol (Kalender) sind keine Zurück-Links
    muster: /<(?:ArrowLeft|ChevronLeft)(?:Icon)?\b[^>]*\/>\s*(?:[\p{L}„]|\{)|←/u,
    meldung: 'Zurück-Links über BackLink aus src/components/BackLink.',
  },
  { regel: 'fehlermeldung', in: FEATURES, muster: /\brole=["']alert["']/, meldung: 'Fehlermeldungen über FormError aus src/components/Meldungen.' },
  { regel: 'ladefehler', in: FEATURES, muster: /Erneut laden/, meldung: 'Ladefehler über LoadFailed aus src/components/Meldungen.' },
  {
    regel: 'supabase',
    heimat: 'src/lib/supabase.ts',
    muster: /\bcreateClient\(/,
    meldung: 'Es gibt genau eine Verbindung zur Datenbank: supabase aus src/lib/supabase.',
  },
  { regel: 'pdf', heimat: 'src/lib/pdf.ts', muster: /['"]jspdf(?:-autotable)?['"]/, meldung: 'PDF über createPdf aus src/lib/pdf (lädt jsPDF erst bei Bedarf).' },
  {
    regel: 'download',
    heimat: 'src/lib/download.ts',
    muster: /\bcreateElement\(\s*['"]a['"]\s*\)/,
    meldung: 'Dateien über downloadBlob oder downloadCsv aus src/lib/download anbieten.',
  },
  {
    regel: 'betrag-anzeigen',
    heimat: 'src/lib/format.ts',
    muster: /\bstyle:\s*['"]currency['"]/,
    meldung: 'Beträge über formatEuro, formatWholeEuro oder formatEuroPlain aus src/lib/format anzeigen.',
  },
  {
    regel: 'zahl-lesen',
    heimat: 'src/lib/money.ts',
    muster: /\.replace\(\s*(?:['"],['"]|\/,\/g?)\s*,\s*['"]\.['"]\s*\)/,
    meldung: 'Eingaben über parseEuro oder parseDecimal aus src/lib/money lesen, sonst wird aus „1.250“ stillschweigend 1,25.',
  },
  {
    regel: 'heute',
    heimat: 'src/lib/format.ts',
    muster: /\bnew Date\(\)\.toISOString\(\)\s*\.\s*(?:slice|split|substring)\(/,
    meldung: '„Heute“ über todayIso aus src/lib/format. toISOString rechnet in UTC und liefert nach Mitternacht noch den Vortag.',
  },
]

/** Ein Fund je Datei und Regel, mit der ersten Stelle. */
export function verboteneMuster(dateien: Dateien): Fund[] {
  const funde: Fund[] = []
  for (const [datei, quelltext] of dateien) {
    const code = ohneKommentare(quelltext)
    for (const { regel, muster, in: bereich, heimat, meldung } of MUSTER) {
      if (datei === heimat || (bereich && !bereich.test(datei))) continue
      const treffer = muster.exec(code)
      if (treffer) funde.push({ regel, ort: datei, stelle: `${datei}:${zeileVon(code, treffer.index)}`, meldung })
    }
  }
  return funde
}

// ---------------------------------------------------------------- Edge Functions

const EDGE_ZUGANG = 'supabase/functions/_shared/supabase.ts'

/** Edge Functions mit eigenem Zugang zu Supabase statt über `_shared/supabase.ts`. */
export function eigenerEdgeZugang(dateien: Dateien): Fund[] {
  const funde: Fund[] = []
  for (const [datei, quelltext] of dateien) {
    if (datei === EDGE_ZUGANG) continue
    const code = ohneKommentare(quelltext)
    const treffer = /\bcreateClient\b/.exec(code)
    if (treffer) {
      funde.push({
        regel: 'edge-supabase',
        ort: datei,
        stelle: `${datei}:${zeileVon(code, treffer.index)}`,
        meldung: 'Zugang zu Supabase über serviceClient oder callerClient aus supabase/functions/_shared/supabase.ts.',
      })
    }
  }
  return funde
}
