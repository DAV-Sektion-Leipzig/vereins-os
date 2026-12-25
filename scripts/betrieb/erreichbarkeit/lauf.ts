// Ablauf eines Laufs der Erreichbarkeitsprüfung (Betriebskonzept Abschnitt 8.1, Auftrag B7).
// Netz, Uhr und GitHub kommen als `Dienste` herein, damit sich der Ablauf mit Attrappen testen lässt.
//
// 30-Minuten-Regel: Ein Fehlschlag ist kein Alarm. Der Lauf bleibt stehen, prüft im Abstand `intervallMs` weiter und
// meldet erst, wenn bis zum Ablauf von `fristMs` keine einzige Prüfung gelungen ist. Der Zustand der Störung steht im
// Issue (Label „betrieb“): Solange es offen ist, entsteht kein zweites; gelingt die Prüfung wieder, wird es geschlossen.
import {
  alleInOrdnung,
  betroffene,
  issueText,
  issueTitel,
  kommentarEntwarnung,
  kommentarLage,
  leseZustand,
  mailAlarm,
  mailEntwarnung,
  mailTest,
  setzeZustand,
  type Befund,
  type Mail,
  type Verweise,
  type Ziel,
  type Zustand,
} from './logik.ts'

export interface Stoerung {
  nummer: number
  url: string
  text: string
  angelegt: Date
}

export interface Dienste {
  pruefen(): Promise<Befund[]>
  jetzt(): Date
  warten(ms: number): Promise<void>
  /** Offenes Störungs-Issue dieser Prüfung oder `null`. */
  offeneStoerung(): Promise<Stoerung | null>
  stoerungAnlegen(titel: string, text: string): Promise<{ nummer: number; url: string }>
  kommentieren(nummer: number, text: string): Promise<void>
  textAendern(nummer: number, text: string): Promise<void>
  schliessen(nummer: number): Promise<void>
  /** Sendet die E-Mail an alle Empfänger; wirft bei Fehlschlag. */
  mailSenden(mail: Mail): Promise<void>
}

export interface Rahmen {
  fristMs: number
  intervallMs: number
  /** Abstand der zweiten Prüfung vor einer Entwarnung. */
  bestaetigungMs: number
  mailEingerichtet: boolean
  testalarm: boolean
  verweise: Verweise
}

export type Ausgang = 'in-ordnung' | 'erholt' | 'alarm' | 'dauert-an' | 'entwarnung' | 'testalarm'

export interface Ergebnis {
  ausgang: Ausgang
  befunde: Befund[]
  /** Zeilen für die Zusammenfassung des Laufs. */
  meldungen: string[]
  /** Was nicht geklappt hat (GitHub, E-Mail). Der Lauf endet dann rot. */
  fehler: string[]
}

const text = (e: unknown) => (e instanceof Error ? e.message : 'unbekannter Fehler')
const gleich = (a: Ziel[], b: Ziel[]) => a.length === b.length && a.every((z) => b.includes(z))

export async function lauf(d: Dienste, r: Rahmen): Promise<Ergebnis> {
  const meldungen: string[] = []
  const fehler: string[] = []
  let befunde = await d.pruefen()
  const ende = (ausgang: Ausgang): Ergebnis => ({ ausgang, befunde, meldungen, fehler })

  /** E-Mail senden; `true`, wenn sie raus ist. */
  const mail = async (m: Mail, was: string): Promise<boolean> => {
    if (!r.mailEingerichtet) {
      meldungen.push(`${was} per E-Mail übersprungen: Versand nicht eingerichtet.`)
      return false
    }
    try {
      await d.mailSenden(m)
      meldungen.push(`${was} per E-Mail gesendet.`)
      return true
    } catch (e) {
      fehler.push(`${was} per E-Mail fehlgeschlagen: ${text(e)}`)
      return false
    }
  }

  if (r.testalarm) {
    meldungen.push('Test-Alarm: Es wird kein Issue angelegt.')
    await mail(mailTest(befunde, d.jetzt(), r.verweise), 'Test-Alarm')
    return ende('testalarm')
  }

  let stoerung: Stoerung | null = null
  try {
    stoerung = await d.offeneStoerung()
  } catch (e) {
    fehler.push(`Offene Störung in GitHub nicht lesbar: ${text(e)}`)
  }

  // --- Es gibt schon eine gemeldete Störung: Entwarnung oder Lage fortschreiben, nie ein zweites Issue.
  if (stoerung) {
    const zustand: Zustand = leseZustand(stoerung.text) ?? { seit: stoerung.angelegt, betroffen: [], mail: 'aus' }
    if (alleInOrdnung(befunde)) {
      // Zweite Prüfung, damit ein einzelner Treffer mitten in der Störung keine Entwarnung auslöst.
      await d.warten(r.bestaetigungMs)
      befunde = await d.pruefen()
    }
    if (alleInOrdnung(befunde)) {
      const jetzt = d.jetzt()
      try {
        await d.kommentieren(stoerung.nummer, kommentarEntwarnung(zustand.seit, jetzt))
        await d.schliessen(stoerung.nummer)
        meldungen.push(`Entwarnung: Issue #${stoerung.nummer} geschlossen.`)
      } catch (e) {
        // Ohne geschlossenes Issue versucht der nächste Lauf die Entwarnung erneut; die E-Mail geht erst dann.
        fehler.push(`Entwarnung im Issue #${stoerung.nummer} fehlgeschlagen: ${text(e)}`)
        return ende('dauert-an')
      }
      await mail(mailEntwarnung(zustand.seit, jetzt, stoerung.url), 'Entwarnung')
      return ende('entwarnung')
    }

    const lage = betroffene(befunde)
    let neu = zustand
    try {
      if (!gleich(lage, zustand.betroffen)) {
        await d.kommentieren(stoerung.nummer, kommentarLage(lage, befunde, d.jetzt()))
        neu = { ...neu, betroffen: lage }
        meldungen.push(`Lage geändert, Kommentar im Issue #${stoerung.nummer}.`)
      }
      // Ging die Alarm-E-Mail beim Anlegen nicht raus, wird sie jetzt nachgeholt.
      if (zustand.mail === 'offen' && (await mail(mailAlarm(neu, stoerung.url, r.verweise), 'Alarm (nachgeholt)'))) {
        neu = { ...neu, mail: 'gesendet' }
      }
      if (neu !== zustand) await d.textAendern(stoerung.nummer, setzeZustand(stoerung.text, neu))
    } catch (e) {
      fehler.push(`Issue #${stoerung.nummer} nicht aktualisiert: ${text(e)}`)
    }
    meldungen.push(`Störung dauert an (Issue #${stoerung.nummer}, seit ${zustand.seit.toISOString()}).`)
    return ende('dauert-an')
  }

  if (alleInOrdnung(befunde)) return ende('in-ordnung')

  // --- Erster Fehlschlag: beobachten, bis die Frist um ist. Eine gelungene Prüfung beendet die Beobachtung ohne Alarm.
  const seit = d.jetzt()
  meldungen.push(`Erster Fehlschlag um ${seit.toISOString()}; weitere Prüfungen bis zum Ablauf der Frist.`)
  for (;;) {
    const rest = r.fristMs - (d.jetzt().getTime() - seit.getTime())
    if (rest <= 0) break
    await d.warten(Math.min(r.intervallMs, rest))
    befunde = await d.pruefen()
    if (alleInOrdnung(befunde)) {
      meldungen.push('Wieder erreichbar vor Ablauf der Frist: kein Alarm.')
      return ende('erholt')
    }
  }

  // --- Alarm. Vorher noch einmal nachsehen, ob inzwischen ein Issue existiert (kein doppelter Alarm).
  const zustand: Zustand = { seit, betroffen: betroffene(befunde), mail: r.mailEingerichtet ? 'offen' : 'aus' }
  let issue: { nummer: number; url: string; text: string } | null = null
  try {
    const vorhanden = await d.offeneStoerung()
    if (vorhanden) {
      meldungen.push(`Störung ist schon gemeldet (Issue #${vorhanden.nummer}): kein zweiter Alarm.`)
      return ende('dauert-an')
    }
    const body = issueText(zustand, befunde, r.fristMs, r.verweise)
    issue = { ...(await d.stoerungAnlegen(issueTitel(seit), body)), text: body }
    meldungen.push(`Alarm: Issue #${issue.nummer} angelegt (${issue.url}).`)
  } catch (e) {
    fehler.push(`Störungs-Issue nicht angelegt: ${text(e)}`)
  }

  // Die E-Mail geht auch ohne Issue raus (dann mit Verweis auf den Lauf).
  const gesendet = await mail(mailAlarm(zustand, issue?.url ?? null, r.verweise), 'Alarm')
  if (issue && gesendet) {
    try {
      await d.textAendern(issue.nummer, setzeZustand(issue.text, { ...zustand, mail: 'gesendet' }))
    } catch (e) {
      // Folge: Der nächste Lauf sendet die Alarm-E-Mail ein zweites Mal. Lieber doppelt als gar nicht.
      fehler.push(`Versand im Issue #${issue.nummer} nicht vermerkt: ${text(e)}`)
    }
  }
  return ende('alarm')
}
