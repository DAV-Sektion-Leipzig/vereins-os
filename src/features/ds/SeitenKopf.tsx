import { useNavigate } from 'react-router-dom'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useDsAccess, viewReferate } from '@/features/ds/access'

type Props = {
  title: string
  /** Gewähltes Referat oder „verein“. */
  value: string
  /** „Verein“ zur Wahl stellen (nur im Überblick). */
  withVerein?: boolean
  hrefFor: (value: string) => string
}

/** Kopf der Seiten Überblick, Budget und Gruppen: Name des Referats und Sichtwahl (US-DS-07). */
export function SeitenKopf({ title, value, withVerein = false, hrefFor }: Props) {
  const access = useDsAccess()
  const navigate = useNavigate()
  const referate = viewReferate(access)
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <h1 className="text-xl font-semibold">{title}</h1>
      {referate.length + (withVerein ? 1 : 0) > 1 && (
        <div className="flex items-center gap-2">
          <Label htmlFor="ds-view">Sicht</Label>
          <Select id="ds-view" compact className="bg-background sm:max-w-80" value={value} onChange={(e) => navigate(hrefFor(e.target.value))}>
            {referate.map((r) => (
              <option key={r.id} value={r.id}>
                {access.myReferate.some((m) => m.id === r.id) ? `Mein Referat: ${r.name}` : `Referat ${r.name}`}
              </option>
            ))}
            {withVerein && <option value="verein">Verein</option>}
          </Select>
        </div>
      )}
    </div>
  )
}
