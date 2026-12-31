import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  attendanceDelta,
  byStatus,
  delta,
  flaggedGroups,
  halfLabel,
  halfParam,
  hints,
  parseHalf,
  participantsDelta,
  ratioText,
  reasonText,
  selectableHalves,
  totalAttendance,
  type RatedFigures,
  type Supervisor,
} from '@/features/ds/gruppen/regeln'

const base: RatedFigures = {
  estimated: false, trainings: 10, cancelled: 0, participants: 10, present: 70, expected: 100, attendance: 70, under_ratio: 0,
  unchecked: 0, kids_per_supervisor: null, trials: 1, licensed: 1, helpers: 1, rating_attendance: 'ok', rating_cancelled: 'ok',
  rating_ratio: 'ok', rating_licensed: 'ok', status: 'ok',
}
const old: RatedFigures = { ...base, estimated: true, cancelled: null, under_ratio: null, unchecked: null, trials: null, kids_per_supervisor: 4.5 }

test('Halbjahre: laufendes und drei vorherige', () => {
  assert.deepEqual(selectableHalves('2027-01-01'), ['2027-01-01', '2026-07-01', '2026-01-01', '2025-07-01'])
  assert.deepEqual(selectableHalves('2026-07-01'), ['2026-07-01', '2026-01-01', '2025-07-01', '2025-01-01'])
  assert.equal(halfLabel('2026-07-01'), '2. Halbjahr 2026')
  assert.equal(parseHalf(halfParam('2026-07-01')), '2026-07-01')
  assert.equal(parseHalf('2026-3'), null)
  assert.equal(parseHalf(null), null)
})

test('Vergleich zum Vorjahr', () => {
  assert.deepEqual(delta(44, 56, false, ' Pkt.'), { text: '▼ 12 Pkt.', tone: 'down' })
  assert.deepEqual(delta(5, 5, false), { text: '± 0', tone: 'flat' })
  assert.deepEqual(attendanceDelta(base, { ...old, attendance: 60 }), { text: '≈ ▲ 10 Pkt.', tone: 'flat' }, 'neu gegen geschätzt grau (R37)')
  assert.deepEqual(attendanceDelta(old, { ...old, attendance: 60 }), { text: '▲ 10 Pkt.', tone: 'up' }, 'beide geschätzt vergleichbar')
  assert.deepEqual(participantsDelta(base, { ...base, trainings: 0 }), { text: 'neu', tone: 'flat' })
})

test('Betreuungsschlüssel als Text', () => {
  assert.equal(ratioText(base), 'eingehalten')
  assert.equal(ratioText({ ...base, under_ratio: 3 }), '3× darunter')
  assert.equal(ratioText({ ...base, unchecked: 10 }), 'nicht prüfbar')
  assert.equal(ratioText(old), '≈ 4,5 Kinder je Betreuer:in')
})

test('Grund für den Status in Kurzform', () => {
  assert.equal(reasonText(base), '')
  assert.equal(reasonText({ ...base, status: 'bad', under_ratio: 3, rating_ratio: 'bad', rating_licensed: 'bad' }), 'Betreuungsschlüssel 3× darunter, keine Trainer:in mit Lizenz')
  assert.equal(reasonText({ ...old, status: 'warn', attendance: 40, rating_attendance: 'warn' }), 'Anwesenheit ≈ 40 %')
  assert.equal(reasonText({ ...base, status: 'high', trials: 4 }), '4 Probetrainings')
})

test('Mit Hinweis: ohne „ok“ und „keine Daten“', () => {
  const all = (['bad', 'warn', 'high', 'ok', 'none'] as const).map((status) => ({ status }))
  assert.deepEqual(flaggedGroups(all).map((g) => g.status), ['bad', 'warn', 'high'])
})

test('Sortierung nach Status, dann Name', () => {
  const g = (name: string, status: RatedFigures['status']) => ({ name, status })
  assert.deepEqual(byStatus([g('D', 'none'), g('C', 'ok'), g('Ä', 'warn'), g('B', 'warn'), g('A', 'high'), g('Z', 'bad')]).map((x) => x.name), ['Z', 'Ä', 'B', 'A', 'C', 'D'])
})

test('Anwesenheit des Referats ist Summe durch Summe', () => {
  assert.equal(totalAttendance([{ ...base, present: 10, expected: 10 }, { ...base, present: 0, expected: 30 }]), 25)
  assert.equal(totalAttendance([]), null)
})

test('Steuerungshinweise mit Begründung', () => {
  assert.deepEqual(hints(base, [], []), [])
  const training = { id: '1', date: '2027-03-01', cancelled: false, cancel_reason: null, participants: 13, trials: 0, supervisors: 2, need: 4, ratio: 'under' as const }
  const h = hints({ ...base, under_ratio: 1, rating_ratio: 'warn', rating_attendance: 'warn', present: 44, attendance: 44, trials: 0, status: 'warn' }, [], [training])
  assert.equal(h[0].reason, 'Am 01.03.2027 waren 13 Teilnehmer:innen mit 2 Betreuer:innen da (nötig: 4).')
  assert.match(h[1].advice, /Zusammenlegen prüfen/)
  assert.equal(h[1].reason, 'Im Schnitt 4,4 von 10 Teilnehmer:innen da, keine Probetrainings in den letzten 3 Monaten.')
  assert.doesNotMatch(hints({ ...old, rating_attendance: 'warn', status: 'warn' }, null, [])[0].reason, /Probetrainings/, 'Übernahmezeit ohne Aussage zu Probetrainings (R45)')
  assert.equal(hints({ ...base, trials: 3, present: 80 }, [], [])[0].rating, 'high')
  const s: Supervisor = { first_name: 'Maren', preferred_name: null, last_name: 'Muster', role: 'trainer', since: '2026-01-01', license_name: 'C', license_until: '2027-04-30', expires_soon: true }
  assert.equal(hints(base, [s], [])[0].reason, 'Die Lizenz von Maren Muster läuft am 30.04.2027 ab.')
})
