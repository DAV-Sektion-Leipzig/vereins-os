import type { ReactNode } from 'react'
import { CalendarClockIcon, CircleAlertIcon, CircleDashedIcon, PackageIcon, TriangleAlertIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CONDITION_LABELS, HINT_LABELS, PIECE_FAILS, type Condition, type InspectionHint } from '@/features/ma/labels'
import { cn } from '@/lib/utils'

// Gemeinsame Bausteine der Materialausleihe (spec.md MA 6, DESIGN.md): Badges mit Text, nicht nur Farbe (spec.md 8).

const HINT_STYLES: Record<Exclude<InspectionHint, 'none'>, string> = {
  overdue: 'bg-destructive/10 text-destructive',
  due_soon: 'bg-status-locked-bg text-status-locked',
  not_inspected: 'bg-muted text-muted-foreground',
}

const HINT_ICONS: Record<Exclude<InspectionHint, 'none'>, ReactNode> = {
  overdue: <CircleAlertIcon data-icon="inline-start" aria-hidden="true" />,
  due_soon: <CalendarClockIcon data-icon="inline-start" aria-hidden="true" />,
  not_inspected: <CircleDashedIcon data-icon="inline-start" aria-hidden="true" />,
}

/** Hinweis zur Prüfung, optional mit Anzahl der Stücke. */
export function HintBadge({ hint, count }: { hint: InspectionHint; count?: number }) {
  if (hint === 'none') return null
  return (
    <Badge className={cn('border-transparent', HINT_STYLES[hint])}>
      {HINT_ICONS[hint]}
      {count !== undefined ? `${count} ${HINT_LABELS[hint]}` : HINT_LABELS[hint]}
    </Badge>
  )
}

/** Hinweise eines Materials (überfällig, bald fällig, nicht geprüft) mit Anzahl. */
export function HintBadges({ overdue, dueSoon, notInspected }: { overdue: number; dueSoon: number; notInspected: number }) {
  if (overdue + dueSoon + notInspected === 0) return null
  return (
    <span className="flex flex-wrap gap-1">
      {overdue > 0 && <HintBadge hint="overdue" count={overdue} />}
      {dueSoon > 0 && <HintBadge hint="due_soon" count={dueSoon} />}
      {notInspected > 0 && <HintBadge hint="not_inspected" count={notInspected} />}
    </span>
  )
}

const CONDITION_STYLES: Record<Condition, string> = {
  new: 'bg-accent text-accent-foreground border-transparent',
  good: 'bg-accent text-accent-foreground border-transparent',
  used: 'border-border text-foreground',
  defective: 'bg-destructive/10 text-destructive border-transparent',
  retired: 'bg-muted text-muted-foreground border-transparent',
}

export function ConditionBadge({ condition }: { condition: Condition }) {
  return (
    <Badge variant="outline" className={CONDITION_STYLES[condition]}>
      {CONDITION_LABELS[condition]}
    </Badge>
  )
}

/** Foto bzw. Platzhalter; Alternativtext = Name des Materials (spec.md 8). */
export function Photo({ url, name, className }: { url: string | null | undefined; name: string; className?: string }) {
  if (url) return <img src={url} alt={name} loading="lazy" className={cn('rounded-lg bg-muted object-cover', className)} />
  return (
    <span role="img" aria-label={`${name}: kein Foto`} className={cn('flex items-center justify-center rounded-lg bg-muted text-muted-foreground', className)}>
      <PackageIcon aria-hidden="true" className="size-1/3" />
    </span>
  )
}

export const checkboxClassName = 'size-5 shrink-0 accent-primary sm:size-4'

export const inputClassName =
  'h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 aria-invalid:border-destructive sm:text-sm'

export const textareaClassName =
  'min-h-24 w-full rounded-lg border border-input bg-background px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 sm:text-sm'

/** Kategorien als Schalter zum Filtern (Übersicht, Belegungsplan). */
export function CategoryChips({ categories, active, onToggle }: { categories: { id: string; name: string }[]; active: string[]; onToggle: (id: string) => void }) {
  if (categories.length === 0) return null
  return (
    <div role="group" aria-label="Kategorien" className="flex flex-wrap gap-2">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={active.includes(c.id)}
          onClick={() => onToggle(c.id)}
          className={cn(
            'inline-flex h-11 items-center rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-7',
            active.includes(c.id) ? 'border-primary bg-accent font-medium text-accent-foreground' : 'hover:bg-muted',
          )}
        >
          {c.name}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-0">
      <input type="checkbox" className={checkboxClassName} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

/** Ausleihe mit defektem oder ausgesondertem Stück (R22, US-MA-19). */
export function FailsBadge() {
  return (
    <Badge className="border-transparent bg-destructive/10 text-destructive">
      <TriangleAlertIcon data-icon="inline-start" aria-hidden="true" />
      {PIECE_FAILS}
    </Badge>
  )
}
