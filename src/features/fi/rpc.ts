// Aufruf der FI-Funktionen (security definer, spec.md FI 2) mit Meldung nach contracts/error-codes.md.
import { fiError, type FiError } from '@/features/fi/errors'
import { callRpc, type RpcResult } from '@/lib/rpc'

export type FiResult<T> = RpcResult<T, FiError>

export function fiRpc<T = unknown>(name: string, args: Record<string, unknown>, names?: Record<string, string>): Promise<FiResult<T>> {
  return callRpc(name, args, (error) => fiError(error, names))
}
