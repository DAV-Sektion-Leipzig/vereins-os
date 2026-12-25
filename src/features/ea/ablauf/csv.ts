// CSV-Export der Stichtagsliste (US-EA-12 AK3; T048): UTF-8 mit BOM, Semikolon, ohne Kontaktdaten.
import type { ExpiryListRow } from '@/features/ea/ablauf/data'
import { toCsv } from '@/lib/csv'
import { downloadCsv } from '@/lib/download'
import { formatDate } from '@/lib/format'

const HEADER = ['Nachname', 'Vorname', 'Rufname', 'Referate', 'Kürzel', 'Bezeichnung', 'gültig bis']

export function downloadExpiryList(rows: ExpiryListRow[], year: number) {
  const lines = rows.map((r) => [
    r.lastName,
    r.firstName,
    r.preferredName ?? '',
    r.referate.join(', '),
    r.code ?? '',
    r.qualificationName,
    formatDate(r.validUntil),
  ])
  downloadCsv(toCsv([HEADER, ...lines]), `ablauf-${year}.csv`)
}
