// Supabase-Anbindung für sc-pay: JWT des Aufrufers prüfen, sonst Service-Client für Funktionen mit grant an service_role.
import { intentId } from '../_shared/stripe.ts'
import { rpcOf, serviceClient, userIdOf } from '../_shared/supabase.ts'
import type { PayDeps, PaymentContext, PreparedPayment } from './types.ts'

export function makePayDeps(): PayDeps {
  const service = serviceClient()
  const rpc = rpcOf(service)
  async function row<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const rows = await rpc<T[]>(name, args)
    if (!rows?.length) throw new Error('SC_FORBIDDEN')
    return rows[0]
  }

  return {
    fetch: (input, init) => fetch(input, init),
    db: {
      callerUserId: (jwt) => userIdOf(service, jwt),
      connectionKey: (id) => rpc<string | null>('sc_connection_key', { p_connection: id }),
      context: (id, user) => row<PaymentContext>('sc_payment_context', { p_payment: id, p_user: user }),
      prepare: (id, user) => row<PreparedPayment>('sc_payment_prepare', { p_payment: id, p_user: user }),
      linkReport: (id, attempt, result) =>
        rpc<void>('sc_payment_link_report', {
          p_payment: id,
          p_attempt: attempt,
          p_session: result.ok ? result.session.id : null,
          p_url: result.ok ? result.session.url : null,
          p_expires_at: result.ok ? new Date(result.session.expires_at * 1000).toISOString() : null,
          p_error_kind: result.ok ? null : result.kind,
          p_message: result.ok ? null : result.message,
        }),
      apply: (id, connection, event, session) =>
        rpc<void>('sc_payment_apply', {
          p_payment: id,
          p_connection: connection,
          p_event: event,
          p_session: session.id,
          p_intent: intentId(session.payment_intent),
          p_amount_cents: session.amount_total,
          p_currency: session.currency,
          p_live: session.livemode,
        }),
      cancel: (id, user) => rpc<void>('sc_payment_cancel', { p_payment: id, p_user: user }),
      testPrepare: (id, user) => rpc<string>('sc_payment_test_prepare', { p_connection: id, p_user: user }),
      testReport: (id, user, ok, message) =>
        rpc<void>('sc_test_report', { p_connection: id, p_user: user, p_ok: ok, p_message: message }),
    },
  }
}
