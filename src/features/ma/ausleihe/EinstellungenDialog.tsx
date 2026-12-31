import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HomepageFelder } from '@/features/ma/ausleihe/HomepageFelder'
import { MA_MESSAGES } from '@/features/ma/errors'
import { ibanGroups, publicArgs, type PublicForm } from '@/features/ma/homepage'
import type { Settings } from '@/features/ma/kosten'
import { euroInput } from '@/features/ma/labels'
import { maRpc } from '@/features/ma/rpc'
import { parseEuro } from '@/lib/money'
import { useAction } from '@/lib/useAction'

// A54 (spec.md MA C6.11), US-MA-43 (D7.2): Einstellungen der Materialausleihe, nur mit MA verwalten.
export function EinstellungenDialog({ settings, onClose, onDone }: { settings: Settings; onClose: () => void; onDone: () => void }) {
  const [rate, setRate] = useState(euroInput(settings.late_fee_rate))
  const [handover, setHandover] = useState(settings.handover_text)
  const [email, setEmail] = useState(settings.office_email)
  const [homepage, setHomepage] = useState<PublicForm>({
    enabled: settings.public_enabled,
    leadDays: String(settings.public_lead_days),
    maxWeeks: String(settings.public_max_weeks),
    closedDays: settings.public_closed_days,
    newDay: '',
    recipient: settings.bank_recipient ?? '',
    iban: ibanGroups(settings.bank_iban),
    rulesUrl: settings.rules_url ?? '',
    privacyUrl: settings.privacy_url ?? '',
  })
  const { pending, error, setError, run } = useAction()

  async function save() {
    const amount = parseEuro(rate)
    if (amount === null) return setError(MA_MESSAGES.invalidAmount)
    if (!handover.trim()) return setError(MA_MESSAGES.handoverRequired)
    if (!email.trim()) return setError(MA_MESSAGES.emailInvalid)
    const args = { p_rate: amount, p_handover: handover.trim(), p_office_email: email.trim() }
    const forPublic = publicArgs(homepage)
    if (forPublic.error !== null) return setError(forPublic.error)
    // Zuerst die Homepage: Nur dort kann die Datenbank noch etwas ablehnen, z. B. die IBAN
    const saved = await run(async () => {
      const res = await maRpc('ma_save_public_settings', forPublic.args)
      return res.error === null ? maRpc('ma_save_settings', args, 'amount') : res
    })
    if (!saved) return
    toast.success('Einstellungen gespeichert.')
    onDone()
  }

  return (
    <FormDialog touch size="lg" title="Einstellungen der Ausleihe" submitLabel="Speichern" pending={pending} error={error} onSubmit={save} onClose={onClose}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-late-fee-rate">Überziehungsgebühr pro Teil und Tag (€)</Label>
        <Input id="ma-late-fee-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-handover">Übergabezeit</Label>
        <Input id="ma-handover" maxLength={120} value={handover} onChange={(e) => setHandover(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ma-office-email">E-Mail-Adresse der Geschäftsstelle</Label>
        <Input id="ma-office-email" type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <HomepageFelder form={homepage} onChange={(change) => setHomepage((h) => ({ ...h, ...change }))} />
    </FormDialog>
  )
}
