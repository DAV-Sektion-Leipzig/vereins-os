import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bewerteOberflaeche,
  bewerteSupabase,
  betroffene,
  dauerText,
  issueText,
  issueTitel,
  kommentarEntwarnung,
  leseEinstellungen,
  leseZustand,
  mailAlarm,
  mailEingerichtet,
  mailEntwarnung,
  PROD_PROJECT_REF,
  setzeZustand,
  TEST_PROJECT_REF,
  zeitText,
  zustandsZeile,
  type Antwort,
  type Zustand,
} from './logik.ts'

const antwort = (status: number | null, text = '', fehler: string | null = null): Antwort => ({ status, text, fehler })
const SEITE = '<!doctype html><html lang="de"><head><title>Vereins OS</title></head><body><div id="root"></div></body></html>'
const PROD_URL = `https://${PROD_PROJECT_REF}.supabase.co`
const VERWEISE = { betriebskonzept: 'https://github.test/o/r/blob/main/docs/betriebskonzept.md', lauf: 'https://github.test/o/r/actions/runs/1' }

test('Oberfläche: nur 200 mit der Seite des Vereins OS zählt', () => {
  assert.equal(bewerteOberflaeche(antwort(200, SEITE)).ok, true)
  assert.deepEqual(bewerteOberflaeche(antwort(503, SEITE)), { ziel: 'oberflaeche', ok: false, grund: 'HTTP 503' })
  assert.equal(bewerteOberflaeche(antwort(200, '<title>Error 1016</title>')).ok, false)
  assert.equal(bewerteOberflaeche(antwort(200, '')).ok, false)
  assert.equal(bewerteOberflaeche(antwort(null, '', 'Zeitüberschreitung')).grund, 'keine Antwort (Zeitüberschreitung)')
})

test('Supabase mit Schlüssel: 200 in Ordnung, 5xx und andere Antworten Fehlschlag', () => {
  assert.equal(bewerteSupabase(antwort(200, '{}'), true).ok, true)
  assert.equal(bewerteSupabase(antwort(200, '{}'), true).hinweis, undefined)
  assert.equal(bewerteSupabase(antwort(503), true).ok, false)
  assert.equal(bewerteSupabase(antwort(540), true).ok, false)
  assert.equal(bewerteSupabase(antwort(404), true).ok, false)
  assert.equal(bewerteSupabase(antwort(null), true).ok, false)
})

test('Supabase: abgelehnter Schlüssel ist ein Hinweis zur Einrichtung, kein Alarm', () => {
  for (const status of [401, 403]) {
    const b = bewerteSupabase(antwort(status), true)
    assert.equal(b.ok, true)
    assert.match(b.hinweis ?? '', /PROD_SUPABASE_PUBLISHABLE_KEY/)
  }
})

test('Supabase ohne Schlüssel: Gateway antwortet = in Ordnung mit Hinweis; keine Antwort oder 5xx = Fehlschlag', () => {
  const b = bewerteSupabase(antwort(401), false)
  assert.equal(b.ok, true)
  assert.match(b.hinweis ?? '', /eingeschränkt/)
  assert.equal(bewerteSupabase(antwort(200), false).ok, true)
  assert.equal(bewerteSupabase(antwort(502), false).ok, false)
  assert.equal(bewerteSupabase(antwort(null), false).ok, false)
})

test('betroffene: in fester Reihenfolge', () => {
  assert.deepEqual(betroffene([bewerteSupabase(antwort(503), true), bewerteOberflaeche(antwort(500))]), ['oberflaeche', 'supabase'])
  assert.deepEqual(betroffene([bewerteSupabase(antwort(200), true), bewerteOberflaeche(antwort(500))]), ['oberflaeche'])
})

test('Einstellungen: ohne Werte bekannte Adresse von PROD, eingeschränkte Prüfung, kein Versand', () => {
  const e = leseEinstellungen({})
  assert.equal(e.oberflaecheUrl, 'https://vereins-os-leipzig.de')
  assert.equal(e.supabaseUrl, PROD_URL)
  assert.equal(e.supabaseKey, null)
  assert.equal(e.fristMs, 30 * 60_000)
  assert.equal(e.intervallMs, 60_000)
  assert.equal(e.absender, null)
  assert.equal(mailEingerichtet(e), false)
  assert.equal(e.testalarm, false)
  assert.ok(e.hinweise.some((h) => h.includes('E-Mail-Versand ist nicht eingerichtet')))
})

test('Einstellungen: vollständige Werte ohne Hinweis', () => {
  const e = leseEinstellungen({
    PROD_SUPABASE_URL: `${PROD_URL}/`,
    PROD_SUPABASE_PUBLISHABLE_KEY: ' sb_publishable_abc-DEF_123 ',
    BETRIEB_BREVO_API_KEY: 'xkeysib-test',
    BETRIEB_ALARM_EMPFAENGER: 'po@example.test, gs@example.test;po@example.test',
    BETRIEB_ALARM_ABSENDER: ' absender@example.test ',
    BETRIEB_ISSUE_ZUSTAENDIG: '@beispiel-login',
    ERREICHBARKEIT_TESTALARM: 'true',
  })
  assert.equal(e.supabaseUrl, PROD_URL)
  assert.equal(e.supabaseKey, 'sb_publishable_abc-DEF_123')
  assert.deepEqual(e.empfaenger, ['po@example.test', 'gs@example.test'])
  assert.deepEqual(e.zustaendig, ['beispiel-login'])
  assert.equal(e.absender, 'absender@example.test')
  assert.equal(mailEingerichtet(e), true)
  assert.equal(e.testalarm, true)
  assert.deepEqual(e.hinweise, [])
})

test('Einstellungen: ohne Absender kein Versand und keine Ersatzadresse, aber ein Hinweis', () => {
  const e = leseEinstellungen({ BETRIEB_BREVO_API_KEY: 'k', BETRIEB_ALARM_EMPFAENGER: 'gs@example.test' })
  assert.equal(e.absender, null)
  assert.equal(mailEingerichtet(e), false)
  assert.ok(e.hinweise.some((h) => h.includes('BETRIEB_ALARM_ABSENDER')))
})

test('Einstellungen: TEST und fremde Adressen werden nie geprüft, ungültige Werte nicht verwendet', () => {
  for (const url of [`https://${TEST_PROJECT_REF}.supabase.co`, 'https://example.org', 'http://' + PROD_PROJECT_REF + '.supabase.co', `${PROD_URL}/auth?x=1`]) {
    const e = leseEinstellungen({ PROD_SUPABASE_URL: url })
    assert.equal(e.supabaseUrl, PROD_URL, url)
    assert.ok(e.hinweise.some((h) => h.includes('PROD_SUPABASE_URL')), url)
  }
  const e = leseEinstellungen({
    PROD_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc',
    BETRIEB_BREVO_API_KEY: 'k',
    BETRIEB_ALARM_EMPFAENGER: 'kein-at-zeichen, gs@example.test',
    BETRIEB_ALARM_ABSENDER: 'x',
    BETRIEB_ISSUE_ZUSTAENDIG: 'ok, nicht ok',
    ERREICHBARKEIT_FRIST_MINUTEN: '0',
    ERREICHBARKEIT_INTERVALL_SEKUNDEN: 'abc',
  })
  assert.equal(e.supabaseKey, null)
  assert.deepEqual(e.empfaenger, ['gs@example.test'])
  assert.equal(e.absender, null)
  assert.deepEqual(e.zustaendig, ['ok'])
  assert.equal(e.fristMs, 30 * 60_000)
  assert.equal(e.intervallMs, 60_000)
  assert.equal(e.hinweise.length, 5)
  // Werte von Secrets stehen nie in einem Hinweis.
  assert.ok(e.hinweise.every((h) => !h.includes('kein-at-zeichen') && !h.includes('example.test')))
})

test('Zustand: schreiben, lesen, ersetzen', () => {
  const z: Zustand = { seit: new Date('2026-12-25T13:05:00.000Z'), betroffen: ['supabase'], mail: 'offen' }
  assert.equal(zustandsZeile(z), '<!-- erreichbarkeit seit=2026-12-25T13:05:00.000Z betroffen=supabase mail=offen -->')
  assert.deepEqual(leseZustand(`Text\n\n${zustandsZeile(z)}\n`), z)

  const neu = setzeZustand(`Text\n\n${zustandsZeile(z)}\n`, { ...z, betroffen: ['oberflaeche', 'supabase'], mail: 'gesendet' })
  assert.deepEqual(leseZustand(neu), { ...z, betroffen: ['oberflaeche', 'supabase'], mail: 'gesendet' })
  assert.equal(neu.match(/<!-- erreichbarkeit/g)?.length, 1)
  assert.deepEqual(leseZustand(setzeZustand('von Hand geändert', z)), z)
})

test('Zustand: fehlend oder verändert ergibt null, nie einen Absturz', () => {
  assert.equal(leseZustand(null), null)
  assert.equal(leseZustand('kein Zustand'), null)
  assert.equal(leseZustand('<!-- erreichbarkeit seit=gestern betroffen=supabase mail=offen -->'), null)
  assert.equal(leseZustand('<!-- erreichbarkeit seit=2026-12-25T13:05:00Z betroffen=alles mail=offen -->'), null)
  assert.equal(leseZustand('<!-- erreichbarkeit seit=2026-13-45T13:05:00Z betroffen= mail=offen -->'), null)
})

test('Zeit in Leipzig und Dauer in Worten', () => {
  assert.equal(zeitText(new Date('2026-12-25T13:05:00Z')), '25.12.2026, 14:05 Uhr')
  assert.equal(zeitText(new Date('2026-07-01T22:30:00Z')), '02.07.2026, 00:30 Uhr')
  assert.equal(dauerText(20_000), '1 Minute')
  assert.equal(dauerText(30 * 60_000), '30 Minuten')
  assert.equal(dauerText(61 * 60_000), '1 Stunde 1 Minute')
  assert.equal(dauerText(125 * 60_000), '2 Stunden 5 Minuten')
  assert.equal(dauerText(120 * 60_000), '2 Stunden')
  assert.equal(dauerText((24 * 60 + 185) * 60_000), '1 Tag 3 Stunden')
  assert.equal(dauerText(48 * 3_600_000), '2 Tage')
})

test('Issue: Titel, Betroffene, Statusseiten, Betriebskonzept und Zustand', () => {
  const z: Zustand = { seit: new Date('2026-12-25T13:05:00Z'), betroffen: ['supabase'], mail: 'offen' }
  const befunde = [bewerteOberflaeche(antwort(200, SEITE)), bewerteSupabase(antwort(503), true)]
  assert.equal(issueTitel(z.seit), 'Störung: Vereins OS nicht erreichbar seit 25.12.2026, 14:05 Uhr')
  const text = issueText(z, befunde, 30 * 60_000, VERWEISE)
  assert.match(text, /\*\*Betroffen:\*\* Supabase PROD/)
  assert.match(text, /- Oberfläche: erreichbar \(HTTP 200\)/)
  assert.match(text, /nicht erreichbar \(HTTP 503\)/)
  assert.match(text, /https:\/\/status\.supabase\.com/)
  assert.match(text, /https:\/\/www\.cloudflarestatus\.com/)
  assert.match(text, /Abschnitt 8\.5/)
  assert.match(text, /Abschnitt 9 \(Notfallpläne, hier N2/)
  assert.doesNotMatch(text, /N1/)
  assert.deepEqual(leseZustand(text), { ...z, seit: new Date('2026-12-25T13:05:00.000Z') })
})

test('E-Mails: nur was, seit wann und Verweise', () => {
  const z: Zustand = { seit: new Date('2026-12-25T13:05:00Z'), betroffen: ['oberflaeche', 'supabase'], mail: 'offen' }
  const alarm = mailAlarm(z, 'https://github.test/o/r/issues/7', VERWEISE)
  assert.equal(alarm.betreff, 'Störung: Vereins OS nicht erreichbar seit 25.12.2026, 14:05 Uhr')
  assert.match(alarm.text, /Betroffen: Oberfläche und Supabase PROD/)
  assert.match(alarm.text, /https:\/\/github\.test\/o\/r\/issues\/7/)
  assert.doesNotMatch(alarm.text, /@/)
  // Ohne Issue verweist die E-Mail auf den Lauf.
  assert.match(mailAlarm(z, null, VERWEISE).text, /actions\/runs\/1/)

  const jetzt = new Date('2026-12-25T15:10:00Z')
  const ende = mailEntwarnung(z.seit, jetzt, 'https://github.test/o/r/issues/7')
  assert.match(ende.betreff, /^Entwarnung: Vereins OS wieder erreichbar/)
  assert.match(ende.text, /etwa 2 Stunden 5 Minuten/)
  assert.match(kommentarEntwarnung(z.seit, jetzt), /Dauer der Störung: etwa 2 Stunden 5 Minuten \(seit 25\.12\.2026, 14:05 Uhr\)/)
})
