import { useCallback, useEffect, useRef } from 'react'

/**
 * Nächster Filter nach einer Änderung. Solange die Seite noch lädt, stehen im geladenen Filter die alten Werte; eine
 * zweite Änderung würde die erste sonst verwerfen.
 */
export function useNextFilter<F extends object>(loaded: F) {
  const latest = useRef(loaded)
  useEffect(() => {
    latest.current = loaded
  }, [loaded])

  return useCallback((key: keyof F, value: F[keyof F]): F => {
    latest.current = { ...latest.current, [key]: value }
    return latest.current
  }, [])
}
