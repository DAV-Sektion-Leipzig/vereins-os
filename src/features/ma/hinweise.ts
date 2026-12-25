// Zahlen für die Startseite (spec.md MA B6.7, C6.10). Eigene kleine Datei, weil sie im Startpaket landet.
import { maRpc } from '@/features/ma/rpc'
import { supabase } from '@/lib/supabase'

/** condition = Stück fällt aus, not_back = Stück aus einer überfälligen Ausleihe noch nicht zurück. */
export type FailReason = 'condition' | 'not_back'

type Todo = { overdue: number; due_today: number; issue_today: number; not_collected: number; refunds: number }

export type StartCounts = { inspections: number; failing: number; notBack: number; overdue: number; refunds: number }

/** Zahl der Stücke mit überfälliger Prüfung (A13, P13). */
async function loadInspections(): Promise<number> {
  const { data, error } = await supabase.from('ma_materials_v').select('pieces_overdue')
  if (error || !data) return 0
  return (data as { pieces_overdue: number }[]).reduce((sum, r) => sum + Number(r.pieces_overdue), 0)
}

/** Ein Hinweis, der sich nicht laden lässt, entfällt; die übrigen bleiben. */
export async function loadStartCounts(): Promise<StartCounts> {
  const [inspections, failed, todo] = await Promise.all([
    loadInspections(),
    maRpc<{ reason: FailReason }[]>('ma_failed_loans', {}),
    maRpc<Todo[]>('ma_loan_todo', {}),
  ])
  const failedRows = failed.data ?? []
  const notBack = failedRows.filter((f) => f.reason === 'not_back').length
  return {
    inspections,
    notBack,
    failing: failedRows.length - notBack,
    overdue: todo.data?.[0]?.overdue ?? 0,
    refunds: todo.data?.[0]?.refunds ?? 0,
  }
}
