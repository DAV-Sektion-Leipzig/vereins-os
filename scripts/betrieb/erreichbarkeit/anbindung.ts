// Anbindung der Erreichbarkeitsprüfung an die Außenwelt: Abrufe, GitHub-Issues, E-Mail über Brevo.
// Der Alarm läuft bewusst nicht über Supabase (Schnittstellen-Connector): Das wäre bei einem Ausfall mit ausgefallen.
import { bewerteOberflaeche, bewerteSupabase, LABEL, TITEL_ANFANG, type Antwort, type Befund, type Einstellungen, type Mail } from './logik.ts'
import type { Stoerung } from './lauf.ts'

const ABRUF_TIMEOUT_MS = 20_000
const API_TIMEOUT_MS = 20_000
const KENNUNG = 'vereins-os-erreichbarkeit'
export const BREVO_URL = 'https://api.brevo.com/v3/smtp/email'

/** Ein Abruf ohne Wiederholung; Fehler werden zur Antwort ohne Status, nie zur Ausnahme. */
export async function abruf(fetchFn: typeof fetch, url: string, headers: Record<string, string> = {}): Promise<Antwort> {
  try {
    const res = await fetchFn(url, {
      headers: { 'user-agent': KENNUNG, 'cache-control': 'no-cache', ...headers },
      redirect: 'follow',
      signal: AbortSignal.timeout(ABRUF_TIMEOUT_MS),
    })
    const text = (await res.text()).slice(0, 200_000)
    return { status: res.status, text, fehler: null }
  } catch (e) {
    const timeout = e instanceof DOMException && e.name === 'TimeoutError'
    return { status: null, text: '', fehler: timeout ? 'Zeitüberschreitung' : 'keine Verbindung' }
  }
}

/** Beide Prüfungen von außen, gleichzeitig. Ohne Anmeldung, sieht keine Daten. */
export async function pruefen(fetchFn: typeof fetch, e: Pick<Einstellungen, 'oberflaecheUrl' | 'supabaseUrl' | 'supabaseKey'>): Promise<Befund[]> {
  const [oberflaeche, supabase] = await Promise.all([
    abruf(fetchFn, e.oberflaecheUrl),
    abruf(fetchFn, `${e.supabaseUrl}/auth/v1/settings`, e.supabaseKey ? { apikey: e.supabaseKey } : {}),
  ])
  return [bewerteOberflaeche(oberflaeche), bewerteSupabase(supabase, Boolean(e.supabaseKey))]
}

export interface GitHubZugang {
  /** z. B. https://api.github.com (im Workflow aus GITHUB_API_URL). */
  apiUrl: string
  /** owner/name (GITHUB_REPOSITORY). */
  repo: string
  token: string
}

interface Issue {
  number: number
  html_url: string
  title: string
  body: string | null
  created_at: string
  pull_request?: unknown
  user?: { login?: string } | null
}

export function github(fetchFn: typeof fetch, z: GitHubZugang, zustaendig: string[] = []) {
  async function api<T>(method: string, pfad: string, body?: unknown, erlaubt: number[] = []): Promise<T | null> {
    let res: Response
    try {
      res = await fetchFn(`${z.apiUrl}/repos/${z.repo}${pfad}`, {
        method,
        headers: {
          authorization: `Bearer ${z.token}`,
          accept: 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
          'user-agent': KENNUNG,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      })
    } catch {
      throw new Error(`GitHub nicht erreichbar (${method} ${pfad.split('?')[0]})`)
    }
    if (erlaubt.includes(res.status)) return null
    if (!res.ok) throw new Error(`GitHub antwortet mit HTTP ${res.status} (${method} ${pfad.split('?')[0]})`)
    return (await res.json()) as T
  }

  return {
    /**
     * Offenes Issue mit Label „betrieb“, dem festen Titelanfang und vom Workflow selbst angelegt. Ein von außen
     * angelegtes Issue mit gleichem Titel zählt nicht; sein Text wird nie ausgewertet.
     */
    async offeneStoerung(): Promise<Stoerung | null> {
      const liste = (await api<Issue[]>('GET', `/issues?state=open&labels=${LABEL}&per_page=100&sort=created&direction=asc`)) ?? []
      const treffer = liste.find((i) => !i.pull_request && i.user?.login === 'github-actions[bot]' && i.title.startsWith(TITEL_ANFANG))
      return treffer
        ? { nummer: treffer.number, url: treffer.html_url, text: treffer.body ?? '', angelegt: new Date(treffer.created_at) }
        : null
    },

    async stoerungAnlegen(titel: string, text: string): Promise<{ nummer: number; url: string }> {
      // Label anlegen, falls es fehlt (422 = gibt es schon).
      await api('POST', '/labels', { name: LABEL, color: 'b60205', description: 'Betrieb: Störungen und Betriebs-Check' }, [422])
      const issue = await api<Issue>('POST', '/issues', { title: titel, body: text, labels: [LABEL] })
      if (!issue) throw new Error('GitHub hat kein Issue zurückgegeben')
      if (zustaendig.length) {
        // Zuweisung löst die Benachrichtigung von GitHub aus; scheitert sie, bleibt das Issue trotzdem bestehen.
        await api('POST', `/issues/${issue.number}/assignees`, { assignees: zustaendig }).catch(() => null)
      }
      return { nummer: issue.number, url: issue.html_url }
    },

    async kommentieren(nummer: number, text: string): Promise<void> {
      await api('POST', `/issues/${nummer}/comments`, { body: text })
    },

    async textAendern(nummer: number, text: string): Promise<void> {
      await api('PATCH', `/issues/${nummer}`, { body: text })
    },

    async schliessen(nummer: number): Promise<void> {
      await api('PATCH', `/issues/${nummer}`, { state: 'closed', state_reason: 'completed' })
    },
  }
}

/** Transaktionale E-Mail über Brevo (wie supabase/functions/sc-send/brevo.ts): reiner Text, ohne Tracking. */
export async function mailSenden(
  fetchFn: typeof fetch,
  e: Pick<Einstellungen, 'brevoKey' | 'empfaenger' | 'absender'>,
  mail: Mail,
): Promise<void> {
  if (!e.brevoKey || !e.absender || e.empfaenger.length === 0) throw new Error('Versand nicht eingerichtet')
  let res: Response
  try {
    res = await fetchFn(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': e.brevoKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: e.absender, name: 'Vereins OS' },
        to: e.empfaenger.map((email) => ({ email })),
        subject: mail.betreff,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    })
  } catch {
    throw new Error('Brevo nicht erreichbar')
  }
  // Nur der Status kommt in die Meldung: Der Antworttext könnte Adressen der Empfänger enthalten.
  if (res.status !== 201 && res.status !== 200) throw new Error(`Brevo antwortet mit HTTP ${res.status}`)
}
