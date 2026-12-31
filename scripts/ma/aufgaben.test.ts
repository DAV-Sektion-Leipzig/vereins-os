// Tests zu Fälligem, offenen Ausleihen und Rückzahlungen (spec.md MA C4, C5.2, C6.1, C6.7).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { amountTexts, isCurrent, matchesSearch, overdueText, refundSteps, taskGroups } from '../../src/features/ma/aufgaben.ts'

type Status = 'requested' | 'reserved' | 'issued' | 'returned' | 'cancelled'
const TODAY = '2027-01-20'
const loan = (id: string, status: Status, starts_on: string, ends_on: string, is_settled = false) => ({ id, status, starts_on, ends_on, finance: { is_settled } })

test('US-MA-29 AK1, AK5: Abschnitte, leere entfallen, nicht abgeholt auch nach dem Rückgabedatum', () => {
  const loans = [
    loan('spät', 'issued', '2027-01-06', '2027-01-17'),
    loan('zurück', 'issued', '2027-01-13', TODAY),
    loan('läuft', 'issued', '2027-01-13', '2027-01-27'),
    loan('ausgeben', 'reserved', TODAY, '2027-01-27'),
    loan('liegt', 'reserved', '2027-01-06', '2027-01-13'),
    loan('künftig', 'reserved', '2027-01-27', '2027-02-03'),
    loan('angefragt', 'requested', TODAY, '2027-01-27'),
    loan('fertig', 'returned', '2027-01-06', '2027-01-17'),
    loan('abgesagt', 'cancelled', TODAY, '2027-01-27'),
  ]
  assert.deepEqual(
    taskGroups(loans, TODAY).map((g) => [g.title, g.loans.map((l) => l.id)]),
    [['Überfällig', ['spät']], ['Heute zurück', ['zurück']], ['Heute auszugeben', ['ausgeben']], ['Nicht abgeholt', ['liegt']]],
  )
  assert.deepEqual(taskGroups([loan('läuft', 'issued', '2027-01-13', '2027-01-27')], TODAY), [])
})

test('Tage überfällig', () => {
  assert.equal(overdueText('2027-01-20', '2027-01-23'), '3 Tage überfällig')
  assert.equal(overdueText('2027-01-20', '2027-01-21'), '1 Tag überfällig')
})

test('US-MA-41 AK1: Suche nach Name, Mitgliedsnummer und Verwendungszweck', () => {
  const l = { label: 'Paula Müller', member_number: '318/00/000001', reference: 'MA-7K3P9X' }
  for (const text of ['', '  ', 'müller', '00/000001', ' ma-7k3 ']) assert.equal(matchesSearch(l, text), true, text)
  assert.equal(matchesSearch(l, 'Hans'), false)
  assert.equal(matchesSearch({ label: 'Hans', member_number: null, reference: null }, 'null'), false)
})

test('nicht erledigte Ausleihen bleiben in der Liste, erledigte nicht', () => {
  assert.equal(isCurrent(loan('a', 'reserved', '2027-01-06', '2027-01-13'), TODAY), true)
  assert.equal(isCurrent(loan('angefragt', 'requested', '2027-01-06', '2027-01-13'), TODAY), true)
  assert.equal(isCurrent(loan('b', 'returned', '2027-01-06', '2027-01-13'), TODAY), true)
  assert.equal(isCurrent(loan('c', 'returned', '2027-01-06', '2027-01-27', true), TODAY), false)
  assert.equal(isCurrent(loan('d', 'cancelled', '2027-01-06', '2027-01-13'), TODAY), true)
  assert.equal(isCurrent(loan('e', 'cancelled', '2027-01-06', '2027-01-13', true), TODAY), false)
  assert.equal(isCurrent(loan('f', 'cancelled', '2027-01-27', '2027-02-03', true), TODAY), true)
})

test('offene Beträge als Text', () => {
  const none = { fee_missing: false, open_amount: 0, open_deposit: 0, refund_ready: false, refund_amount: 0 }
  const plain = (f: Partial<typeof none>, status: Status = 'reserved') => amountTexts({ status, finance: { ...none, ...f } }).map((t) => t.replace(/\u00a0/g, ' '))
  assert.deepEqual(plain({}), [])
  assert.deepEqual(plain({ open_amount: 45, open_deposit: 360 }), ['Gebühr 45,00 € offen', 'Kaution 360,00 € offen'])
  assert.deepEqual(plain({ fee_missing: true }), ['Ausleihgebühr fehlt'])
  assert.deepEqual(plain({ fee_missing: true }, 'cancelled'), [])
  // Vor der Freigabe steht der Betrag schon fest, ist aber noch nicht fällig
  assert.deepEqual(plain({ refund_amount: 360 }), [])
  assert.deepEqual(plain({ refund_ready: true, refund_amount: 340 }), ['340,00 € zurückzuzahlen'])
})

test('C5.2: Rechenweg ergibt die Rückzahlung, bei Absage alles zurück', () => {
  const paula = { status: 'returned' as Status, fee_paid: 45, deposit_paid: 360, fee: 45, late_fee: 0, retained: 0, retained_reason: null as string | null }
  const total = (l: typeof paula) => refundSteps(l).reduce((n, s) => n + (s.minus ? -s.amount : s.amount), 0)
  assert.equal(total(paula), 360)
  assert.equal(total({ ...paula, retained: 20, retained_reason: 'Blatt verbogen' }), 340)
  assert.equal(total({ ...paula, late_fee: 45 }), 315)
  assert.equal(total({ ...paula, status: 'cancelled' }), 405)
  assert.deepEqual(refundSteps({ ...paula, retained: 20, retained_reason: 'Blatt verbogen' }).at(-1)?.label, 'einbehalten: Blatt verbogen')
})
