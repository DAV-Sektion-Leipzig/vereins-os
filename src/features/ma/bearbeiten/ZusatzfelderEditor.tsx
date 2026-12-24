import { useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { FormError } from '@/components/Meldungen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { Field } from '@/features/ma/data'
import { FIELD_TYPE_LABELS, type FieldType } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { useAction } from '@/lib/useAction'

export type PendingField = { key: string; name: string; field_type: FieldType }

type Props =
  | { mode: 'saved'; materialId: string; fields: Field[]; fieldsWithValues: Set<string> }
  | { mode: 'pending'; fields: PendingField[]; onChange: (fields: PendingField[]) => void }

const TYPES: FieldType[] = ['text', 'date', 'number']

// US-MA-06 (spec.md MA 6.3, R14): Zusatzfelder des Materials (Name und Art), sortieren, löschen. Beim Anlegen werden
// die Felder gemerkt und nach dem Speichern angelegt.
export function ZusatzfelderEditor(props: Props) {
  const revalidator = useRevalidator()
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<FieldType>('text')
  const [drafts, setDrafts] = useState<Record<string, { name: string; field_type: FieldType }>>({})
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const { pending, error, setError, run } = useAction()

  async function call(name: string, args: Record<string, unknown>, success?: string) {
    if (!(await run(() => maRpc(name, args, 'field')))) return false
    if (success) toast.success(success)
    revalidator.revalidate()
    return true
  }

  async function add() {
    const name = newName.trim()
    if (!name) return
    if (props.mode === 'pending') {
      if (props.fields.some((f) => f.name.toLowerCase() === name.toLowerCase())) return setError('Dieses Zusatzfeld gibt es schon.')
      props.onChange([...props.fields, { key: crypto.randomUUID(), name, field_type: newType }])
    } else if (!(await call('ma_save_field', { p_id: null, p_material: props.materialId, p_name: name, p_type: newType, p_sort: null }, 'Zusatzfeld angelegt.'))) {
      return
    }
    setError(null)
    setNewName('')
    setNewType('text')
  }

  async function move(index: number, delta: number) {
    const target = index + delta
    if (props.mode === 'pending') {
      const next = [...props.fields]
      ;[next[index], next[target]] = [next[target], next[index]]
      return props.onChange(next)
    }
    const next = [...props.fields]
    ;[next[index], next[target]] = [next[target], next[index]]
    // Alle abweichenden Nummern schreiben, nicht nur die zwei getauschten: Nach gelöschten Feldern gibt es Lücken, nach
    // einem abgebrochenen Tausch doppelte Nummern
    await run(async () => {
      for (const [sort, f] of next.entries()) {
        if (f.sort_order === sort) continue
        const res = await maRpc('ma_save_field', { p_id: f.id, p_material: null, p_name: f.name, p_type: f.field_type, p_sort: sort }, 'field')
        if (res.error !== null) return res
      }
      return { data: true, error: null }
    })
    // Auch nach einem Fehler neu laden, damit die Liste den gespeicherten Stand zeigt
    revalidator.revalidate()
  }

  async function saveDraft(field: Field) {
    const draft = drafts[field.id]
    if (!draft || !draft.name.trim()) return
    const ok = await call(
      'ma_save_field',
      { p_id: field.id, p_material: null, p_name: draft.name, p_type: draft.field_type, p_sort: field.sort_order },
      'Zusatzfeld gespeichert.',
    )
    if (ok)
      setDrafts((d) => {
        const next = { ...d }
        delete next[field.id]
        return next
      })
  }

  async function remove(key: string) {
    if (props.mode === 'pending') {
      props.onChange(props.fields.filter((f) => f.key !== key))
      return setConfirmDelete(null)
    }
    if (await call('ma_delete_field', { p_id: key }, 'Zusatzfeld gelöscht.')) setConfirmDelete(null)
  }

  const rows = props.mode === 'pending' ? props.fields.map((f) => ({ key: f.key, name: f.name, field_type: f.field_type })) : props.fields.map((f) => ({ key: f.id, name: f.name, field_type: f.field_type }))

  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Noch keine Zusatzfelder, z. B. Seriennummer oder Batterie gewechselt.</p>}
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((row, index) => {
            const saved = props.mode === 'saved' ? props.fields[index] : null
            const draft = saved ? drafts[saved.id] : undefined
            const locked = saved ? props.mode === 'saved' && props.fieldsWithValues.has(saved.id) : false
            return (
              <li key={row.key} className="flex flex-wrap items-center gap-2 p-2">
                {saved ? (
                  <>
                    <Input
                      aria-label="Name des Zusatzfelds"
                      maxLength={40}
                      className="max-w-56 flex-1"
                      value={draft?.name ?? row.name}
                      onChange={(e) => setDrafts({ ...drafts, [saved.id]: { name: e.target.value, field_type: draft?.field_type ?? saved.field_type } })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          // Nur das Zusatzfeld speichern, nicht das ganze Material
                          e.preventDefault()
                          if (!pending) void saveDraft(saved)
                        }
                      }}
                    />
                    <Select
                      compact
                      aria-label={`Art von ${row.name}`}
                      value={draft?.field_type ?? row.field_type}
                      disabled={locked}
                      title={locked ? 'Die Art kannst du nicht mehr ändern, weil schon Werte eingetragen sind.' : undefined}
                      onChange={(e) => setDrafts({ ...drafts, [saved.id]: { name: draft?.name ?? saved.name, field_type: e.target.value as FieldType } })}
                    >
                      {TYPES.map((t) => (
                        <option key={t} value={t}>
                          {FIELD_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </Select>
                    {draft && (
                      <Button type="button" size="icon" variant="ghost" disabled={pending} onClick={() => void saveDraft(saved)} aria-label={`${row.name} speichern`}>
                        <CheckIcon aria-hidden="true" />
                      </Button>
                    )}
                  </>
                ) : (
                  <span className="flex-1">
                    <span className="font-medium">{row.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{FIELD_TYPE_LABELS[row.field_type]}</span>
                  </span>
                )}
                <span className="ml-auto flex items-center gap-1">
                  <Button type="button" size="icon" variant="ghost" disabled={pending || index === 0} onClick={() => void move(index, -1)} aria-label={`${row.name} nach oben`}>
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" disabled={pending || index === rows.length - 1} onClick={() => void move(index, 1)} aria-label={`${row.name} nach unten`}>
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  {confirmDelete === row.key ? (
                    <>
                      <span className="text-sm">Feld und alle Werte löschen?</span>
                      <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => void remove(row.key)}>
                        Löschen
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setConfirmDelete(null)}>
                        Abbrechen
                      </Button>
                    </>
                  ) : (
                    <Button type="button" size="icon" variant="ghost" disabled={pending} onClick={() => setConfirmDelete(row.key)} aria-label={`${row.name} löschen`}>
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Neues Zusatzfeld"
          placeholder="Neues Zusatzfeld"
          maxLength={40}
          className="max-w-56 flex-1"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void add()
            }
          }}
        />
        <Select compact aria-label="Art des neuen Zusatzfelds" value={newType} onChange={(e) => setNewType(e.target.value as FieldType)}>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {FIELD_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>
        <Button type="button" variant="outline" disabled={pending || !newName.trim()} onClick={() => void add()}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Hinzufügen
        </Button>
      </div>
      <FormError text={error} />
    </div>
  )
}
