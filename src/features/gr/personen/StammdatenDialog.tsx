import { useState } from 'react'
import { FormDialog } from '@/components/FormDialog'
import type { NewPerson, PersonInfo } from '@/features/gr/personen/data'
import { PersonFelder } from '@/features/gr/personen/PersonFelder'
import { grRpc } from '@/features/gr/shared/rpc'
import { useAction } from '@/lib/useAction'

type Field = keyof NewPerson

// T041 (US-GR-07, R2, R7, R25, R26): Namen und Personenangaben ändern (gr_update_person). Die Änderung gilt in allen
// Modulen (eine Person). Geburtsdatum nur mit „Gruppen verwalten“.
export function StammdatenDialog({
  person,
  canManage,
  onClose,
  onDone,
}: {
  person: PersonInfo
  canManage: boolean
  onClose: () => void
  onDone: () => void
}) {
  const initial: NewPerson = {
    first_name: person.first_name,
    last_name: person.last_name,
    preferred_name: person.preferred_name ?? '',
    birth_date: person.birth_date ?? '',
    street: person.contact.street ?? '',
    postal_code: person.contact.postal_code ?? '',
    city: person.contact.city ?? '',
    phone_mobile: person.contact.phone_mobile ?? '',
    phone_landline: person.contact.phone_landline ?? '',
    email: person.contact.email ?? '',
    member_number: person.member_number ?? '',
  }
  const fields: Field[] = [
    'first_name',
    'last_name',
    'preferred_name',
    ...(canManage ? (['birth_date'] as Field[]) : []),
    'street',
    'postal_code',
    'city',
    'phone_mobile',
    'phone_landline',
    'email',
    'member_number',
  ]
  const [value, setValue] = useState(initial)
  const { pending, error, run } = useAction()

  async function save() {
    // nur geänderte Felder senden; das Geburtsdatum lässt sich nicht leeren
    const changed = Object.fromEntries(
      fields.filter((f) => value[f] !== initial[f] && !(f === 'birth_date' && value[f] === '')).map((f) => [f, value[f].trim()]),
    )
    if (Object.keys(changed).length === 0) return onClose()
    if (await run(() => grRpc('gr_update_person', { p_person: person.id, p_data: changed }))) onDone()
  }

  return (
    <FormDialog title="Stammdaten ändern" size="lg" submitLabel="Speichern" pendingLabel="Speichern …" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      <PersonFelder idPrefix="gr-person" value={value} onChange={setValue} fields={fields} required={['first_name', 'last_name']} />
    </FormDialog>
  )
}
