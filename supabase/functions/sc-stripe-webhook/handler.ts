// sc-stripe-webhook (spec.md SC Abschnitt 12, R22–R24): Meldungen von Stripe annehmen. Einziger eingehender Weg des SC.
// Adresse je Anbindung: …/functions/v1/sc-stripe-webhook?anbindung=<id>. Ohne gültige Signatur geschieht nichts, auch
// kein Protokolleintrag (sonst könnte jede:r das Protokoll füllen).
import { isUuid } from '../_shared/responses.ts'
import { type CheckoutSession, intentId, type PaymentEvent, verifySignature } from '../_shared/stripe.ts'

export interface WebhookDb {
  webhookSecret(connectionId: string): Promise<string | null>
  apply(paymentId: string, connectionId: string, event: PaymentEvent, session: CheckoutSession): Promise<string>
  refunded(paymentId: string, connectionId: string, intent: string | null, refundedCents: number, live: boolean): Promise<string>
}
export type WebhookDeps = { db: WebhookDb; now: () => number }

type Charge = {
  metadata: Record<string, string> | null
  payment_intent: string | { id: string } | null
  amount_refunded: number
  livemode: boolean
}

const MAX_BODY = 256 * 1024

function sessionEventOf(type: string, session: CheckoutSession): PaymentEvent | null {
  switch (type) {
    case 'checkout.session.completed':
      // Lastschrift und Ähnliches: abgeschlossen, aber noch nicht bezahlt
      return session.payment_status === 'paid' ? 'paid' : 'processing'
    case 'checkout.session.async_payment_succeeded':
      return 'paid'
    case 'checkout.session.async_payment_failed':
      return 'failed'
    case 'checkout.session.expired':
      return 'expired'
    default:
      return null
  }
}

const reply = (status: number, result: string) =>
  new Response(JSON.stringify({ result }), { status, headers: { 'Content-Type': 'application/json' } })

export async function handleWebhook(req: Request, deps: WebhookDeps): Promise<Response> {
  if (req.method !== 'POST') return reply(405, 'method')
  try {
    const connectionId = new URL(req.url).searchParams.get('anbindung')
    const header = req.headers.get('stripe-signature')
    if (!isUuid(connectionId) || !header) return reply(400, 'invalid')
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return reply(413, 'too_large')
    const body = await req.text()
    const secret = await deps.db.webhookSecret(connectionId)
    if (!secret || !(await verifySignature(body, header, secret, deps.now()))) return reply(400, 'invalid')

    const event = JSON.parse(body) as { type: string; data: { object: unknown } }
    let result = 'ignored'
    if (event.type === 'charge.refunded') {
      const charge = event.data.object as Charge
      const id = charge.metadata?.sc_payment_id
      if (isUuid(id)) {
        result = await deps.db.refunded(id, connectionId, intentId(charge.payment_intent), charge.amount_refunded, charge.livemode)
      }
    } else {
      const session = event.data.object as CheckoutSession
      const kind = sessionEventOf(event.type, session)
      const id = session.metadata?.sc_payment_id
      if (kind && isUuid(id)) result = await deps.db.apply(id, connectionId, kind, session)
    }
    // 409: Stripe meldet später erneut (Erstattung kam vor „bezahlt“)
    return reply(result === 'retry' ? 409 : 200, result)
  } catch (error) {
    console.error('sc-stripe-webhook failed', error instanceof Error ? error.name : 'unknown')
    return reply(500, 'error')
  }
}
