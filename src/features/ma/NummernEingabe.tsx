import { useEffect, useRef, useState } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { enteredNumbers, newEntry, splitPasted, type NumberEntry } from '@/features/ma/nummern'

type Props = {
  id: string
  label: string
  entries: NumberEntry[]
  onChange: (entries: NumberEntry[]) => void
  invalid?: boolean
}

// Nummern der neuen Stücke frei eingeben (Product Owner 23.12.2026), z. B. „KG-01“: je Stück ein Feld; Enter legt das
// nächste Feld an, eingefügte Listen werden auf mehrere Felder verteilt.
export function NummernEingabe({ id, label, entries, onChange, invalid }: Props) {
  const refs = useRef(new Map<string, HTMLInputElement>())
  const [focusKey, setFocusKey] = useState<string | null>(null)

  useEffect(() => {
    if (focusKey) refs.current.get(focusKey)?.focus()
  }, [focusKey, entries])

  function insertAfter(index: number, values: string[]) {
    const added = values.map((v) => newEntry(v))
    onChange([...entries.slice(0, index + 1), ...added, ...entries.slice(index + 1)])
    setFocusKey(added[added.length - 1].key)
  }

  function setValue(key: string, value: string) {
    onChange(entries.map((e) => (e.key === key ? { ...e, value } : e)))
  }

  function remove(index: number) {
    const next = entries.filter((_, i) => i !== index)
    onChange(next)
    setFocusKey(next[Math.max(0, index - 1)]?.key ?? null)
  }

  const count = enteredNumbers(entries).length

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-hint`}>
      <legend className="mb-2 text-sm font-medium leading-none">{label}</legend>
      {entries.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {entries.map((e, index) => (
            <li key={e.key} className="flex items-center">
              <Input
                id={index === 0 ? id : undefined}
                ref={(el) => {
                  if (el) refs.current.set(e.key, el)
                  else refs.current.delete(e.key)
                }}
                maxLength={20}
                className="h-11 w-28 rounded-r-none sm:h-8"
                placeholder={index === 0 ? 'z. B. KG-01' : undefined}
                value={e.value}
                aria-label={`Nummer ${index + 1}`}
                aria-invalid={invalid && !e.value.trim() ? true : undefined}
                onChange={(ev) => setValue(e.key, ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter') {
                    ev.preventDefault()
                    insertAfter(index, [''])
                  } else if (ev.key === 'Backspace' && e.value === '' && entries.length > 1) {
                    ev.preventDefault()
                    remove(index)
                  }
                }}
                onPaste={(ev) => {
                  const parts = splitPasted(ev.clipboardData.getData('text'))
                  if (parts.length < 2) return
                  ev.preventDefault()
                  // Leeres Feld: erste Nummer hinein, Rest dahinter; gefülltes Feld bleibt, alle kommen dahinter
                  const values = parts.map((v) => v.slice(0, 20))
                  const [first, ...rest] = e.value.trim() ? [e.value, ...values] : values
                  const next = entries.map((x) => (x.key === e.key ? { ...x, value: first } : x))
                  const added = rest.map((v) => newEntry(v))
                  onChange([...next.slice(0, index + 1), ...added, ...next.slice(index + 1)])
                  setFocusKey(added[added.length - 1].key)
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 rounded-l-none border-l-0 sm:size-8"
                onClick={() => remove(index)}
                aria-label={`Nummer ${e.value.trim() || index + 1} entfernen`}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="h-11 sm:h-8" onClick={() => insertAfter(entries.length - 1, [''])}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Stück hinzufügen
        </Button>
        <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {count === 1 ? '1 neues Stück' : `${count} neue Stücke`}
        </span>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Je Stück eine Nummer, z. B. KG-01. Enter legt das nächste Feld an; eine kopierte Liste verteilt sich auf mehrere Felder.
      </p>
    </fieldset>
  )
}
