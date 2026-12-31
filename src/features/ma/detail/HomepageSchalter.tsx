import { useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { FormError } from '@/components/Meldungen'
import type { MaterialRow } from '@/features/ma/data'
import { maRpc } from '@/features/ma/rpc'
import { checkboxClassName, HomepageBadge } from '@/features/ma/shared/ui'
import { useAction } from '@/lib/useAction'

type Props = { material: Pick<MaterialRow, 'id' | 'is_public' | 'loan_fee'>; canEdit: boolean }

// US-MA-43 AK1, AK2 (spec.md MA D7.2): Material auf der Homepage zeigen; ohne MA bearbeiten nur das Kennzeichen.
export function HomepageSchalter({ material: m, canEdit }: Props) {
  const revalidator = useRevalidator()
  const { pending, error, run } = useAction()

  async function change(value: boolean) {
    if (!(await run(() => maRpc('ma_set_material_public', { p_id: m.id, p_public: value })))) return
    toast.success(value ? 'Das Material steht jetzt auf der Homepage zur Auswahl.' : 'Das Material steht nicht mehr auf der Homepage.')
    void revalidator.revalidate()
  }

  if (!canEdit) return m.is_public ? <HomepageBadge /> : null
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start sm:min-h-8">
        <input
          type="checkbox"
          className={checkboxClassName}
          checked={m.is_public}
          disabled={pending || revalidator.state !== 'idle'}
          aria-describedby={m.loan_fee === null ? 'ma-public-hint' : undefined}
          onChange={(e) => void change(e.target.checked)}
        />
        auf der Homepage zeigen
      </label>
      {m.loan_fee === null && (
        <p id="ma-public-hint" className="text-muted-foreground">
          Erst nach Eintragen der Ausleihgebühr sichtbar
        </p>
      )}
      <FormError text={error} />
    </div>
  )
}
