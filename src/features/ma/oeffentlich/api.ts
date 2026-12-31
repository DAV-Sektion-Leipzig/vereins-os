// Aufrufe der Edge Function ma-public (spec.md MA D4.3). Mit fetch statt callFunction, weil callFunction den
// Anmelde-Client lädt; die öffentliche Seite kommt ohne ihn aus (spec.md MA D2).
import type { Availability, Catalog, Item, PublicQuote } from '@/features/ma/oeffentlich/auswahl'
import type { Period } from '@/features/ma/zeitraum'

/** Fehlercode der Datenbank mit Einzelheiten, z. B. Material bei MA_PUBLIC_TAKEN. */
export type PublicFailure = { code: string; detail: { material?: string; free?: number } | null }
export type PublicResult<T> = { data: T; error: null } | { data: null; error: PublicFailure }

export type Request = {
  state: 'open' | 'confirmed' | 'already' | 'expired' | 'cancelled' | 'invalid'
  starts_on?: string
  ends_on?: string
  confirm_by?: string
  items?: { name: string; size: string | null; count: number }[]
}

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ma-public`

async function call<T>(query: string, body?: Record<string, unknown>): Promise<PublicResult<T>> {
  try {
    const response = await fetch(ENDPOINT + query, {
      credentials: 'omit',
      ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    const payload = await response.json()
    if (response.ok) return { data: payload as T, error: null }
    return { data: null, error: { code: typeof payload?.code === 'string' ? payload.code : 'MA_UNEXPECTED', detail: payload?.detail ?? null } }
  } catch {
    return { data: null, error: { code: 'MA_UNEXPECTED', detail: null } }
  }
}

export const loadCatalog = () => call<Catalog>('?aktion=material')

export const loadAvailability = (p: Period) => call<Availability[]>(`?aktion=frei&von=${p.from}&bis=${p.to}`)

export const loadPublicQuote = (p: Period, items: Item[]) => call<PublicQuote>('', { aktion: 'kosten', von: p.from, bis: p.to, material: items })

export type Details = { name: string; email: string; memberNumber: string; terms: boolean; /** Unsichtbares Feld (D5.5) */ website: string }

export const reserve = (p: Period, items: Item[], d: Details) =>
  call<{ confirm_by: string }>('', {
    aktion: 'reservieren',
    von: p.from,
    bis: p.to,
    material: items,
    name: d.name,
    email: d.email,
    mitgliedsnummer: d.memberNumber,
    ausleihordnung: d.terms,
    website: d.website,
  })

/** Der Schlüssel steht nur im Inhalt der Anfrage, nie in der Adresse. */
export const loadRequest = (token: string) => call<Request>('', { aktion: 'status', schluessel: token })
export const confirmRequest = (token: string) => call<Request>('', { aktion: 'bestaetigen', schluessel: token })
