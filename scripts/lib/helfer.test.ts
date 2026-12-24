// Gemeinsame Helfer aus src/lib: Datum, Betrag, Adresse, CSV.
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { csvValue, toCsv } from '../../src/lib/csv.ts'
import { formatEventDate, isoWeekday, weekdayOf } from '../../src/lib/dates.ts'
import { errorText, MESSAGES } from '../../src/lib/errors.ts'
import { currentYear, formatEuro, formatEuroPlain, formatWholeEuro, todayIso } from '../../src/lib/format.ts'
import { hrefWith, pageParam } from '../../src/lib/url.ts'

const NBSP = '\u00a0'

test('Heute gilt nach Leipziger Zeit, auch kurz nach Mitternacht', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-07-01T22:30:00Z') })
  try {
    assert.equal(todayIso(), '2026-07-02') // Sommerzeit: 0:30 Uhr
    mock.timers.setTime(Date.parse('2026-12-31T23:15:00Z')) // Winterzeit: 0:15 Uhr im neuen Jahr
    assert.equal(todayIso(), '2027-01-01')
    assert.equal(currentYear(), 2027)
  } finally {
    mock.timers.reset()
  }
})

test('Wochentag und Zeitraum', () => {
  assert.equal(isoWeekday('2026-12-27'), 7)
  assert.equal(weekdayOf('2026-12-24'), 'Do')
  assert.equal(formatEventDate('2026-11-07', '2026-11-09'), '07.–09.11.2026')
  assert.equal(formatEventDate('2026-11-07', null), '07.11.2026')
})

test('Beträge', () => {
  assert.equal(formatEuro(1234.5), `1.234,50${NBSP}€`)
  assert.equal(formatEuro('12.5'), `12,50${NBSP}€`)
  assert.equal(formatEuro(-5), `-5,00${NBSP}€`)
  assert.equal(formatWholeEuro(47999.6), `48.000${NBSP}€`)
  assert.equal(formatEuroPlain('1234.50'), '1.234,50')
  for (const empty of [null, undefined, '', NaN]) assert.equal(formatEuro(empty), '–')
})

test('Seitenzahl aus der Adresse', () => {
  for (const [query, page] of [['seite=3', 3], ['', 1], ['seite=0', 1], ['seite=-2', 1], ['seite=x', 1]] as const)
    assert.equal(pageParam(new URLSearchParams(query)), page)
})

test('Adresse mit Filtern', () => {
  assert.equal(hrefWith('/ea', { q: '', status: null, frist: false, seite: 1 }), '/ea')
  assert.equal(hrefWith('/ea', { q: 'a b', referat: ['1', '2'], frist: true, jahr: 2026, seite: 2 }), '/ea?q=a+b&referat=1&referat=2&frist=1&jahr=2026&seite=2')
  assert.equal(hrefWith('', { q: 'x' }), '?q=x')
})

test('CSV für Excel', () => {
  assert.equal(csvValue('a;"b"'), '"a;""b"""')
  assert.equal(toCsv([['Ä', 'b'], ['1\r2', '']]), '\uFEFFÄ;b\r\n"1\r2";\r\n')
})

test('Fehlertext aus fertigem Text, Modulfehler und Datenbankfehler', () => {
  assert.equal(errorText('Bitte einen Grund angeben.'), 'Bitte einen Grund angeben.')
  assert.equal(errorText({ code: 'EZ_X', details: '', text: 'Eigene Meldung' }), 'Eigene Meldung')
  assert.equal(errorText({ code: '42501', message: 'permission denied' }), MESSAGES.forbidden)
  assert.equal(errorText(null), MESSAGES.unexpected)
})
