// Supabase-Anbindung für sc-send: Aufrufer (JWT) und Service-Client für die Funktionen mit grant an service_role.
import { callerClient, hasEdit, rpcOf, serviceClient, userIdOf } from '../_shared/supabase.ts'
import { mailRoute } from './redirect.ts'
import type { ClaimedMail, Mail, ScDeps } from './types.ts'

export function makeScDeps(): ScDeps {
  const rpc = rpcOf(serviceClient())

  return {
    fetch: (input, init) => fetch(input, init),
    route: mailRoute(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('MAIL_REDIRECT_TO')),
    db: {
      callerUserId: (jwt) => userIdOf(callerClient(jwt), jwt),
      callerHasScEdit: (jwt) => hasEdit(callerClient(jwt), 'SC'),
      checkDispatchSecret: (secret) => rpc<boolean>('sc_check_dispatch_secret', { p_secret: secret }),
      claim: (max) => rpc<ClaimedMail[]>('sc_claim', { p_max: max }),
      connectionKey: (id) => rpc<string | null>('sc_connection_key', { p_connection: id }),
      report: (outboxId, result) =>
        rpc<void>('sc_report', {
          p_outbox: outboxId,
          p_ok: result.ok,
          p_error_kind: result.ok ? null : result.kind,
          p_message: result.ok ? null : result.message,
          p_provider_id: result.ok ? result.messageId : null,
        }),
      async testPrepare(connectionId, userId) {
        const rows = await rpc<Mail[]>('sc_test_prepare', { p_connection: connectionId, p_user: userId })
        if (!rows?.length) throw new Error('SC_CONNECTION_UNKNOWN')
        return rows[0]
      },
      testReport: (connectionId, userId, ok, message) =>
        rpc<void>('sc_test_report', { p_connection: connectionId, p_user: userId, p_ok: ok, p_message: message }),
    },
  }
}
