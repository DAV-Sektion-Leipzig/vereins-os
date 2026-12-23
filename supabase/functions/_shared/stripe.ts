// Stripe-API für den Schnittstellen-Connector (spec.md SC Abschnitt 12): Checkout Sessions per fetch, ohne SDK.
// Die Zahlungsarten kommen aus den Einstellungen des Stripe-Kontos (kein payment_method_types).

export const STRIPE_URL = 'https://api.stripe.com/v1'
export const STRIPE_VERSION = '2026-09-30.endive'
const TIMEOUT_MS = 15_000

/** auth: Key abgelehnt · request: Anfrage abgelehnt · rate: Grenze · server: Ausgang unklar (5xx, Zeit, Netz) */
export type StripeErrorKind = 'auth' | 'request' | 'rate' | 'server'
export type StripeResult<T> = { ok: true; data: T } | { ok: false; kind: StripeErrorKind; message: string }

export type CheckoutSession = {
  id: string
  url: string | null
  status: 'open' | 'complete' | 'expired'
  payment_status: 'paid' | 'unpaid' | 'no_payment_required'
  payment_intent: string | { id: string } | null
  amount_total: number | null
  currency: string | null
  livemode: boolean
  expires_at: number
  metadata: Record<string, string> | null
}

/** Meldung kürzen und Keys entfernen, bevor sie gespeichert wird. Stripe nennt Keys teils verkürzt (sk_test_***1234). */
export function sanitizeStripe(message: string, key: string): string {
  return (key ? message.split(key).join('***') : message)
    .replace(/\b(sk|rk|pk)_(test|live)_\S+/g, '***')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

async function call<T>(
  fetchFn: typeof fetch,
  key: string,
  path: string,
  options: { form?: Record<string, string>; idempotencyKey?: string } = {},
): Promise<StripeResult<T>> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, 'Stripe-Version': STRIPE_VERSION }
  if (options.form) headers['Content-Type'] = 'application/x-www-form-urlencoded'
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey
  let res: Response
  let payload: Record<string, unknown>
  try {
    res = await fetchFn(`${STRIPE_URL}${path}`, {
      method: options.form ? 'POST' : 'GET',
      headers,
      body: options.form ? new URLSearchParams(options.form).toString() : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    payload = await res.json()
  } catch (error) {
    const timeout = error instanceof DOMException && error.name === 'TimeoutError'
    return { ok: false, kind: 'server', message: timeout ? 'Zeitüberschreitung' : 'Stripe nicht erreichbar' }
  }
  if (res.ok) return { ok: true, data: payload as T }
  const detail = (payload.error ?? {}) as { message?: string; type?: string }
  const kind: StripeErrorKind =
    res.status === 401 || res.status === 403 ? 'auth'
    : res.status === 429 ? 'rate'
    // 409: dieselbe Anfrage läuft noch; der Ausgang ist offen
    : res.status >= 500 || res.status === 409 ? 'server'
    : 'request'
  return { ok: false, kind, message: sanitizeStripe(`${res.status} ${detail.message ?? detail.type ?? ''}`, key) }
}

export type SessionInput = {
  description: string
  amountCents: number
  currency: string
  appUrl: string
  metadata: Record<string, string>
  idempotencyKey?: string
}

export function createSession(fetchFn: typeof fetch, key: string, input: SessionInput) {
  const form: Record<string, string> = {
    mode: 'payment',
    locale: 'de',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': input.currency,
    'line_items[0][price_data][unit_amount]': String(input.amountCents),
    'line_items[0][price_data][product_data][name]': input.description,
    success_url: `${input.appUrl}/zahlung?ergebnis=erhalten`,
    cancel_url: `${input.appUrl}/zahlung?ergebnis=abgebrochen`,
  }
  for (const [name, value] of Object.entries(input.metadata)) {
    form[`metadata[${name}]`] = value
    // Stripe kopiert die Angaben des PaymentIntent auf die Zahlung (charge); Erstattungen finden so zurück
    form[`payment_intent_data[metadata][${name}]`] = value
  }
  return call<CheckoutSession>(fetchFn, key, '/checkout/sessions', { form, idempotencyKey: input.idempotencyKey })
}

export const getSession = (fetchFn: typeof fetch, key: string, id: string) =>
  call<CheckoutSession>(fetchFn, key, `/checkout/sessions/${encodeURIComponent(id)}`)

export const expireSession = (fetchFn: typeof fetch, key: string, id: string) =>
  call<CheckoutSession>(fetchFn, key, `/checkout/sessions/${encodeURIComponent(id)}/expire`, { form: {} })

export type PaymentEvent = 'paid' | 'processing' | 'failed' | 'expired'

/** Stand einer Checkout Session; null = noch offen. */
export function sessionEvent(session: CheckoutSession): PaymentEvent | null {
  if (session.payment_status === 'paid') return 'paid'
  if (session.status === 'expired') return 'expired'
  return session.status === 'complete' ? 'processing' : null
}

export const intentId = (value: string | { id: string } | null | undefined): string | null =>
  typeof value === 'string' ? value : (value?.id ?? null)

const TOLERANCE_S = 300

/** Signatur nach Stripe-Verfahren v1: HMAC-SHA256 über „<Zeit>.<Rohtext>“, höchstens 5 Minuten alt. */
export async function verifySignature(body: string, header: string, secret: string, nowMs: number): Promise<boolean> {
  const parts = header.split(',').map((p) => p.trim().split('='))
  const time = parts.find(([k]) => k === 't')?.[1] ?? ''
  if (!/^\d+$/.test(time) || Math.abs(nowMs / 1000 - Number(time)) > TOLERANCE_S) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  for (const [name, value] of parts) {
    if (name !== 'v1' || !/^[0-9a-f]{64}$/.test(value ?? '')) continue
    const signature = Uint8Array.from(value.match(/../g)!, (h) => Number.parseInt(h, 16))
    if (await crypto.subtle.verify('HMAC', key, signature, encoder.encode(`${time}.${body}`))) return true
  }
  return false
}
