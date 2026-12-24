// Referate für Auswahlfelder und Filter. Welche sichtbar sind, entscheidet die Datenbank (RLS).
import { supabase } from '@/lib/supabase'

export type ReferatOption = { id: string; name: string; is_active: boolean }

/** Alle Referate in fester Reihenfolge, auch stillgelegte; bei einem Fehler null. */
export async function loadReferate(): Promise<ReferatOption[] | null> {
  const { data, error } = await supabase.from('ea_referate').select('id, name, is_active').order('sort_order').order('name')
  return error ? null : ((data ?? []) as ReferatOption[])
}

/** Nur aktive Referate, für Loader; bei einem Fehler die Fehlerseite, damit eine Störung nicht wie „keine Referate“ aussieht. */
export async function loadActiveReferate(): Promise<ReferatOption[]> {
  const referate = await loadReferate()
  if (!referate) throw new Response('Fehler', { status: 500 })
  return referate.filter((r) => r.is_active)
}
