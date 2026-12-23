// Einstieg der Edge Function sc-stripe-webhook; die Logik liegt in handler.ts (testbar ohne Supabase).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { intentId } from '../_shared/stripe.ts'
import { handleWebhook, type WebhookDeps } from './handler.ts'

const service = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await service.rpc(name, args)
  if (error) throw new Error(error.message)
  return data as T
}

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
