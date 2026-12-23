// Deno-Tests sc-stripe-webhook (spec.md SC Abschnitt 12, R22–R24): Signatur, Zuordnung der Meldungen.
import { assertEquals } from 'jsr:@std/assert@1'
import { handleWebhook, type WebhookDeps } from './handler.ts'

const SECRET = 'whsec_geheim12345678'
const PAY = '00000000-0000-4000-8000-0000000000a1'
const CONN = '00000000-0000-4000-8000-000000000c01'
const NOW = 1_800_000_000_000

async function sign(body: string, secret = SECRET, t = NOW / 1000) {
  const e = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, e.encode(`${t}.${body}`)))
  return `t=${t},v1=${[...mac].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}
function fake(answer = 'applied') {
  const calls: unknown[][] = []
  const deps: WebhookDeps = {
    now: () => NOW,
    db: {
      webhookSecret: (id) => Promise.resolve(id === CONN ? SECRET : null),
      apply: (id, conn, event) => { calls.push([id, conn, event]); return Promise.resolve(answer) },
      refunded: (...args) => { calls.push(args); return Promise.resolve(answer) },
    },
  }
  return { deps, calls }
}
const event = (type: string, object: unknown) => JSON.stringify({ type, data: { object } })
const req = (body: string, signature: string, conn = CONN) =>
  new Request(`http://x/sc-stripe-webhook?anbindung=${conn}`, { method: 'POST', headers: { 'stripe-signature': signature }, body })
const paid = event('checkout.session.completed', { id: 'cs_1', payment_status: 'paid', metadata: { sc_payment_id: PAY } })

Deno.test('gültige Meldung „bezahlt“', async () => {
  const f = fake()
  assertEquals((await handleWebhook(req(paid, await sign(paid)), f.deps)).status, 200)
  assertEquals(f.calls, [[PAY, CONN, 'paid']])
})
Deno.test('falsche, alte, fehlende Signatur und veränderter Inhalt: abgelehnt ohne Wirkung', async () => {
  const f = fake()
  const good = await sign(paid)
  for (const r of [
    req(paid, await sign(paid, 'whsec_anderer12345')), req(paid, await sign(paid, SECRET, NOW / 1000 - 301)),
    req(paid + ' ', good), req(paid, 't=1'), req(paid, good, PAY), req(paid, good, 'x'),
    new Request(`http://x/?anbindung=${CONN}`, { method: 'POST', body: paid }),
  ]) assertEquals((await handleWebhook(r, f.deps)).status, 400)
  assertEquals(f.calls, [])
})
Deno.test('mehrere v1-Signaturen (Wechsel des Schlüssels)', async () => {
  const f = fake()
  const [t, v1] = (await sign(paid)).split(',')
  assertEquals((await handleWebhook(req(paid, `${t},v1=${'0'.repeat(64)},${v1},v0=abc`), f.deps)).status, 200)
})
Deno.test('Zuordnung der Arten', async () => {
  for (const [type, status, expected] of [
    ['checkout.session.completed', 'unpaid', 'processing'], ['checkout.session.async_payment_succeeded', 'paid', 'paid'],
    ['checkout.session.async_payment_failed', 'unpaid', 'failed'], ['checkout.session.expired', 'unpaid', 'expired'],
  ]) {
    const f = fake()
    const body = event(type, { id: 'cs_1', payment_status: status, metadata: { sc_payment_id: PAY } })
    await handleWebhook(req(body, await sign(body)), f.deps)
    assertEquals(f.calls[0][2], expected)
  }
})
Deno.test('fremde Zahlungen und unbekannte Arten: angenommen, ohne Wirkung', async () => {
  const f = fake()
  for (const body of [event('checkout.session.completed', { id: 'cs', payment_status: 'paid', metadata: {} }), event('customer.created', { id: 'c' })]) {
    assertEquals((await handleWebhook(req(body, await sign(body)), f.deps)).status, 200)
  }
  assertEquals(f.calls, [])
})
Deno.test('Erstattung mit Summe; „retry“ → 409', async () => {
  const body = event('charge.refunded', { metadata: { sc_payment_id: PAY }, payment_intent: 'pi_1', amount_refunded: 500, livemode: false })
  const f = fake()
  assertEquals((await handleWebhook(req(body, await sign(body)), f.deps)).status, 200)
  assertEquals(f.calls, [[PAY, CONN, 'pi_1', 500, false]])
  assertEquals((await handleWebhook(req(body, await sign(body)), fake('retry').deps)).status, 409)
})
