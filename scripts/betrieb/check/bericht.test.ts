// Monatlicher Betriebs-Check: Text des Issues und Protokoll per E-Mail (scripts/betrieb/check/bericht.ts, protokoll.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AUTOMATISCH, PUNKTE, abgehakt, baueIssueText, leseIssueText, monatUndDatum, notizen, offenePunkte, titel, vormonat, type Bericht } from './bericht.ts'
import { ablehnungsgrund, alsText, baueMail, bereinige, hatSchreibrecht, leseEmpfaenger, sendeBrevo, type IssueEreignis } from './protokoll.ts'

const bericht = (aendern: Partial<Bericht> = {}): Bericht => ({
  monat: '2027-01',
  datum: '01.01.2027',
  laufUrl: 'https://github.com/o/r/actions/runs/7',
  ergebnisse: {
    1: { zustand: 'zu-tun', befund: 'Sicherheitsupdate offen. Ausgelieferter Code: 1 hoch.', frist: '7 Tage bis Produktiv', einzelheiten: ['Ansehen: `npm audit`'] },
    2: { zustand: 'ok', befund: 'npm-Pakete, Werkzeuge und Actions ohne offenen Versionssprung.' },
    11: { zustand: 'ok', befund: 'Letzte Läufe grün · 1 offener Pull Request, davon 0 von Dependabot.', einzelheiten: ['| Workflow | Lauf | Ergebnis |'] },
    12: { zustand: 'unbekannt', befund: 'Unterschied `produktiv...main` nicht ermittelt.' },
  },
  vormonat: { monat: '2026-12', url: 'https://github.com/o/r/issues/5', offen: 2 },
  ...aendern,
})

test('Monat und Datum in Leipzig, Vormonat über den Jahreswechsel', () => {
  // 31.12. 23:30 UTC ist in Leipzig schon der 1. Januar
  assert.deepEqual(monatUndDatum(new Date('2026-12-31T23:30:00Z')), { monat: '2027-01', datum: '01.01.2027', iso: '2027-01-01' })
  assert.equal(vormonat('2027-01'), '2026-12')
  assert.equal(vormonat('2027-03'), '2027-02')
  assert.equal(titel('2027-01'), 'Betriebs-Check 2027-01')
})

test('Checkliste: alle 16 Punkte aus Betriebskonzept 6.2, automatisch sind 1, 2, 11 und 12', () => {
  assert.deepEqual(PUNKTE.map((p) => p.nr), Array.from({ length: 16 }, (_, i) => i + 1))
  assert.deepEqual(AUTOMATISCH, [1, 2, 11, 12])
})

test('Issue-Text: Zusammenfassung, 16 Punkte, automatische Punkte in Ordnung sind abgehakt', () => {
  const text = baueIssueText(bericht())
  assert.match(text, /\*\*Zu tun: 1 von 4 automatisch geprüften Punkten\*\* \(1\)\./)
  assert.match(text, /Nicht ermittelt, bitte von Hand prüfen: Punkt 12\./)
  assert.match(text, /\| 1 \| Sicherheitslücken in Abhängigkeiten \| \*\*zu tun\*\* \| Sicherheitsupdate offen\. .* \| 7 Tage bis Produktiv \|/)
  assert.match(text, /\| 2 \| Veraltete Abhängigkeiten \| in Ordnung \| .* \| – \|/)
  assert.deepEqual([...abgehakt(text)], [2, 11])
  assert.equal(offenePunkte(text), 14)
  const gelesen = leseIssueText(text)
  assert.equal(gelesen.checkliste.length, 16)
  assert.equal(gelesen.zusammenfassung.length, 4)
  assert.equal(gelesen.notizen, '')
  // Handpunkte nennen den Ort, Punkt 15 verweist auf den Vormonat
  assert.match(text, /- \[ \] \*\*5 Sicherung: .*\*\* – Wo: Supabase-Dashboard → Database → Backups\. Zu tun, wenn eine fehlt\./)
  assert.match(text, /\*\*15 .*Protokoll 2026-12: https:\/\/github\.com\/o\/r\/issues\/5 \(2 nicht abgehakt\)\./)
  assert.match(text, /### 1 Sicherheitslücken in Abhängigkeiten\n\nAnsehen: `npm audit`/)
})

test('Issue-Text: alles in Ordnung', () => {
  const ok = { zustand: 'ok' as const, befund: 'gut' }
  const text = baueIssueText(bericht({ ergebnisse: { 1: ok, 2: ok, 11: ok, 12: ok }, vormonat: { monat: '2026-12', url: null, offen: null } }))
  assert.match(text, /\*\*Automatisch geprüfte Punkte: alle 4 in Ordnung\.\*\*/)
  assert.match(text, /Protokoll 2026-12: kein Issue gefunden\./)
  assert.equal(offenePunkte(text), 12)
})

test('Issue-Text: ein senkrechter Strich im Befund zerstört die Tabelle nicht', () => {
  const text = baueIssueText(bericht({ ergebnisse: { ...bericht().ergebnisse, 12: { zustand: 'zu-tun', befund: 'a | b\nc', frist: 'bald' } } }))
  assert.equal(leseIssueText(text).zusammenfassung[3].befund, 'a / b c')
})

test('Erneuter Lauf: Haken der Handpunkte und Notizen bleiben, der Rest wird neu geschrieben', () => {
  const erster = baueIssueText(bericht())
  const bearbeitet = erster
    .replace('- [ ] **5 ', '- [x] **5 ')
    .replace('- [ ] **1 ', '- [X] **1 ')
    .replace(/<!-- notizen:anfang -->\n.*\n<!-- notizen:ende -->/, '<!-- notizen:anfang -->\nPunkt 7: Datenbank bei 40 %.\n<!-- notizen:ende -->')
  assert.equal(notizen(bearbeitet), 'Punkt 7: Datenbank bei 40 %.')

  const neu = baueIssueText(bericht({ datum: '03.01.2027', ergebnisse: { ...bericht().ergebnisse, 11: { zustand: 'zu-tun', befund: 'Letzter Lauf nicht grün: TEST aktualisieren.' } } }), bearbeitet)
  // 5 von Hand abgehakt, 2 automatisch in Ordnung. Automatische Punkte zeigen den neuen Stand: 11 ist jetzt „zu tun“,
  // 1 bleibt „zu tun“, auch wenn es im alten Text von Hand abgehakt war.
  assert.deepEqual([...abgehakt(neu)].sort((a, b) => a - b), [2, 5])
  assert.match(neu, /Stand: 03\.01\.2027/)
  assert.match(neu, /Punkt 7: Datenbank bei 40 %\./)
  assert.equal(leseIssueText(neu).notizen, 'Punkt 7: Datenbank bei 40 %.')
  assert.equal(baueIssueText(bericht(), baueIssueText(bericht())), baueIssueText(bericht()))
})

const ereignis = (aendern: Partial<NonNullable<IssueEreignis['issue']>> = {}, sender = 'product-owner'): IssueEreignis => ({
  action: 'closed',
  sender: { login: sender },
  issue: {
    number: 12,
    title: 'Betriebs-Check 2027-01',
    state_reason: 'completed',
    user: { login: 'github-actions[bot]' },
    labels: [{ name: 'betrieb' }],
    ...aendern,
  },
})

test('Protokoll: Versand nur für das eigene Issue mit Label, Titel und „erledigt“', () => {
  assert.equal(ablehnungsgrund(ereignis()), null)
  // Fremde Person legt ein Issue mit passendem Titel an und schließt es selbst
  assert.match(ablehnungsgrund(ereignis({ user: { login: 'fremd' } }))!, /nicht vom Workflow/)
  assert.match(ablehnungsgrund(ereignis({ labels: [] }))!, /Label „betrieb“ fehlt/)
  assert.match(ablehnungsgrund(ereignis({ title: 'Betriebs-Check 2027-01 $(curl example.org)' }))!, /Titel/)
  assert.match(ablehnungsgrund(ereignis({ title: 'Betriebs-Check 2027-13' }))!, /Titel/)
  assert.match(ablehnungsgrund(ereignis({ state_reason: 'not_planned' }))!, /nicht als erledigt/)
  assert.match(ablehnungsgrund(ereignis({ labels: ['betrieb', 'protokoll-versendet'] }))!, /schon verschickt/)
  assert.match(ablehnungsgrund(ereignis({ pull_request: {} }))!, /Pull Request/)
  assert.match(ablehnungsgrund({ ...ereignis(), action: 'reopened' })!, /Kein geschlossenes Issue/)
  assert.match(ablehnungsgrund({ ...ereignis(), sender: null })!, /unbekannt/)
})

test('Protokoll: Schreibrecht der schließenden Person', () => {
  assert.equal(hatSchreibrecht({ permission: 'admin' }), true)
  assert.equal(hatSchreibrecht({ permission: 'write' }), true)
  assert.equal(hatSchreibrecht({ permission: 'read', role_name: 'triage' }), false)
  assert.equal(hatSchreibrecht({ permission: 'none' }), false)
  assert.equal(hatSchreibrecht(null), false)
})

test('Protokoll: Empfänger aus dem Secret', () => {
  assert.deepEqual(leseEmpfaenger('gs@example.org, po@example.org;gs@example.org\n'), { adressen: ['gs@example.org', 'po@example.org'], ungueltig: 0 })
  assert.deepEqual(leseEmpfaenger('Geschäftsstelle <gs@example.org>'), { adressen: [], ungueltig: 2 })
  assert.deepEqual(leseEmpfaenger(''), { adressen: [], ungueltig: 0 })
})

test('Protokoll: Text der E-Mail aus dem Issue', () => {
  const body = baueIssueText(bericht())
    .replace('- [ ] **5 ', '- [x] **5 ')
    .replace(/<!-- notizen:anfang -->\n.*\n<!-- notizen:ende -->/, '<!-- notizen:anfang -->\nPunkt 3: **Upgrade** am 10.01.\n<!-- notizen:ende -->')
  const mail = baueMail({ title: 'Betriebs-Check 2027-01', body, html_url: 'https://github.com/o/r/issues/12' }, '04.01.2027')
  assert.equal(mail.betreff, 'Vereins OS: Protokoll Betriebs-Check 2027-01')
  assert.match(mail.text, /Abgeschlossen am 04\.01\.2027/)
  assert.match(mail.text, /Ergebnis: 3 von 16 Punkten in Ordnung, 13 offen/)
  assert.match(mail.text, /- 1 Sicherheitslücken in Abhängigkeiten: zu tun\. Sicherheitsupdate offen\. Ausgelieferter Code: 1 hoch\. Frist: 7 Tage bis Produktiv\./)
  assert.match(mail.text, /\[x\] 5 Sicherung: tägliche Sicherungen der letzten 7 Tage vorhanden/)
  assert.match(mail.text, /\[ \] 3 Supabase PROD/)
  assert.match(mail.text, /Notizen:\nPunkt 3: Upgrade am 10\.01\./)
  assert.match(mail.text, /https:\/\/github\.com\/o\/r\/issues\/12/)
  // reiner Text: kein Markdown, keine Kommentare, keine Einzelheiten
  assert.doesNotMatch(mail.text, /\*\*|`|<!--|npm audit`|\| Workflow/)
})

test('Protokoll: Issue ohne Checkliste und Markdown vereinfachen', () => {
  const mail = baueMail({ title: 'Betriebs-Check 2027-01', body: '', html_url: 'https://github.com/o/r/issues/12' }, '04.01.2027')
  assert.match(mail.text, /Checkliste ließ sich nicht lesen/)
  assert.equal(alsText('**fett** `code` [Lauf](https://example.org/1) <!-- weg -->'), 'fett code Lauf (https://example.org/1)')
})

test('Protokoll: Aufruf der Brevo-API, Fehler ohne Key und ohne Text der Antwort', async () => {
  const aufrufe: { url: string; init: RequestInit }[] = []
  const ok = (async (url: string, init: RequestInit) => {
    aufrufe.push({ url, init })
    return new Response(JSON.stringify({ messageId: '<1@example.org>' }), { status: 201 })
  }) as unknown as typeof fetch
  const mail = { betreff: 'Betreff', text: 'Text' }
  assert.deepEqual(await sendeBrevo(ok, 'geheim', 'absender@example.org', ['gs@example.org', 'po@example.org'], mail), { ok: true })
  assert.equal(aufrufe[0].url, 'https://api.brevo.com/v3/smtp/email')
  assert.equal((aufrufe[0].init.headers as Record<string, string>)['api-key'], 'geheim')
  assert.deepEqual(JSON.parse(aufrufe[0].init.body as string), {
    sender: { email: 'absender@example.org', name: 'Vereins OS' },
    to: [{ email: 'gs@example.org' }, { email: 'po@example.org' }],
    subject: 'Betreff',
    textContent: 'Text',
  })

  const abgelehnt = (async () =>
    new Response(JSON.stringify({ code: 'unauthorized', message: 'Key geheim not found for gs@example.org' }), { status: 401 })) as unknown as typeof fetch
  assert.deepEqual(await sendeBrevo(abgelehnt, 'geheim', 'absender@example.org', ['gs@example.org'], mail), { ok: false, meldung: 'HTTP 401 unauthorized' })

  const gestoert = (async () => {
    throw new Error('offline')
  }) as unknown as typeof fetch
  assert.deepEqual(await sendeBrevo(gestoert, 'geheim', 'absender@example.org', ['gs@example.org'], mail), { ok: false, meldung: 'Brevo nicht erreichbar' })
  assert.equal(bereinige('Fehler  mit geheim\nund Umbruch', 'geheim'), 'Fehler mit *** und Umbruch')
})
