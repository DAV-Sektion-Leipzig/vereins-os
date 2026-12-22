// sc-pay (spec.md SC Abschnitt 12, R19–R27): Zahlungslink erzeugen, Stand abgleichen, stornieren, Verbindung testen.
// POST { action: 'link' | 'sync' | 'cancel', payment_id } bzw. { action: 'test', connection_id }, Bearer-JWT.
// Rechte prüft die Datenbank (sc_payment_context). Der Key verlässt diese Funktion nur in Richtung Stripe.
import { corsHeaders } from '../_shared/cors.ts'
import { bearerToken, FunctionError, isUuid, json, readJsonBody } from '../_shared/responses.ts'
import { createSession, expireSession, getSession, sessionEvent } from '../_shared/stripe.ts'
import type { PayDeps, PaymentContext } from './types.ts'

const RPC_STATUS: Record<string, number> = {
  SC_FORBIDDEN: 403,
  SC_CONNECTION_UNKNOWN: 404,
  SC_PAYMENT_STATE: 409,
  SC_KEY_MISSING: 422,
  SC_PAYMENT_UNAVAILABLE: 422,
  SC_MODULE_NOT_ALLOWED: 422,
}

type PaymentResult = { state: string; url: string | null }

async function requireKey(deps: PayDeps, connectionId: string): Promise<string> {
  const key = await deps.db.connectionKey(connectionId)
  if (!key) throw new FunctionError(422, 'SC_KEY_MISSING')
  return key
}

/** Stand bei Stripe abfragen, falls es einen Zahlungslink gibt, und übernehmen. */
async function sync(deps: PayDeps, paymentId: string, userId: string, ctx: PaymentContext): Promise<PaymentContext> {
  if (!ctx.session_id || !ctx.connection_id || !['open', 'processing'].includes(ctx.state)) return ctx
  const key = await requireKey(deps, ctx.connection_id)
  const result = await getSession(deps.fetch, key, ctx.session_id)
  if (!result.ok) throw new FunctionError(502, 'SC_PROVIDER_ERROR')
  const event = sessionEvent(result.data)
  if (!event) return ctx
  await deps.db.apply(paymentId, ctx.connection_id, event, result.data)
  return await deps.db.context(paymentId, userId)
}

async function link(deps: PayDeps, paymentId: string, userId: string): Promise<PaymentResult> {
  let ctx = await deps.db.context(paymentId, userId)
  if (ctx.state === 'open') {
    if (ctx.url_valid) return { state: ctx.state, url: ctx.checkout_url }
    // Link abgelaufen, aber noch keine Meldung: erst klären, ob doch bezahlt wurde
    ctx = await sync(deps, paymentId, userId, ctx)
  }
  const prepared = await deps.db.prepare(paymentId, userId)
  const key = await requireKey(deps, prepared.connection_id)
  const result = await createSession(deps.fetch, key, {
    description: prepared.description,
    amountCents: prepared.amount_cents,
    currency: prepared.currency,
    appUrl: prepared.app_url,
    metadata: { sc_payment_id: paymentId },
    idempotencyKey: `sc_payment_${paymentId}_${prepared.attempt}`,
  })
  await deps.db.linkReport(paymentId, prepared.attempt, result.ok ? { ok: true, session: result.data } : result)
  if (!result.ok) throw new FunctionError(502, 'SC_PROVIDER_ERROR')
  // Neu lesen: Die Zahlung kann inzwischen storniert sein, dann gibt es keinen Link
  ctx = await deps.db.context(paymentId, userId)
  return { state: ctx.state, url: ctx.state === 'open' ? ctx.checkout_url : null }
}

async function cancel(deps: PayDeps, paymentId: string, userId: string): Promise<PaymentResult> {
  const ctx = await deps.db.context(paymentId, userId)
  if (ctx.state === 'open' && ctx.session_id && ctx.connection_id) {
    const key = await requireKey(deps, ctx.connection_id)
    const result = await expireSession(deps.fetch, key, ctx.session_id)
    if (!result.ok) {
      // Stripe lehnt ab, wenn der Link schon bezahlt oder abgelaufen ist
      if (result.kind !== 'request') throw new FunctionError(502, 'SC_PROVIDER_ERROR')
      const now = await sync(deps, paymentId, userId, ctx)
      if (now.state !== 'expired') throw new FunctionError(409, 'SC_PAYMENT_STATE')
    }
  }
  await deps.db.cancel(paymentId, userId)
  return { state: 'canceled', url: null }
}

/** Prüft genau das Recht, das gebraucht wird: Zahlungslink über 1,00 € erzeugen und sofort ungültig machen. */
async function test(deps: PayDeps, connectionId: string, userId: string): Promise<{ ok: boolean; message: string | null }> {
  const appUrl = await deps.db.testPrepare(connectionId, userId)
  const key = await requireKey(deps, connectionId)
  let result = await createSession(deps.fetch, key, {
    description: 'Verbindungstest Vereins OS',
    amountCents: 100,
    currency: 'eur',
    appUrl,
    metadata: { sc_test: '1' },
  })
  if (result.ok) result = await expireSession(deps.fetch, key, result.data.id)
  const message = result.ok ? null : result.message
  await deps.db.testReport(connectionId, userId, result.ok, message)
  return { ok: result.ok, message }
}

export async function handlePay(req: Request, deps: PayDeps): Promise<Response> {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })
  try {
    const body = await readJsonBody(req)
    const userId = await deps.db.callerUserId(bearerToken(req))
    if (!userId) throw new FunctionError(401, 'SC_UNAUTHENTICATED')

    if (body.action === 'test') {
      if (!isUuid(body.connection_id)) throw new FunctionError(400, 'SC_BAD_REQUEST')
      return json(200, await test(deps, body.connection_id, userId), origin)
    }
    if (!isUuid(body.payment_id)) throw new FunctionError(400, 'SC_BAD_REQUEST')
    const id = body.payment_id
    if (body.action === 'link') return json(200, await link(deps, id, userId), origin)
    if (body.action === 'cancel') return json(200, await cancel(deps, id, userId), origin)
    if (body.action === 'sync') {
      const ctx = await sync(deps, id, userId, await deps.db.context(id, userId))
      return json(200, { state: ctx.state, url: ctx.state === 'open' ? ctx.checkout_url : null }, origin)
    }
    throw new FunctionError(400, 'SC_BAD_REQUEST')
  } catch (error) {
    if (error instanceof FunctionError) return json(error.status, { code: error.code.replace(/^AD_/, 'SC_') }, origin)
    const code = error instanceof Error ? error.message : ''
    if (code in RPC_STATUS) return json(RPC_STATUS[code], { code }, origin)
    console.error('sc-pay failed', error instanceof Error ? error.name : 'unknown')
    return json(500, { code: 'SC_UNEXPECTED' }, origin)
  }
}
