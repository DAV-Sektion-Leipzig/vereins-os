# Entwurf: Anwesenheitserfassung Iteration 1 und Teilnehmer:innen

Version: 0.4.1 · Status: **Entwurf zur Abstimmung** · Stand: 26.12.2026 · Product Owner: Toni Werner
Änderungen v0.4.1: Q4b entschieden (Gruppe „Kader“ wird angelegt), C-8 entschieden (Platzhalter „(ehemalig)“ als Nachname) (Product Owner, 26.12.2026).
Änderungen v0.4: Antworten zu Q4a–Q4f (Product Owner, 26.12.2026): Werte von Art und Dauer, Wettkampfbetreuung nur mit Kader (Gruppe fehlt noch, Q4b offen), Kinder nur mit Vornamen (Zuordnung über den Vornamen; C-2 angepasst, Nachname offen als C-8), Trainer:innen mit Vor- und Nachname, Rolle aus der Funktion, Bemerkungen nur Text, Organisator wie vorgeschlagen.
Änderungen v0.3.3: Q3 beantwortet: Spaltenköpfe der Forms-Excel (Product Owner, 26.12.2026); C3 danach neu, offene Formatfragen Q4a–Q4f.
Änderungen v0.3.2: C-1 und C-3 entschieden wie vorgeschlagen; C-4: Stichtag „außerhalb abgerechnet“ ist der 30.11.2026, weil die Abrechnungsperiode der Trainings am 30.11. endet und im Dezember abgerechnet wird; dazu Widerspruch zu spec.md FI R2 als C-7 (Product Owner, 26.12.2026).
Änderungen v0.3.1: C-5 und C-6 entschieden wie vorgeschlagen (Product Owner, 26.12.2026).
Änderungen v0.3: C-2 entschieden: Kinder aus der Forms-Excel, die es im Vereins OS nicht gibt, werden nur mit Vor- und Nachname als Person angelegt, ohne Geburtsdatum, Erziehungsberechtigte, Vertrag und Kontaktdaten (Datensparsamkeit); Zweck richtige Anwesenheitsquote und Auswertung von Kindern, die oft da waren und aufgehört haben. Neue offene Punkte C-5 (Löschfrist) und C-6 (Gruppenbezug); Idee Abbruch-Indikator für Teil D (Product Owner, 26.12.2026).
Änderungen v0.2.1: B-3 beantwortet: Die Einwilligung zu Gesundheitsangaben steht im Anmeldebogen; die Alpingruppe wird nicht importiert (Product Owner, 25.12.2026).
Änderungen v0.2: Antworten des Product Owners (25.12.2026): Gruppen und Aktive sind in PROD angelegt, Teilnehmer:innen noch nicht (Q2); alle Gruppenleitungen und Trainer:innen haben eine Adresse @dav-leipzig.de (Q1). Schwerpunkt dieses Streams ist jetzt der Import der Teilnehmer:innen (Teil B), damit es Daten für das Dashboard gibt; US-GR-16 und spec.md GR Abschnitt 7 sind dafür angepasst (02-stories.md GR v0.10, spec.md GR v0.7). B-1 entfällt, B2 übernommen.
Auftrag: Product Owner 25.12.2026 (Stream 2). Zuerst nur die Anforderungen beschreiben, noch nichts umsetzen.
Grundlage: spec.md EZ v0.7, 00-steckbrief.md EZ v0.9, 02-stories.md EZ v0.7, rollen.md v1.5, spec.md AD v0.12 (Abschnitt 11: Reichweite „Gruppe“ vorgemerkt), spec.md GR v0.3.1 (Abschnitt 7 Importskript), 02-stories.md GR v0.9 (US-GR-16), tasks.md GR (T046–T049), spec.md FI v0.1.2 (R17 Sperre), spec.md DS v0.2 und sichten.md v0.8 (Abschnitte 4.1, 5.5), glossar.md.
Abgrenzung: Stream 1 (Materialausleihe MA, Schnittstellen-Connector SC) läuft parallel; dieser Entwurf ändert nichts an MA und SC.

Dieser Entwurf ändert noch keine Spec. Nach der Abstimmung werden die Entscheidungen in die fachlichen Dateien übernommen (Abschnitt 8) und die offenen Punkte in `docs/offene-punkte.md` eingetragen. Bis dahin stehen sie hier, damit sich die beiden Streams in `offene-punkte.md` nicht ins Gehege kommen.

Kennzeichen: **[VORSCHLAG]** = Vorschlag von Claude Code, bitte bestätigen oder ändern · **[OFFEN]** = Entscheidung des Product Owners nötig · **[ANNAHME]** wie in den Specs.

---

## 0. Ziel und Zeitplan

**Ziel:** Das Microsoft-Forms-Formular „Anwesenheitserfassung – Jugend“ wird abgelöst. Gruppenleitungen und Trainer:innen erfassen ab 2027 Trainings und Fahrten ihrer Gruppe selbst im Vereins OS. Die Anwesenheiten 2026 kommen per Import dazu, damit Auswertungen und Vorjahresvergleich im Dashboard von Anfang an Daten haben.

**Schnitt zum 01.01.2027:** Einsätze bis 31.12.2026 kommen aus der Forms-Excel, Einsätze ab 01.01.2027 entstehen im Vereins OS. Als „außerhalb abgerechnet“ gelten nur die bis 30.11.2026 (C-4).

| Termin | Was | Voraussetzung |
|---|---|---|
| bis 04.01.2027 | Pilot vorbereiten: Reichweite „Gruppe“ und Rechtevorlage in PROD, Pilotgruppen mit Teilnehmer:innen und Gruppenleitung/Trainer:innen in PROD, Zugänge eingeladen | Teile A und B (nur Pilotgruppen), Freigabe und „Produktiv ausrollen“ durch den Product Owner |
| ab Mo 04.01.2027 | Pilot mit 1–2 Gruppen | – |
| danach | übrige Gruppen per Import nachziehen (Teil B), Zugänge einladen | Pilot ohne grobe Fehler |
| nach dem Pilot | Import der Anwesenheiten 2026 (Teil C), Auswertung im Dashboard (Teil D) | Gruppen und Teilnehmer:innen aller Gruppen in PROD |

**Hinweis zum Zeitplan:** Bis zum 04.01.2027 sind es mit den Feiertagen etwa fünf Werktage. Für den Pilot reichen Teil A und die Pilotgruppen. Fällt der Import der Pilotgruppen zu knapp aus, kann die Geschäftsstelle die 1–2 Pilotgruppen auch in der Oberfläche des Moduls Gruppen anlegen [VORSCHLAG als Rückfallebene].

**[OFFEN] Z1 – Übergang der übrigen Gruppen:** Wie erfassen die Gruppen, die erst nach dem Pilot dazukommen, ihre Trainings ab dem 01.01.2027?
- (a) Sie nutzen bis zu ihrem Start Forms weiter; diese Einträge aus 2027 werden mit demselben Importskript (Teil C) übernommen und normal in Finanzen abgerechnet. **[VORSCHLAG]**
- (b) Forms wird zum 01.01.2027 für alle abgeschaltet; die Referent:innen bzw. die Geschäftsstelle erfassen für diese Gruppen im Vereins OS, bis die Gruppe ihre Zugänge hat.
Der Entwurf ist so geschrieben, dass beides geht: Das Importskript nimmt einen Zeitraum, und „außerhalb abgerechnet“ hängt nicht am Import, sondern am Abrechnungshalbjahr (C5).

---

## Teil A – Zugang für Gruppenleitungen und Trainer:innen (Reichweite „Gruppe“)

### A1 Was sich ändert

Bisher (MVP) erfassen nur Geschäftsstelle (Reichweite „alle“) und Referent:innen (Reichweite „Referat“). Neu kommt die Reichweite **„Gruppe“** für das Modul Anwesenheitserfassung (vorgemerkt in rollen.md, Abschnitt Gruppenleitung; spec.md AD Abschnitt 11; uebergabe-rechte-administration.md A6, A7).

### A2 Welche Gruppen gehören zur Reichweite? [OFFEN] R-1

| Variante | Beschreibung | Vorteil | Nachteil |
|---|---|---|---|
| (a) **aus dem Modul Gruppen** **[VORSCHLAG]** | Eine Person darf für die Gruppen erfassen, in denen sie **am Datum des Einsatzes** eine gültige Funktion Gruppenleitung oder Trainer:in hat (Quelle wie `gr_my_groups`). | keine doppelte Pflege; endet automatisch, wenn die Funktion endet; Vertretungsgruppen über eine befristete Funktion | Funktionen müssen im Modul Gruppen gepflegt sein (der Gruppen-Import übernimmt sie nicht, siehe B3) |
| (b) bei der Zuweisung | Der Admin legt bei der Zuweisung der Rechtevorlage die Gruppen fest (wie die Referate bei „Referat“; bisherige [ANNAHME] in rollen.md). | unabhängig von der Pflege in Gruppen | doppelte Pflege; Zugriff bleibt, wenn jemand die Gruppe verlässt, bis der Admin ihn entzieht |

**[OFFEN] R-2:** Zählen auch **Helfer:innen** zur Reichweite (dürfen sie erfassen)? Vorschlag: nein, nur Gruppenleitung und Trainer:in; Helfer:innen werden wie heute mit angekreuzt.

### A3 Rechtevorlage

**[VORSCHLAG]** Neue Rechtevorlage **„Gruppenleitung / Trainer:in“** (eine Vorlage für beide, wie [ANNAHME] in rollen.md): EZ bearbeiten mit Reichweite „Gruppe“; sonst kein Recht. Kein Recht auf das Modul Gruppen.

Was die Vorlage darf (Reichweite = eigene Gruppen nach A2):

| Aktion | Erlaubt | Bemerkung |
|---|---|---|
| Einsätze lesen | Einsätze mit einer eigenen Gruppe | auch weitere Gruppen einer Wettkampfbetreuung (R30) |
| Anlegen | Training, Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Wettkampfbetreuung, Trainingslager für eine eigene Gruppe | **nicht** Arbeitseinsatz, Kurs, Tour (ohne Gruppe) |
| Ändern | Einsätze der eigenen Gruppen, solange nicht abgerechnet (R34, `EZ_SETTLED`) und nicht importiert (C5) | |
| Absagen / Absage zurücknehmen | Einsätze der eigenen Gruppen | wie R22 |
| Löschen | nein | bleibt bei der Geschäftsstelle |
| Personen anlegen (Arbeitseinsatz) | nein | |
| Vertretung eintragen („Person hinzufügen“) | ja, Suche über alle Aktiven (nur Name), wie bisher | `ea_search_active_persons` muss die Reichweite „Gruppe“ zulassen |
| Probetraining eintragen | ja | |
| Kontrolle Kletterhalle | nein | |

**[OFFEN] R-3 – Zeitraum:** Sieht eine Trainer:in auch Einsätze ihrer Gruppe aus der Zeit **vor** ihrer Funktion (z. B. die importierten Einsätze 2026)? Vorschlag: Lesen und Ändern nur für Einsätze, deren Datum in einen Zeitraum mit gültiger Funktion fällt (folgt bei Variante (a) automatisch aus dem Stichtag).

**[OFFEN] R-4 – Wettkampfbetreuung mit mehreren Gruppen:** Darf eine Trainer:in weitere Gruppen hinzufügen, die nicht ihre eigenen sind (R30 erlaubt bisher alle Gruppen desselben Referats)? Vorschlag: ja, wie bisher; die Trainer:innen der anderen Gruppe sehen den Einsatz dann ebenfalls.

### A4 Anmeldung und Zugänge

- Login wie bisher (Supabase Auth, Einladung per E-Mail, Passwort). Regel R1 der Administration: nur Adressen `@dav-leipzig.de` (in TEST zusätzlich die Testdomains).
- **Q1 – entschieden (Product Owner 25.12.2026):** Alle Gruppenleitungen und Trainer:innen haben eine Adresse `@dav-leipzig.de`; R1 bleibt unverändert. Die folgenden Varianten sind damit erledigt:
  - (a) Die Sektion legt die fehlenden Adressen an (Kosten und Aufwand je Postfach klären).
  - (b) R1 wird für die neue Vorlage gelockert (private Adressen erlaubt). Das ist eine Änderung der Administration und der Sicherheitsregel; Vorschlag nur mit ausdrücklicher Entscheidung.
  - (c) Wer keine Adresse hat, bekommt vorerst keinen Zugang; die Gruppenleitung erfasst für die Gruppe.
  Für den Pilot reicht es, Pilotgruppen zu wählen, deren Gruppenleitung bereits eine Adresse hat.
- Einladen macht der Admin wie bisher je Person. Bei 13+ Gruppen mit je 1–3 Personen sind das etwa 20–40 Einladungen. **[VORSCHLAG]** Kein Sammel-Einladen in dieser Iteration; bei Bedarf später.
- Startseite: Wer nur diese Vorlage hat, landet nach der Anmeldung direkt in der Anwesenheitserfassung **[VORSCHLAG]** (heute nur eine Kachel).
- Mobil zuerst: Erfassung eines Trainings mit 12 Personen auf dem Telefon in unter 1 Minute (wie spec.md EZ Abschnitt 8).

### A5 Datenschutz

- Gruppenleitungen und Trainer:innen sehen nur Vor- bzw. Rufname und Nachname der Teilnehmer:innen und Aktiven ihrer Gruppen (wie heute im Forms-Formular). Keine Geburtsdaten, Kontaktdaten, Verträge, Gesundheitsangaben (R20 Gruppen bleibt).
- `ez_person_visible` wird um den Pfad „Gruppe“ erweitert (Personen in Einsätzen der eigenen Gruppen).

### A6 Folgen für andere Dokumente

- rollen.md: Vorlage „Gruppenleitung / Trainer:in“ aus „vorgemerkt“ in die Rechte-Matrix; Reichweite „Gruppe“ im MVP-Absatz.
- spec.md AD: Reichweite `group` im Enum `ad_scope`, Check `ad_template_rights_scope_allowed` um `scope = 'group' and module_code = 'EZ'` erweitern, Funktion für „meine Gruppen“, Rechtevorlage im Startbestand, Oberfläche „Rechtevorlagen“ (Reichweite „Gruppe“ wählbar), Testzugang je neuer Vorlage im Seed.
- spec.md EZ: Abschnitt 1 (Iteration 1 in den Scope), Abschnitt 3 (Zeile Gruppenleitung/Trainer:in füllen), `ez_can_read`/`ez_can_write` um die Reichweite „Gruppe“, R18 (Vorschlag der eigenen Gruppe) gilt dann auch als Recht.
- glossar.md: Reichweite – „Gruppe“ nicht mehr nur „Iteration 1“.

**Pull Request:** Die Rechteänderung kommt als **eigener kleiner Pull Request** (Regel des Product Owners), getrennt von der Oberfläche der Anwesenheitserfassung.

---

## Teil B – Import der Gruppen und Teilnehmer:innen (US-GR-16, T046–T049)

### B1 Stand

Fachlich beschrieben in spec.md GR Abschnitt 7 und US-GR-16. Die Entscheidung O1 (Schlüssel verdeckt im Terminal eingeben, keine `.env`-Datei) ist in spec.md GR Abschnitt 7 schon eingearbeitet; T046–T049 sind in tasks.md GR aber noch als „gesperrt bis O1“ markiert. Claude Code hebt die Sperre in tasks.md (Umsetzungsdatei) mit der Umsetzung auf.

**B-1 – entfällt (v0.2):** Die Gruppen mit Trainingszeiten sind über die Migration `20261226000200_gr_groups_bestand.sql` schon angelegt. Der Import übernimmt nur noch die Teilnehmer:innen (US-GR-16 v0.10).

### B2 Ergänzung: Import in Etappen (übernommen in US-GR-16 AK9, spec.md GR v0.7)

Der Zeitplan sieht vor, erst die Pilotgruppen und danach die übrigen Gruppen zu importieren. Die Spec sieht bisher einen einmaligen Lauf vor. Ergänzung:
- Option `--blatt "<Name>"` (mehrfach möglich): nur diese Tabellenblätter importieren.
- Gibt es eine nicht aufgelöste Gruppe mit gleichem Namen schon, ist das ein **Fehler** im Probelauf (kein zweites Anlegen).
- Dublettenprüfung der Kinder und Erziehungsberechtigten wie bisher auch gegen die Personen aus dem früheren Lauf: gleiche Person (Name und Geburtsdatum) → zweite Teilnahme statt zweiter Person.

### B3 Gruppenleitung und Trainer:innen nach dem Import

US-GR-16 übernimmt **keine** Funktionen Gruppenleitung, Trainer:in und Helfer:in („Nacharbeit über US-GR-13“). Für die Reichweite „Gruppe“ nach Variante A2 (a) müssen sie aber gesetzt sein, sonst sieht die Trainer:in ihre Gruppe nicht.
- **[OFFEN] B-2:** (a) Die Geschäftsstelle trägt sie nach dem Import in der Oberfläche Gruppen ein (bisher so vorgesehen; bei 13+ Gruppen überschaubar) **[VORSCHLAG]**, oder (b) der Import übernimmt sie aus den Spalten „Gruppe“ und „Gruppenleitung“ der Aktivenliste (EA-Prüfbericht, Hinweis aus EA in offene-punkte.md GR).
- Für die Pilotgruppen in jedem Fall vor dem 04.01.2027.

### B4 Stand in Produktiv

**Q2 – beantwortet (Product Owner 25.12.2026):** Gruppen und Aktive sind in Produktiv angelegt, die Teilnehmer:innen noch nicht. Der Import läuft also gegen PROD, in die vorhandenen Gruppen. Ursprünglich hing davon ab:
- ob der Import gegen PROD überhaupt laufen muss oder nur für einzelne Gruppen,
- ob die Dublettenprüfung gegen von Hand angelegte Gruppen greifen muss (B2),
- ob der Pilot sofort starten kann.

### B5 Ablauf (unverändert aus der Spec)

Probelauf und Lauf gegen TEST nur mit der fiktiven `scripts/gr-import/beispiel.xlsx`. Gegen PROD führt den Lauf **nur der Product Owner** aus (Admin mit technischem Vollzugriff). Die echte Bestands-Excel liegt nie im Repository und wird nie im Chat geteilt; Prüf- und Abschlussbericht bleiben lokal neben der Datei.

---

## Teil C – Import der Anwesenheiten 2026 aus der Forms-Excel

### C1 Entscheidung, die aufgehoben wird

Bisher: „Keine Übernahme der Altdaten aus der Forms-Excel“ (00-steckbrief.md EZ, 01-erhebung.md EZ Abschnitt Schnittstellen, spec.md EZ Abschnitte 1 und 7). **Neu (Product Owner 25.12.2026):** Die Anwesenheiten 2026 werden per Skript übernommen. Zweck: Nachweis, Auswertung und Vorjahresvergleich im Dashboard. **Nicht** Zweck: Abrechnung – 2026 ist außerhalb des Vereins OS abgerechnet.

### C2 Ablauf

Wie das Importskript der Gruppen (spec.md GR Abschnitt 7), damit Bedienung und Schutz gleich sind:
- Skript `scripts/ez-import/` (TypeScript mit `tsx`, `exceljs`), Aufruf `npm run ez:import -- --file <pfad> --dry-run` bzw. `--run`.
- Projekt-URL und Secret Key werden beim Start abgefragt, der Schlüssel verdeckt eingegeben und nur im Arbeitsspeicher gehalten; keine `.env`-Datei.
- Liegt die Datei im Repository-Verzeichnis: Abbruch. `--run` verlangt die Eingabe der Projekt-Ref und macht vorher einen Probelauf.
- Schreiben über eine Datenbankfunktion `ez_import_events(p_rows jsonb, p_dry_run boolean)` mit Grant nur an `service_role` (wie `gr_import_groups`), alles oder nichts je Lauf.
- **Probelauf und Prüfbericht** vor jedem Lauf. Der Bericht liegt lokal neben der Datei (`<datei>.pruefbericht.md`), nie im Repository, nie im Chat.
- TEST nur mit einer fiktiven Beispieldatei `scripts/ez-import/beispiel.xlsx` (mit Erzeugungsskript, alle Fälle). **Gegen PROD führt den Lauf nur der Product Owner aus.** Claude Code führt keinen Lauf aus, auch nicht gegen TEST mit echten Daten.

### C3 Spalten der Forms-Excel (Q3 beantwortet, Product Owner 26.12.2026)

Kopfzeile der Forms-Excel (eine Zeile, Daten darunter): `ID`, `E-Mail`, `Art`, `Gruppe`, `Datum`, `Ort`, `Dauer`, `Beginn`, `Startdatum`, `Enddatum`, `Bezeichnung`, `Organisator`, `TN_Kinder`, `TN_Trainer:innen`, `Bemerkungen`. Anders als erwartet gibt es **je eine Spalte** für Kinder und Trainer:innen (nicht je Gruppe) und keine Trennung Trainer:in/Helfer:in. Das Skript findet die Spalten über die Kopfzeile (wie der Gruppen-Import); fehlt ein Kopf, bricht es ab.

| Forms | Ziel im Vereins OS |
|---|---|
| ID | Zeilen-ID je Einsatz (Prüfbericht, Schutz vor doppeltem Import, C6) |
| E-Mail | nicht übernommen (C-1) |
| Art | Einsatzart: Training, Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Wettkampfbetreuung, Trainingslager (Q4a); unbekannter Wert = Fehler |
| Gruppe | genau eine Gruppe, über die Zuordnungstabelle (C4). Wettkampfbetreuung immer mit „Kader“ (Q4b); die Gruppe wird vor dem Lauf angelegt (Q4b entschieden) |
| Datum | `start_date` bei Training und eintägigen Einsätzen |
| Startdatum, Enddatum | `start_date`, `end_date` bei mehrtägigen Einsätzen |
| Beginn | Uhrzeit des Beginns (optional) |
| Dauer | Werte (Q4c): „Mindestens 8 Stunden“ / „Weniger als 8 Stunden“ → Dauer bei eintägigen Einsätzen außer Training; Zahl in Stunden mit Komma („1,5“, „2“, „2,00“, „2,50“) bei Training. Ein Training hat im Vereins OS keine eigene Dauer (Trainingszeit der Gruppe, spec.md EZ). **[VORSCHLAG]** Weicht die Zahl von der Trainingszeit der Gruppe am Wochentag ab, kommt „Dauer laut Forms: <Zahl> Stunden“ in die Bemerkung; sonst nicht übernommen |
| Ort | Ort über die Zuordnungstabelle (C4) |
| Bezeichnung | Titel (höchstens 90 Zeichen; länger = gekürzt mit Warnung) |
| Organisator | organisierende Person, Zuordnung über den Namen zu allen Aktiven; nicht gefunden = Warnung, bleibt leer (entschieden 26.12.2026) |
| TN_Kinder | Liste in eckigen Klammern, Namen in Anführungszeichen, mit Komma getrennt (z. B. `["Anna","Ben"]`), **nur Vornamen** (Q4d). Anwesenheiten Rolle Teilnehmer:in, Stand „anwesend“; Zuordnung siehe C4 |
| TN_Trainer:innen | gleiche Liste, **Vor- und Nachname** (Q4d); Zuordnung über den Namen zu allen Aktiven (C4). Anwesenheiten, Stand „anwesend“; Rolle (Q4e entschieden): aus der Funktion in der Gruppe am Datum (Helfer:in → Helfer:in, sonst Trainer:in); ohne Funktion in der Gruppe = Trainer:in als Vertretung |
| Bemerkungen | Bemerkung, nur Text, nicht ausgewertet (Q4f) |

### C4 Zuordnung von Gruppen, Orten und Personen

- **Gruppen und Orte:** über eine lokale Zuordnungstabelle (CSV neben der Excel, nicht im Repository): Forms-Bezeichnung → Gruppe bzw. Ort im Vereins OS. Nicht zugeordnet = Fehler.
- **Teilnehmer:innen (v0.4):** In Forms steht nur der Vorname. Zuordnung über den Vornamen oder Rufnamen (ohne Groß-/Kleinschreibung) zu den Teilnehmer:innen der Gruppe; dazu zählen auch die, deren Teilnahme laut Import erst später beginnt (C4 letzter Punkt). Passen zwei Personen = Fehler; Auflösung über die Zuordnungstabelle (Gruppe + Vorname → Person-ID). Bekannte Grenze: Hatte ein ausgeschiedenes Kind denselben Vornamen wie ein aktuelles der Gruppe, landen seine Anwesenheiten beim aktuellen Kind, wenn die Zuordnungstabelle es nicht trennt.
- **Trainer:innen und Helfer:innen:** Zuordnung über den Namen zu allen Aktiven.
- Mehrdeutig (zwei passende Personen) = Fehler; Auflösung über die Zuordnungstabelle (Forms-Name → Person-ID).
- **C-2 – Kinder, die es im Vereins OS nicht gibt** (Teilnahme 2026 beendet, deshalb nicht im Gruppen-Import) – **entschieden (Product Owner 26.12.2026): als Person nur mit Namen.**
  - Das Skript legt je Gruppe und Forms-Vorname, der zu keiner Teilnehmer:in passt, **eine Person nur mit Namen** an (v0.4: in Forms steht nur der Vorname; Nachname siehe C-8), sonst nichts: kein Geburtsdatum, keine Erziehungsberechtigten, keine Kontaktdaten, kein Vertrag, keine IBAN, keine Gesundheitsangaben, keine Fotoerlaubnis (Datensparsamkeit). `created_in = 'script'`. Warnung im Bericht.
  - Gleicher Vorname in mehreren Einsätzen derselben Gruppe = dieselbe Person. Gleicher Vorname in mehreren Gruppen: je Gruppe eine Person, zusammen nur über die Zuordnungstabelle.
- **C-8 – Nachname der Ehemaligen – entschieden (Product Owner 26.12.2026):** Forms liefert nur den Vornamen. Nachname ist der Platzhalter „(ehemalig)“; Name im Vereins OS z. B. „Anna (ehemalig)“, je Gruppe eine Person. Keine Nachnamen aus anderen Quellen.
  - Die Person bekommt Anwesenheiten mit Rolle Teilnehmer:in, Stand „anwesend“. Damit zählt sie in der Anwesenheitsquote und erscheint im Gruppendetail in „x von n“ mit ihrem letzten Training.
  - Zweck: richtige Quote 2026 und Auswertung von Kindern, die oft beim Training waren und dann aufgehört haben (Nachfragen bei der Gruppe, später Abbruch-Indikator, siehe D1).
  - Nicht Zweck: Kontakt zu den Familien; dafür gibt es keine Daten.
  - Folge für die Prüfungen: Die Import-Einsätze sind von `EZ_PARTICIPANT_NOT_IN_GROUP` ausgenommen (wie C4: Warnung statt Fehler); Erfassen in der Oberfläche bleibt unverändert.
- **C-5 – Löschfrist dieser Personen – entschieden (Product Owner 26.12.2026):** Sie haben keine Eigenschaft mit „gültig bis“. Löschen 5 Jahre nach ihrer letzten Anwesenheit, zusammen mit den Einsätzen (Löschfrist 5 Jahre, C7); in rollen.md bzw. AD ergänzen.
- **C-6 – Gruppenbezug – entschieden (Product Owner 26.12.2026):** Eine Teilnahme (`gr_memberships`) gibt es im Modul Gruppen nur mit Vertrag (R16). Keine Teilnahme anlegen; der Bezug zur Gruppe ergibt sich aus den Anwesenheiten; das Dashboard zählt für 2026 als „n“ alle Kinder mit Anwesenheit in der Gruppe.
- Sichtbarkeit: Diese Personen sehen nur Admin, Geschäftsstelle und das Dashboard (Anzahlen, Namen im Gruppendetail); Gruppenleitungen sehen sie in den gesperrten Einsätzen 2026 ihrer Gruppe mit Namen (wie heute in Forms).
- **C-3 – Trainer:innen, die es nicht gibt – entschieden (26.12.2026):** Fehler, weil Trainer:innen für den Nachweis zählen; Nacharbeit über die Zuordnungstabelle oder Anlegen im Ehrenamtsmanagement vor dem Lauf.
- Personen erscheinen in der Anwesenheit eines importierten Einsatzes auch dann, wenn sie am Datum keine gültige Teilnahme bzw. Funktion hatten (z. B. Eintrittsdatum im Gruppen-Import = Vertragsbeginn liegt später) – Warnung, kein Fehler.

### C5 Keine zweite Abrechnung in Finanzen

Importierte Einsätze aus Zeiträumen, die außerhalb des Vereins OS abgerechnet sind, dürfen in Finanzen nicht noch einmal abgerechnet werden. **[VORSCHLAG]**:
- Neues Kennzeichen am Einsatz **„außerhalb abgerechnet“** (Spalte z. B. `ez_events.settled_outside boolean`, dazu `import_run_id`).
- Der Import setzt es für alle Einsätze in einem Abrechnungshalbjahr, das außerhalb abgerechnet wurde. Stichtag: alles bis **30.11.2026** (C-4). Einsätze aus 2027 (Übergang Z1 (a)) bekommen es **nicht**.
- `ez_settlement_basis` liefert Einsätze mit diesem Kennzeichen nicht (Ergänzung zu R33). Finanzen kann sie also nicht in eine Abrechnung übernehmen.
- Die Einsätze sind gesperrt wie abgerechnete (R34): Kopf und Anwesenheit nicht änderbar, nicht absagbar. Meldung: „Dieser Einsatz wurde aus Microsoft Forms übernommen und außerhalb des Vereins OS abgerechnet. Er lässt sich nicht ändern.“ Löschen nur die Geschäftsstelle.
- Im Detail und in der Liste ein Hinweis „aus Forms übernommen“.
- **C-4 – entschieden (Product Owner 26.12.2026):** Stichtag ist der **30.11.2026** (Parameter `--abgerechnet-bis`, Standard 30.11.2026). Die Abrechnungsperiode der Trainings ist halbjährlich, endet aber am 30.11., damit im Dezember abgerechnet werden kann. Einsätze aus der Forms-Excel vom 01.12. bis 31.12.2026 werden importiert, aber **nicht** als „außerhalb abgerechnet“ gekennzeichnet; sie gehören in die nächste Abrechnung im Vereins OS.
- **[OFFEN] C-7 – Widerspruch zur Abrechnungsperiode in Finanzen:** spec.md FI R2 legt die Halbjahre auf 01.01.–30.06. und 01.07.–31.12. fest (`fi_calculate_half` liest `start_date` danach); glossar.md „Abrechnungshalbjahr“ nennt nur die Abgabefristen 31.07. und 15.12. Nach Aussage des Product Owners endet die Periode der Trainings am 30.11. Zu klären mit Finanzen: Wo beginnt und endet das 1. Halbjahr (z. B. 01.12.–31.05.)? Gilt das auch für Fahrten und Leistungssport? Wohin gehören die Dezember-Trainings 2026? Bis zur Klärung ordnet FI Dezember-Einsätze dem 2. Halbjahr des Kalenderjahres zu. Änderung in spec.md FI, glossar.md und ggf. `fi_calculate_half` nur auf Auftrag.

### C6 Doppelte Einsätze

- Gibt es im Vereins OS schon einen Einsatz mit gleicher Gruppe, gleichem Datum und gleicher Einsatzart (z. B. im MVP von der Geschäftsstelle erfasst), wird die Forms-Zeile übersprungen und im Bericht genannt.
- Zwei Forms-Zeilen für dieselbe Gruppe, dasselbe Datum und dieselbe Einsatzart (doppelt abgeschickt): Warnung, zusammenführen **[VORSCHLAG]** (Personen vereinigen).
- Wiederholter Lauf mit derselben Datei schreibt nichts doppelt (Zeilen-ID aus Forms je Einsatz gespeichert).
- **[VORSCHLAG]** Rücknahme eines ganzen Laufs (`--rueckgaengig <Lauf>`) für den Fall eines falschen Imports, nur per Skript.

### C7 Prüfbericht

Nennt je Forms-Zeile (ID und Zeilennummer): Fehler (blockieren), Warnungen, Zuordnungen, die über die Zuordnungstabelle liefen; am Ende Anzahlen je Gruppe und Einsatzart. Er enthält Namen nur dort, wo eine Zuordnung fehlt oder mehrdeutig ist, keine weiteren Personendaten. Er bleibt lokal.

### C8 Datenschutz

- Die Forms-Excel enthält Namen von Kindern. Sie liegt nur lokal beim Product Owner, nie im Repository (`.gitignore`: `scripts/ez-import/*.xlsx` außer `beispiel.xlsx`, `*.pruefbericht.md`, `*.abschlussbericht.md`, Zuordnungstabellen), nie im Chat.
- Verarbeitungsverzeichnis „Anwesenheitserfassung“: Ergänzung „Übernahme der Anwesenheiten 2026 aus Microsoft Forms“.
- Löschfrist wie alle Einsätze: 5 Jahre.

---

## Teil D – Auswertung im Dashboard und Geschwindigkeit

### D1 Was dazukommt

Das Dashboard zeigt bisher nur die Budget-Sicht. Neu: der **Baustein „Gruppen“** nach sichten.md 4.1 für die Referate mit Gruppen (Kinder und Jugend, Leistungssport, Klettern), mit Daten aus Anwesenheitserfassung und Gruppen.

**[VORSCHLAG] Umfang dieser Iteration** (aus sichten.md, dort schon festgelegt):

| Nr | Inhalt | Quelle |
|---|---|---|
| 4.1 | Liste der Gruppen je Referat: Status, Gruppe, TN, Anwesenheit, Trainings (stattgefunden/abgesagt), PT, Betreuung; Zählleiste, Filter „Mit Hinweis“, Vorjahresvergleich | EZ, GR |
| 4.1 | Gruppendetail: Kopf mit Steuerungshinweisen, Verlauf über 4 Halbjahre, Teilnehmer:innen mit „x von n“, Liste der Trainings | EZ, GR |
| K9 | Fahrten im Halbjahr (Tagesausflüge, Mehrtagesfahrten, Ausbildungsfahrten, Trainingslager), Teilnehmende gesamt | EZ |
| L1, L2 | Wettkampfbetreuungen, Trainingslager (Leistungssport) | EZ |

**Entschieden (Product Owner 31.12.2026):** D-1 Betreuungsschlüssel und Betreuung gleich mit; D-2 Gruppenleitungen später. Teil D ist ausgearbeitet in ../ds-dashboard/spec.md Abschnitt 12.

**D-1 (ursprüngliche Frage):** Betreuungsschlüssel (braucht das Alter der Kinder intern aus Gruppen, Übergabe DS → GR v1.0 noch offen) und Spalte Betreuung (Lizenzen aus EA) gleich mit oder in einem zweiten Schritt? Vorschlag: zweiter Schritt; zuerst Anwesenheit, Trainings, Probetrainings.

**D-2 (ursprüngliche Frage):** Sicht für Gruppenleitungen (sichten.md 5.5, bisher „C“, nach dem MVP) jetzt mit aufnehmen? Vorschlag: nein, erst nach dem Pilot.

Rechte: wie DS-Spec – Recht „Dashboard lesen“ mit Reichweite „Referat“ (Q-DS12); Admin, Vorstand, Geschäftsstelle sehen alle Referate. Teil D gibt keine neuen Rechte an Gruppenleitungen.

Die importierten Einsätze 2026 zählen in allen Kennzahlen mit (Vorjahresvergleich, 4 Halbjahre). Ehemalige, die nur mit Namen angelegt sind (C-2), zählen in der Anwesenheitsquote und erscheinen in „x von n“.

**[IDEE] Abbruch-Indikator (später, nicht in dieser Iteration; Product Owner 26.12.2026):** Kinder, die oft beim Training waren und dann nicht mehr kommen, je Gruppe sichtbar machen (z. B. „hat seit 6 Wochen gefehlt, vorher 80 % da“), und je Gruppe eine Abbruchquote bei häufig anwesenden Kindern. Hinweis auf Nachsteuerung in der Gruppe. Grundlage sind die Anwesenheiten 2026 inklusive Ehemalige (C-2).

Datenquelle: je eine Lesefunktion in EZ und GR mit Recht auf DS, die nur Anzahlen, Summen und Quoten liefert (sichten.md 7); Namen nur im Gruppendetail (Teilnehmer:innen, Betreuung). Dafür sind Übergaben DS → EZ (neu) und DS → GR (v1.0, offen) nötig; sie entstehen mit der Spec.

### D2 Geschwindigkeit bei langen Listen

**Mengengerüst für die Tests [VORSCHLAG]:** dreifach über dem erwarteten Bestand, damit Wachstum und Import mehrerer Jahre abgedeckt sind:
- 30 Gruppen, davon 5 mit 40 Teilnehmer:innen, insgesamt 600 Teilnehmer:innen, 120 Aktive
- 3 Jahre mit je 3.600 Einsätzen und 45.000 Anwesenheiten (heute erwartet: 1.200 bzw. 15.000 je Jahr, spec.md EZ Abschnitt 8)

**Zielwerte [VORSCHLAG]** (gemessen im lokalen Stack, Telefon-Profil im Browser):

| Wo | Ziel |
|---|---|
| Liste Einsätze, eine Seite mit Filter | < 1 s; Filterwechsel < 1 s |
| Anwesenheitsliste mit 45 Personen laden und ankreuzen | < 1 s laden, Ankreuzen ohne spürbare Verzögerung |
| Speichern eines Trainings mit 45 Anwesenheiten | < 1 s |
| Dashboard Referatssicht mit 15 Gruppen inkl. Vorjahr | < 1,5 s |
| Gruppendetail mit Verlauf 4 Halbjahre | < 1 s |
| Import der Anwesenheiten eines Jahres (Probelauf) | < 2 min |

Umsetzungsregeln (fachlich: „lange Listen bleiben schnell“): Zählen und Rechnen in der Datenbank, nicht im Browser; Listen seitenweise; nur benötigte Spalten; passende Indizes. Wie, legt plan.md fest.

**Testdaten:** Ein Skript erzeugt die fiktiven Massendaten nur im lokalen Stack bzw. in der CI, **nicht** in TEST, damit die Testzugänge in TEST übersichtlich bleiben [VORSCHLAG]. Keine Echtdaten. **[OFFEN] D-3:** Sollen die Massendaten auch einmal in TEST liegen, damit du die Geschwindigkeit in der Vorschau selbst prüfen kannst?

---

## 7. Umsetzungsreihenfolge und Pull Requests

Nach Freigabe dieses Entwurfs:

| Nr | Pull Request | Inhalt | Migration | Für den Pilot |
|---|---|---|---|---|
| 0 | `docs/ez-iteration-1-entwurf` (dieser) | Entwurf | – | – |
| 1 | `docs/ez-iteration-1` | Entscheidungen in Specs und Stories übernehmen (Abschnitt 8) | – | ja |
| 2 | eigener kleiner PR (AD) | Reichweite „Gruppe“, Rechtevorlage, Tests | ja | ja |
| 3 | EZ | Reichweite „Gruppe“ in EZ-Rechten und Oberfläche, Startseite, Anleitung (Teil für Gruppenleitungen) | ja | ja |
| 4 | GR | Importskript US-GR-16 mit Etappen (B2) | ja | ja (Pilotgruppen) |
| 5 | EZ | Kennzeichen „außerhalb abgerechnet“, `ez_settlement_basis`, Sperre, Importfunktion und -skript | ja | nein |
| 6 | DS, EZ, GR | Lesefunktionen und Baustein Gruppen im Dashboard, Anleitung | ja | nein |
| 7 | EZ, DS | Massendaten-Skript, Messung, ggf. Indizes | ggf. | nein |

Regeln: Migrationsnummer erst kurz vor dem Merge vergeben, höher als die letzte auf `main` (heute `20270103000700`). Pull Requests mit Migrationen nacheinander mergen. Je PR die Modulversion in `versionen.json` erhöhen (Iteration 1 = Hauptversion 2 für EZ [OFFEN] Z2: ab PR 3 oder erst, wenn Iteration 1 vollständig ist?). PRs mit Oberfläche mergt der Product Owner nach Prüfung der Vorschau; die Vorschau läuft gegen TEST ohne die Migrationen des Branches und muss das aushalten.

## 8. Betroffene fachliche Dateien (Übernahme in PR 1)

- `docs/specs/ez-einsaetze/00-steckbrief.md`, `01-erhebung.md`, `02-stories.md` (neue Stories: Erfassen mit Reichweite „Gruppe“, Import Anwesenheiten, Kennzeichen „außerhalb abgerechnet“), `spec.md` (v0.8: Abschnitte 1, 2, 3, 5, 7, 8, 10, 11)
- `docs/specs/gr-gruppen/02-stories.md` (US-GR-16: B2, ggf. B3), `spec.md` Abschnitt 7
- `docs/specs/ad-administration/spec.md` (Nachtrag Reichweite „Gruppe“), `docs/rollen.md`
- `docs/specs/fi-finanzen/spec.md` (R33/R17: Einsätze mit „außerhalb abgerechnet“ nicht abrechenbar)
- `docs/specs/ds-dashboard/spec.md` (Iteration 1: Baustein Gruppen), neue Übergabe DS → EZ
- `docs/glossar.md` (Reichweite; ggf. Begriff „außerhalb abgerechnet“), `docs/offene-punkte.md`

## 9. Offene Punkte (Übersicht)

| Nr | Frage | Vorschlag | Für den Pilot nötig |
|---|---|---|---|
| Q1 | ~~Adressen `@dav-leipzig.de`?~~ | **entschieden:** alle haben eine | – |
| Q2 | ~~Teilnehmer:innen in Produktiv?~~ | **beantwortet:** Gruppen und Aktive ja, Teilnehmer:innen nein | – |
| Q3 | ~~Spaltenüberschriften der Forms-Excel~~ | **beantwortet** (26.12.2026) | – |
| Q4a | ~~Werte in „Art“~~ | **entschieden:** wie die Einsatzarten (26.12.2026) | – |
| Q4b | ~~Gruppe „Kader“ fehlt~~ | **entschieden:** „Kader“ wird als Gruppe im Referat Leistungssport angelegt, ohne Teilnahmen; Kinder über ihre eigene Gruppe (26.12.2026) | – |
| Q4c | ~~Werte in „Dauer“~~ | **beantwortet** (26.12.2026); Stunden bei Training nur in die Bemerkung, wenn abweichend | nein |
| Q4d | ~~Namensform~~ | **beantwortet:** Liste mit Komma; Kinder nur Vorname, Trainer:innen Vor- und Nachname | – |
| Q4e | ~~Rolle Trainer:in oder Helfer:in~~ | **entschieden:** aus der Funktion in der Gruppe | – |
| Q4f | ~~Bemerkungen~~ | **entschieden:** nur Text | – |
| C-8 | ~~Nachname der Ehemaligen~~ | **entschieden:** Platzhalter „(ehemalig)“ (26.12.2026) | – |
| Z1 | Wie erfassen die übrigen Gruppen ab 01.01.2027 bis zu ihrem Start? | Forms weiter, Import mit normaler Abrechnung | ja |
| Z2 | Ab wann Hauptversion 2 für EZ? | erst, wenn Iteration 1 vollständig ist | nein |
| R-1 | Reichweite „Gruppe“ aus dem Modul Gruppen oder bei der Zuweisung? | aus dem Modul Gruppen | ja |
| R-2 | Dürfen Helfer:innen erfassen? | nein | ja |
| R-3 | Einsätze vor Beginn der eigenen Funktion sichtbar? | nein | ja |
| R-4 | Wettkampfbetreuung: fremde Gruppen hinzufügen? | ja, wie bisher | nein |
| B-1 | ~~Gruppen-Import: zwei Zeiten am selben Wochentag~~ | **entfällt** | – |
| B-2 | Funktionen Gruppenleitung/Trainer:in in den Gruppen | Geschäftsstelle trägt ein (oder schon erledigt?) | ja |
| B-3 | ~~Ist die Einwilligung zu Gesundheitsangaben im Anmeldebogen enthalten?~~ | **entschieden:** ja (25.12.2026) | – |
| C-1 | ~~Erfassende Person aus Forms übernehmen?~~ | **entschieden:** nein (26.12.2026) | – |
| C-2 | ~~Kinder, die es im Vereins OS nicht gibt~~ | **entschieden:** Person nur mit Vor- und Nachname (26.12.2026) | – |
| C-5 | ~~Löschfrist der nur mit Namen angelegten Personen~~ | **entschieden:** 5 Jahre nach letzter Anwesenheit (26.12.2026) | – |
| C-6 | ~~Gruppenbezug ohne Teilnahme (R16)~~ | **entschieden:** aus den Anwesenheiten, keine Teilnahme (26.12.2026) | – |
| C-3 | ~~Trainer:innen, die es nicht gibt~~ | **entschieden:** Fehler, vorher nacharbeiten (26.12.2026) | – |
| C-4 | ~~Grenze „außerhalb abgerechnet“~~ | **entschieden:** 30.11.2026, als Parameter (26.12.2026) | – |
| C-7 | Abrechnungsperiode endet am 30.11. – Widerspruch zu spec.md FI R2 (Kalenderhalbjahre) | mit Finanzen klären | nein, aber vor der ersten Abrechnung 2027 |
| D-1 | Betreuungsschlüssel und Betreuung gleich mit? | entschieden 31.12.2026: gleich mit | erledigt |
| D-2 | Sicht für Gruppenleitungen jetzt? | entschieden 31.12.2026: später | erledigt |
| D-3 | Massendaten auch in TEST? | nein | nein |
