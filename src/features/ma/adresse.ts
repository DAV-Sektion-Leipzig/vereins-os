import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Filter in der Adresse, die sofort reagieren: Eine Navigation wird erst nach den Loadern wirksam. Wer schneller tippt oder
 * klickt, verlöre sonst Eingaben, weil jede Änderung noch vom alten Stand ausgeht. `search` ist der zuletzt gewünschte
 * Stand; für geladene Daten gilt weiter `useLocation().search`.
 */
export function useSearchDraft(): [search: string, go: (search: string, options?: { replace?: boolean }) => void] {
  const location = useLocation()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<{ key: string; search: string } | null>(null)
  const search = draft?.key === location.key ? draft.search : location.search

  function go(next: string, { replace = true }: { replace?: boolean } = {}) {
    setDraft({ key: location.key, search: next })
    void navigate({ pathname: location.pathname, search: next }, { replace, preventScrollReset: true })
  }

  return [search, go]
}
