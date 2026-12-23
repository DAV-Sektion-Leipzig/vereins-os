import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/features/gr/shared/ui'
import type { ActivePerson } from '@/features/ma/ausleihen'
import { maRpc } from '@/features/ma/rpc'

export type ChosenPerson = { id: string; name: string; functions: string | null }

// US-MA-16 AK2 (spec.md MA B6.3, R30): Aktive:n suchen und wählen; Vorschläge ab zwei Zeichen, nur Ehrenamtsstatus „aktiv“.
export function AktiveSuche({ person, onChange, error }: { person: ChosenPerson | null; onChange: (p: ChosenPerson | null) => void; error?: string }) {
  const [text, setText] = useState('')
  const [result, setResult] = useState<{ text: string; persons: ActivePerson[]; error: string | null } | null>(null)
  const search = text.trim()

  useEffect(() => {
    if (search.length < 2) return
    let active = true
    const timer = setTimeout(() => {
      void maRpc<ActivePerson[]>('ma_active_persons', { p_search: search }).then((res) => {
        if (active) setResult({ text: search, persons: res.data ?? [], error: res.error })
      })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [search])

  if (person) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm">
          <span className="flex flex-col">
            <span className="font-medium">{person.name}</span>
            {person.functions && <span className="text-muted-foreground">{person.functions}</span>}
          </span>
          <Button type="button" variant="ghost" size="sm" className="ml-auto h-11 sm:h-7" onClick={() => onChange(null)}>
            Andere Person
          </Button>
        </div>
        <FormError text={error ?? null} />
      </div>
    )
  }

  const current = search.length >= 2 && result?.text === search ? result : null
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="ma-person">Name</Label>
      <Input id="ma-person" type="search" autoComplete="off" placeholder="Mindestens zwei Buchstaben" className="h-11 sm:h-8" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={Boolean(error)} />
      <div aria-live="polite">
        {current?.error && <FormError text={current.error} />}
        {current && !current.error && current.persons.length === 0 && <p className="text-sm text-muted-foreground">Keine aktive Person gefunden.</p>}
        {current && current.persons.length > 0 && (
          <ul aria-label="Vorschläge" className="divide-y rounded-lg border">
            {current.persons.map((p) => (
              <li key={p.person_id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full flex-col justify-center px-3 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => onChange({ id: p.person_id, name: p.display_name, functions: p.functions })}
                >
                  <span className="font-medium">{p.display_name}</span>
                  {p.functions && <span className="text-muted-foreground">{p.functions}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FormError text={error ?? null} />
    </div>
  )
}
