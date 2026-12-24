// Aufruf der Gruppen-Funktionen (security definer, GR spec.md 2.3) mit Meldung nach contracts/error-codes.md.
import { toMessage } from '@/lib/errors'
import { callRpc, type RpcResult } from '@/lib/rpc'

export function grRpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<RpcResult<T, string>> {
  return callRpc(name, args, (error) => toMessage(error).text)
}
