// Bausteine der Auswertung der Gruppen: Ampel mit Form und Wort, Veränderung zum Vorjahr, Auswahl des Halbjahrs.
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { halfLabel, selectableHalves, type Delta, type GroupStatus, type Rating } from '@/features/ds/gruppen/regeln'
import { cn } from '@/lib/utils'

type Tone = GroupStatus

const TONES: Record<Tone, { shape: string; className: string }> = {
  bad: { shape: '■', className: 'bg-destructive/10 text-destructive' },
  warn: { shape: '▲', className: 'bg-status-locked-bg text-status-locked' },
  high: { shape: '◆', className: 'bg-status-invited-bg text-status-invited' },
  ok: { shape: '●', className: 'bg-status-active-bg text-status-active' },
  none: { shape: '○', className: 'bg-status-none-bg text-foreground' },
}

export const STATUS_LABELS: Record<GroupStatus, string> = {
  bad: 'handeln',
  warn: 'beobachten',
  high: 'Nachfrage hoch',
  ok: 'ok',
  none: 'keine Daten',
}

export function ToneBadge({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex min-h-5 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap', TONES[tone].className)}>
      <span aria-hidden="true">{TONES[tone].shape}</span>
      {children}
    </span>
  )
}

export function StatusBadge({ status }: { status: GroupStatus }) {
  return <ToneBadge tone={status}>{STATUS_LABELS[status]}</ToneBadge>
}

/** Wert mit Ampel; ohne Ampel als normaler Text. */
export function RatedValue({ rating, children }: { rating: Rating; children: ReactNode }) {
  if (rating === null) return <span>{children}</span>
  return (
    <ToneBadge tone={rating}>
      {children}
      {rating !== 'ok' && <span className="sr-only"> ({STATUS_LABELS[rating]})</span>}
    </ToneBadge>
  )
}

/** Zählleiste: Anzahl der Gruppen je Status. */
export function StatusCounts({ groups, estimated }: { groups: { status: GroupStatus }[]; estimated: boolean }) {
  const n = (status: GroupStatus) => groups.filter((g) => g.status === status).length
  return (
    <div className="flex flex-wrap gap-2">
      <ToneBadge tone="bad">{n('bad')} handeln</ToneBadge>
      <ToneBadge tone="warn">{n('warn')} beobachten</ToneBadge>
      {!estimated && <ToneBadge tone="high">{n('high')} Nachfrage hoch</ToneBadge>}
      <ToneBadge tone="ok">{n('ok')} ok</ToneBadge>
      {n('none') > 0 && <ToneBadge tone="none">{n('none')} keine Daten</ToneBadge>}
    </div>
  )
}

export function DeltaText({ value }: { value: Delta | null }) {
  if (!value) return null
  return (
    <span
      title="Veränderung zum Vorjahr"
      className={cn('text-xs font-medium', value.tone === 'up' ? 'text-status-active' : value.tone === 'down' ? 'text-destructive' : 'text-muted-foreground')}
    >
      {value.text}
    </span>
  )
}

type HalfSelectProps = { id: string; half: string; current: string; onChange: (half: string) => void; /** Beschriftung links statt darüber. */ inline?: boolean }

export function HalfSelect({ id, half, current, onChange, inline = false }: HalfSelectProps) {
  return (
    <div className={cn('flex print:hidden', inline ? 'items-center gap-2' : 'flex-col gap-1')}>
      <Label htmlFor={id}>Halbjahr</Label>
      <Select id={id} compact value={half} onChange={(e) => onChange(e.target.value)}>
        {selectableHalves(current).map((h) => (
          <option key={h} value={h}>
            {halfLabel(h)}
            {h === current ? ' (laufend)' : ''}
          </option>
        ))}
      </Select>
    </div>
  )
}

export function EstimatedNote() {
  return <p className="text-sm text-muted-foreground">≈ Werte bis Ende 2026 sind aus Microsoft Forms übernommen und geschätzt.</p>
}
