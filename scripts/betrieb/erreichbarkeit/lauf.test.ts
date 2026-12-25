import assert from 'node:assert/strict'
import { test } from 'node:test'
import { abruf, github, mailSenden, pruefen } from './anbindung.ts'
import { lauf, type Dienste, type Rahmen, type Stoerung } from './lauf.ts'
import { leseZustand, zustandsZeile, type Befund, type Mail, type Ziel } from './logik.ts'

const MIN = 60_000
const START = new Date('2026-12-25T13:00:00.000Z').getTime()
const RAHMEN: Rahmen = {
  fristMs: 30 * MIN,
  intervallMs: MIN,
  bestaetigungMs: 30_000,
  mailEingerichtet: true,
  testalarm: false,
  verweise: { betriebskonzept: 'https://github.test/o/r/blob/main/docs/betriebskonzept.md', lauf: 'https://github.test/o/r/actions/runs/1' },
}

function befunde(aus: Ziel[]): Befund[] {
  return (['oberflaeche', 'supabase'] as Ziel[]).map((ziel) =>
    aus.includes(ziel) ? { ziel, ok: false, grund: 'HTTP 503' } : { ziel, ok: true, grund: 'HTTP 200' },
  )
}

/** Attrappe: Uhr läuft nur durch `warten`; `lage(minute)` sagt, was zur jeweiligen Zeit ausgefallen ist. */
function welt(lage: (minute: number) => Ziel[], opt: { stoerung?: Stoerung; mailFehler?: boolean; githubFehler?: boolean } = {}) {
  let zeit = START
  let stoerung: Stoerung | null = opt.stoerung ?? null
  const w = {
    pruefungen: 0,
    angelegt: [] as { titel: string; text: string }[],
    kommentare: [] as string[],
    mails: [] as Mail[],
    geschlossen: [] as number[],
    text: () => stoerung?.text ?? null,
  }
  const dienste: Dienste = {
    pruefen: async () => {
      w.pruefungen++
      return befunde(lage((zeit - START) / MIN))
    },
    jetzt: () => new Date(zeit),
    warten: async (ms) => {
      zeit += ms
    },
    offeneStoerung: async () => {
      if (opt.githubFehler) throw new Error('GitHub antwortet mit HTTP 503 (GET /issues)')
      return stoerung
    },
    stoerungAnlegen: async (titel, text) => {
      if (opt.githubFehler) throw new Error('GitHub antwortet mit HTTP 503 (POST /issues)')
      w.angelegt.push({ titel, text })
      stoerung = { nummer: 7, url: 'https://github.test/o/r/issues/7', text, angelegt: new Date(zeit) }
      return { nummer: 7, url: stoerung.url }
    },
    kommentieren: async (_nummer, text) => {
      w.kommentare.push(text)
    },
    textAendern: async (_nummer, text) => {
      if (stoerung) stoerung = { ...stoerung, text }
    },
    schliessen: async (nummer) => {
      w.geschlossen.push(nummer)
      stoerung = null
    },
    mailSenden: async (mail) => {
      if (opt.mailFehler) throw new Error('Brevo antwortet mit HTTP 401')
      w.mails.push(mail)
    },
  }
  return { w, dienste }
}

const offene = (betroffen: Ziel[], mail: 'offen' | 'gesendet' | 'aus' = 'gesendet'): Stoerung => ({
  nummer: 7,
  url: 'https://github.test/o/r/issues/7',
  text: `Text\n\n${zustandsZeile({ seit: new Date(START - 125 * MIN), betroffen, mail })}\n`,
  angelegt: new Date(START - 95 * MIN),
})

test('alles erreichbar: eine Prüfung, nichts weiter', async () => {
  const { w, dienste } = welt(() => [])
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'in-ordnung')
  assert.equal(w.pruefungen, 1)
  assert.deepEqual([w.angelegt.length, w.mails.length, e.fehler.length], [0, 0, 0])
})

test('einzelner Fehlschlag ist kein Alarm: wieder erreichbar vor Ablauf der Frist', async () => {
  const { w, dienste } = welt((minute) => (minute < 12 ? ['supabase'] : []))
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'erholt')
  assert.equal(w.pruefungen, 13)
  assert.deepEqual([w.angelegt.length, w.mails.length, e.fehler.length], [0, 0, 0])
})

test('auch nach 29 Minuten noch kein Alarm', async () => {
  const { w, dienste } = welt((minute) => (minute < 30 ? ['oberflaeche'] : []))
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'erholt')
  assert.equal(w.angelegt.length, 0)
})

test('30 Minuten ohne Erfolg: ein Issue und eine E-Mail, Beginn ist der erste Fehlschlag', async () => {
  const { w, dienste } = welt((minute) => (minute < 20 ? ['supabase'] : ['oberflaeche', 'supabase']))
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'alarm')
  assert.equal(w.pruefungen, 31)
  assert.equal(w.angelegt.length, 1)
  assert.equal(w.angelegt[0].titel, 'Störung: Vereins OS nicht erreichbar seit 25.12.2026, 14:00 Uhr')
  assert.equal(w.mails.length, 1)
  assert.match(w.mails[0].text, /issues\/7/)
  // Lage beim Alarm, Versand vermerkt
  assert.deepEqual(leseZustand(w.text()), { seit: new Date(START), betroffen: ['oberflaeche', 'supabase'], mail: 'gesendet' })
  assert.deepEqual(e.fehler, [])
})

test('Frist ist kein Vielfaches des Abstands: letzte Prüfung genau zum Ablauf', async () => {
  const { w, dienste } = welt(() => ['oberflaeche'])
  const e = await lauf(dienste, { ...RAHMEN, fristMs: 2.5 * MIN })
  assert.equal(e.ausgang, 'alarm')
  assert.equal(w.pruefungen, 4) // 0, 1, 2 und 2,5 Minuten
})

test('offene Störung, weiter ausgefallen: kein zweites Issue, keine zweite E-Mail, kein Kommentar', async () => {
  const { w, dienste } = welt(() => ['supabase'], { stoerung: offene(['supabase']) })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'dauert-an')
  assert.equal(w.pruefungen, 1)
  assert.deepEqual([w.angelegt.length, w.mails.length, w.kommentare.length, e.fehler.length], [0, 0, 0, 0])
})

test('offene Störung, Lage geändert: ein Kommentar und neuer Zustand', async () => {
  const { w, dienste } = welt(() => ['oberflaeche', 'supabase'], { stoerung: offene(['supabase']) })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'dauert-an')
  assert.equal(w.kommentare.length, 1)
  assert.match(w.kommentare[0], /Lage geändert/)
  assert.deepEqual(leseZustand(w.text())?.betroffen, ['oberflaeche', 'supabase'])
  assert.equal(w.mails.length, 0)
  // Der nächste Lauf mit gleicher Lage kommentiert nicht noch einmal.
  await lauf(dienste, RAHMEN)
  assert.equal(w.kommentare.length, 1)
})

test('Entwarnung: zweite Prüfung, Kommentar mit Dauer, Issue zu, E-Mail', async () => {
  const { w, dienste } = welt(() => [], { stoerung: offene(['supabase']) })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'entwarnung')
  assert.equal(w.pruefungen, 2)
  assert.deepEqual(w.geschlossen, [7])
  assert.match(w.kommentare[0], /Entwarnung/)
  assert.match(w.kommentare[0], /etwa 2 Stunden 6 Minuten/)
  assert.equal(w.mails.length, 1)
  assert.match(w.mails[0].betreff, /^Entwarnung/)
})

test('keine Entwarnung, wenn die zweite Prüfung wieder fehlschlägt', async () => {
  const { w, dienste } = welt((minute) => (minute === 0 ? [] : ['supabase']), { stoerung: offene(['supabase']) })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'dauert-an')
  assert.deepEqual([w.geschlossen.length, w.mails.length, w.kommentare.length], [0, 0, 0])
})

test('überlappende Läufe: Issue entsteht während der Beobachtung, dann kein zweiter Alarm', async () => {
  const { w, dienste } = welt(() => ['supabase'])
  let abfragen = 0
  const e = await lauf({ ...dienste, offeneStoerung: async () => (abfragen++ === 0 ? null : offene(['supabase'])) }, RAHMEN)
  assert.equal(e.ausgang, 'dauert-an')
  assert.deepEqual([w.angelegt.length, w.mails.length], [0, 0])
})

test('E-Mail schlägt fehl: Issue bleibt, Lauf meldet Fehler, der nächste Lauf holt die E-Mail nach', async () => {
  const erste = welt(() => ['supabase'], { mailFehler: true })
  const e = await lauf(erste.dienste, RAHMEN)
  assert.equal(e.ausgang, 'alarm')
  assert.equal(erste.w.angelegt.length, 1)
  assert.match(e.fehler.join(), /Alarm per E-Mail fehlgeschlagen/)
  assert.equal(leseZustand(erste.w.text())?.mail, 'offen')

  const zweite = welt(() => ['supabase'], { stoerung: offene(['supabase'], 'offen') })
  const e2 = await lauf(zweite.dienste, RAHMEN)
  assert.equal(e2.ausgang, 'dauert-an')
  assert.equal(zweite.w.mails.length, 1)
  assert.match(zweite.w.mails[0].betreff, /^Störung/)
  assert.equal(leseZustand(zweite.w.text())?.mail, 'gesendet')
  await lauf(zweite.dienste, RAHMEN)
  assert.equal(zweite.w.mails.length, 1)
})

test('Versand nicht eingerichtet: Alarm nur im Issue, kein Fehler', async () => {
  const { w, dienste } = welt(() => ['oberflaeche'])
  const e = await lauf(dienste, { ...RAHMEN, mailEingerichtet: false })
  assert.equal(e.ausgang, 'alarm')
  assert.equal(w.mails.length, 0)
  assert.equal(leseZustand(w.text())?.mail, 'aus')
  assert.deepEqual(e.fehler, [])
  assert.ok(e.meldungen.some((m) => m.includes('übersprungen')))
})

test('GitHub nicht erreichbar: E-Mail geht trotzdem raus, mit Verweis auf den Lauf', async () => {
  const { w, dienste } = welt(() => ['supabase'], { githubFehler: true })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'alarm')
  assert.equal(w.mails.length, 1)
  assert.match(w.mails[0].text, /actions\/runs\/1/)
  assert.equal(e.fehler.length, 2)
})

test('Zustand im Issue von Hand entfernt: Beginn ist das Anlegen des Issues, Zustand wird neu geschrieben', async () => {
  const stoerung = { ...offene(['supabase']), text: 'von Hand geändert' }
  const { w, dienste } = welt(() => ['supabase'], { stoerung })
  const e = await lauf(dienste, RAHMEN)
  assert.equal(e.ausgang, 'dauert-an')
  assert.deepEqual(leseZustand(w.text()), { seit: stoerung.angelegt, betroffen: ['supabase'], mail: 'aus' })
})

test('Test-Alarm: nur eine Test-E-Mail, kein Issue', async () => {
  const { w, dienste } = welt(() => ['supabase'])
  const e = await lauf(dienste, { ...RAHMEN, testalarm: true })
  assert.equal(e.ausgang, 'testalarm')
  assert.equal(w.pruefungen, 1)
  assert.equal(w.angelegt.length, 0)
  assert.match(w.mails[0].betreff, /^Test-Alarm/)
})

// --- Anbindung mit einer Attrappe für fetch ---------------------------------------------------------------------------

type Aufruf = { url: string; init: RequestInit }
function fetchAttrappe(antworten: (aufruf: Aufruf) => Response | Error) {
  const aufrufe: Aufruf[] = []
  const fetchFn = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const aufruf = { url: String(url), init }
    aufrufe.push(aufruf)
    const a = antworten(aufruf)
    if (a instanceof Error) throw a
    return a
  }) as typeof fetch
  return { aufrufe, fetchFn }
}
const kopf = (a: Aufruf, name: string) => (a.init.headers as Record<string, string>)[name]

test('abruf und pruefen: Schlüssel im Kopf apikey, Fehler werden zu Befunden', async () => {
  const seite = '<html><head><title>Vereins OS</title></head></html>'
  const { aufrufe, fetchFn } = fetchAttrappe(({ url }) => (url.includes('supabase') ? new Error('ECONNREFUSED') : new Response(seite)))
  const b = await pruefen(fetchFn, { oberflaecheUrl: 'https://o.test', supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_x' })
  assert.deepEqual(b.map((x) => x.ok), [true, false])
  assert.equal(b[1].grund, 'keine Antwort (keine Verbindung)')
  const supabase = aufrufe.find((a) => a.url === 'https://x.supabase.co/auth/v1/settings')
  assert.ok(supabase)
  assert.equal(kopf(supabase, 'apikey'), 'sb_publishable_x')
  assert.equal(kopf(aufrufe.find((a) => a.url === 'https://o.test')!, 'apikey'), undefined)
  assert.equal((await abruf(fetchFn, 'https://o.test')).status, 200)
})

test('github: findet nur das eigene offene Störungs-Issue', async () => {
  const issue = (number: number, title: string, login: string, extra: object = {}) => ({
    number,
    title,
    html_url: `https://github.test/o/r/issues/${number}`,
    body: 'x',
    created_at: '2026-12-25T13:30:00Z',
    user: { login },
    ...extra,
  })
  const liste = [
    issue(1, 'Störung: Vereins OS nicht erreichbar seit gestern', 'jemand-anderes'),
    issue(2, 'Betriebs-Check Dezember', 'github-actions[bot]'),
    issue(3, 'Störung: Vereins OS nicht erreichbar seit …', 'github-actions[bot]', { pull_request: {} }),
    issue(4, 'Störung: Vereins OS nicht erreichbar seit 25.12.2026, 14:00 Uhr', 'github-actions[bot]'),
  ]
  const { aufrufe, fetchFn } = fetchAttrappe(() => Response.json(liste))
  const gh = github(fetchFn, { apiUrl: 'https://api.github.test', repo: 'o/r', token: 't' })
  assert.equal((await gh.offeneStoerung())?.nummer, 4)
  assert.match(aufrufe[0].url, /^https:\/\/api\.github\.test\/repos\/o\/r\/issues\?state=open&labels=betrieb/)
  assert.equal(kopf(aufrufe[0], 'authorization'), 'Bearer t')

  const leer = fetchAttrappe(() => Response.json(liste.slice(0, 3)))
  assert.equal(await github(leer.fetchFn, { apiUrl: 'https://api.github.test', repo: 'o/r', token: 't' }).offeneStoerung(), null)
})

test('github: Label gibt es schon (422) ist kein Fehler; Fehlermeldung ohne Antworttext', async () => {
  const { aufrufe, fetchFn } = fetchAttrappe(({ url }) =>
    url.endsWith('/labels')
      ? new Response('{}', { status: 422 })
      : url.endsWith('/assignees')
        ? new Response('{}', { status: 422 })
        : Response.json({ number: 9, html_url: 'https://github.test/o/r/issues/9' }, { status: 201 }),
  )
  const gh = github(fetchFn, { apiUrl: 'https://api.github.test', repo: 'o/r', token: 't' }, ['beispiel-login'])
  assert.deepEqual(await gh.stoerungAnlegen('Titel', 'Text'), { nummer: 9, url: 'https://github.test/o/r/issues/9' })
  assert.deepEqual(JSON.parse(String(aufrufe[1].init.body)), { title: 'Titel', body: 'Text', labels: ['betrieb'] })
  assert.equal(aufrufe.length, 3) // Label, Issue, Zuweisung (gescheitert, ohne Folgen)

  const kaputt = fetchAttrappe(() => new Response('geheim', { status: 403 }))
  await assert.rejects(
    github(kaputt.fetchFn, { apiUrl: 'https://api.github.test', repo: 'o/r', token: 't' }).kommentieren(9, 'x'),
    { message: 'GitHub antwortet mit HTTP 403 (POST /issues/9/comments)' },
  )
})

test('mailSenden: Aufruf wie im Schnittstellen-Connector, Fehlermeldung ohne Adressen', async () => {
  const e = { brevoKey: 'k', empfaenger: ['po@example.test', 'gs@example.test'], absender: 'noreply@example.test' }
  const { aufrufe, fetchFn } = fetchAttrappe(() => Response.json({ messageId: 'x' }, { status: 201 }))
  await mailSenden(fetchFn, e, { betreff: 'B', text: 'T' })
  assert.equal(aufrufe[0].url, 'https://api.brevo.com/v3/smtp/email')
  assert.equal(kopf(aufrufe[0], 'api-key'), 'k')
  assert.deepEqual(JSON.parse(String(aufrufe[0].init.body)), {
    sender: { email: 'noreply@example.test', name: 'Vereins OS' },
    to: [{ email: 'po@example.test' }, { email: 'gs@example.test' }],
    subject: 'B',
    textContent: 'T',
  })

  const kaputt = fetchAttrappe(() => Response.json({ message: 'po@example.test is invalid' }, { status: 400 }))
  await assert.rejects(mailSenden(kaputt.fetchFn, e, { betreff: 'B', text: 'T' }), { message: 'Brevo antwortet mit HTTP 400' })
  await assert.rejects(mailSenden(fetchFn, { ...e, empfaenger: [] }, { betreff: 'B', text: 'T' }), { message: 'Versand nicht eingerichtet' })
})
