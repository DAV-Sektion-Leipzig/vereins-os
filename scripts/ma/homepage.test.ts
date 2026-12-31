// Tests der Homepage-Einstellungen (spec.md MA D3, A69, A72; US-MA-43).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MA_MESSAGES } from '../../src/features/ma/errors.ts'
import { addClosedDay, embedCode, ibanGroups, publicArgs, type PublicForm } from '../../src/features/ma/homepage.ts'

const form: PublicForm = {
  enabled: true,
  leadDays: '3',
  maxWeeks: '6',
  closedDays: ['2027-01-20'],
  newDay: '',
  recipient: ' Sektion Test ',
  iban: 'DE89 3704 0044 0532 0130 00',
  rulesUrl: 'https://example.org/ordnung',
  privacyUrl: 'https://example.org/datenschutz',
}
const problem = (change: Partial<PublicForm>) => publicArgs({ ...form, ...change }).error

test('vollständige Angaben werden zu Werten der Datenbankfunktion', () => {
  assert.deepEqual(publicArgs(form), {
    args: {
      p_enabled: true,
      p_lead_days: 3,
      p_max_weeks: 6,
      p_closed_days: ['2027-01-20'],
      p_bank_recipient: 'Sektion Test',
      p_bank_iban: 'DE89 3704 0044 0532 0130 00',
      p_rules_url: 'https://example.org/ordnung',
      p_privacy_url: 'https://example.org/datenschutz',
    },
    error: null,
  })
})

test('AK5: einschalten nur mit allen vier Angaben, ausgeschaltet dürfen sie fehlen', () => {
  for (const key of ['recipient', 'iban', 'rulesUrl', 'privacyUrl'] as const) {
    assert.equal(problem({ [key]: ' ' }), MA_MESSAGES.publicSettings, key)
    assert.equal(problem({ [key]: ' ', enabled: false }), null, key)
  }
})

test('Grenzen von Vorlauf und Dauer, Links nur mit https', () => {
  for (const ok of ['0', '30', ' 7 ']) assert.equal(problem({ leadDays: ok }), null, ok)
  for (const bad of ['', '-1', '31', '2,5', 'x']) assert.equal(problem({ leadDays: bad }), MA_MESSAGES.leadDays, bad)
  for (const ok of ['1', '12']) assert.equal(problem({ maxWeeks: ok }), null, ok)
  for (const bad of ['', '0', '13']) assert.equal(problem({ maxWeeks: bad }), MA_MESSAGES.maxWeeks, bad)
  assert.equal(problem({ rulesUrl: 'http://example.org' }), MA_MESSAGES.urlInvalid)
  assert.equal(problem({ privacyUrl: 'https://', enabled: false }), MA_MESSAGES.urlInvalid)
})

test('Tage ohne Übergabe: nur Mittwoche, sortiert, jeder einmal', () => {
  assert.deepEqual(addClosedDay(['2027-01-20'], '2027-01-13'), ['2027-01-13', '2027-01-20'])
  assert.deepEqual(addClosedDay(['2027-01-20'], '2027-01-20'), ['2027-01-20'])
  for (const bad of ['', '2027-01-21', '2027-02-30']) assert.equal(addClosedDay([], bad), null, bad)
})

test('gewählter, noch nicht hinzugefügter Tag zählt beim Speichern', () => {
  assert.deepEqual(publicArgs({ ...form, newDay: '2027-01-13' }).args?.p_closed_days, ['2027-01-13', '2027-01-20'])
  assert.equal(problem({ newDay: '2027-01-14' }), MA_MESSAGES.notWednesday)
})

test('IBAN in Gruppen, Code zum Einbetten mit der eigenen Adresse', () => {
  assert.equal(ibanGroups('DE89370400440532013000'), 'DE89 3704 0044 0532 0130 00')
  assert.equal(ibanGroups(null), '')
  const [frame, link] = embedCode('https://example.org').split('\n')
  assert.match(frame, /^<iframe src="https:\/\/example\.org\/ausleihe" .*title="Materialausleihe"><\/iframe>$/)
  assert.match(link, /^<p><a href="https:\/\/example\.org\/ausleihe" target="_blank">.*<\/a><\/p>$/)
})
