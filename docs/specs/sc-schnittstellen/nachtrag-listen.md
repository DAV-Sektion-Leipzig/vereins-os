# Nachtrag zur Spec: Schnittstellen-Connector (SC) – Listen für den Notbetrieb

Version: 0.4 · Status: Teil A Ready (Product Owner 31.12.2026), Teil B folgt · Stand: 31.12.2026 · Product Owner: Toni Werner
Änderungen v0.4: Ergänzungen aus der Umsetzung von Teil A: Excel ohne zusätzliche Bibliothek, neue Messwerte, Annahmen A39 bis A42 (noch nicht bestätigt).
Änderungen v0.3: Annahmen A34 bis A38 bestätigt; Q-SCL3 entschieden: Spalten bestätigt; Beispieldateien öffnen sich in Microsoft Excel ohne Fehler (Product Owner 31.12.2026).
Änderungen v0.2: Q-SCL1 (vorläufige Kennung) und Q-SCL2 (Führungszeugnis und Ehrenkodex nur zum Lesen) entschieden (Product Owner 31.12.2026).
Änderungen v0.1: Erster Entwurf mit Technikprüfung, Stories, Spalten und Beispieldateien (Auftrag Product Owner 31.12.2026).

Grundlage: `docs/betriebskonzept.md` v0.11 Abschnitt 5.3a (BK-R9 bis BK-R16, Q-BK15 bis Q-BK18), Aufträge B13 und B14. Ergänzt [nachtrag-abzuege.md](nachtrag-abzuege.md); Stories, Regeln und Annahmen zählen von dort weiter (US-SC-26, R42, A34).

Beispieldateien mit erfundenen Daten: [beispiel-listen/](beispiel-listen/). Sie zeigen den vorgeschlagenen Aufbau und sind zum Ausprobieren gedacht.

## 1. Ziel und Scope

**Ziel:** Fällt das Vereins OS aus, arbeitet die Geschäftsstelle mit Excel-Dateien weiter. Danach kommen ihre Änderungen ohne Abtippen zurück.

**Teil A (B13):** Listen erzeugen und mit jedem Abzug im Speicher ablegen (US-SC-26 bis US-SC-28).
**Teil B (B14):** Änderungen zurückspielen (US-SC-29, US-SC-30). Beginnt erst, wenn der Aufbau aus Teil A bestätigt ist.

**Nicht im Scope:** Listen für Finanzen, Planungshilfe Touren und Kurse und Administration (Q-BK18); Rückimport der Materialausleihe; Oberfläche für den Rückimport (Q-BK17).

## 2. Ergebnis der Technikprüfung (31.12.2026)

**Excel ist möglich.** Grenzen von Supabase je Aufruf: 2 Sekunden Rechenzeit, 256 MB Speicher ([Quelle](https://supabase.com/docs/guides/functions/limits)).

| Geprüft mit Deno (Laufzeit der Edge Functions) | Zeit | Speicher |
|---|---|---|
| eigene Schreibfunktion, 10.000 Zeilen mit 11 Spalten | 0,2 s | 126 MB |
| eigene Schreibfunktion, 30.000 Zeilen | 0,6 s | 215 MB |
| eigene Schreibfunktion, 60.000 Zeilen | 1,1 s | 252 MB |
| zum Vergleich: Bibliothek `exceljs`, 10.000 Zeilen | 0,5 s | 279 MB |

- **Weg:** eigene kleine Schreibfunktion ohne Bibliothek; gepackt wird mit der eingebauten Funktion der Laufzeit. Gemessen nach der Umsetzung: 30.000 Zeilen in 0,3 Sekunden mit 99 MB, 60.000 Zeilen in 0,7 Sekunden mit 111 MB. Die Tabelle oben zeigt die Werte des Prototyps. `exceljs` braucht schon bei 10.000 Zeilen zu viel Speicher. Zum Einlesen beim Rückimport bleibt `exceljs`, weil das Skript auf dem Rechner des Admins läuft.
- **Werte bleiben erhalten:** Alle fünf Beispieldateien wurden in LibreOffice geöffnet, neu gespeichert und wieder eingelesen. Keine Zelle wich ab, auch nicht `000340` oder `04109`.
- **CSV scheidet aus:** Dieselbe Probe machte aus `000340` die Zahl `340` und aus `04109` die Zahl `4109`.
- **Folge für die Umsetzung:** je Datei ein eigener Aufruf, getrennt von den Tabellen, damit sich Rechenzeit und Speicher nicht addieren.
- **Microsoft Excel:** Die Beispieldateien öffnen sich ohne Fehler (Product Owner 31.12.2026).
- **Noch nicht geprüft:** Die Messung lief nicht bei Supabase, sondern mit derselben Laufzeit auf einem anderen Rechner. Die Rechenzeit bei Supabase gehört zur Abnahme im Testsystem.

## 3. Stories

### US-SC-26: Listen im wöchentlichen Abzug
**Als** Geschäftsstelle
**möchte ich**, dass mit jedem Abzug aktuelle Excel-Listen im Speicher liegen,
**damit** ich bei einem Ausfall sofort weiterarbeiten kann.
**Priorität:** Must · **Regeln:** R42 bis R46, R49 · **Abhängig von:** US-SC-22, US-SC-23
**Akzeptanzkriterien**
- AK1: Gegeben ein Abzug (wöchentlich oder von Hand), wenn er endet, dann liegen unter `JJJJ-MM-TT/listen/` die Dateien `aktive.xlsx`, `gruppen.xlsx`, `teilnehmer.xlsx`, `anwesenheiten.xlsx` und `materialausleihe.xlsx`.
- AK2: Gegeben eine Liste, wenn ich sie öffne, dann nennt das Blatt „Hinweise“ den Stand der Daten und die Regeln für das Bearbeiten.
- AK3: Gegeben der Abzug, wenn ich `inhalt.csv` ansehe, dann steht dort je Blatt mit Daten die Zahl der Zeilen.
- AK4: Gegeben der Abzug läuft am 04.01.2027, wenn ich `anwesenheiten.xlsx` öffne, dann enthält sie Einsätze ab dem 01.07.2026 (laufendes und voriges Halbjahr, Q-BK16).
- AK5 (Fehlerfall): Gegeben eine Liste lässt sich nicht erzeugen, wenn der Abzug endet, dann bleiben die Tabellen gültig, und die E-Mail „Abzug fehlgeschlagen“ nennt die fehlende Liste ohne Personendaten.
- AK6 (Rechte-Fall): Gegeben ein Aufruf ohne das Geheimnis aus dem Vault, wenn er Listen erzeugen will, dann wird er abgelehnt und nichts geschrieben (R41).
**Nicht Teil dieser Story:** Herunterladen in der Oberfläche.

### US-SC-27: Listen in Excel lesen und bearbeiten
**Als** Geschäftsstelle
**möchte ich** Aktive, Gruppen, Teilnehmer:innen und Anwesenheiten in Excel lesen und ändern,
**damit** ich im Notbetrieb Auskunft geben und Änderungen festhalten kann.
**Priorität:** Must · **Regeln:** R43 bis R48 · **Abhängig von:** US-SC-26
**Akzeptanzkriterien**
- AK1: Gegeben eine Mitgliedsnummer, Postleitzahl oder Telefonnummer mit führender Null, wenn ich die Datei in Excel bearbeite und speichere, dann bleibt die Null erhalten.
- AK2: Gegeben eine Spalte mit festen Werten (z. B. Rolle), wenn ich eine Zelle ändere, dann bietet Excel eine Auswahlliste an und weist andere Werte ab.
- AK3: Gegeben ein Blatt, wenn ich es ansehe, dann sind Spalten nur zum Lesen grau und Spalten zum Bearbeiten weiß; die Kopfzeile bleibt beim Blättern stehen und hat Filter.
- AK4: Gegeben eine neue Teilnehmer:in, wenn ich sie aufnehme, dann kann ich Person, Teilnahme, Kontakte und Vertrag eintragen und über eine vorläufige Kennung (`NEU-1`) verbinden (R47).
- AK5: Gegeben das Blatt „Leere Liste“ in `anwesenheiten.xlsx`, wenn ich es nach einer Gruppe filtere und drucke, dann habe ich eine Anwesenheitsliste zum Ausfüllen.
**Nicht Teil dieser Story:** Sperren der grauen Spalten mit Blattschutz (A37).

### US-SC-28: Listen der Materialausleihe zum Lesen
**Als** Geschäftsstelle
**möchte ich** Ausleihen und Bestand als Excel-Datei sehen,
**damit** ich bei einem Ausfall weiß, was ausgeliehen und was verfügbar ist.
**Priorität:** Must · **Regeln:** R42 bis R44, R46 · **Abhängig von:** US-SC-26
**Akzeptanzkriterien**
- AK1: Gegeben ausgegebene und reservierte Ausleihen, wenn ich das Blatt „Ausleihen“ öffne, dann steht je Stück eine Zeile mit Zeitraum, Ausleihender:m, Erreichbarkeit, Gebühr und Kaution.
- AK2: Gegeben der Bestand, wenn ich das Blatt „Bestand“ öffne, dann steht je Stück der Zustand, die letzte und nächste Prüfung und bis wann es ausgeliehen ist.
- AK3: Gegeben das Blatt „Hinweise“, wenn ich es lese, dann steht dort, dass die Datei nicht importiert wird und Rückgaben von Hand nachgetragen werden (Q-BK18).

### US-SC-29: Probelauf des Rückimports (Teil B)
**Als** Admin
**möchte ich** eine bearbeitete Liste erst prüfen lassen,
**damit** ich vor dem Schreiben sehe, was sich ändert und was nicht passt.
**Priorität:** Must · **Regeln:** R47 bis R54 · **Abhängig von:** US-SC-27
**Akzeptanzkriterien**
- AK1: Gegeben die unveränderte Datei und meine Arbeitskopie, wenn ich den Probelauf starte, dann nennt der Bericht je Blatt die Zahl neuer und geänderter Zeilen, und nichts ist geschrieben.
- AK2: Gegeben ein Wert, der seit dem Abzug auch im Vereins OS geändert wurde, wenn der Probelauf läuft, dann steht die Stelle als Konflikt im Bericht (R51).
- AK3: Gegeben eine Zeile fehlt in der Arbeitskopie, wenn der Probelauf läuft, dann ist das ein Hinweis und keine Löschung (R50).
- AK4 (Fehlerfall): Gegeben ein ungültiger Wert (z. B. IBAN, Datum, unbekannte Gruppe), wenn der Probelauf läuft, dann nennt der Bericht Blatt, Zeile, Spalte und Grund, ohne Namen und IBAN.
- AK5 (Fehlerfall): Gegeben die beiden Dateien stammen nicht aus demselben Abzug, wenn der Probelauf startet, dann bricht er mit einem Hinweis ab.

### US-SC-30: Änderungen zurückspielen (Teil B)
**Als** Admin
**möchte ich** die geprüften Änderungen übernehmen,
**damit** die Arbeit aus dem Notbetrieb nicht noch einmal erfasst werden muss.
**Priorität:** Must · **Regeln:** R47 bis R55 · **Abhängig von:** US-SC-29
**Akzeptanzkriterien**
- AK1: Gegeben ein Probelauf ohne Fehler, wenn ich den Lauf bestätige, dann sind die Änderungen im Vereins OS und ein Abschlussbericht liegt neben der Datei.
- AK2: Gegeben dieselbe Datei wurde schon eingespielt, wenn ich sie noch einmal einspiele, dann entsteht nichts doppelt.
- AK3: Gegeben ein Fehler während des Laufs, wenn er abbricht, dann ist nichts geschrieben.
- AK4: Gegeben ein abgerechneter Einsatz wurde in der Liste geändert, wenn der Lauf endet, dann ist der Einsatz unverändert und der Bericht nennt ihn (BK-R15).
- AK5: Gegeben das Projekt wurde aus `tabellen/` neu aufgebaut, wenn ich danach die Listen einspiele, dann passen die Kennungen und die Änderungen kommen an.
- AK6 (Rechte-Fall): Gegeben ein Nutzer ohne Secret Key des Projekts, wenn er das Skript startet, dann kann er nichts schreiben.

## 4. Aufbau der Dateien

Jede Datei beginnt mit dem Blatt „Hinweise“. **Fett** = bearbeitbar, sonst nur zum Lesen. „Kennung“ ist die feste Nummer des Eintrags im Vereins OS.

| Datei | Blatt | Eine Zeile je | Spalten |
|---|---|---|---|
| `aktive.xlsx` | Aktive | Person mit Ehrenamtsstatus aktiv oder ruhend | Kennung, **Nachname, Vorname, Rufname, Ehrenamtsstatus, Status seit, Geburtsdatum, Geschlecht, Mitgliedsnummer, E-Mail, DAV-E-Mail-Adresse, Telefon mobil, Telefon Festnetz, Straße und Hausnummer, PLZ, Ort**, Führungszeugnis eingesehen am, Ehrenkodex unterschrieben am, Gruppen |
| | Funktionen | Funktion ohne Gruppe | Kennung, Person, Nachname, Vorname, **Funktion, Referat, Trainingseinheiten pro Woche, seit, bis** |
| | Qualifikationen | Lizenz oder Qualifikation | Kennung, Person, Nachname, Vorname, **Art, Kürzel**, Bezeichnung, **Lizenznummer, erworben bzw. verlängert am, gültig bis, DOSB-Lizenz gültig bis, letzte Fortbildung, Angabe, beendet am** |
| `gruppen.xlsx` | Gruppen | nicht aufgelöste Gruppe | Kennung, **Gruppennummer, Name, Referat, NoLimit-Nummer, aufgelöst am**, Teilnehmer:innen (Anzahl) |
| | Trainingszeiten | Trainingszeit | Kennung, **Gruppe**, Name der Gruppe, **Wochentag, Beginn, Ende, gültig von, gültig bis** |
| | Trainer und Helfer | Funktion in einer Gruppe | Kennung, **Gruppe**, Name der Gruppe, Person, Nachname, Vorname, **Funktion, Trainingseinheiten pro Woche, seit, bis** |
| `teilnehmer.xlsx` | Teilnehmer | Teilnehmer:in | Kennung, **Nachname, Vorname, Rufname, Geburtsdatum, Mitgliedsnummer, E-Mail, Telefon mobil, Telefon Festnetz, Straße und Hausnummer, PLZ, Ort, Fotoerlaubnis, Fotoerlaubnis seit, Einwilligung gesundheitliche Angaben, Einwilligung seit, Gesundheitliche Einschränkungen** |
| | Teilnahmen | Teilnahme an einer Gruppe | Kennung, Teilnehmer:in, Nachname, Vorname, **Gruppe**, Name der Gruppe, **Eintritt, Austritt** |
| | Kontakte | Kontakt je Teilnehmer:in | Kennung, Teilnehmer:in, Nachname und Vorname der Teilnehmer:in, **Art, Reihenfolge**, Kontaktperson, **Nachname, Vorname, Telefon mobil, Telefon Festnetz, E-Mail, Straße und Hausnummer, PLZ, Ort** |
| | Verträge | Vertrag | Kennung, Teilnahme, Nachname und Vorname der Teilnehmer:in, Gruppe, Vertragsinhaber:in, Name, **Kontoinhaber:in, IBAN, Mandatsreferenz, Mandat unterschrieben am, Verwendungszweck, Monatsbeitrag in Euro, Vertragsbeginn, gekündigt am, Vertragsende** |
| `anwesenheiten.xlsx` | Einsätze | Einsatz im Zeitraum | Kennung, **Einsatzart, Referat, Gruppe**, Name der Gruppe, **Datum, Ende (mehrtägig), Beginn, Ende, Dauer (eintägig), Ort, Titel**, Organisator:in, Name, **Vergütung, Bemerkung**, abgesagt, gesperrt |
| | Anwesenheiten | Einsatz und Person | Kennung, Einsatz, Datum, Einsatzart, Gruppe, Person, Nachname, Vorname, **Rolle, Stand, Vertretung** |
| | Leere Liste | Gruppe und Person | Gruppe, Name der Gruppe, Rolle, Nachname, Vorname, 10 leere Spalten für Termine |
| `materialausleihe.xlsx` | Ausleihen | Ausleihe und Stück | Ausgabe, Rückgabe geplant, Stand, Ausleihende:r, Art, E-Mail, Telefon, Kategorie, Material, Nummer, Größe, Gebühr, Kaution, Notiz, **zurück am, Zustand** (nur für die Arbeitskopie) |
| | Bestand | Stück, nicht ausgesondert | Kategorie, Material, Nummer, Größe, Zustand, Anschaffungsdatum, letzte Prüfung, nächste Prüfung, derzeit ausgeliehen bis |

Verweise auf andere Einträge (Person, Teilnehmer:in, Teilnahme, Einsatz, Kontaktperson, Vertragsinhaber:in, Organisator:in) sind grau, weil sie bei vorhandenen Zeilen fest sind. In neuen Zeilen werden sie ausgefüllt.

## 5. Geschäftsregeln

**Teil A**
- R42: Die Listen entstehen nach den Tabellen im selben Abzug, je Datei in einem eigenen Aufruf. Schlägt eine Liste fehl, bleiben die Tabellen und die übrigen Listen gültig.
- R43: Texte stehen im Format Text, auch Mitgliedsnummer, Postleitzahl, Telefon, IBAN und Gruppennummer. Datum, Uhrzeit und Betrag sind echte Excel-Werte.
- R44: Spaltenköpfe und Werte sind deutsch und heißen wie in der Oberfläche und in `docs/glossar.md`.
- R45: Eine Gruppe steht überall mit ihrer Gruppennummer, ohne Nummer mit ihrem Namen.
- R46: Jede bearbeitbare Angabe steht an genau einer Stelle. Wiederholte Angaben (z. B. Name neben der Kennung) sind grau. Ausnahme: Kontaktpersonen von Geschwistern stehen je Kind (R53).
- R47: Neue Zeilen lassen die Kennung leer. Verweist eine andere Zeile auf den neuen Eintrag, steht in beiden dieselbe vorläufige Kennung `NEU-<Zahl>`.
- R48: Zeilen werden nicht gelöscht, sondern über ein Datum beendet (BK-R11).
- R49: Gesundheitliche Einschränkungen und IBAN der Verträge sind enthalten (Q-BK5, Q-BK15). Bankverbindungen der Aktiven, vertrauliche Eigenschaften und Vornamen aus Probetrainings sind nicht enthalten.

**Teil B**
- R50: Übertragen wird nur der Unterschied zwischen der Datei aus dem Abzug und der Arbeitskopie (BK-R12). Fehlende Zeilen und Änderungen in grauen Spalten sind Hinweise im Bericht.
- R51: Weicht der heutige Wert im Vereins OS vom Wert der Datei aus dem Abzug ab, wird er nicht überschrieben (BK-R13).
- R52: Reihenfolge Aktive → Gruppen → Teilnehmer:innen → Anwesenheiten (BK-R16). Vorläufige Kennungen gelten über alle Dateien eines Laufs.
- R53: Steht eine Kontaktperson mehrfach in der Liste, müssen ihre Angaben gleich sein, sonst Fehler im Bericht.
- R54: Berichte nennen Blatt, Zeile und Spalte, aber keine Namen, IBAN oder gesundheitlichen Angaben.
- R55: Alle Prüfungen des Vereins OS gelten auch beim Rückimport, auch Sperren abgerechneter Einsätze (BK-R15).

## 6. Umsetzungs-Tasks

- [ ] T31: Datenbankfunktionen je Blatt mit pgTAP (Inhalt, Zeitraum, Rechte nur `service_role`) (US-SC-26 bis US-SC-28)
- [ ] T32: Schreibfunktion für Excel mit Deno-Tests (führende Nullen, Sonderzeichen, Datum, Öffnen mit einem zweiten Programm) (US-SC-27)
- [ ] T33: `sc-backup` um die Listen erweitern: eigener Aufruf je Datei, `inhalt.csv`, E-Mail bei Fehler (US-SC-26)
- [ ] T34: Anleitung und Einrichtung ergänzen; Abnahme im Testsystem mit Microsoft Excel; Rechenzeit bei Supabase prüfen
- [ ] T35: Rückimport: Vergleich, Probelauf, Bericht (US-SC-29)
- [ ] T36: Rückimport: Lauf je Datei mit pgTAP (US-SC-30)
- [ ] T37: Probe des ganzen Wegs im Testsystem, auch nach Neuaufbau aus `tabellen/`

## 7. Annahmen und offene Punkte

**Annahmen** (bestätigt, Product Owner 31.12.2026)
- A34: Teilnehmer:innen und ihre Verträge stehen in der Liste, solange eine Teilnahme läuft, erst beginnt oder im laufenden oder vorigen Halbjahr endete.
- A35: „Leere Liste“ enthält die Personen, die am Tag des Abzugs zur Gruppe gehören.
- A36: Gremien, Ämter, Ausgaben, Fortbildungen und externe Zugänge stehen nicht in den Listen; sie sind in `tabellen/`.
- A37: Kein Blattschutz, weil er Filtern, Sortieren und neue Zeilen behindert. Änderungen in grauen Spalten fallen beim Rückimport auf (R50).
- A38: Neue Gruppen, Orte, Referate, Qualifikationsarten: Gruppen lassen sich in der Liste anlegen, die übrigen nur im Vereins OS.

**Annahmen aus der Umsetzung** (noch nicht bestätigt)
- A39 [ANNAHME]: Gesundheitliche Einschränkungen stehen nur in der Liste, wenn die Einwilligung „ja“ ist. Das gilt auch in der Oberfläche (GR R11, R24).
- A40 [ANNAHME]: `anwesenheiten.xlsx`, Blatt „Einsätze“, hat zusätzlich die Spalte „Weitere Gruppen“. Ein Einsatz kann mehrere Gruppen haben, sonst ginge das verloren. „Trainer und Helfer“ kennt zusätzlich die Funktion „Gruppenleitung“.
- A41 [ANNAHME]: Beendete Funktionen, Qualifikationen, Trainingszeiten und Verträge stehen in den Listen, wenn sie im laufenden oder vorigen Halbjahr endeten. Aufgelöste Gruppen stehen bei Teilnahmen mit Namen und „(aufgelöst)“, weil ihre Nummer neu vergeben sein kann.
- A42 [ANNAHME]: `materialausleihe.xlsx`: Gebühr und Kaution stehen je Ausleihe einmal beim ersten Stück. Noch nicht bestätigte Anfragen von der Homepage stehen nicht in der Liste.

**Fragen**
- Q-SCL1 entschieden (Product Owner 31.12.2026): Neue Einträge, auf die andere Zeilen verweisen, bekommen eine vorläufige Kennung wie `NEU-1` (R47). Ohne sie wüsste der Rückimport nicht, zu wem ein neuer Vertrag gehört. BK-R9 ist angepasst.
- Q-SCL2 entschieden (Product Owner 31.12.2026): Die Liste der Aktiven zeigt, wann das Führungszeugnis eingesehen und der Ehrenkodex unterschrieben wurde, nur zum Lesen. So ist auch im Ausfall erkennbar, wer eine Gruppe betreuen darf.
- Q-SCL3 entschieden (Product Owner 31.12.2026): Die Spalten nach Abschnitt 4 und den Beispieldateien passen.
