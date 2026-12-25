import { useEffect, useState } from 'react'
import { loadQuote, type Quote } from '@/features/ma/kosten'
import type { BorrowerKind } from '@/features/ma/labels'
import type { Period } from '@/features/ma/zeitraum'

export type QuoteState = { rows: Quote[] | null; error: string | null; loading: boolean }

/** Berechnete Beträge zu Art, Zeitraum und Stücken; ohne Zeitraum oder Stücke nichts. Veraltete Antworten zählen nicht. */
export function useQuote(kind: BorrowerKind, period: Period | null, pieceIds: string[]): QuoteState {
  const [result, setResult] = useState<{ key: string; rows: Quote[] | null; error: string | null } | null>(null)
  const key = period && pieceIds.length > 0 ? JSON.stringify([kind, period.from, period.to, [...pieceIds].sort()]) : null

  useEffect(() => {
    if (!key) return
    let active = true
    const [k, from, to, pieces] = JSON.parse(key) as [BorrowerKind, string, string, string[]]
    void loadQuote(k, from, to, pieces).then((res) => active && setResult({ key, rows: res.data, error: res.error }))
    return () => {
      active = false
    }
  }, [key])

  const current = key !== null && result?.key === key ? result : null
  return { rows: current?.rows ?? null, error: current?.error ?? null, loading: key !== null && !current }
}
