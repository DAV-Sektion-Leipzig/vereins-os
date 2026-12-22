// Deno-Tests sc-pay (spec.md SC Abschnitt 12): Stripe und Datenbank simuliert, kein echter Key (R14).
import { assertEquals } from 'jsr:@std/assert@1'
import { STRIPE_VERSION } from '../_shared/stripe.ts'
import { handlePay } from './handler.ts'
import type { LinkReport, PayDeps, PaymentContext } from './types.ts'

const KEY = 'rk_test_geheim0000k3x9'
const PAY = '00000000-0000-4000-8000-0000000000a1'
const CONN = '00000000-0000-4000-8000-000000000c01'
const session = (extra = {}) => ({
  id: 'cs_1', url: 'https://checkout.stripe.test/1', status: 'open', payment_status: 'unpaid', payment_intent: null,
  amount_total: 1200, currency: 'eur', livemode: false, expires_at: 1_800_000_000, metadata: {}, ...extra,
})

type Answer = { status: number; body?: unknown } | 'timeout'
function fake(options: { state?: string; urlValid?: boolean; answers?: Answer[]; denied?: boolean; canceledMeanwhile?: boolean } = {}) {
  const ctx: PaymentContext = {
    connection_id: CONN, state: options.state ?? 'requested', url_valid: options.urlValid ?? false,
    session_id: options.state && options.state !== 'requested' ? 'cs_0' : null,
    checkout_url: options.state === 'open' ? 'https://checkout.stripe.test/0' : null,
  }
  const requests: { url: string; method: string; headers: Record<string, string>; form: URLSearchParams }[] = []
  const reports: LinkReport[] = []
  const events: string[] = []
  const tests: { ok: boolean; message: string | null }[] = []
  const answers = [...(options.answers ?? [])]
  const deps: PayDeps = {
    fetch: (input, init) => {
      requests.push({ url: String(input), method: init?.method ?? 'GET', headers: init?.headers as Record<string, string>, form: new URLSearchParams(String(init?.body ?? '')) })
      const a = answers.shift() ?? { status: 200, body: session() }
      if (a === 'timeout') return Promise.reject(new DOMException('t', 'TimeoutError'))
      return Promise.resolve(new Response(JSON.stringify(a.body ?? {}), { status: a.status }))
    },
    db: {
      callerUserId: (jwt) => Promise.resolve(jwt === 'bad' ? null : 'user-1'),
      connectionKey: () => Promise.resolve(KEY),
      context: () => options.denied ? Promise.reject(new Error('SC_FORBIDDEN')) : Promise.resolve({ ...ctx }),
      prepare: () => ['requested', 'failed', 'expired'].includes(ctx.state)
        ? Promise.resolve({ connection_id: CONN, attempt: 2, description: 'Leihgebühr', amount_cents: 1200, currency: 'eur', app_url: 'https://app.test' })
        : Promise.reject(new Error('SC_PAYMENT_STATE')),
      linkReport: (_id, _attempt, result) => {
        reports.push(result)
        if (options.canceledMeanwhile) ctx.state = 'canceled'
        else if (result.ok) Object.assign(ctx, { state: 'open', checkout_url: result.session.url, session_id: result.session.id })
        return Promise.resolve()
      },
      apply: (_id, _c, event) => { events.push(event); ctx.state = event; return Promise.resolve() },
      cancel: () => { ctx.state = 'canceled'; return Promise.resolve() },
      testPrepare: () => Promise.resolve('https://app.test'),
      testReport: (_c, _u, ok, message) => { tests.push({ ok, message }); return Promise.resolve() },
    },
  }
  return { deps, requests, reports, events, tests, ctx }
}
const post = (body: unknown, jwt = 'ok') =>
  new Request('http://x/sc-pay', { method: 'POST', headers: { authorization: `Bearer ${jwt}` }, body: JSON.stringify(body) })

Deno.test('Zahlungslink: Betrag, Zweck, Idempotency-Key, keine Personendaten', async () => {
  const f = fake()
  const res = await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)
  assertEquals([res.status, await res.json()], [200, { state: 'open', url: 'https://checkout.stripe.test/1' }])
  const [r] = f.requests
  assertEquals(r.headers['Idempotency-Key'], `sc_payment_${PAY}_2`)
  assertEquals(r.headers['Stripe-Version'], STRIPE_VERSION)
  assertEquals(Object.fromEntries(r.form), {
    mode: 'payment', locale: 'de', 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': '1200', 'line_items[0][price_data][product_data][name]': 'Leihgebühr',
    success_url: 'https://app.test/zahlung?ergebnis=erhalten', cancel_url: 'https://app.test/zahlung?ergebnis=abgebrochen',
    'metadata[sc_payment_id]': PAY, 'payment_intent_data[metadata][sc_payment_id]': PAY,
  })
})
Deno.test('gültiger offener Link wird wiederverwendet', async () => {
  const f = fake({ state: 'open', urlValid: true })
  assertEquals((await (await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)).json()).url, 'https://checkout.stripe.test/0')
  assertEquals(f.requests.length, 0)
})
Deno.test('abgelaufener Link: erst abgleichen, bei „bezahlt“ kein neuer Link', async () => {
  const f = fake({ state: 'open', answers: [{ status: 200, body: session({ status: 'complete', payment_status: 'paid' }) }] })
  assertEquals((await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)).status, 409)
  assertEquals([f.events, f.requests.length], [['paid'], 1])
})
Deno.test('abgelaufener Link: neuer Link nach Abgleich', async () => {
  const f = fake({ state: 'open', answers: [{ status: 200, body: session({ status: 'expired' }) }] })
  assertEquals((await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)).status, 200)
  assertEquals(f.requests.map((r) => r.method), ['GET', 'POST'])
})
Deno.test('Storno während der Erzeugung: kein Link', async () => {
  const f = fake({ canceledMeanwhile: true })
  assertEquals(await (await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)).json(), { state: 'canceled', url: null })
})
Deno.test('Fehlerarten; Key nie in der Meldung', async () => {
  for (const [answer, kind] of [
    [{ status: 401, body: { error: { message: `Invalid API Key provided: ${KEY}` } } }, 'auth'], [{ status: 400, body: { error: { message: 'x' } } }, 'request'],
    [{ status: 429 }, 'rate'], [{ status: 409 }, 'server'], [{ status: 500 }, 'server'], ['timeout', 'server'],
  ] as [Answer, string][]) {
    const f = fake({ answers: [answer] })
    const res = await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)
    assertEquals([res.status, await res.json()], [502, { code: 'SC_PROVIDER_ERROR' }])
    const report = f.reports[0]
    assertEquals(report.ok ? null : report.kind, kind)
    assertEquals(JSON.stringify(report).includes('k3x9'), false)
  }
})
Deno.test('Storno: offener Link wird bei Stripe ungültig', async () => {
  const f = fake({ state: 'open', answers: [{ status: 200, body: session({ status: 'expired' }) }] })
  assertEquals((await handlePay(post({ action: 'cancel', payment_id: PAY }), f.deps)).status, 200)
  assertEquals([f.requests[0].url.endsWith('/cs_0/expire'), f.requests[0].method, f.ctx.state], [true, 'POST', 'canceled'])
})
Deno.test('Storno nach Zahlung: abgelehnt, Stand übernommen', async () => {
  const f = fake({ state: 'open', answers: [{ status: 400 }, { status: 200, body: session({ status: 'complete', payment_status: 'paid' }) }] })
  assertEquals((await handlePay(post({ action: 'cancel', payment_id: PAY }), f.deps)).status, 409)
  assertEquals(f.ctx.state, 'paid')
})
Deno.test('Storno ohne Antwort von Stripe: nichts geändert', async () => {
  const f = fake({ state: 'open', answers: ['timeout'] })
  assertEquals((await handlePay(post({ action: 'cancel', payment_id: PAY }), f.deps)).status, 502)
  assertEquals(f.ctx.state, 'open')
})
Deno.test('Verbindungstest erzeugt einen Link und macht ihn ungültig', async () => {
  const f = fake()
  assertEquals(await (await handlePay(post({ action: 'test', connection_id: CONN }), f.deps)).json(), { ok: true, message: null })
  assertEquals([f.requests.length, f.requests[1].url.endsWith('/cs_1/expire'), f.tests], [2, true, [{ ok: true, message: null }]])
})
Deno.test('ohne Anmeldung, ohne Recht, falsche Anfrage', async () => {
  const f = fake({ denied: true })
  assertEquals((await handlePay(post({ action: 'link', payment_id: PAY }, 'bad'), f.deps)).status, 401)
  assertEquals((await handlePay(post({ action: 'link', payment_id: PAY }), f.deps)).status, 403)
  assertEquals((await handlePay(post({ action: 'link', payment_id: 'x' }), f.deps)).status, 400)
  assertEquals((await handlePay(post({ action: 'weg', payment_id: PAY }), f.deps)).status, 400)
  assertEquals(f.requests.length, 0)
})
