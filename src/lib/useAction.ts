// Ein Aufruf mit „läuft“ und Fehlermeldung, für Dialoge und Formulare.
import { useCallback, useRef, useState } from 'react'
import { errorText } from '@/lib/errors'

type Result<T> = { data: T; error: null } | { data: null; error: unknown }

/**
 * `run` führt den Aufruf aus und gibt bei Erfolg `{ data }` zurück, bei einem Fehler null; die Meldung steht dann in
 * `error`. Ein zweiter Aufruf, solange der erste läuft, wird verworfen. `setError` ist für Prüfungen vor dem Aufruf.
 */
export function useAction() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)

  const run = useCallback(async <T>(call: () => PromiseLike<Result<T>>): Promise<{ data: T } | null> => {
    if (running.current) return null
    running.current = true
    setPending(true)
    setError(null)
    try {
      const result = await call()
      if (result.error !== null) {
        setError(errorText(result.error))
        return null
      }
      return { data: result.data as T }
    } catch (caught) {
      setError(errorText(caught))
      return null
    } finally {
      running.current = false
      setPending(false)
    }
  }, [])

  return { pending, error, setError, run }
}
