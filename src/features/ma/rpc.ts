// Aufruf der MA-Funktionen (security definer, spec.md MA 2.3) mit Meldung nach contracts/error-codes.md.
import { maMessage, pieceDetail, type MaContext, type PieceDetail } from '@/features/ma/errors'
import { supabase } from '@/lib/supabase'

export type MaResult<T> = { data: T; error: null; code: null } | { data: null; error: string; code: string; piece?: PieceDetail | null }

export async function maRpc<T = unknown>(name: string, args: Record<string, unknown>, context?: MaContext): Promise<MaResult<T>> {
  try {
    const { data, error } = await supabase.rpc(name, args)
    if (error) return { data: null, error: maMessage(error, context), code: error.message, piece: pieceDetail(error) }
    return { data: data as T, error: null, code: null }
  } catch (caught) {
    return { data: null, error: maMessage(caught, context), code: 'NETWORK' }
  }
}
