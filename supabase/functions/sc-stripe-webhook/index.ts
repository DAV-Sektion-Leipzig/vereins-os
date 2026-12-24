// Einstieg der Edge Function sc-stripe-webhook; die Logik liegt in handler.ts (testbar ohne Supabase).
import { intentId } from '../_shared/stripe.ts'
import { rpcOf, serviceClient } from '../_shared/supabase.ts'
import { handleWebhook, type WebhookDeps } from './handler.ts'

const rpc = rpcOf(serviceClient())

const deps: WebhookDeps = {
  now: () => Date.now(),
  db: {
    webhookSecret: (id) => rpc<string | null>('sc_webhook_secret', { p_connection: id }),
    apply: (id, connection, event, session) =>
      rpc<string>('sc_payment_apply', {
        p_payment: id,
        p_connection: connection,
        p_event: event,
        p_session: session.id,
        p_intent: intentId(session.payment_intent),
        p_amount_cents: session.amount_total,
        p_currency: session.currency,
        p_live: session.livemode,
      }),
    refunded: (id, connection, intent, cents, live) =>
      rpc<string>('sc_payment_refunded', {
        p_payment: id,
        p_connection: connection,
        p_intent: intent,
        p_refunded_cents: cents,
        p_live: live,
      }),
  },
}

Deno.serve((req) => handleWebhook(req, deps))
