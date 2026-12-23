// Abhängigkeiten der Edge Function sc-pay (spec.md SC Abschnitt 12). index.ts verdrahtet Supabase, die Tests Fakes.
import type { CheckoutSession, PaymentEvent, StripeErrorKind } from '../_shared/stripe.ts'

export type PaymentContext = {
  connection_id: string | null
  state: string
  session_id: string | null
  checkout_url: string | null
  url_valid: boolean
}

export type PreparedPayment = {
  connection_id: string
  attempt: number
  description: string
  amount_cents: number
  currency: string
  app_url: string
}

export type LinkReport =
  | { ok: true; session: CheckoutSession }
  | { ok: false; kind: StripeErrorKind; message: string }

/** Alle Methoden werfen Error mit dem Fehlercode (SC_FORBIDDEN, SC_PAYMENT_STATE, …) als message. */
export interface PayDb {
  callerUserId(jwt: string): Promise<string | null>
  connectionKey(connectionId: string): Promise<string | null>
  context(paymentId: string, userId: string): Promise<PaymentContext>
  prepare(paymentId: string, userId: string): Promise<PreparedPayment>
  linkReport(paymentId: string, attempt: number, result: LinkReport): Promise<void>
  apply(paymentId: string, connectionId: string, event: PaymentEvent, session: CheckoutSession): Promise<void>
  cancel(paymentId: string, userId: string): Promise<void>
  testPrepare(connectionId: string, userId: string): Promise<string>
  testReport(connectionId: string, userId: string, ok: boolean, message: string | null): Promise<void>
}

export type PayDeps = { db: PayDb; fetch: typeof fetch }
