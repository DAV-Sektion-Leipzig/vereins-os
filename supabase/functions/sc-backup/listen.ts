// Listen für den Notbetrieb (nachtrag-listen.md Abschnitt 4, R42 bis R49): Spalten, Hinweise und Auswahllisten je Datei.
// Die Zeilen liefert sc_backup_list; Reihenfolge der Spalten hier = Reihenfolge der Werte dort (Migration *_sc_lists.sql).
import { type Cell, type Column, writeXlsx } from './xlsx.ts'

/** Eine Zeile aus sc_backup_list: Blatt mit Zeilen oder, mit @ vorn, eine Angabe (Auswahlliste, Beginn des Zeitraums). */
export type ListPart = { sheet: string; content: unknown[] }
export type ListSheet = { name: string; rows: number }

type Options = Partial<Omit<Column, 'head' | 'width'>>
const edit = (head: string, width: number, options: Options = {}): Column => ({ head, width, ...options })
const read = (head: string, width: number, options: Options = {}): Column => ({ head, width, ...options, readOnly: true })
const id = (head = 'Kennung', width = 12): Column => read(head, width)
const DATE: Options = { kind: 'date' }
const TIME: Options = { kind: 'time' }
const MONEY: Options = { kind: 'money' }
const NUMBER: Options = { kind: 'number' }
const pick = (choice: string): Options => ({ choice })

/** Feste Auswahllisten; Referat, Ort, Vergütung und Kürzel kommen aus der Datenbank. */
const CHOICES: Record<string, string[]> = {
  Ehrenamtsstatus: ['aktiv', 'ruhend', 'ausgeschieden'],
  Geschlecht: ['weiblich', 'männlich', 'divers', 'keine Angabe'],
  Funktion: ['Trainer:in', 'Helfer:in'],
  'Funktion in Gruppe': ['Gruppenleitung', 'Trainer:in', 'Helfer:in'],
  Art: ['Lizenz', 'Qualifikation'],
  Wochentag: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  'ja/nein': ['ja', 'nein'],
  Kontakt: ['erziehungsberechtigt', 'Notfallkontakt'],
  Einsatzart: ['Training', 'Tagesausflug', 'Mehrtagesfahrt', 'Ausbildungsfahrt', 'Wettkampfbetreuung', 'Arbeitseinsatz', 'Kurs', 'Tour', 'Trainingslager'],
  Dauer: ['unter 8 Stunden', 'mindestens 8 Stunden'],
  Rolle: ['Trainer:in', 'Helfer:in', 'Teilnehmer:in'],
  Stand: ['eingetragen', 'anwesend', 'nicht erschienen'],
}

type Definition = {
  title: string
  /** Wird nach dem Ausfall zurückgespielt; sonst nur zum Lesen (Q-BK18). */
  imported: boolean
  notes: string[]
  sheets: { name: string; columns: Column[] }[]
}

const LISTS = {
  aktive: {
    title: 'Aktive',
    imported: true,
    notes: [
      'Blätter: Aktive (eine Zeile je Person, aktiv oder ruhend) · Funktionen (ohne Gruppe) · Qualifikationen (Lizenzen und Qualifikationen)',
      'Funktionen in einer Gruppe stehen in der Datei „gruppen“.',
      'Bankverbindungen der Aktiven stehen nicht in dieser Datei.',
    ],
    sheets: [
      {
        name: 'Aktive',
        columns: [
          id(), edit('Nachname', 16), edit('Vorname', 14), edit('Rufname', 12), edit('Ehrenamtsstatus', 15, pick('Ehrenamtsstatus')),
          edit('Status seit', 12, DATE), edit('Geburtsdatum', 13, DATE), edit('Geschlecht', 12, pick('Geschlecht')), edit('Mitgliedsnummer', 17),
          edit('E-Mail', 30), edit('DAV-E-Mail-Adresse', 30), edit('Telefon mobil', 16), edit('Telefon Festnetz', 16),
          edit('Straße und Hausnummer', 24), edit('PLZ', 8), edit('Ort', 14), read('Führungszeugnis eingesehen am', 16, DATE),
          read('Ehrenkodex unterschrieben am', 16, DATE), read('Gruppen', 20),
        ],
      },
      {
        name: 'Funktionen',
        columns: [
          id(), id('Person'), read('Nachname', 16), read('Vorname', 14), edit('Funktion', 14, pick('Funktion')), edit('Referat', 20, pick('Referat')),
          edit('Trainingseinheiten pro Woche', 18, NUMBER), edit('seit', 12, DATE), edit('bis', 12, DATE),
        ],
      },
      {
        name: 'Qualifikationen',
        columns: [
          id(), id('Person'), read('Nachname', 16), read('Vorname', 14), edit('Art', 14, pick('Art')), edit('Kürzel', 12, pick('Kürzel')),
          read('Bezeichnung', 46), edit('Lizenznummer', 16), edit('erworben bzw. verlängert am', 16, DATE), edit('gültig bis', 12, DATE),
          edit('DOSB-Lizenz gültig bis', 14, DATE), edit('letzte Fortbildung', 14, DATE), edit('Angabe', 20), edit('beendet am', 12, DATE),
        ],
      },
    ],
  },
  gruppen: {
    title: 'Gruppen',
    imported: true,
    notes: [
      'Blätter: Gruppen · Trainingszeiten · Trainer und Helfer (alle Funktionen in einer Gruppe)',
      'In allen Dateien steht für eine Gruppe die Gruppennummer. Gruppen ohne Nummer stehen mit ihrem Namen.',
      'Trainingszeit ändern: Trage bei der alten Zeile „gültig bis“ ein und füge unten eine neue Zeile an.',
    ],
    sheets: [
      {
        name: 'Gruppen',
        columns: [
          id(), edit('Gruppennummer', 16), edit('Name', 28), edit('Referat', 20, pick('Referat')), edit('NoLimit-Nummer', 16),
          edit('aufgelöst am', 13, DATE), read('Teilnehmer:innen', 16, NUMBER),
        ],
      },
      {
        name: 'Trainingszeiten',
        columns: [
          id(), edit('Gruppe', 18), read('Name der Gruppe', 28), edit('Wochentag', 14, pick('Wochentag')), edit('Beginn', 10, TIME),
          edit('Ende', 10, TIME), edit('gültig von', 12, DATE), edit('gültig bis', 12, DATE),
        ],
      },
      {
        name: 'Trainer und Helfer',
        columns: [
          id(), edit('Gruppe', 18), read('Name der Gruppe', 28), id('Person'), read('Nachname', 16), read('Vorname', 14),
          edit('Funktion', 15, pick('Funktion in Gruppe')), edit('Trainingseinheiten pro Woche', 18, NUMBER), edit('seit', 12, DATE), edit('bis', 12, DATE),
        ],
      },
    ],
  },
  teilnehmer: {
    title: 'Teilnehmer:innen',
    imported: true,
    notes: [
      'Blätter: Teilnehmer (eine Zeile je Person) · Teilnahmen (je Gruppe eine Zeile) · Kontakte (Erziehungsberechtigte und Notfallkontakte) · Verträge',
      'Enthalten ist, wer in einer Gruppe ist, erst beginnt oder im laufenden oder vorigen Halbjahr aufgehört hat.',
      'Geschwister: Dieselbe Kontaktperson steht je Kind in einer Zeile. Ändere ihre Angaben in allen Zeilen gleich.',
      'Diese Datei enthält Bankverbindungen und Angaben zur Gesundheit. Verschicke sie nicht per E-Mail und lösche Kopien nach dem Zurückspielen.',
    ],
    sheets: [
      {
        name: 'Teilnehmer',
        columns: [
          id(), edit('Nachname', 16), edit('Vorname', 14), edit('Rufname', 12), edit('Geburtsdatum', 13, DATE), edit('Mitgliedsnummer', 17),
          edit('E-Mail', 28), edit('Telefon mobil', 16), edit('Telefon Festnetz', 16), edit('Straße und Hausnummer', 24), edit('PLZ', 8),
          edit('Ort', 14), edit('Fotoerlaubnis', 14, pick('ja/nein')), edit('Fotoerlaubnis seit', 13, DATE),
          edit('Einwilligung gesundheitliche Angaben', 16, pick('ja/nein')), edit('Einwilligung seit', 13, DATE), edit('Gesundheitliche Einschränkungen', 34),
        ],
      },
      {
        name: 'Teilnahmen',
        columns: [
          id(), id('Teilnehmer:in', 14), read('Nachname', 16), read('Vorname', 14), edit('Gruppe', 18), read('Name der Gruppe', 28),
          edit('Eintritt', 12, DATE), edit('Austritt', 12, DATE),
        ],
      },
      {
        name: 'Kontakte',
        columns: [
          id(), id('Teilnehmer:in', 14), read('Nachname Teilnehmer:in', 16), read('Vorname Teilnehmer:in', 16), edit('Art', 20, pick('Kontakt')),
          edit('Reihenfolge', 12, NUMBER), id('Kontaktperson', 14), edit('Nachname', 16), edit('Vorname', 14), edit('Telefon mobil', 16),
          edit('Telefon Festnetz', 16), edit('E-Mail', 28), edit('Straße und Hausnummer', 24), edit('PLZ', 8), edit('Ort', 14),
        ],
      },
      {
        name: 'Verträge',
        columns: [
          id(), id('Teilnahme', 12), read('Nachname Teilnehmer:in', 16), read('Vorname Teilnehmer:in', 16), read('Gruppe', 18),
          id('Vertragsinhaber:in', 18), read('Name Vertragsinhaber:in', 20), edit('Kontoinhaber:in', 20), edit('IBAN', 27), edit('Mandatsreferenz', 18),
          edit('Mandat unterschrieben am', 16, DATE), edit('Verwendungszweck', 30), edit('Monatsbeitrag in Euro', 14, MONEY),
          edit('Vertragsbeginn', 15, DATE), edit('gekündigt am', 13, DATE), edit('Vertragsende', 13, DATE),
        ],
      },
    ],
  },
  anwesenheiten: {
    title: 'Anwesenheiten',
    imported: true,
    notes: [
      'Blätter: Einsätze · Anwesenheiten (je Einsatz und Person eine Zeile) · Leere Liste (zum Ausdrucken und Ausfüllen, wird nicht zurückgespielt)',
      'Neues Training: Füge im Blatt „Einsätze“ eine Zeile mit NEU-1 an und im Blatt „Anwesenheiten“ je anwesender Person eine Zeile mit NEU-1 in der Spalte „Einsatz“.',
      'Einsätze mit „gesperrt: ja“ sind schon abgerechnet und lassen sich nicht mehr ändern.',
      'Weitere Gruppen eines Einsatzes trennst du mit Strichpunkt.',
    ],
    sheets: [
      {
        name: 'Einsätze',
        columns: [
          id(), edit('Einsatzart', 20, pick('Einsatzart')), edit('Referat', 20, pick('Referat')), edit('Gruppe', 18), read('Name der Gruppe', 28),
          edit('Weitere Gruppen', 16), edit('Datum', 12, DATE), edit('Ende (mehrtägig)', 13, DATE), edit('Beginn', 10, TIME), edit('Ende', 10, TIME),
          edit('Dauer (eintägig)', 21, pick('Dauer')), edit('Ort', 22, pick('Ort')), edit('Titel', 28), id('Organisator:in', 15),
          read('Name Organisator:in', 18), edit('Vergütung', 30, pick('Vergütung')), edit('Bemerkung', 32), read('abgesagt', 11), read('gesperrt', 11),
        ],
      },
      {
        name: 'Anwesenheiten',
        columns: [
          id(), id('Einsatz'), read('Datum', 12, DATE), read('Einsatzart', 18), read('Gruppe', 18), id('Person'), read('Nachname', 16),
          read('Vorname', 14), edit('Rolle', 16, pick('Rolle')), edit('Stand', 17, pick('Stand')), edit('Vertretung', 12, pick('ja/nein')),
        ],
      },
      {
        name: 'Leere Liste',
        columns: [
          read('Gruppe', 18), read('Name der Gruppe', 28), read('Rolle', 15), read('Nachname', 16), read('Vorname', 14),
          ...Array.from({ length: 10 }, () => edit('Datum: ______', 9)),
        ],
      },
    ],
  },
  materialausleihe: {
    title: 'Materialausleihe',
    imported: false,
    notes: [
      'Blätter: Ausleihen (ausgegebene und reservierte, je Stück eine Zeile) · Bestand (alle Stücke, die nicht ausgesondert sind)',
      'Gebühr und Kaution gelten für die ganze Ausleihe. Sie stehen nur beim ersten Stück.',
    ],
    sheets: [
      {
        name: 'Ausleihen',
        columns: [
          read('Ausgabe', 12, DATE), read('Rückgabe geplant', 12, DATE), read('Stand', 14), read('Ausleihende:r', 24), read('Art', 26),
          read('E-Mail', 28), read('Telefon', 16), read('Kategorie', 18), read('Material', 26), read('Nummer', 10), read('Größe', 9),
          read('Gebühr in Euro', 11, MONEY), read('Kaution in Euro', 11, MONEY), read('Notiz', 28), edit('zurück am (Notbetrieb)', 14, DATE),
          edit('Zustand (Notbetrieb)', 16),
        ],
      },
      {
        name: 'Bestand',
        columns: [
          read('Kategorie', 18), read('Material', 26), read('Nummer', 10), read('Größe', 9), read('Zustand', 12), read('Anschaffungsdatum', 19, DATE),
          read('letzte Prüfung', 13, DATE), read('nächste Prüfung', 13, DATE), read('derzeit ausgeliehen bis', 14, DATE),
        ],
      },
    ],
  },
} satisfies Record<string, Definition>

export type ListName = keyof typeof LISTS
export const LIST_NAMES = Object.keys(LISTS) as ListName[]
export const isListName = (value: unknown): value is ListName => typeof value === 'string' && Object.hasOwn(LISTS, value)

/** Für den Rückimport (scripts/sc-listen): bearbeitbare Dateien mit ihren Blättern und Spalten, feste Auswahllisten. */
export const IMPORTED_LISTS = LIST_NAMES.filter((name) => LISTS[name].imported)
export const listSheets = (list: ListName): { name: string; columns: Column[] }[] => LISTS[list].sheets
export const fixedChoices = (choice: string): string[] | undefined => CHOICES[choice]

const RULES = [
  'So arbeitest du mit dieser Datei',
  '1. Lege eine Kopie an und arbeite nur in der Kopie. Lass die unveränderte Datei daneben liegen: Das Zurückspielen braucht beide.',
  '2. Spalten mit grünem Kopf darfst du ändern. Graue Spalten sind nur zum Lesen; Änderungen dort werden nicht übernommen.',
  '3. Lösche keine Zeilen. Wer aufhört, bekommt ein Datum in „bis“ oder „Austritt“.',
  '4. Neue Zeilen fügst du unten an. Die Kennung der Zeile bleibt leer.',
  '5. Ausnahme: Verweist eine andere Zeile auf den neuen Eintrag, zum Beispiel eine Teilnahme auf ein neues Kind, trägst du in beiden Zeilen dieselbe vorläufige Kennung ein: NEU-1, NEU-2 und so weiter.',
  '6. Schreibe ein Datum immer als TT.MM.JJJJ. In Spalten mit Auswahlliste gelten nur Werte aus der Liste.',
]
const READ_ONLY = [
  'Diese Datei wird nicht zurückgespielt.',
  'Du kannst in einer Kopie weiterarbeiten und Rückgaben eintragen. Nach dem Ausfall trägst du sie von Hand im Vereins OS nach.',
]

const germanDate = (iso: string) => iso.split('-').reverse().join('.')

/** Baut eine Datei. Fehlt ein Blatt oder passt die Zahl der Werte nicht zu den Spalten, wirft die Funktion (kein halbes Ergebnis). */
export async function buildList(list: ListName, parts: ListPart[], now: Date): Promise<{ bytes: Uint8Array; sheets: ListSheet[] }> {
  const definition: Definition = LISTS[list]
  const content = new Map(parts.map((p) => [p.sheet, p.content]))
  const sheets = definition.sheets.map(({ name, columns }) => {
    const rows = content.get(name) as Cell[][] | undefined
    // „Leere Liste“ und die Notbetrieb-Spalten haben mehr Spalten als Werte; umgekehrt darf nichts wegfallen
    if (!rows) throw new Error('SC_LIST_SHEET_MISSING')
    if (rows.some((row) => row.length > columns.length)) throw new Error('SC_LIST_COLUMNS')
    return { name, columns, rows }
  })

  const used = new Set(sheets.flatMap((s) => s.columns.flatMap((c) => c.choice ?? [])))
  const choices = Object.fromEntries([...used].map((name) => [name, CHOICES[name] ?? (content.get(`@${name}`) as string[] | undefined) ?? []]))

  const asOf = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(now)
  const from = content.get('@ab')?.[0]
  const notes = [
    definition.title,
    '',
    `Stand der Daten: ${asOf} Uhr`,
    ...(typeof from === 'string' ? [`Zeitraum: Einsätze ab ${germanDate(from)} (laufendes und voriges Halbjahr)`] : []),
    '',
    ...(definition.imported ? RULES : READ_ONLY),
    '',
    ...definition.notes,
  ]
  return { bytes: await writeXlsx({ notes, sheets, choices }), sheets: sheets.map((s) => ({ name: s.name, rows: s.rows.length })) }
}
