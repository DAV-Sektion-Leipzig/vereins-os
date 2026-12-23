import type { ReactNode } from 'react'
import { WideTableBar } from '@/components/WideTableBar'
import { WIDE_TABLE_COLUMNS } from '@/components/layout/layoutWidth'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

// T070: Tabelle ab 640 px, darunter Karten (spec.md AD Abschnitt 6, DESIGN.md Layout). Ab WIDE_TABLE_COLUMNS Spalten
// wird der Rahmen breiter (80rem) und „Breiter anzeigen“ erscheint (DESIGN.md Tabellen).
export type Column<T> = {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  headerClassName?: string
}

type Props<T> = {
  rows: T[]
  rowKey: (row: T) => string
  columns: Column<T>[]
  /** Karte je Zeile für schmale Bildschirme. */
  card: (row: T) => ReactNode
  /** Leerer Zustand, wenn es keine Zeilen gibt. */
  empty: ReactNode
  caption?: string
  /** Links über der Tabelle, z. B. die Anzahl der Einträge. */
  summary?: ReactNode
}

export function ResponsiveTable<T>({ rows, rowKey, columns, card, empty, caption, summary }: Props<T>) {
  const wide = columns.length >= WIDE_TABLE_COLUMNS
  const bar = wide ? <WideTableBar>{summary}</WideTableBar> : summary && <p className="text-sm text-muted-foreground tabular-nums">{summary}</p>

  if (rows.length === 0) {
    if (bar) {
      return (
        <div className="flex flex-col gap-3">
          {bar}
          <p className="text-sm text-muted-foreground">{empty}</p>
        </div>
      )
    }
    return <p className="text-sm text-muted-foreground">{empty}</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {bar}
      <div className="hidden overflow-hidden rounded-xl border sm:block">
        <Table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <TableHeader>
            <TableRow className="bg-muted hover:bg-muted">
              {columns.map((c, i) => (
                <TableHead key={c.key} className={cn(i === 0 && 'pl-4', i === columns.length - 1 && 'pr-4', c.headerClassName)}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)} className="last:border-0">
                {columns.map((c, i) => (
                  <TableCell key={c.key} className={cn(i === 0 && 'pl-4', i === columns.length - 1 && 'pr-4', c.className)}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-3 sm:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="flex flex-col gap-3 rounded-xl border p-4">
            {card(row)}
          </li>
        ))}
      </ul>
    </div>
  )
}
