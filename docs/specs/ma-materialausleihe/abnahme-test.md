# Abnahme-Test: Materialausleihe (MA) – MVP Bestand

Umsetzungsdatei zu Spec T15 ([tasks.md](tasks.md), T056). Grundlage: spec.md v0.2 Abschnitte 6 und 9, [quickstart.md](quickstart.md) Abschnitt 4. Stand: 22.12.2026.

Legende: **erledigt** = von Claude Code geprüft · **offen (PO)** = mit Testzugang in der Vorschau gegen TEST, führt der Product Owner aus · **wartet** = Voraussetzung fehlt.

## 1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20261223000100`–`…0600` in TEST | offen (PO) |
| Storage-Bucket `ma-photos` in TEST (kommt mit Migration `…0400`) | offen (PO) |
| Seed `SEED_WITH_MA=1 supabase/seed.sh` in TEST (nach `seed.sql`) | offen (PO) |
| Testzugänge: Mia Ausleihe (`test.ausleihe@`, Vorlage „Materialausleihe“), Geschäftsstelle (`test.geschaeftsstelle@`), Rita Referentin (`test.referent@`), Admin (`test.admin@`) | Mia aus `seed-ma.sql`, übrige aus `seed.sql` |

## 2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `db-tests`: pgTAP `910_ma_rights`, `920_ma_functions` und alle übrigen (lokal 81 Dateien, 2524 Tests) | erledigt (lokal grün; CI im PR) |
| `npm run ma:test` (Filter, Adresse, Foto-Zielgröße, Dateiprüfung, Zahlen) | erledigt (7 Tests grün) |
| `tsc -b`, `oxlint`, `vite build` | erledigt |
| Oberfläche lokal im Browser (Playwright, simulierte Antworten) mit MA verwalten und MA lesen, 1280 px und 375 px: Übersicht, Filter, leere Suche, Kategorien, Anlegen mit Fehlern, Bearbeiten, Detail, Zustand (Bemerkung Pflicht bei defekt), Prüfung, Verlauf, Löschen, Startseite; ohne Fehler in der Konsole | erledigt |

## 3. Durchklicken (Vorschau-Deployment gegen TEST)

| # | Zugang | Schritt | Erwartet | Story | Ergebnis |
|---|---|---|---|---|---|
| 1 | Rita Referentin | `/materialausleihe` | Übersicht mit 8 Materialien, keine Schaltflächen zum Ändern | US-MA-01 | offen (PO) |
| 2 | Rita Referentin | Suche „gurt“, Filter „Prüfung fällig“ | Kinder- und Erwachsenengurt; mit Filter beide (bald fällig bzw. überfällig) | US-MA-01, 09 | offen (PO) |
| 3 | Mia Ausleihe | Kategorie „Bibliothek (Test)“ löschen; „Helm“ löschen | erste gelöscht; zweite nicht möglich (Knopf gesperrt, Hinweis „Der Kategorie ist noch Material zugeordnet.“) | US-MA-02 | offen (PO) |
| 4 | Mia Ausleihe | Material „Kindergurt 2“ mit Größen S (Nummern KG2-01, KG2-02) und M (KG2-03) anlegen; vorher eine Nummer doppelt bzw. „KIG-01“ eintragen | 3 Stücke mit den eingegebenen Nummern, Zustand neu; Meldung „steht doppelt in deiner Eingabe“ bzw. „Die Nummer KIG-01 gibt es schon bei Kindergurt.“ | US-MA-03 (Nummern: PO 23.12.2026) | offen (PO) |
| 5 | Mia Ausleihe | Größe M um zwei Stücke (KG2-04, KG2-05) ergänzen; danach beim Stück KG2-05 mit dem Stift „Nummer ändern“ auf KG2-10 | Stücke KG2-04, KG2-05, dann KG2-10 in der Liste nach KG2-04; Hinweis „Weniger Stücke? Sondere das Stück aus.“ | US-MA-04 | offen (PO) |
| 5a | Mia Ausleihe | Material mit Foto öffnen (Testsystem und Produktiv) | Foto wird in Übersicht und Detail angezeigt | US-MA-05 | offen (PO) |
| 6 | Mia Ausleihe | Handyfoto hochladen (375 px Breite) | Foto in Übersicht und Detail, verkleinert | US-MA-05 | offen (PO) |
| 7 | Mia Ausleihe | Zusatzfeld „Seriennummer“ an „LVS-Gerät Test“, Wert bei Stück 2; Datum-Feld mit Text | Wert gespeichert; „Bitte gib ein Datum ein.“ (Datumsauswahl lässt keinen Text zu) | US-MA-06 | offen (PO) |
| 8 | Mia Ausleihe | „Helm Test“ Stück 1 defekt ohne Bemerkung, dann mit | Fehlermeldung, dann „verfügbar“ sinkt; Verlauf zeigt Eintrag | US-MA-07 | offen (PO) |
| 9 | Mia Ausleihe | Stücke 1–8 „Kindergurt“ markieren, Prüfung heute | alle mit nächster Prüfung in 12 Monaten, Hinweise weg | US-MA-08 | offen (PO) |
| 10 | Mia Ausleihe | Stück aussondern; zurückholen versuchen | „verfügbar x von y“ angepasst; Knopf „Zurückholen“ fehlt | US-MA-10 | offen (PO) |
| 11 | Geschäftsstelle | Stück zurückholen; Material „Kindergurt 2“ löschen | Stück wieder im gewählten Zustand; Material mit Foto gelöscht | US-MA-10, 11 | offen (PO) |
| 12 | Admin | Rechtevorlagen ansehen | Vorlage „Materialausleihe“ (MA bearbeiten); übrige Vorlagen MA lesen, Geschäftsstelle verwalten | US-MA-12 | offen (PO) |
| 13 | Mia Ausleihe | Startseite | Hinweis „Materialausleihe: 1 Stück überfällig zur Prüfung“ (Erwachsenengurt Stück 1), Klick öffnet Übersicht mit „Prüfung fällig“ | A13 | offen (PO) |
| 14 | Mia Ausleihe | Übersicht und Detail auf dem Handy (375 px) | Karten; Stücke aufklappbar; Aktionsleiste unten bei Auswahl | spec.md 6 | offen (PO) |

## 4. Ergebnis

Abnahme durch den Product Owner nach den Schritten in Abschnitt 3. Abweichungen hier mit Datum eintragen.

---

# Teil B: Iteration 1a (Ausleihen und Belegungsplan)

Umsetzungsdatei zu B-T13 (tasks.md T126). Grundlage: spec.md v0.5 Teil B. Stand: 23.12.2026.

## B1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20261225000100`–`…0300` in TEST | erledigt (PO, 23.12.2026) |
| `SEED_WITH_MA=1 supabase/seed.sh` in TEST (Erik Ehrenamt, Preise, Ausleihen L1–L8) | erledigt (PO, 23.12.2026) |

## B2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| pgTAP `940_ma_loans` (145 Tests) | erledigt (Pull Request 1) |
| `npm run ma:test`: Woche, Monat, nächster Mittwoch, Überschneidung, freie Stücke, Balken, Adresse, Auswertung | erledigt (17 Tests grün) |
| Oberfläche lokal im Browser (Playwright, simulierte Antworten) mit bearbeiten und lesen, 1280 px und 375 px; Seite nirgends breiter als der Bildschirm; mit lesen keine Namen | erledigt |
| Plan mit 300 Stücken und 900 Belegungen (B8: unter 2 Sekunden) | erledigt (0,4 Sekunden, simulierte Antworten) |

## B3. Durchklicken (Vorschau gegen TEST)

| # | Zugang | Schritt | Erwartet | Story | Ergebnis |
|---|---|---|---|---|---|
| B1 | Mia Ausleihe | Belegungsplan, Monat | „LVS-Gerät Test“ Nr. 1 mit Balken „Paula Probe“; Nr. 2 mit zwei Ausleihen, die sich einen Tag teilen | US-MA-14 | erledigt (PO, 23.12.2026) |
| B2 | Mia Ausleihe | „Woche“, „‹“, „Heute“, „›“, Datum, Filter Kategorie und Material, „zurück“ im Browser | Zeitraum und Filter passen; „zurück“ geht einen Schritt zurück | US-MA-14 | erledigt (PO, 23.12.2026) |
| B3 | Rita Referentin | Belegungsplan, Auswertung | „belegt“ ohne Namen; kein Reiter „Ausleihen“, keine Schaltfläche „Ausleihe anlegen“ | US-MA-14, 21 | erledigt (PO, 23.12.2026) |
| B4 | Mia Ausleihe | „Zeitraum prüfen“ heute + 7 bis heute + 14 | „frei x von y“ je Material und Größe; „LVS-Gerät Test“ Nr. 2 nicht wählbar; Rückgabe vor Ausgabe ergibt eine Meldung | US-MA-15 | erledigt (PO, 23.12.2026) |
| B5 | Mia Ausleihe | zwei freie Stücke auswählen, „Ausleihe anlegen“, Mitglied mit `…@example.test` | Ausleihe „reserviert“, beide Stücke im Plan belegt | US-MA-16 | erledigt (PO, 23.12.2026) |
| B6 | Mia Ausleihe | neue Ausleihe für „Aktive:r“, „Erik“ tippen | Vorschlag Erik Ehrenamt mit Funktion | US-MA-16 | erledigt (PO, 23.12.2026) |
| B7 | Mia Ausleihe | Ausleihe öffnen, Rückgabe in eine andere Ausleihe hinein verlängern | Stück markiert „… schon ausgeliehen.“; Speichern nicht möglich; nach Tausch möglich | US-MA-17 | erledigt (PO, 23.12.2026) |
| B8 | Mia Ausleihe | Ausleihe absagen mit Grund | Stücke frei; in der Liste nur mit „abgesagte zeigen“; nicht mehr änderbar | US-MA-18 | erledigt (PO, 23.12.2026) |
| B9 | Mia Ausleihe | Stück einer künftigen Ausleihe auf „defekt“ setzen | Dialog „Stück Nr. … ist ab … ausgeliehen.“; danach „Stück fällt aus“ in Plan, Liste, Ausleihe; Hinweis auf der Startseite; nach Tausch weg | US-MA-19 | erledigt (PO, 23.12.2026) |
| B10 | Mia Ausleihe | „Anschaffungspreis eintragen“ mit 40,00, dann -5 | gespeichert; „Bitte gib einen Betrag ab 0 ein.“ | US-MA-20 | erledigt (PO, 23.12.2026) |
| B11 | Mia Ausleihe | Auswertung: Jahr, von–bis, Kategorie aufklappen, sortieren | Zahlen je Kategorie und Material, „Preis fehlt bei …“ | US-MA-21 | erledigt (PO, 23.12.2026) |
| B12 | Geschäftsstelle | „LVS-Gerät Test“ löschen | „Dieses Material war schon ausgeliehen. …“ | US-MA-11 AK4 | erledigt (PO, 23.12.2026) |
| B13 | Mia Ausleihe | Plan und „Ausleihe anlegen“ auf dem Handy | Plan startet mit der Woche; Zeilenkopf bleibt stehen; Formular einspaltig | US-MA-14, 16 | erledigt (PO, 23.12.2026) |

# Teil C: Iteration 1b (Ausgabe, Rücknahme und Bezahlung)

Umsetzungsdatei zu C-T10 (tasks.md T163). Grundlage: spec.md Teil C. Stand: 25.12.2026.

## C1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20270104000400`–`…0800` in TEST (Merge von Pull Request 1) | offen |
| Ausleihgebühren aller Materialien eingetragen, sonst „Ausleihgebühr fehlt“ | offen (PO) |

## C2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| pgTAP `951_ma_issue`, `952_ma_issue_money` (491 Tests, unabhängig aus der Spec geschrieben) | erledigt |
| Umstellung der Ausleihen aus 1a an einem Bestand vor der Migration | erledigt |
| Oberfläche am lokalen Stack (Playwright, echte Datenbank, 375 px und 1280 px): ausgeben, verlängern, Eingang, zurücksetzen, zurücknehmen mit Überziehung und Schaden, Kaution, Rückzahlung, verschieben, Betrag ändern, absagen, Einstellungen | erledigt, keine Fehler |

## C3. Durchklicken (Testsystem nach dem Merge)

| # | Zugang | Schritt | Erwartet | Story | Ergebnis |
|---|---|---|---|---|---|
| C1 | Mia Ausleihe | Ausleihe für ein Mitglied anlegen, Rückgabe auf mehr als 21 Tage legen | Kosten je Stück und Summe, Gebühr verdoppelt sich | US-MA-24 | offen |
| C2 | Mia Ausleihe | dieselbe Ausleihe für „Familie einer/eines Aktiven“ | keine Kaution | US-MA-24 | offen |
| C3 | Mia Ausleihe | Ausgeben ohne Eingang, dann beide Eingänge bestätigen | zuerst Meldung, dann möglich | US-MA-25, 26 | offen |
| C4 | Mia Ausleihe | auf dem Handy ausgeben, ein Stück nicht abhaken | „Bitte hake alle Stücke ab.“ | US-MA-26 | offen |
| C5 | Mia Ausleihe | verlängern über die 3 Wochen hinaus | „zusätzlich … €“, danach offener Betrag | US-MA-27 | offen |
| C6 | Mia Ausleihe | überfällige Ausleihe zurücknehmen, ein Stück defekt | Überziehungsgebühr mit Rechenweg, Bemerkung Pflicht | US-MA-28 | offen |
| C7 | Mia Ausleihe | Kaution mit Einbehalt freigeben | Grund Pflicht, Rückzahlung stimmt | US-MA-30 | offen |
| C8 | Geschäftsstelle | Rückzahlung bestätigen | Eintrag verschwindet; Mia hat die Schaltfläche nicht | US-MA-30 | offen |
| C9 | Mia Ausleihe | bezahlte, nicht abgeholte Ausleihe verschieben | „keine weiteren Kosten“, Eingänge bleiben | US-MA-36 | offen |
| C10 | Mia Ausleihe | Ausgabe und Rücknahme zurücksetzen | vorheriger Zustand | US-MA-34 | offen |
| C11 | Rita Referentin | Belegungsplan | „belegt“ ohne Namen, keine Beträge | US-MA-29 | offen |

# Teil D: Iteration 2 (Reservieren über die Homepage)

Umsetzungsdatei zu D-T12 (tasks.md T197). Grundlage: spec.md Teil D. Stand: 31.12.2026.

## D1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20270106…` und Edge Function `ma-public` in TEST | erledigt (Workflow „TEST aktualisieren“ nach #247) |
| Testdaten L15 bis L17 in TEST (`SEED_WITH_MA=1 supabase/seed.sh`) | offen |
| Modul Materialausleihe in TEST für E-Mails freigegeben | offen |
| Pimcore lässt den eingebetteten Rahmen stehen (Q-MA54) | erledigt (PO, 31.12.2026, Vorschau des Redaktionssystems) |

## D2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Unit-Tests: Tage, Auswahl, Meldungen, Header, Code zum Einbetten, Seite ohne Code der Anmeldung | erledigt |
| Ablauf im Browser am lokalen Stack mit echter Datenbank und Edge Function, 375 px und 1280 px, einmal nur mit Tastatur | erledigt, keine Fehler |
| Einbettung mit nachgestellter Seite: dav-leipzig.de mit und ohne www erlaubt, fremde Adresse gesperrt, Anmeldung überall gesperrt | erledigt |

## D3. Durchklicken (Testsystem nach dem Merge)

| # | Zugang | Schritt | Erwartet | Story | Ergebnis |
|---|---|---|---|---|---|
| D1 | ohne | `/ausleihe` auf dem Handy öffnen, Zeitraum wechseln, suchen | freie Stücke je Zeitraum, keine Namen und Nummern | US-MA-37, 38 | offen |
| D2 | ohne | zwei Stücke wählen, „weiter“, ohne Angaben absenden | Kosten stimmen, Meldung an jedem Feld | US-MA-39 | offen |
| D3 | ohne | mit `…@example.test` reservieren | „Fast geschafft“ | US-MA-39 | offen |
| D4 | Mia Ausleihe | Ausleihen, Filter „angefragt“ | Reservierung mit Frist, Stücke im Plan gestrichelt | US-MA-41 | offen |
| D5 | ohne | Link aus der E-Mail (Umleitungsadresse) öffnen, bestätigen, noch einmal öffnen | „Deine Reservierung gilt.“, danach „schon bestätigt“; zweite E-Mail mit Bankverbindung | US-MA-40 | offen |
| D6 | Geschäftsstelle | Reservieren über die Homepage ausschalten | Seite zeigt Material und Adresse der Geschäftsstelle | US-MA-43 | offen |
| D7 | Geschäftsstelle | Code in Pimcore einsetzen, Seite auf dav-leipzig.de ansehen | Ausleihe im Fenster, kein Rand, Link darunter; Cookie-Hinweis sperrt sie nicht | US-MA-42 | offen |
