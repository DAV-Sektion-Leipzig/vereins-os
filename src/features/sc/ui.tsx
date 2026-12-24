import { TriangleAlertIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { OUTBOX_LABELS, STATE_LABELS, type ConnectionState, type OutboxState, type StatusHint } from '@/features/sc/data'

// Gemeinsame Bausteine der Seite „Schnittstellen“.

export function StateBadge({ state }: { state: ConnectionState }) {
  const variant = state === 'active' ? 'default' : state === 'disabled' ? 'outline' : 'destructive'
  return <Badge variant={variant}>{STATE_LABELS[state]}</Badge>
}

export function OutboxBadge({ state }: { state: OutboxState }) {
  const variant = state === 'sent' ? 'secondary' : state === 'failed' ? 'destructive' : 'outline'
  return <Badge variant={variant}>{OUTBOX_LABELS[state]}</Badge>
}

/** Hinweise aus sc_status() (US-SC-13); auf der Startseite mit Link zu den Schnittstellen. */
export function StatusHints({ hints, withLink = false, className }: { hints: StatusHint[]; withLink?: boolean; className?: string }) {
  if (hints.length === 0) return null
  return (
    <div role="status" className={cn('flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm', className)}>
      <ul className="flex flex-col gap-1">
        {hints.map((h) => (
          <li key={`${h.kind}-${h.message}`} className="flex items-start gap-2">
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
            <span>
              {h.message}
              {withLink && h.kind === 'failed' && (
                <>
                  {' '}
                  <Link to="/schnittstellen/postausgang?zustand=failed" className="underline underline-offset-4">
                    Zum Postausgang
                  </Link>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      {withLink && (
        <Link to="/schnittstellen" className="self-start font-medium underline underline-offset-4">
          Zu den Schnittstellen
        </Link>
      )}
    </div>
  )
}

/** Filter als einfache Auswahl (natives select, mobil gut bedienbar). */
export function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">alle</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  )
}

export function FilterDate({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <Input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
