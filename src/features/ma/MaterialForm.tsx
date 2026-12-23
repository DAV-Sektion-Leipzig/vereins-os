import { useState } from 'react'
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Link, useLoaderData, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError, selectClassName } from '@/features/gr/shared/ui'
import type { EditData } from '@/features/ma/data'
import { MA_MESSAGES } from '@/features/ma/errors'
import { FormField, Section } from '@/features/ma/formular'
import { FotoUpload } from '@/features/ma/FotoUpload'
import { euroInput } from '@/features/ma/labels'
import { enteredNumbers, findDuplicate, newEntry, type NumberEntry } from '@/features/ma/nummern'
import { NummernEingabe } from '@/features/ma/NummernEingabe'
import { uploadPhoto } from '@/features/ma/photo'
import { maRpc } from '@/features/ma/rpc'
import { checkboxClassName, textareaClassName } from '@/features/ma/ui'
import { ZusatzfelderEditor, type PendingField } from '@/features/ma/ZusatzfelderEditor'
import { parseEuro } from '@/lib/money'

type SizeRow = { key: string; id: string | null; name: string; inStock: number; numbers: NumberEntry[] }
type Errors = Partial<Record<'name' | 'category' | 'newCategory' | 'feeDay' | 'feeWeek' | 'deposit' | 'interval' | 'sizes' | 'count' | 'price' | 'form', string>>

const NEW_CATEGORY = '__neu'

// US-MA-03, -04 (spec.md MA 6.3): Material anlegen bzw. bearbeiten mit Größen, Stücke ergänzen, Foto, Zusatzfeldern.
// Nummern der neuen Stücke gibst du selbst ein (Product Owner 23.12.2026), statt einer Anzahl.
export function MaterialForm() {
  const { categories, detail } = useLoaderData() as EditData
  const navigate = useNavigate()
  const editing = detail !== null
  const m = detail?.material

  const stockBySize = new Map<string | null, number>()
  for (const p of detail?.pieces ?? []) {
    if (p.condition !== 'retired') stockBySize.set(p.size_id, (stockBySize.get(p.size_id) ?? 0) + 1)
  }
  const initialHasSizes = (detail?.sizes.length ?? 0) > 0

  const [name, setName] = useState(m?.name ?? '')
  const [categoryId, setCategoryId] = useState(m?.category_id ?? (categories.length === 0 ? NEW_CATEGORY : ''))
  const [newCategory, setNewCategory] = useState('')
  const [description, setDescription] = useState(m?.description ?? '')
  const [feeDay, setFeeDay] = useState(euroInput(m?.fee_day))
  const [feeWeek, setFeeWeek] = useState(euroInput(m?.fee_week))
  const [deposit, setDeposit] = useState(euroInput(m?.deposit))
  const [interval, setInterval] = useState(m?.inspection_interval_months ? String(m.inspection_interval_months) : '')
  const [hasSizes, setHasSizes] = useState(initialHasSizes)
  const [numbers, setNumbers] = useState<NumberEntry[]>(editing ? [] : [newEntry()])
  const [price, setPrice] = useState('')
  const [sizes, setSizes] = useState<SizeRow[]>(
    detail?.sizes.map((s) => ({ key: s.id, id: s.id, name: s.name, inStock: stockBySize.get(s.id) ?? 0, numbers: [] })) ?? [
      { key: crypto.randomUUID(), id: null, name: '', inStock: 0, numbers: [newEntry()] },
    ],
  )
  const [photo, setPhoto] = useState<File | null>(null)
  const [pendingFields, setPendingFields] = useState<PendingField[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  const stockWithoutSizes = stockBySize.get(null) ?? 0
  // Wechsel „ohne“ → „mit Größen“ nur ohne Stücke im Bestand (A12); „mit“ → „ohne“ nur ohne Stücke in den Größen
  const sizesSwitchLocked = editing && (initialHasSizes ? sizes.some((s) => s.inStock > 0) : stockWithoutSizes > 0)

  function setSize(key: string, patch: Partial<SizeRow>) {
    setSizes((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function moveSize(index: number, delta: number) {
    setSizes((rows) => {
      const next = [...rows]
      ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
      return next
    })
  }

  /** Doppelte Nummer in der Eingabe oder bei einem Stück dieses Materials; den ganzen Bestand prüft die Datenbank. */
  function numberProblem(all: string[]): string | null {
    if (all.length > 200) return 'Bitte lege höchstens 200 Stücke auf einmal an.'
    const dup = findDuplicate(all, (detail?.pieces ?? []).map((p) => p.number))
    if (!dup) return null
    return dup.inInput ? `Die Nummer ${dup.number} steht doppelt in deiner Eingabe.` : `Die Nummer ${dup.number} gibt es schon bei ${m!.name}.`
  }

  function validate(): { errors: Errors; payload?: Record<string, unknown> } {
    const e: Errors = {}
    if (!name.trim()) e.name = 'Bitte gib einen Namen an.'
    if (!categoryId) e.category = 'Bitte wähle eine Kategorie.'
    if (categoryId === NEW_CATEGORY && !newCategory.trim()) e.newCategory = 'Bitte gib einen Namen für die Kategorie an.'
    const day = parseEuro(feeDay)
    const week = parseEuro(feeWeek)
    const dep = deposit.trim() ? parseEuro(deposit) : null
    if (!feeDay.trim()) e.feeDay = 'Bitte gib die Gebühr je Tag an.'
    else if (day === null) e.feeDay = MA_MESSAGES.invalidAmount
    if (!feeWeek.trim()) e.feeWeek = 'Bitte gib die Gebühr je Woche an.'
    else if (week === null) e.feeWeek = MA_MESSAGES.invalidAmount
    if (deposit.trim() && dep === null) e.deposit = MA_MESSAGES.invalidAmount
    const months = interval.trim() ? Number(interval) : null
    if (months !== null && !(Number.isInteger(months) && months >= 1 && months <= 120)) e.interval = 'Bitte gib 1 bis 120 Monate an.'

    const purchasePrice = price.trim() ? parseEuro(price) : null
    if (price.trim() && purchasePrice === null) e.price = MA_MESSAGES.invalidPrice

    let pSizes: Record<string, unknown>[] = []
    if (hasSizes) {
      const names = sizes.map((s) => s.name.trim().toLowerCase())
      if (sizes.length === 0) e.sizes = 'Bitte lege mindestens eine Größe an.'
      else if (names.some((n) => !n)) e.sizes = 'Bitte gib jeder Größe einen Namen.'
      else if (new Set(names).size !== names.length) e.sizes = 'Diese Größe gibt es schon.'
      else if (!editing && sizes.some((s) => enteredNumbers(s.numbers).length < 1)) e.sizes = MA_MESSAGES.numberRequired
      else {
        const problem = numberProblem(sizes.flatMap((s) => enteredNumbers(s.numbers)))
        if (problem) e.sizes = problem
      }
      pSizes = sizes.map((s) => ({ ...(s.id ? { id: s.id } : {}), name: s.name.trim(), numbers: enteredNumbers(s.numbers), purchase_price: purchasePrice }))
    } else {
      const list = enteredNumbers(numbers)
      if (!editing && list.length < 1) e.count = MA_MESSAGES.numberRequired
      else {
        const problem = numberProblem(list)
        if (problem) e.count = problem
      }
      pSizes = [{ name: null, numbers: list, purchase_price: purchasePrice }]
    }
    if (Object.keys(e).length > 0) return { errors: e }
    return {
      errors: e,
      payload: {
        p_id: m?.id ?? null,
        p_name: name,
        p_description: description,
        p_fee_day: day,
        p_fee_week: week,
        p_deposit: dep,
        p_interval: months,
        p_sizes: pSizes,
      },
    }
  }

  async function save() {
    const { errors: e, payload } = validate()
    setErrors(e)
    if (!payload) return
    setSaving(true)
    let category = categoryId
    if (categoryId === NEW_CATEGORY) {
      const res = await maRpc<string>('ma_save_category', { p_id: null, p_name: newCategory }, 'category')
      if (res.error !== null) {
        setSaving(false)
        return setErrors({ newCategory: res.error })
      }
      category = res.data
      setCategoryId(res.data)
      setNewCategory('')
    }
    const res = await maRpc<string>('ma_save_material', { ...payload, p_category: category }, 'material')
    if (res.error !== null) {
      setSaving(false)
      const key: keyof Errors =
        res.code === 'MA_NAME_TAKEN' ? 'name'
        : res.code === 'MA_COUNT_REQUIRED' || res.code === 'MA_NUMBER_TAKEN' ? (hasSizes ? 'sizes' : 'count')
        : res.code === 'MA_SIZE_IN_USE' || res.code === 'MA_SIZES_LOCKED' ? 'sizes'
        : 'form'
      return setErrors({ [key]: res.error })
    }
    const id = res.data
    // Beim Anlegen: gemerkte Zusatzfelder und Foto nach dem Speichern
    const problems: string[] = []
    for (const [i, f] of pendingFields.entries()) {
      const r = await maRpc('ma_save_field', { p_id: null, p_material: id, p_name: f.name, p_type: f.field_type, p_sort: i }, 'field')
      if (r.error !== null) problems.push(`${f.name}: ${r.error}`)
    }
    if (photo) {
      const r = await uploadPhoto(id, photo)
      if (!r.ok) problems.push(r.error)
    }
    setSaving(false)
    toast.success(editing ? 'Material gespeichert.' : 'Material angelegt.')
    for (const p of problems) toast.error(p)
    navigate(`/materialausleihe/${id}`)
  }

  const back = editing ? `/materialausleihe/${m!.id}` : '/materialausleihe'

  return (
    <form
      noValidate
      className="flex max-w-3xl flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="flex flex-col gap-2">
        <Link to={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {editing ? 'Zurück zum Material' : 'Zurück zur Übersicht'}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{editing ? `${m!.name} bearbeiten` : 'Material anlegen'}</h1>
      </div>

      <Section title="Angaben">
        <FormField id="ma-name" label="Name" error={errors.name}>
          <Input id="ma-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
        </FormField>
        <FormField id="ma-category" label="Kategorie" error={errors.category}>
          <select id="ma-category" className={selectClassName} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-invalid={Boolean(errors.category)}>
            <option value="" disabled>
              Bitte wählen
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NEW_CATEGORY}>neue Kategorie …</option>
          </select>
        </FormField>
        {categoryId === NEW_CATEGORY && (
          <FormField id="ma-new-category" label="Name der neuen Kategorie" error={errors.newCategory}>
            <Input id="ma-new-category" maxLength={60} value={newCategory} onChange={(e) => setNewCategory(e.target.value)} aria-invalid={Boolean(errors.newCategory)} />
          </FormField>
        )}
        <FormField id="ma-description" label="Beschreibung (optional)">
          <textarea id="ma-description" className={textareaClassName} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
      </Section>

      <Section title="Gebühren und Prüfung">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="ma-fee-day" label="Gebühr je Tag (€)" error={errors.feeDay}>
            <Input id="ma-fee-day" inputMode="decimal" value={feeDay} onChange={(e) => setFeeDay(e.target.value)} aria-invalid={Boolean(errors.feeDay)} />
          </FormField>
          <FormField id="ma-fee-week" label="Gebühr je Woche (€)" error={errors.feeWeek}>
            <Input id="ma-fee-week" inputMode="decimal" value={feeWeek} onChange={(e) => setFeeWeek(e.target.value)} aria-invalid={Boolean(errors.feeWeek)} />
          </FormField>
          <FormField id="ma-deposit" label="Kaution (€, optional)" error={errors.deposit}>
            <Input id="ma-deposit" inputMode="decimal" placeholder="keine" value={deposit} onChange={(e) => setDeposit(e.target.value)} aria-invalid={Boolean(errors.deposit)} />
          </FormField>
        </div>
        <FormField id="ma-interval" label="Prüfabstand in Monaten (optional)" hint="leer = keine Prüfung" error={errors.interval}>
          <Input id="ma-interval" inputMode="numeric" className="max-w-32" value={interval} onChange={(e) => setInterval(e.target.value)} aria-invalid={Boolean(errors.interval)} />
        </FormField>
      </Section>

      <Section title="Stücke">
        <label className="inline-flex min-h-11 items-center gap-2 sm:min-h-0">
          <input type="checkbox" className={checkboxClassName} checked={hasSizes} disabled={sizesSwitchLocked} onChange={(e) => {
              setHasSizes(e.target.checked)
              if (e.target.checked && sizes.length === 0) setSizes([{ key: crypto.randomUUID(), id: null, name: '', inStock: 0, numbers: [newEntry()] }])
            }}
          />
          hat Größen
        </label>
        {sizesSwitchLocked && (
          <p className="text-sm text-muted-foreground">
            {initialHasSizes ? 'Größen mit Stücken im Bestand kannst du nicht entfernen.' : MA_MESSAGES.sizesLocked}
          </p>
        )}

        {hasSizes ? (
          <div className="flex flex-col gap-2">
            <ul className="flex flex-col gap-2">
              {sizes.map((s, index) => (
                <li key={s.key} className="flex flex-col gap-3 rounded-xl border p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`ma-size-${s.key}`}>Größe</Label>
                      <Input id={`ma-size-${s.key}`} maxLength={20} className="w-28" value={s.name} onChange={(e) => setSize(s.key, { name: e.target.value })} />
                    </div>
                    {editing && s.id && <span className="pb-1.5 text-sm text-muted-foreground tabular-nums">im Bestand {s.inStock}</span>}
                    <span className="ml-auto flex gap-1">
                      <Button type="button" size="icon" variant="ghost" disabled={index === 0} onClick={() => moveSize(index, -1)} aria-label={`Größe ${s.name} nach oben`}>
                        <ArrowUpIcon aria-hidden="true" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" disabled={index === sizes.length - 1} onClick={() => moveSize(index, 1)} aria-label={`Größe ${s.name} nach unten`}>
                        <ArrowDownIcon aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={s.inStock > 0}
                        title={s.inStock > 0 ? MA_MESSAGES.sizeInUse : undefined}
                        onClick={() => setSizes((rows) => rows.filter((r) => r.key !== s.key))}
                        aria-label={`Größe ${s.name} entfernen`}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    </span>
                  </div>
                  <NummernEingabe
                    id={`ma-size-numbers-${s.key}`}
                    label={editing && s.id ? `Neue Stücke in Größe ${s.name.trim() || '…'}` : `Nummern der Stücke in Größe ${s.name.trim() || '…'}`}
                    entries={s.numbers}
                    onChange={(entries) => setSize(s.key, { numbers: entries })}
                    invalid={Boolean(errors.sizes)}
                  />
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="outline"
              className="self-start"
              onClick={() => setSizes((rows) => [...rows, { key: crypto.randomUUID(), id: null, name: '', inStock: 0, numbers: [newEntry()] }])}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Größe hinzufügen
            </Button>
            <FormError text={errors.sizes ?? null} />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {editing && <span className="text-sm text-muted-foreground tabular-nums">im Bestand {stockWithoutSizes}</span>}
            <NummernEingabe id="ma-numbers" label={editing ? 'Neue Stücke' : 'Nummern der Stücke'} entries={numbers} onChange={setNumbers} invalid={Boolean(errors.count)} />
            <FormError text={errors.count ?? null} />
          </div>
        )}
        <FormField id="ma-price-new" label="Anschaffungspreis je Stück (€, optional)" hint={editing ? 'gilt nur für die neuen Stücke' : undefined} error={errors.price}>
          <Input id="ma-price-new" inputMode="decimal" className="max-w-32" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(errors.price)} />
        </FormField>
        {editing && <p className="text-sm text-muted-foreground">{MA_MESSAGES.fewerPieces}</p>}
      </Section>

      <Section title="Foto">
        {editing ? (
          <FotoUpload mode="saved" materialId={m!.id} name={m!.name} url={detail!.photoUrl} />
        ) : (
          <FotoUpload mode="pending" name={name} file={photo} onFileChange={setPhoto} />
        )}
      </Section>

      <Section title="Zusatzfelder" description="Weitere Angaben je Stück, z. B. Seriennummer. Die Werte trägst du im Material bei den Stücken ein.">
        {editing ? (
          <ZusatzfelderEditor mode="saved" materialId={m!.id} fields={detail!.fields} fieldsWithValues={new Set(detail!.values.map((v) => v.field_id))} />
        ) : (
          <ZusatzfelderEditor mode="pending" fields={pendingFields} onChange={setPendingFields} />
        )}
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t bg-background p-4 sm:static sm:mx-0 sm:border-0 sm:p-0">
        <FormError text={errors.form ?? null} />
        {Object.keys(errors).length > 0 && !errors.form && <p className="text-sm text-destructive">Bitte prüfe die markierten Angaben.</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={saving} className="h-11 sm:h-8">
            {saving ? 'Wird gespeichert …' : editing ? 'Speichern' : 'Material anlegen'}
          </Button>
          <Link to={back} className="inline-flex h-11 items-center px-3 text-sm sm:h-8">
            Abbrechen
          </Link>
        </div>
      </div>
    </form>
  )
}
