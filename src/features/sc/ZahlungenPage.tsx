import { useState } from 'react'
import { BanIcon, CopyIcon, ExternalLinkIcon, LinkIcon, PlusIcon, RefreshCwIcon } from 'lucide-react'
import { useLoaderData, useNavigate, useRevalidator } from 'react-router-dom'
import { toast } from 'sonner'
import { Pagination } from '@/components/Pagination'
import { ResponsiveTable, type Column } from '@/components/ResponsiveTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useScAccess } from '@/features/sc/access'
import { createTestPayment, type PaymentRow, type PaymentsData } from '@/features/sc/data'
import { FilterSelect, LoadFailed } from '@/features/sc/ui'
import { toMessage } from '@/lib/errors'
import { formatDateTime } from '@/lib/format'
import { cancelPayment, PAYMENT_LABELS, paymentLink, syncPayment, type PaymentState } from '@/lib/payments'

const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const euro = (cents: number) => EURO.format(cents / 100)

function href(filter: PaymentsData['filter'], page = 1) {
  const p = new URLSearchParams()
  if (filter.state) p.set('zustand', filter.state)
  if (filter.module) p.set('modul', filter.module)
  if (page > 1) p.set('seite', String(page))
  const q = p.toString()
  return q ? `/schnittstellen/zahlungen?${q}` : '/schnittstellen/zahlungen'
}

function PaymentBadge({ state }: { state: PaymentState }) {
  const variant = state === 'paid' ? 'default' : state === 'failed' ? 'destructive' : state === 'open' || state === 'processing' ? 'secondary' : 'outline'
  return <Badge variant={variant}>{PAYMENT_LABELS[state]}</Badge>
}

const CAN_LINK: PaymentState[] = ['requested', 'open', 'failed', 'expired']
const CAN_SYNC: PaymentState[] = ['open', 'processing']

// Zahlungen aller Module über den Bezahldienst (spec.md SC Abschnitt 12); ohne Personendaten (R25).
export function ZahlungenPage() {
  const data = useLoaderData() as PaymentsData
  const { canEdit } = useScAccess()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [pending, setPending] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [canceling, setCanceling] = useState<PaymentRow | null>(null)

  if (data.failed) return <LoadFailed title="Zahlungen" />

  const moduleName = (code: string) => data.modules.find((m) => m.code === code)?.name ?? code

  async function showLink(id: string) {
    const result = await paymentLink(id)
    if (!result.ok) toast.error(toMessage(result.code).text)
    else if (result.data.url) setLink(result.data.url)
    else toast.info(`Kein Zahlungslink: Die Zahlung ist ${PAYMENT_LABELS[result.data.state]}.`)
  }

  /** Eine Aktion zur Zeit; danach Liste neu laden, auch nach Fehlern (der Stand kann sich geändert haben). */
  async function run(action: () => Promise<void>) {
    setPending(true)
    await action()
    setPending(false)
    revalidator.revalidate()
  }

  const testPayment = () =>
    run(async () => {
      const { data: id, error } = await createTestPayment()
      if (error) toast.error(toMessage(error).text)
      else await showLink(id as string)
    })

  const sync = (row: PaymentRow) =>
    run(async () => {
      const result = await syncPayment(row.id)
      if (result.ok) toast.success(`Stand bei Stripe: ${PAYMENT_LABELS[result.data.state]}.`)
      else toast.error(toMessage(result.code).text)
    })

  const cancel = (row: PaymentRow) =>
    run(async () => {
      const result = await cancelPayment(row.id)
      setCanceling(null)
      if (result.ok) toast.success('Die Zahlung ist storniert.')
      else toast.error(toMessage(result.code).text)
    })

  const actions = (r: PaymentRow) =>
    canEdit && (
      <span className="flex flex-wrap gap-1">
        {CAN_LINK.includes(r.state) && (
          <Button variant="ghost" size="xs" onClick={() => run(() => showLink(r.id))} disabled={pending}>
            <LinkIcon data-icon="inline-start" aria-hidden="true" />
            Zahlungslink
          </Button>
        )}
        {CAN_SYNC.includes(r.state) && (
          <Button variant="ghost" size="xs" onClick={() => sync(r)} disabled={pending}>
            <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
            Stand prüfen
          </Button>
        )}
        {CAN_LINK.includes(r.state) && (
          <Button variant="ghost" size="xs" onClick={() => setCanceling(r)} disabled={pending}>
            <BanIcon data-icon="inline-start" aria-hidden="true" />
            stornieren
          </Button>
        )}
      </span>
    )

  const amount = (r: PaymentRow) => (
    <>
      {euro(r.amount_cents)}
      {r.refunded_cents > 0 && <span className="block text-xs text-muted-foreground">erstattet {euro(r.refunded_cents)}</span>}
    </>
  )

  const columns: Column<PaymentRow>[] = [
    { key: 'created', header: 'Angelegt', cell: (r) => formatDateTime(r.created_at), className: 'whitespace-nowrap tabular-nums' },
    { key: 'module', header: 'Modul', cell: (r) => moduleName(r.module_code) },
    { key: 'description', header: 'Zweck', cell: (r) => r.description, className: 'whitespace-normal' },
    { key: 'amount', header: 'Betrag', cell: amount, className: 'whitespace-nowrap tabular-nums' },
    { key: 'state', header: 'Zustand', cell: (r) => <PaymentBadge state={r.state} /> },
    {
      key: 'info',
      header: 'Bezahlt / Fehler',
      cell: (r) => (r.paid_at ? formatDateTime(r.paid_at) : (r.last_error ?? '–')),
      className: 'whitespace-normal break-words tabular-nums',
    },
    ...(canEdit ? [{ key: 'actions', header: 'Aktionen', cell: actions, className: 'whitespace-normal' }] : []),
  ]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Zahlungen</h1>
          <p className="text-sm text-muted-foreground">
            Zahlungen der Module über den Bezahldienst. Geld erstattest du im Stripe-Konto; der Stand kommt hier automatisch an.
          </p>
        </div>
        {canEdit && (
          <Button variant="outline" onClick={testPayment} disabled={pending}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Testzahlung anlegen
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          id="sc-pay-state"
          label="Zustand"
          value={data.filter.state}
          options={Object.entries(PAYMENT_LABELS).map(([value, label]) => ({ value, label }))}
          onChange={(v) => navigate(href({ ...data.filter, state: v }))}
        />
        <FilterSelect
          id="sc-pay-module"
          label="Modul"
          value={data.filter.module}
          options={data.modules.map((m) => ({ value: m.code, label: m.name }))}
          onChange={(v) => navigate(href({ ...data.filter, module: v }))}
        />
      </div>

      <ResponsiveTable
        rows={data.rows}
        rowKey={(r) => r.id}
        columns={columns}
        empty="Keine Zahlungen."
        caption="Zahlungen über den Bezahldienst"
        card={(r) => (
          <div className="flex flex-col gap-1 text-sm">
            <span className="flex items-center justify-between gap-2">
              <span className="font-medium">{r.description}</span>
              <PaymentBadge state={r.state} />
            </span>
            <span className="tabular-nums">{amount(r)}</span>
            <span className="text-muted-foreground tabular-nums">
              {moduleName(r.module_code)} · {formatDateTime(r.created_at)}
            </span>
            {r.last_error && <span className="break-words text-destructive">{r.last_error}</span>}
            {actions(r)}
          </div>
        )}
      />
      <Pagination page={data.page} total={data.total} href={(p) => href(data.filter, p)} label="Zahlungen" />

      {link && <LinkDialog url={link} onClose={() => setLink(null)} />}
      {canceling && (
        <Dialog open onOpenChange={(open) => !open && !pending && setCanceling(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Zahlung stornieren?</DialogTitle>
              <DialogDescription>
                „{canceling.description}“ über {euro(canceling.amount_cents)}: Der Zahlungslink wird ungültig.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCanceling(null)} disabled={pending}>
                Abbrechen
              </Button>
              <Button variant="destructive" onClick={() => cancel(canceling)} disabled={pending}>
                {pending ? 'Wird storniert …' : 'Stornieren'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  )
}

function LinkDialog({ url, onClose }: { url: string; onClose: () => void }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Der Zahlungslink ist kopiert.')
    } catch {
      toast.error('Kopieren ist nicht möglich. Bitte markiere den Link.')
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Zahlungslink</DialogTitle>
          <DialogDescription>Der Link führt zur Bezahlseite von Stripe und gilt höchstens 24 Stunden.</DialogDescription>
        </DialogHeader>
        <Input readOnly aria-label="Zahlungslink" value={url} onFocus={(e) => e.target.select()} />
        <DialogFooter>
          <Button variant="outline" onClick={copy}>
            <CopyIcon data-icon="inline-start" aria-hidden="true" />
            Kopieren
          </Button>
          <Button asChild>
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
              Öffnen
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
