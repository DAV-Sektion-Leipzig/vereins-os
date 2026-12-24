import { useState } from 'react'
import { CheckIcon, PencilIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react'
import { useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormError } from '@/features/gr/shared/ui'
import type { Category, MaterialRow } from '@/features/ma/data'
import { maRpc } from '@/features/ma/rpc'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; materials: MaterialRow[]; categories: Category[] }

// US-MA-02 (spec.md MA 6.2): Kategorien anlegen, umbenennen, leere löschen (mit Bestätigung).
export function KategorienDialog({ open, onOpenChange, materials, categories }: Props) {
  const revalidator = useRevalidator()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const count = (id: string) => materials.filter((m) => m.category_id === id).length

  async function run(name: string, args: Record<string, unknown>, success: string) {
    setBusy(true)
    setError(null)
    const res = await maRpc(name, args, 'category')
    setBusy(false)
    if (res.error !== null) {
      setError(res.error)
      return false
    }
    toast.success(success)
    revalidator.revalidate()
    return true
  }

  async function add() {
    if (!newName.trim()) return
    if (await run('ma_save_category', { p_id: null, p_name: newName }, 'Kategorie angelegt.')) setNewName('')
  }

  async function rename() {
    if (!editing || !editing.name.trim()) return
    if (await run('ma_save_category', { p_id: editing.id, p_name: editing.name }, 'Kategorie umbenannt.')) setEditing(null)
  }

  async function remove(id: string) {
    if (await run('ma_delete_category', { p_id: id }, 'Kategorie gelöscht.')) setConfirmDelete(null)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return
        onOpenChange(o)
        if (!o) {
          setEditing(null)
          setConfirmDelete(null)
          setError(null)
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kategorien</DialogTitle>
          <DialogDescription>Kategorien ordnen das Material. Löschen kannst du nur leere Kategorien.</DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <Input aria-label="Neue Kategorie" placeholder="Neue Kategorie" maxLength={60} value={newName} onChange={(e) => setNewName(e.target.value)} className="h-11 sm:h-8" />
          <Button type="submit" disabled={busy || !newName.trim()} className="h-11 sm:h-8">
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Anlegen
          </Button>
        </form>

        <FormError text={error} />

        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch keine Kategorien.</p>
        ) : (
          <ul className="flex max-h-[50vh] flex-col divide-y overflow-y-auto rounded-xl border">
            {categories.map((c) => {
              const n = count(c.id)
              if (editing?.id === c.id) {
                return (
                  <li key={c.id} className="flex items-center gap-2 p-2">
                    <form
                      className="flex flex-1 items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        void rename()
                      }}
                    >
                      <Input
                        aria-label={`Neuer Name für ${c.name}`}
                        maxLength={60}
                        autoFocus
                        value={editing.name}
                        onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                      />
                      <Button type="submit" size="icon" variant="ghost" disabled={busy} aria-label="Speichern">
                        <CheckIcon aria-hidden="true" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" onClick={() => setEditing(null)} aria-label="Abbrechen">
                        <XIcon aria-hidden="true" />
                      </Button>
                    </form>
                  </li>
                )
              }
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-2 p-2 pl-3">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{c.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{n === 1 ? '1 Material' : `${n} Materialien`}</span>
                  </span>
                  {confirmDelete === c.id ? (
                    <span className="flex items-center gap-2">
                      <span className="text-sm">Löschen?</span>
                      <Button size="sm" variant="destructive" disabled={busy} onClick={() => remove(c.id)}>
                        Ja, löschen
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirmDelete(null)}>
                        Abbrechen
                      </Button>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" onClick={() => setEditing({ id: c.id, name: c.name })} aria-label={`${c.name} umbenennen`}>
                        <PencilIcon aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={n > 0}
                        title={n > 0 ? 'Der Kategorie ist noch Material zugeordnet.' : undefined}
                        onClick={() => setConfirmDelete(c.id)}
                        aria-label={`${c.name} löschen`}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
