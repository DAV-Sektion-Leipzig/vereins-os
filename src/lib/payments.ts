// Zahlungen über den Bezahldienst für alle Fachmodule (spec.md SC Abschnitt 12, contracts/zahlungen.md).
// Die Zahlung legt das Modul mit einer eigenen Datenbankfunktion an (sc_payment_request); hier folgen Link und Stand.
import { callFunction } from '@/lib/functions'

export type PaymentState =
  | 'requested' | 'open' | 'processing' | 'paid' | 'failed' | 'expired' | 'canceled' | 'partially_refunded' | 'refunded'

export const PAYMENT_LABELS: Record<PaymentState, string> = {
  requested: 'angelegt',
  open: 'offen',
  processing: 'in Bearbeitung',
  paid: 'bezahlt',
  failed: 'fehlgeschlagen',
  expired: 'Link abgelaufen',
  canceled: 'storniert',
  partially_refunded: 'teilweise erstattet',
  refunded: 'erstattet',
}

type PaymentResult = { state: PaymentState; url: string | null }

const call = (action: 'link' | 'sync' | 'cancel', id: string) => callFunction<PaymentResult>('sc-pay', { action, payment_id: id })

/** Zahlungslink holen; ein noch gültiger Link wird wiederverwendet (24 Stunden). */
export const paymentLink = (id: string) => call('link', id)
/** Stand direkt bei Stripe abfragen, falls eine Meldung fehlt. */
export const syncPayment = (id: string) => call('sync', id)
/** Stornieren; der offene Zahlungslink wird bei Stripe ungültig. */
export const cancelPayment = (id: string) => call('cancel', id)
