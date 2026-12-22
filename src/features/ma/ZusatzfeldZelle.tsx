import { useState } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import type { Field, FieldValue } from '@/features/ma/data'
import { MA_MESSAGES } from '@/features/ma/errors'
import { normalizeNumber } from '@/features/ma/filter'
import { fieldInput } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'

type Props = { pieceId: string; pieceNumber: number; field: Field; value: FieldValue | undefined; onSaved: () => void }

// US-MA-06 (spec.md MA 6.4, R7): Wert eines Zusatzfelds am Stück; speichern beim Verlassen des Felds, leer löscht.
export function ZusatzfeldZelle({ pieceId, pieceNumber, field, value, onSaved }: Props) {
  const initial = fieldInput(field, value)
  const [text, setText] = useState(initial)
  const [shown, setShown] = useState(initial)
  const [invalid, setInvalid] = useState(false)

  // Neuer Wert aus der Datenbank (nach dem Speichern): Eingabe übernehmen
  if (shown !== initial) {
    setShown(initial)
    setText(initial)
  }

  async function save() {
    if (text === initial) return setInvalid(false)
    let payload = text.trim()
    if (field.field_type === 'number') {
      const n = normalizeNumber(text)
      if (n === null) {
        setInvalid(true)
        return toast.error(MA_MESSAGES.invalidNumber)
      }
      payload = n
    }
    const res = await maRpc('ma_set_field_value', { p_piece: pieceId, p_field: field.id, p_value: payload }, field.field_type === 'text' ? undefined : field.field_type)
    if (res.error !== null) {
      setInvalid(true)
      return toast.error(res.error)
    }
    setInvalid(false)
    onSaved()
  }

  return (
    <Input
      aria-label={`${field.name}, Stück ${pieceNumber}`}
      type={field.field_type === 'date' ? 'date' : 'text'}
      inputMode={field.field_type === 'number' ? 'decimal' : undefined}
      maxLength={field.field_type === 'text' ? 200 : undefined}
      className="h-11 min-w-28 sm:h-8"
      value={text}
      aria-invalid={invalid}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => void save()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}
