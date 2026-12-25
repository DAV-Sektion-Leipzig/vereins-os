// Aufruf einer Datenbankfunktion (security definer) mit lesbarer Meldung. Die Module geben ihre Übersetzung der
// Fehlercodes mit (contracts/error-codes.md): dsRpc, ezRpc, fiRpc, grRpc, maRpc, tkRpc.
import { supabase } from '@/lib/supabase'

export type RpcResult<T, E> = { data: T; error: null } | { data: null; error: E }

/** Wirft nie: Fehler der Datenbank und des Netzes laufen beide durch `toError`. */
export async function callRpc<T, E>(name: string, args: Record<string, unknown>, toError: (error: unknown) => E): Promise<RpcResult<T, E>> {
  try {
    const { data, error } = await supabase.rpc(name, args)
    if (error) return { data: null, error: toError(error) }
    return { data: data as T, error: null }
  } catch (caught) {
    return { data: null, error: toError(caught) }
  }
}
