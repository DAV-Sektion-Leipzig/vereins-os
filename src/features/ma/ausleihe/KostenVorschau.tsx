import { FormError } from '@/components/Meldungen'
import type { StockPiece } from '@/features/ma/ausleihen'
import type { QuoteState } from '@/features/ma/ausleihe/useQuote'
import { sumQuote } from '@/features/ma/betraege'
import type { Finance } from '@/features/ma/kosten'
import { FEE_MISSING, pieceLabel } from '@/features/ma/labels'
import { formatEuro } from '@/lib/format'

type Props = { pieces: StockPiece[]; quote: QuoteState; finance?: Finance }

const feeText = (fee: number | null) => (fee === null ? FEE_MISSING : `Ausleihgebühr ${formatEuro(fee)}`)
const depositText = (deposit: number) => `Kaution ${deposit === 0 ? 'keine' : formatEuro(deposit)}`

// US-MA-25 (spec.md MA C6.2): berechnete Ausleihgebühr und Kaution je Stück und als Summe.
export function KostenVorschau({ pieces, quote, finance }: Props) {
  if (quote.error) return <FormError text={quote.error} />
  if (quote.loading) return <p className="text-sm text-muted-foreground">Kosten werden berechnet …</p>
  if (!quote.rows) return <p className="text-sm text-muted-foreground">Die Kosten stehen hier, sobald Zeitraum und Stücke gewählt sind.</p>

  const byPiece = new Map(quote.rows.map((r) => [r.piece_id, r]))
  const sum = sumQuote(quote.rows)
  return (
    <div className="flex flex-col gap-2 text-sm">
      <ul aria-label="Kosten je Stück" className="divide-y overflow-hidden rounded-xl border tabular-nums">
        {pieces.map((p) => {
          const row = byPiece.get(p.id)
          return (
            row && (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-4 px-4 py-2">
                <span>
                  {p.material_name} {pieceLabel(p)}
                </span>
                <span className="text-muted-foreground">
                  <span className={row.fee_missing ? 'text-destructive' : undefined}>{feeText(row.fee_missing ? null : row.fee)}</span> · {depositText(row.deposit)}
                </span>
              </li>
            )
          )
        })}
        <li className="flex flex-wrap justify-between gap-x-4 bg-muted px-4 py-2 font-medium">
          <span>Summe</span>
          <span>
            {feeText(sum.fee)} · {depositText(sum.deposit)}
          </span>
        </li>
      </ul>
      {finance?.fee_is_manual && <Manual label="Ausleihgebühr" amount={finance.fee_due} holds={sum.fee === finance.fee_calc} />}
      {finance?.deposit_is_manual && <Manual label="Kaution" amount={finance.deposit_due} holds={sum.deposit === finance.deposit_calc} />}
    </div>
  )
}

/** Von Hand geänderter Betrag: gilt weiter oder verfällt (A38, A51). */
function Manual({ label, amount, holds }: { label: string; amount: number | null; holds: boolean }) {
  return (
    <p role="status">
      {holds
        ? `${label} von Hand geändert: Es gelten ${formatEuro(amount)}.`
        : `Der von Hand geänderte Betrag (${label} ${formatEuro(amount)}) gilt nach dem Speichern nicht mehr, weil sich der berechnete Betrag ändert.`}
    </p>
  )
}
