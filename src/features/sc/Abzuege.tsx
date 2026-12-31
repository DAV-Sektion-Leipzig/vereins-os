import { useState } from 'react'
import { FormDialog } from '@/components/FormDialog'
import { FormError } from '@/components/Meldungen'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Section } from '@/components/Section'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BACKUP_LABELS, setStorageKey, type BackupData, type BackupRun, type Connection } from '@/features/sc/data'
import { MESSAGES } from '@/lib/errors'
import { formatDate, formatDateTime } from '@/lib/format'
import { useAction } from '@/lib/useAction'

// Wöchentliche Abzüge (nachtrag-abzuege.md): Zugangsdaten des Speichers und die letzten Läufe mit Ergebnis.
// Die Dateien selbst liegen nur im Speicher bei Cloudflare; das Vereins OS zeigt und verschickt keine Inhalte.

/** Zugangsdaten des Speichers: zwei Werte aus dem API-Token von Cloudflare R2; nach dem Speichern nicht mehr lesbar (R11). */
export function StorageKeyDialog({ connection, onClose, onSaved }: { connection: Connection; onClose: () => void; onSaved: (text: string) => void }) {
  const [accessKeyId, setAccessKeyId] = useState('')
  const [secret, setSecret] = useState('')
  const [expires, setExpires] = useState(connection.key_expires_on ?? '')
  const { pending, error, setError, run } = useAction()

  async function save() {
    if (!accessKeyId.trim() || !secret.trim()) return setError(MESSAGES.scStorageKeyInvalid)
    const saved = await run(() => setStorageKey(connection.id, accessKeyId.trim(), secret.trim(), expires || null))
    setSecret('')
    if (saved) onSaved('Die Zugangsdaten sind hinterlegt. Teste jetzt die Verbindung.')
  }

  return (
    <FormDialog
      title={connection.key_last4 ? 'Zugangsdaten wechseln' : 'Zugangsdaten hinterlegen'}
      description={
        <>
          {connection.key_last4 ? `Hinterlegt: …${connection.key_last4}. ` : ''}
          Erzeuge im Cloudflare-Konto unter R2 ein API-Token mit „Object Read &amp; Write“ nur für diesen Bucket. Cloudflare zeigt
          beide Werte nur einmal. Nach dem Speichern sind sie hier nicht mehr lesbar. Eine aktive Anbindung ist bis zum
          erfolgreichen Test gestört.
        </>
      }
      submitLabel="Speichern"
      pendingLabel="Speichern …"
      pending={pending}
      error={error}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="sc-storage-access">Access Key ID</Label>
        <Input id="sc-storage-access" autoComplete="off" spellCheck={false} value={accessKeyId} onChange={(e) => setAccessKeyId(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sc-storage-secret">Secret Access Key</Label>
        <Input id="sc-storage-secret" type="password" autoComplete="new-password" spellCheck={false} value={secret} onChange={(e) => setSecret(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sc-storage-expires">läuft ab (optional)</Label>
        <Input id="sc-storage-expires" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="sm:w-48" />
      </div>
    </FormDialog>
  )
}

function RunBadge({ run }: { run: BackupRun }) {
  const variant = run.state === 'ok' ? 'secondary' : run.state === 'failed' ? 'destructive' : 'outline'
  return <Badge variant={variant}>{BACKUP_LABELS[run.state]}</Badge>
}

const count = (value: number | null) => (value === null ? '–' : value.toLocaleString('de-DE'))
const triggerLabel = (run: BackupRun) => (run.trigger === 'manual' ? 'von Hand' : 'zeitgesteuert')

const COLUMNS: Column<BackupRun>[] = [
  { key: 'started', header: 'Gestartet', cell: (r) => formatDateTime(r.started_at), className: 'whitespace-nowrap tabular-nums' },
  { key: 'folder', header: 'Ordner', cell: (r) => r.backup_date, className: 'whitespace-nowrap tabular-nums' },
  { key: 'trigger', header: 'Auslöser', cell: triggerLabel },
  { key: 'state', header: 'Ergebnis', cell: (r) => <RunBadge run={r} /> },
  { key: 'files', header: 'Tabellen', cell: (r) => count(r.file_count), className: 'tabular-nums' },
  { key: 'rows', header: 'Zeilen', cell: (r) => count(r.row_count), className: 'tabular-nums' },
]

/** Die letzten Läufe (R35). Ein Ladefehler ist kein „es gibt keine Abzüge“. */
export function BackupRuns({ backup }: { backup: BackupData }) {
  return (
    <Section id="sc-abzuege" title="Abzüge">
      <p className="text-sm text-muted-foreground">
        Jede Nacht auf Montag schreibt das Vereins OS alle Tabellen als CSV und die Listen für den Notbetrieb als Excel in
        den Speicher bei Cloudflare. Ein Abzug ist vollständig, wenn hier „erfolgreich“ steht. Die Dateien findest du nur im
        Cloudflare-Konto der Sektion.
      </p>
      {backup.failed ? (
        <FormError text="Der Stand der Abzüge lässt sich gerade nicht laden. Bitte lade die Seite neu." />
      ) : (
        <ResponsiveTable
          rows={backup.runs}
          rowKey={(r) => r.id}
          columns={COLUMNS}
          caption="Letzte Abzüge"
          empty="Es gibt noch keinen Abzug."
          card={(r) => (
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium tabular-nums">{formatDate(r.backup_date)}</span>
                <RunBadge run={r} />
              </div>
              <span className="text-muted-foreground tabular-nums">
                {formatDateTime(r.started_at)} · {triggerLabel(r)}
                {r.state === 'ok' && ` · ${count(r.file_count)} Tabellen, ${count(r.row_count)} Zeilen`}
              </span>
            </div>
          )}
        />
      )}
      {!backup.failed && backup.runs.some((r) => r.state === 'failed' && r.error) && (
        <ul className="flex flex-col gap-1 text-sm text-destructive">
          {backup.runs
            .filter((r) => r.state === 'failed' && r.error)
            .slice(0, 3)
            .map((r) => (
              <li key={r.id} className="break-words">
                <span className="tabular-nums">{formatDateTime(r.started_at)}: </span>
                {r.error}
              </li>
            ))}
        </ul>
      )}
    </Section>
  )
}
