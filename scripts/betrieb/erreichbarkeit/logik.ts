// Erreichbarkeitsprüfung für Produktiv (Betriebskonzept Abschnitt 8.1, Auftrag B7): reine Logik ohne Netz.
// Bewertung der Antworten, Einstellungen aus der Umgebung, Zustand im Issue und alle Texte.
// Läuft im Workflow direkt mit Node 22 (ohne npm ci): nur Bordmittel, keine Pakete.

export type Ziel = 'oberflaeche' | 'supabase'
export const ZIELE: readonly Ziel[] = ['oberflaeche', 'supabase']

export const ZIEL_NAME: Record<Ziel, string> = {
  oberflaeche: 'Oberfläche',
  supabase: 'Supabase PROD (Anmeldung und Daten)',
}

/** Antwort eines Abrufs. `status` ist `null`, wenn gar keine Antwort kam (keine Verbindung, Zeitüberschreitung). */
export interface Antwort {
  status: number | null
  text: string
  fehler: string | null
}

export interface Befund {
  ziel: Ziel
  ok: boolean
  /** Kurz, ohne Daten aus der Antwort: z. B. „HTTP 503“ oder „keine Antwort (Zeitüberschreitung)“. */
  grund: string
  /** Hinweis zur Einrichtung; macht aus der Prüfung keinen Fehlschlag. */
  hinweis?: string
}

const TITEL = /<title>\s*Vereins OS\s*<\/title>/i

/** Oberfläche: Antwort 200 und die Seite des Vereins OS (Titel aus index.html), nicht irgendeine Fehlerseite mit 200. */
export function bewerteOberflaeche(antwort: Antwort): Befund {
  const ziel: Ziel = 'oberflaeche'
  if (antwort.status === null) return { ziel, ok: false, grund: `keine Antwort (${antwort.fehler ?? 'keine Verbindung'})` }
  if (antwort.status !== 200) return { ziel, ok: false, grund: `HTTP ${antwort.status}` }
  if (!TITEL.test(antwort.text)) return { ziel, ok: false, grund: 'Antwort 200, aber nicht die Seite des Vereins OS' }
  return { ziel, ok: true, grund: 'HTTP 200' }
}

/**
 * Supabase PROD: Auth-Einstellungen wie im Workflow „Produktiv ausrollen“.
 * Mit Publishable Key zählt nur 200. Lehnt Supabase den Schlüssel ab (401, 403), ist die Einrichtung falsch,
 * nicht Supabase ausgefallen: Hinweis statt Alarm. Ohne Schlüssel zählt, dass das Gateway überhaupt antwortet.
 */
export function bewerteSupabase(antwort: Antwort, mitSchluessel: boolean): Befund {
  const ziel: Ziel = 'supabase'
  if (antwort.status === null) return { ziel, ok: false, grund: `keine Antwort (${antwort.fehler ?? 'keine Verbindung'})` }
  if (antwort.status >= 500) return { ziel, ok: false, grund: `HTTP ${antwort.status}` }
  if (!mitSchluessel) {
    return {
      ziel,
      ok: true,
      grund: `Gateway antwortet (HTTP ${antwort.status})`,
      hinweis:
        'Supabase PROD wird nur eingeschränkt geprüft (antwortet das Gateway?), weil die Repository-Variable PROD_SUPABASE_PUBLISHABLE_KEY fehlt oder ungültig ist.',
    }
  }
  if (antwort.status === 200) return { ziel, ok: true, grund: 'HTTP 200' }
  if (antwort.status === 401 || antwort.status === 403) {
    return {
      ziel,
      ok: true,
      grund: `Gateway antwortet (HTTP ${antwort.status})`,
      hinweis: `Supabase PROD lehnt den Schlüssel ab (HTTP ${antwort.status}). Repository-Variable PROD_SUPABASE_PUBLISHABLE_KEY prüfen; bis dahin zählt nur, dass das Gateway antwortet.`,
    }
  }
  return { ziel, ok: false, grund: `HTTP ${antwort.status}` }
}

export const alleInOrdnung = (befunde: Befund[]) => befunde.every((b) => b.ok)
export const betroffene = (befunde: Befund[]): Ziel[] => ZIELE.filter((z) => befunde.some((b) => b.ziel === z && !b.ok))

// ---------------------------------------------------------------------------------------------------------------------
// Einstellungen

export const OBERFLAECHE_URL = 'https://vereins-os-leipzig.de'
/** Project Ref von vereins-os-prod, öffentlich (steht auch in test-aktualisieren.yml). */
export const PROD_PROJECT_REF = 'bihzvargwycqdpdxysvo'
/** Project Ref von vereins-os-test: darf hier nie geprüft werden. */
export const TEST_PROJECT_REF = 'zskpywhanbthaytmiqxe'

export interface Einstellungen {
  oberflaecheUrl: string
  supabaseUrl: string
  /** Öffentlicher Publishable Key oder `null` (dann eingeschränkte Prüfung). */
  supabaseKey: string | null
  fristMs: number
  intervallMs: number
  brevoKey: string | null
  empfaenger: string[]
  /** Nur aus dem Secret, ohne Ersatzwert: Eine Adresse im Code würde eine falsche Einrichtung verdecken. */
  absender: string | null
  zustaendig: string[]
  testalarm: boolean
  /** Hinweise zur Einrichtung, ohne Werte von Secrets. */
  hinweise: string[]
}

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[A-Za-z]{2,}$/

function zahl(wert: string | undefined, standard: number, min: number, max: number): number {
  const n = Number(wert)
  return wert && Number.isFinite(n) && n >= min && n <= max ? n : standard
}

/** Liest und prüft die Werte aus Variablen und Secrets. Ungültige Werte führen zu einem Hinweis, nie zu einem Alarm. */
export function leseEinstellungen(env: Record<string, string | undefined>): Einstellungen {
  const hinweise: string[] = []
  const standardUrl = `https://${PROD_PROJECT_REF}.supabase.co`

  let supabaseUrl = (env.PROD_SUPABASE_URL ?? '').trim().replace(/\/+$/, '')
  if (!supabaseUrl) {
    supabaseUrl = standardUrl
  } else if (supabaseUrl.includes(TEST_PROJECT_REF)) {
    hinweise.push('PROD_SUPABASE_URL zeigt auf Supabase TEST. Geprüft wird stattdessen die bekannte Adresse von Supabase PROD.')
    supabaseUrl = standardUrl
  } else if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(supabaseUrl)) {
    hinweise.push('PROD_SUPABASE_URL hat nicht die Form https://<project-ref>.supabase.co. Geprüft wird stattdessen die bekannte Adresse von Supabase PROD.')
    supabaseUrl = standardUrl
  }

  let supabaseKey: string | null = (env.PROD_SUPABASE_PUBLISHABLE_KEY ?? '').trim() || null
  if (supabaseKey && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabaseKey)) {
    hinweise.push('PROD_SUPABASE_PUBLISHABLE_KEY ist kein Publishable Key (sb_publishable_…) oder enthält unsichtbare Zeichen. Der Wert wird nicht verwendet.')
    supabaseKey = null
  }

  const brevoKey = (env.BETRIEB_BREVO_API_KEY ?? '').trim() || null
  const roh = (env.BETRIEB_ALARM_EMPFAENGER ?? '').split(/[,;\n]/).map((e) => e.trim()).filter(Boolean)
  const empfaenger = [...new Set(roh.filter((e) => EMAIL.test(e)))]
  if (empfaenger.length < new Set(roh).size) {
    hinweise.push('BETRIEB_ALARM_EMPFAENGER enthält einen Eintrag, der keine E-Mail-Adresse ist. Er wird übersprungen.')
  }
  let absender: string | null = (env.BETRIEB_ALARM_ABSENDER ?? '').trim() || null
  if (absender && !EMAIL.test(absender)) {
    hinweise.push('BETRIEB_ALARM_ABSENDER ist keine E-Mail-Adresse. Einzutragen ist nur die Adresse, ohne Namen und spitze Klammern.')
    absender = null
  }
  if (!mailEingerichtet({ brevoKey, empfaenger, absender })) {
    hinweise.push(
      'E-Mail-Versand ist nicht eingerichtet (Secrets BETRIEB_BREVO_API_KEY, BETRIEB_ALARM_EMPFAENGER und BETRIEB_ALARM_ABSENDER). Alarm und Entwarnung stehen nur im Issue.',
    )
  }

  const logins = (env.BETRIEB_ISSUE_ZUSTAENDIG ?? '').split(',').map((l) => l.trim().replace(/^@/, '')).filter(Boolean)
  const zustaendig = logins.filter((l) => /^[A-Za-z0-9-]{1,39}$/.test(l))
  if (zustaendig.length < logins.length) hinweise.push('BETRIEB_ISSUE_ZUSTAENDIG enthält einen ungültigen GitHub-Namen. Er wird übersprungen.')

  return {
    oberflaecheUrl: OBERFLAECHE_URL,
    supabaseUrl,
    supabaseKey,
    fristMs: zahl(env.ERREICHBARKEIT_FRIST_MINUTEN, 30, 1, 120) * 60_000,
    intervallMs: zahl(env.ERREICHBARKEIT_INTERVALL_SEKUNDEN, 60, 10, 600) * 1000,
    brevoKey,
    empfaenger,
    absender,
    zustaendig,
    testalarm: env.ERREICHBARKEIT_TESTALARM === 'true',
    hinweise,
  }
}

export const mailEingerichtet = (e: Pick<Einstellungen, 'brevoKey' | 'empfaenger' | 'absender'>) =>
  Boolean(e.brevoKey) && Boolean(e.absender) && e.empfaenger.length > 0

// ---------------------------------------------------------------------------------------------------------------------
// Zustand im Issue: eine unsichtbare Zeile im Text. Daraus liest ein späterer Lauf Beginn und Lage.

export const TITEL_ANFANG = 'Störung: Vereins OS nicht erreichbar'
export const LABEL = 'betrieb'

/** offen = E-Mail steht noch aus (wird nachgeholt); gesendet; aus = Versand nicht eingerichtet. */
export type MailStand = 'offen' | 'gesendet' | 'aus'

export interface Zustand {
  seit: Date
  betroffen: Ziel[]
  mail: MailStand
}

const MARKE = /<!-- erreichbarkeit seit=(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z) betroffen=([a-z,]*) mail=(offen|gesendet|aus) -->/

export function zustandsZeile(z: Zustand): string {
  return `<!-- erreichbarkeit seit=${z.seit.toISOString()} betroffen=${z.betroffen.join(',')} mail=${z.mail} -->`
}

/** Liest den Zustand; `null`, wenn die Zeile fehlt oder von Hand verändert wurde. */
export function leseZustand(text: string | null | undefined): Zustand | null {
  const m = MARKE.exec(text ?? '')
  if (!m) return null
  const seit = new Date(m[1])
  if (Number.isNaN(seit.getTime())) return null
  const teile = m[2].split(',').filter(Boolean)
  if (teile.some((t) => !ZIELE.includes(t as Ziel))) return null
  return { seit, betroffen: ZIELE.filter((z) => teile.includes(z)), mail: m[3] as MailStand }
}

/** Ersetzt die Zustandszeile im Text des Issues (oder hängt sie an, wenn sie fehlt). */
export function setzeZustand(text: string | null | undefined, z: Zustand): string {
  const alt = text ?? ''
  const zeile = zustandsZeile(z)
  return MARKE.test(alt) ? alt.replace(MARKE, zeile) : `${alt.trimEnd()}\n\n${zeile}\n`
}

// ---------------------------------------------------------------------------------------------------------------------
// Texte (ohne Personendaten: nur was, seit wann, Verweise)

const ZEIT = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Zeitpunkt in Leipzig, z. B. „25.12.2026, 14:05 Uhr“. */
export const zeitText = (d: Date) => `${ZEIT.format(d)} Uhr`

/** Dauer in Worten, auf Minuten gerundet. */
export function dauerText(ms: number): string {
  const minuten = Math.max(1, Math.round(ms / 60_000))
  const t = Math.floor(minuten / 1440)
  const h = Math.floor((minuten % 1440) / 60)
  const m = minuten % 60
  const teile: string[] = []
  if (t) teile.push(t === 1 ? '1 Tag' : `${t} Tage`)
  if (h) teile.push(h === 1 ? '1 Stunde' : `${h} Stunden`)
  if (m && !t) teile.push(m === 1 ? '1 Minute' : `${m} Minuten`)
  return teile.join(' ')
}

export function betroffenText(ziele: Ziel[]): string {
  return ziele.length ? ziele.map((z) => ZIEL_NAME[z]).join(' und ') : 'unbekannt'
}

function lageZeilen(befunde: Befund[]): string[] {
  return ZIELE.flatMap((z) => {
    const b = befunde.find((x) => x.ziel === z)
    return b ? [`- ${ZIEL_NAME[z]}: ${b.ok ? 'erreichbar' : 'nicht erreichbar'} (${b.grund})`] : []
  })
}

export interface Verweise {
  /** Adresse des Betriebskonzepts im Repository. */
  betriebskonzept: string
  /** Adresse dieses Laufs in GitHub Actions. */
  lauf: string
}

export const issueTitel = (seit: Date) => `${TITEL_ANFANG} seit ${zeitText(seit)}`

export function issueText(zustand: Zustand, befunde: Befund[], fristMs: number, v: Verweise): string {
  const faelle: string[] = []
  if (zustand.betroffen.includes('oberflaeche')) faelle.push('N1 (Oberfläche nicht erreichbar)')
  if (zustand.betroffen.includes('supabase')) faelle.push('N2 (Supabase PROD nicht erreichbar)')
  return [
    `Die Erreichbarkeitsprüfung erreicht das Vereins OS in Produktiv seit ${zeitText(zustand.seit)} nicht, also seit mehr als ${dauerText(fristMs)}.`,
    '',
    `**Betroffen:** ${betroffenText(zustand.betroffen)}`,
    '',
    ...lageZeilen(befunde),
    '',
    '**Erste Schritte**',
    '',
    '1. Statusseiten prüfen: https://status.supabase.com und https://www.cloudflarestatus.com',
    `2. Fall einordnen und Geschäftsstelle informieren: [Betriebskonzept](${v.betriebskonzept}), Abschnitt 8.5 (Ablauf bei einem Ausfall) und Abschnitt 9 (Notfallpläne${faelle.length ? `, hier ${faelle.join(' und ')}` : ''}).`,
    '3. Hilfe beim Einordnen: Chat mit dem Claude-Agenten (Betriebskonzept Abschnitt 8.2a).',
    '',
    `Dieses Issue schließt sich von selbst, sobald die Prüfung wieder gelingt (Entwarnung mit Dauer). Solange es offen ist, entsteht kein zweites. [Lauf der Prüfung](${v.lauf})`,
    '',
    'Hier keine Personendaten eintragen: Das Repository ist öffentlich.',
    '',
    zustandsZeile(zustand),
    '',
  ].join('\n')
}

export function kommentarLage(betroffen: Ziel[], befunde: Befund[], jetzt: Date): string {
  return [`**Lage geändert** (${zeitText(jetzt)}). Betroffen jetzt: ${betroffenText(betroffen)}`, '', ...lageZeilen(befunde)].join('\n')
}

export function kommentarEntwarnung(seit: Date, jetzt: Date): string {
  return [
    `**Entwarnung** (${zeitText(jetzt)}): Oberfläche und Supabase PROD sind wieder erreichbar.`,
    '',
    `Dauer der Störung: etwa ${dauerText(jetzt.getTime() - seit.getTime())} (seit ${zeitText(seit)}).`,
    '',
    'Noch zu tun: Nachbetrachtung nach Betriebskonzept Abschnitt 9 (was ist passiert, Dauer, Ursache, was wird geändert).',
  ].join('\n')
}

export interface Mail {
  betreff: string
  text: string
}

const MAIL_FUSS = 'Diese E-Mail kommt automatisch von der Erreichbarkeitsprüfung des Vereins OS (GitHub). Bitte nicht antworten.'

export function mailAlarm(zustand: Zustand, issueUrl: string | null, v: Verweise): Mail {
  return {
    betreff: `Störung: Vereins OS nicht erreichbar seit ${zeitText(zustand.seit)}`,
    text: [
      `Das Vereins OS (${OBERFLAECHE_URL}) ist seit ${zeitText(zustand.seit)} nicht erreichbar.`,
      '',
      `Betroffen: ${betroffenText(zustand.betroffen)}`,
      '',
      issueUrl ? `Stand und Entwarnung: ${issueUrl}` : `Lauf der Prüfung: ${v.lauf}`,
      'Statusseiten: https://status.supabase.com und https://www.cloudflarestatus.com',
      `Was zu tun ist: Betriebskonzept Abschnitt 8.5 und 9, ${v.betriebskonzept}`,
      '',
      'Sobald das Vereins OS wieder erreichbar ist, kommt eine Entwarnung.',
      '',
      MAIL_FUSS,
    ].join('\n'),
  }
}

export function mailEntwarnung(seit: Date, jetzt: Date, issueUrl: string): Mail {
  return {
    betreff: `Entwarnung: Vereins OS wieder erreichbar (${zeitText(jetzt)})`,
    text: [
      `Das Vereins OS (${OBERFLAECHE_URL}) ist wieder erreichbar.`,
      '',
      `Dauer der Störung: etwa ${dauerText(jetzt.getTime() - seit.getTime())} (seit ${zeitText(seit)}).`,
      '',
      `Verlauf: ${issueUrl}`,
      '',
      MAIL_FUSS,
    ].join('\n'),
  }
}

export function mailTest(befunde: Befund[], jetzt: Date, v: Verweise): Mail {
  return {
    betreff: `Test-Alarm: Erreichbarkeitsprüfung Vereins OS (${zeitText(jetzt)})`,
    text: [
      'Dies ist ein Test. Es liegt keine Störung vor, nur weil diese E-Mail ankommt.',
      '',
      'Ergebnis der Prüfung gerade eben:',
      ...lageZeilen(befunde),
      '',
      `Lauf der Prüfung: ${v.lauf}`,
      '',
      MAIL_FUSS,
    ].join('\n'),
  }
}
