// Ein Aufruf mit „läuft“ und Fehlermeldung, für Dialoge und Formulare.
import { useCallback, useRef, useState } from 'react'
import { errorText } from '@/lib/errors'

type Result<T> = { data: T; error: null } | { data: null; error: unknown }

/**
 * `run` führt den Aufruf aus und gibt bei Erfolg `{ data }` zurück, bei einem Fehler null; die Meldung steht dann in
 * `error`. Ein zweiter Aufruf, solange der erste läuft, wird verworfen. `setError` ist für Prüfungen vor dem Aufruf.
 * `stayPending`: Folgt auf den Erfolg ein Seitenwechsel, bleibt alles bis dahin gesperrt. Sonst legt ein zweiter Klick
 * während des Ladens der nächsten Seite doppelt an.
 */
export function useAction() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)

  const run = useCallback(async <T>(call: () => PromiseLike<Result<T>>, { stayPending = false } = {}): Promise<{ data: T } | null> => {
    if (running.current) return null
    running.current = true
    setPending(true)
    setError(null)
    let done = false
    try {
      const result = await call()
      if (result.error !== null) {
        setError(errorText(result.error))
        return null
      }
      done = true
      return { data: result.data as T }
    } catch (caught) {
      setError(errorText(caught))
      return null
    } finally {
      if (!done || !stayPending) {
        running.current = false
        setPending(false)
      }
    }
  }, [])

  return { pending, error, setError, run }
}
