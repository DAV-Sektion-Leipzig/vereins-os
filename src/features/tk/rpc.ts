// Aufruf der TK-Funktionen (security definer, spec.md TK 2) mit Meldung nach contracts/error-codes.md.
import { tkError, type TkError } from '@/features/tk/errors'
import { callRpc, type RpcResult } from '@/lib/rpc'

export type TkResult<T> = RpcResult<T, TkError>

export function tkRpc<T = unknown>(name: string, args: Record<string, unknown>, action?: string): Promise<TkResult<T>> {
  return callRpc(name, args, (error) => tkError(error, action))
}
