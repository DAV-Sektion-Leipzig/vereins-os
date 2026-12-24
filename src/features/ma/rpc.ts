// Aufruf der MA-Funktionen (security definer, spec.md MA 2.3) mit Meldung nach contracts/error-codes.md.
import { maMessage, pieceDetail, type MaContext, type PieceDetail } from '@/features/ma/errors'
import { callRpc } from '@/lib/rpc'

export type MaResult<T> = { data: T; error: null; code: null } | { data: null; error: string; code: string; piece?: PieceDetail | null }

export async function maRpc<T = unknown>(name: string, args: Record<string, unknown>, context?: MaContext): Promise<MaResult<T>> {
  const res = await callRpc<T, { error: string; code: string; piece: PieceDetail | null }>(name, args, (error) => ({
    error: maMessage(error, context),
    code: (error as { message?: string } | null)?.message ?? '',
    piece: pieceDetail(error),
  }))
  return res.error ? { data: null, ...res.error } : { data: res.data as T, error: null, code: null }
}
