// Beträge einer Ausleihe (spec.md MA C5.1, C5.2; contracts/database-api.md Teil C). Gerechnet wird nur in der Datenbank.
import type { BorrowerKind } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { supabase } from '@/lib/supabase'

export type DepositState = 'none' | 'open' | 'received' | 'released' | 'refunded'

export type Finance = {
  loan_id: string
  /** null = beim Material fehlt die Ausleihgebühr. */
  fee_calc: number | null
  /** Ohne Überziehungsgebühr. */
  fee_due: number | null
  fee_is_manual: boolean
  deposit_calc: number
  deposit_due: number
  deposit_is_manual: boolean
  fee_missing: boolean
  /** Offene Gebühren einschließlich Überziehungsgebühr. */
  open_amount: number
  open_deposit: number
  /** Überziehungsgebühr, wenn heute zurückgegeben wird. */
  late_fee_preview: number
  retain_max: number
  refund_amount: number
  /** Jetzt zurückzuzahlen und noch nicht bestätigt. */
  refund_ready: boolean
  deposit_state: DepositState
  is_settled: boolean
}

export type Quote = { piece_id: string; fee: number | null; deposit: number; fee_missing: boolean }

/** Einstellungen der Homepage (spec.md MA D3); ändern nur mit MA verwalten. */
export type PublicSettings = {
  public_enabled: boolean
  public_lead_days: number
  public_max_weeks: number
  /** Mittwoche ohne Übergabe (A69). */
  public_closed_days: string[]
  bank_recipient: string | null
  bank_iban: string | null
  rules_url: string | null
  privacy_url: string | null
}

export type Settings = { late_fee_rate: number; handover_text: string; office_email: string } & PublicSettings

/** Beträge je Ausleihe; bei einem Fehler null. */
export async function loadFinance(loanIds: string[]): Promise<Map<string, Finance> | null> {
  if (loanIds.length === 0) return new Map()
  const res = await maRpc<Finance[]>('ma_loan_finance', { p_loans: loanIds })
  return res.error === null ? new Map(res.data.map((f) => [f.loan_id, f])) : null
}

export const loadQuote = (kind: BorrowerKind, starts: string, ends: string, pieces: string[]) =>
  maRpc<Quote[]>('ma_loan_quote', { p_kind: kind, p_starts: starts, p_ends: ends, p_pieces: pieces })

export async function loadSettings(): Promise<Settings | null> {
  const { data, error } = await supabase
    .from('ma_settings')
    .select(
      'late_fee_rate, handover_text, office_email, public_enabled, public_lead_days, public_max_weeks, public_closed_days, ' +
        'bank_recipient, bank_iban, rules_url, privacy_url',
    )
    .single()
  return error ? null : (data as unknown as Settings)
}
