# Stories: Materialausleihe

Stand: 31.12.2026 · Version 0.11 · Kürzel: MA · Status: MVP und Iteration 1a abgestimmt und umgesetzt; Iteration 1b abgestimmt (Annahmen A34–A47 bestätigt 25.12.2026) und umgesetzt; Iteration 2 abgestimmt (Annahmen A58–A66 bestätigt 31.12.2026), Spec in spec.md Teil D
Quellen: 00-steckbrief.md (v1.10), 01-erhebung.md (v0.15, Regeln R1–R7, R19–R26, R33–R45), rollen.md (v1.4), glossar.md (v1.20, Abschnitt „Materialausleihe“), tech-stack.md.
Umfang: Iteration 2 – Verfügbarkeit und Reservierung auf der Homepage (US-MA-37 bis US-MA-44). Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution (US-MA-24 bis US-MA-36). Iteration 1a – Belegungsplan und Ausleihen (US-MA-14 bis US-MA-23). MVP – Bestand: Kategorien, Materialien mit Größen, Anzahl, Foto, Gebühren, Kaution, Prüfabstand und Zusatzfeldern; Stücke mit Zustand, Anschaffungsdatum, Prüfung und Zusatzfeldern; Übersicht mit Suche und Filter. Nicht: Ausleihen und Kalender (Iteration 1), Homepage und Zahlung (Iteration 2), Bibliothek, Lebensdauer.
Änderungen v0.11: Annahmen A58–A66 bestätigt (Product Owner 31.12.2026).
Änderungen v0.10: Stories Iteration 2 als Entwurf (US-MA-37 bis US-MA-44, Regeln R52–R57, Annahmen A58–A66; Product Owner 31.12.2026).
Änderungen v0.9: Gruppen nicht im Scope von 1b (A37 entfällt); nicht abgeholte Ausleihen: Nachfrage per E-Mail und Verschieben ohne neue Zahlung (neu US-MA-36, R51; A42); Ausgabe und Rücknahme setzt auch die Rechtevorlage Materialausleihe zurück (A47); übrige Annahmen bestätigt (Product Owner 25.12.2026). Eingang vorab bestätigen, Rückzahlung bei Absage und automatische Verrechnung ergänzt (Spec Teil C).
Änderungen v0.8: Stories Iteration 1b (US-MA-24 bis US-MA-35, Regeln R46–R50, Annahmen A34–A47; Auftrag Product Owner 25.12.2026). R8, US-MA-01, US-MA-03 und US-MA-04: eine Ausleihgebühr für 3 Wochen statt Gebühr je Tag und je Woche (Product Owner 25.12.2026; umgesetzt mit Pull Request #198).
Änderungen v0.7: US-MA-14: Belegungsplan zeigt einen fortlaufenden Zeitraum von 1, 4 (Standard) oder 8 Wochen, der 3 Tage vor heute bzw. dem gewählten Tag beginnt; „vor“/„zurück“ blättern um eine Woche; Monate stehen über den Tagen, Ausleihen laufen über den Monatswechsel durch (Product Owner 23.12.2026, ersetzt Woche ab Montag und Kalendermonat).
Änderungen v0.6: R10, US-MA-03 und US-MA-04: Nummer eines Stücks frei eingeben (z. B. „KG-01“), im ganzen Bestand eindeutig, änderbar; statt Anzahl und fortlaufender Nummer (Product Owner 23.12.2026).
Änderungen v0.5: Regel R32 und US-MA-11 AK4: Material mit Ausleihen nur aussondern, nicht löschen (Product Owner 23.12.2026).
Änderungen v0.4: Annahmen A15 bis A24 bestätigt (Product Owner 22.12.2026); A18 ergänzt: Der Vorschlag „nächster Mittwoch“ lässt sich von Hand auf ein anderes Datum legen.
Änderungen v0.3: Stories Iteration 1a (US-MA-14 bis US-MA-23, Regeln R27–R31, Annahmen A15–A24) nach der Anforderungsaufnahme vom 22.12.2026 (Steckbrief v1.4, Erhebung v0.9).
Änderungen v0.2: Annahmen A1 bis A7 bestätigt (Product Owner 22.12.2026); Spec v0.1.
Änderungen v0.1: Erster Entwurf (Auftrag Product Owner 22.12.2026).

Beispiele sind fiktiv (Personen, Materialien, Beträge). Name in der Oberfläche: „Materialausleihe“. Testzugänge (fiktiv): **Mia Ausleihe** (Rechtevorlage Materialausleihe), **Gerd Geschäftsstelle** (Geschäftsstelle), **Rita Referentin** (Referent:in, nur lesen).

## Zusätzliche Regeln (Ergänzung zu 01-erhebung.md, Abschnitt D)

- **R8 – Material:** Name und Kategorie sind Pflicht; der Name ist innerhalb einer Kategorie eindeutig („Dieses Material gibt es in der Kategorie schon.“). Ausleihgebühr (gilt für 3 Wochen, Product Owner 25.12.2026) und Kaution sind Beträge ≥ 0 mit zwei Nachkommastellen; die Ausleihgebühr ist Pflicht, die Kaution optional. Bei Material von vor der Umstellung steht „noch nicht eingetragen“, bis der Betrag eingetragen ist.
- **R9 – Größen und Anzahl:** Größen sind optional. Ohne Größen hat das Material eine Anzahl, mit Größen eine Anzahl je Größe (mindestens 1). Größen sind je Material eindeutig.
- **R10 – Stücke:** Beim Anlegen und beim Ergänzen wird je neues Stück dessen Nummer eingegeben (frei, 1–20 Zeichen, z. B. „KG-01“, wie sie auf dem Stück steht); das Stück entsteht mit Zustand „neu“ [ANNAHME]. Eine Nummer gibt es im ganzen Bestand nur einmal (auch bei ausgesonderten Stücken, ohne Groß-/Kleinschreibung); sie lässt sich nachträglich ändern (Product Owner 23.12.2026). Die Anzahl sinkt nur, indem ein Stück ausgesondert wird; Stücke werden nicht gelöscht (Verlauf bleibt).
- **R11 – Verfügbar:** Ein Stück ist verfügbar mit Zustand neu, gut oder gebraucht (R4). „Im Bestand“ = alle Stücke außer ausgesondert.
- **R12 – Zustand:** Jede Änderung des Zustands wird mit Zustand, Bemerkung, Datum und erfassender Person im Verlauf gespeichert. Bei „defekt“ und „ausgesondert“ ist die Bemerkung Pflicht („Bitte beschreibe kurz, was los ist.“) [ANNAHME]. Ein ausgesondertes Stück kann nur die Geschäftsstelle (MA verwalten) zurückholen [ANNAHME].
- **R13 – Prüfung:** Die letzte Prüfung liegt nicht in der Zukunft („Die letzte Prüfung kann nicht in der Zukunft liegen.“). Prüfabstand 1 bis 120 Monate oder leer. Nächste Prüfung = letzte Prüfung + Prüfabstand (R6). Hinweis „bald fällig“ ab 30 Tagen vorher, „überfällig“ ab dem Tag nach der nächsten Prüfung; ausgesonderte Stücke ohne Hinweis. Ohne letzte Prüfung, aber mit Prüfabstand: „nicht geprüft“.
- **R14 – Zusatzfelder:** Name je Material eindeutig; Art Text, Datum oder Zahl; die Art lässt sich nicht mehr ändern, sobald ein Stück einen Wert hat [ANNAHME]. Werte immer am Stück (R7).
- **R15 – Foto:** ein Foto je Material [ANNAHME]; JPG, PNG oder WebP bis 10 MB; wird beim Hochladen auf höchstens 1600 px und etwa 1 MB verkleinert [ANNAHME]. Ablage in Supabase Storage, lesen und schreiben nach denselben Rechten wie das Material (RLS auf `storage.objects`).
- **R16 – Nur lesen ohne Recht:** Mit MA lesen sind Schaltflächen zum Anlegen, Ändern, Aussondern und Löschen nicht sichtbar; die Datenbank lehnt die Aktionen ab („Dafür fehlt dir das Recht.“).
- **R17 – Leere Zustände:** ohne Material „Es ist noch kein Material angelegt.“ (mit Schaltfläche „Material anlegen“, wenn berechtigt); ohne Treffer „Kein Material passt zu deiner Suche.“
- **R18 – Löschen:** Ein Material löschen kann nur die Geschäftsstelle (MA verwalten), nach Bestätigung („Material und alle Stücke endgültig löschen?“); gedacht für falsch angelegte Materialien. Sonst wird ausgesondert. Eine Kategorie lässt sich nur löschen, wenn ihr kein Material zugeordnet ist („Der Kategorie ist noch Material zugeordnet.“).

## Übersicht

| ID | Titel | Priorität | Rechtevorlage | Regeln |
|---|---|---|---|---|
| US-MA-01 | Bestand ansehen und suchen | Must | alle mit MA lesen | R4, R11, R13, R16, R17 |
| US-MA-02 | Kategorien pflegen | Must | Materialausleihe, Geschäftsstelle | R16, R18 |
| US-MA-03 | Material anlegen | Must | Materialausleihe, Geschäftsstelle | R5, R8, R9, R10, R13 |
| US-MA-04 | Material ändern und Stücke ergänzen | Must | Materialausleihe, Geschäftsstelle | R8, R9, R10 |
| US-MA-05 | Foto hinterlegen | Must | Materialausleihe, Geschäftsstelle | R15 |
| US-MA-06 | Zusatzfelder anlegen und am Stück ausfüllen | Must | Materialausleihe, Geschäftsstelle | R7, R14 |
| US-MA-07 | Stücke ansehen und Zustand erfassen | Must | Materialausleihe, Geschäftsstelle (alle lesen) | R11, R12 |
| US-MA-08 | Anschaffung und Prüfung erfassen | Must | Materialausleihe, Geschäftsstelle | R6, R13 |
| US-MA-09 | Fällige Prüfungen finden | Must | alle mit MA lesen | R13 |
| US-MA-10 | Stück aussondern | Must | Materialausleihe, Geschäftsstelle | R10, R12 |
| US-MA-11 | Material löschen | Should | Geschäftsstelle | R18, R32 |
| US-MA-12 | Rechte und Startwerte | Must | Admin (Migration) | R16 |
| US-MA-13 | Testdaten | Must | – (Seed) | – |

---

### US-MA-01: Bestand ansehen und suchen
**Als** Nutzer mit „Materialausleihe lesen“ (alle Rechtevorlagen)
**möchte ich** auf der Seite „Materialausleihe“ alle Materialien mit Foto, Kategorie, Größen, verfügbaren Stücken, Ausleihgebühr und Kaution sehen, suchen und filtern,
**damit** ich ohne die Excel-Liste weiß, was die Sektion hat und was verfügbar ist.
**Priorität:** Must · **Regeln:** R4, R11, R13, R16, R17 · **Abhängig von:** US-MA-12

**Akzeptanzkriterien**
- AK1: Gegeben Material „Kindergurt“ (Kategorie Klettergurt) mit Größe S: 3 Stücke (davon 1 defekt) und Größe L: 5 Stücke, wenn Rita die Übersicht öffnet, dann sieht sie eine Zeile „Kindergurt“ mit Kategorie, Foto, „verfügbar 7 von 8“, Größe S „2 von 3“, Größe L „5 von 5“, Ausleihgebühr und Kaution.
- AK2: Gegeben mehrere Materialien, wenn Rita „gurt“ in die Suche eingibt, dann sieht sie alle Materialien, deren Name, Kategorie oder Beschreibung „gurt“ enthält (ohne Groß- und Kleinschreibung).
- AK3: Gegeben Filter Kategorie „Helm“ und „nur verfügbare“, dann sieht Rita nur Helme mit mindestens einem verfügbaren Stück; Filter „Prüfung fällig“ siehe US-MA-09.
- AK4: Gegeben Rita (nur lesen), dann sieht sie keine Schaltflächen zum Anlegen oder Ändern; ein direkter Schreibversuch über die API wird abgelehnt („Dafür fehlt dir das Recht.“) (Rechte-Fall).
- AK5: Gegeben kein Material, dann steht „Es ist noch kein Material angelegt.“; gegeben eine Suche ohne Treffer, dann „Kein Material passt zu deiner Suche.“ (Fehlerfall/leerer Zustand).
- AK6: Gegeben ein Bildschirm mit 375 px Breite, dann ist die Übersicht als Liste von Karten ohne waagrechtes Scrollen lesbar.

**Nicht Teil dieser Story:** Verfügbarkeit in einem Zeitraum (Iteration 1), Anzeige auf der Homepage (Iteration 2).

### US-MA-02: Kategorien pflegen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** Kategorien anlegen, umbenennen und löschen,
**damit** der Bestand beliebig erweiterbar und übersichtlich gruppiert ist.
**Priorität:** Must · **Regeln:** R16, R18 · **Abhängig von:** US-MA-12

**Akzeptanzkriterien**
- AK1: Gegeben Mia, wenn sie die Kategorie „Steigeisen“ anlegt, dann steht sie in der Auswahl beim Material und im Filter.
- AK2: Gegeben die Kategorie „Klettergurt“ existiert, wenn Mia eine zweite „klettergurt“ anlegt, dann erscheint „Diese Kategorie gibt es schon.“ (Fehlerfall).
- AK3: Gegeben der Kategorie „Helm“ ist Material zugeordnet, wenn Mia sie löschen will, dann erscheint „Der Kategorie ist noch Material zugeordnet.“; eine leere Kategorie wird nach Bestätigung gelöscht.
- AK4: Gegeben Rita (nur lesen), dann kann sie keine Kategorie anlegen; die Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** Unterkategorien.

### US-MA-03: Material anlegen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** ein Material mit Name, Kategorie, Beschreibung, Größen mit den Nummern ihrer Stücke, Ausleihgebühr, Kaution und Prüfabstand anlegen,
**damit** ich den Bestand aus der Excel-Liste von Hand übertragen kann.
**Priorität:** Must · **Regeln:** R5, R8, R9, R10, R13 · **Abhängig von:** US-MA-02

**Akzeptanzkriterien**
- AK1: Gegeben Mia, wenn sie „Kindergurt“, Kategorie Klettergurt, Größen S (Nummern KG-01 bis KG-03) und L (KG-04 bis KG-08), Ausleihgebühr 10,00 €, Kaution 50,00 €, Prüfabstand 12 Monate speichert, dann gibt es das Material mit 8 Stücken mit genau diesen Nummern, alle im Zustand „neu“.
- AK2: Gegeben „Lawinenschaufel“ ohne Größen mit den Nummern LS-01 bis LS-04, dann entstehen 4 Stücke ohne Größe.
- AK2a: Gegeben die Nummer KG-01 gibt es schon (bei irgendeinem Material) oder sie steht zweimal in der Eingabe, dann wird nicht gespeichert: „Die Nummer KG-01 gibt es schon bei Kindergurt.“ bzw. „Die Nummer KG-01 steht doppelt in deiner Eingabe.“ (Fehlerfall, R10).
- AK3: Gegeben ein Material ohne Name, ohne Kategorie, ohne Ausleihgebühr oder ohne Nummer eines Stücks, dann wird nicht gespeichert und das Feld markiert („Bitte gib … an.“) (Fehlerfall).
- AK4: Gegeben „Kindergurt“ in Klettergurt existiert, wenn Mia ein zweites „Kindergurt“ in Klettergurt anlegt, dann erscheint „Dieses Material gibt es in der Kategorie schon.“ (Fehlerfall).
- AK5: Gegeben Rita (nur lesen), dann lehnt die Datenbank das Anlegen ab (Rechte-Fall).

**Nicht Teil dieser Story:** Foto (US-MA-05), Zusatzfelder (US-MA-06), Übernahme per Skript (nicht im Scope).

### US-MA-04: Material ändern und Stücke ergänzen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** die Angaben eines Materials ändern, eine Größe ergänzen, Stücke ergänzen und die Nummer eines Stücks ändern,
**damit** der Bestand nach Neuanschaffungen und Preisänderungen stimmt.
**Priorität:** Must · **Regeln:** R8, R9, R10 · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben „Kindergurt“ mit 8 Stücken, wenn Mia bei Größe L die Stücke KG-09 und KG-10 ergänzt, dann entstehen sie mit Größe L und Zustand „neu“.
- AK2: Gegeben Mia ergänzt die Größe M mit KG-11 und KG-12, dann entstehen die Stücke mit Größe M.
- AK2a: Gegeben ein Stück mit der Nummer 3, wenn Mia „Nummer ändern“ wählt und KG-03 einträgt, dann trägt das Stück die neue Nummer; eine schon vergebene Nummer wird abgelehnt (R10).
- AK3: Gegeben Mia ändert die Ausleihgebühr auf 12,00 €, dann zeigt die Übersicht den neuen Betrag.
- AK4: Gegeben Mia will weniger Stücke, dann geht das beim Bearbeiten nicht und es erscheint der Hinweis „Weniger Stücke? Sondere das Stück aus.“ (Fehlerfall, R10).
- AK5: Gegeben eine Größe hat noch Stücke im Bestand, wenn Mia sie entfernen will, dann erscheint „Zu dieser Größe gibt es noch Stücke.“ (Fehlerfall).
- AK6: Gegeben Rita (nur lesen), dann lehnt die Datenbank Änderungen ab (Rechte-Fall).

**Nicht Teil dieser Story:** Historie von Preisänderungen (die Beträge einer Ausleihe stehen ab der Ausgabe fest, R36).

### US-MA-05: Foto hinterlegen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** zu einem Material ein Foto hochladen, ersetzen oder entfernen, auch direkt mit der Kamera des Handys,
**damit** alle sehen, wie das Material aussieht.
**Priorität:** Must · **Regeln:** R15 · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben Mia lädt ein JPG mit 6 MB hoch, dann wird es verkleinert gespeichert und erscheint in Übersicht und Detail.
- AK2: Gegeben ein vorhandenes Foto, wenn Mia ein neues hochlädt, dann ersetzt es das alte; das alte wird gelöscht.
- AK3: Gegeben eine PDF-Datei oder ein Bild über 10 MB, dann erscheint „Bitte lade ein Foto (JPG, PNG oder WebP) bis 10 MB hoch.“ (Fehlerfall).
- AK4: Gegeben Rita (nur lesen), dann sieht sie das Foto, kann aber keines hochladen; Storage lehnt den Upload ab (Rechte-Fall).
- AK5: Gegeben ein Material ohne Foto, dann zeigt die Übersicht ein neutrales Platzhalterbild.

**Nicht Teil dieser Story:** mehrere Fotos je Material, Fotos je Stück.

### US-MA-06: Zusatzfelder anlegen und am Stück ausfüllen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** an einem Material frei benannte Zusatzfelder (Text, Datum oder Zahl) anlegen und für jedes Stück ausfüllen,
**damit** ich weitere Angaben wie in einer zusätzlichen Excel-Spalte führen kann.
**Priorität:** Must · **Regeln:** R7, R14 · **Abhängig von:** US-MA-03, US-MA-07

**Akzeptanzkriterien**
- AK1: Gegeben Material „LVS-Gerät Test“ mit 4 Stücken, wenn Mia das Zusatzfeld „Seriennummer“ (Text) anlegt, dann erscheint es als Spalte in der Liste der Stücke und ist je Stück ausfüllbar; Mia trägt bei Stück Nr. 2 „SN-TEST-0002“ ein.
- AK2: Gegeben Zusatzfeld „Batterie gewechselt“ (Datum), wenn Mia „gestern“ als Text eingibt, dann erscheint „Bitte gib ein Datum ein.“; bei Art Zahl „Bitte gib eine Zahl ein.“ (Fehlerfall).
- AK3: Gegeben „Seriennummer“ existiert am Material, wenn Mia ein zweites Feld „Seriennummer“ anlegt, dann erscheint „Dieses Zusatzfeld gibt es schon.“ (Fehlerfall).
- AK4: Gegeben ein Stück hat einen Wert, wenn Mia die Art des Felds ändern will, dann ist die Art gesperrt (R14); umbenennen und löschen (mit Bestätigung, Werte gehen verloren) sind möglich.
- AK5: Gegeben Rita (nur lesen), dann sieht sie die Zusatzfelder und Werte, kann sie aber nicht ändern (Rechte-Fall).

**Nicht Teil dieser Story:** Pflichtfelder, Auswahllisten als Art, Werte für das ganze Material.

### US-MA-07: Stücke ansehen und Zustand erfassen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** im Detail eines Materials alle Stücke mit Nummer, Größe, Zustand, Anschaffung, Prüfung und Zusatzfeldern sehen und den Zustand eines Stücks ändern,
**damit** zum Beispiel ein defekter Helm nicht mehr als verfügbar zählt.
**Priorität:** Must · **Regeln:** R11, R12 · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben „Helm Test“ mit 5 Stücken, wenn Mia bei Stück Nr. 3 den Zustand auf „defekt“ mit Bemerkung „Riss in der Schale“ setzt, dann zeigt die Übersicht „verfügbar 4 von 5“.
- AK2: Gegeben Stück Nr. 3, wenn Mia den Verlauf öffnet, dann sieht sie alle Zustände mit Datum, Bemerkung und erfassender Person (neueste oben).
- AK3: Gegeben Zustand „defekt“ ohne Bemerkung, dann erscheint „Bitte beschreibe kurz, was los ist.“ (Fehlerfall).
- AK4: Gegeben Rita (nur lesen), dann sieht sie Stücke und Verlauf, aber keine Schaltfläche zum Ändern; die Datenbank lehnt ab (Rechte-Fall).
- AK5: Gegeben 375 px Breite, dann sind die Stücke als Liste mit Nummer, Größe und Zustand bedienbar, Zusatzfelder im aufgeklappten Stück.

**Nicht Teil dieser Story:** Zustand bei Rückgabe einer Ausleihe (Iteration 1).

### US-MA-08: Anschaffung und Prüfung erfassen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** je Stück das Anschaffungsdatum und das Datum der letzten Prüfung erfassen, auch für mehrere Stücke auf einmal,
**damit** das Modul die nächste Prüfung aus dem Prüfabstand des Materials berechnet.
**Priorität:** Must · **Regeln:** R6, R13 · **Abhängig von:** US-MA-07

**Akzeptanzkriterien**
- AK1: Gegeben „Kindergurt“ mit Prüfabstand 12 Monate, wenn Mia bei Stück Nr. 4 die letzte Prüfung 01.05.2026 einträgt, dann zeigt das Stück „nächste Prüfung 01.05.2027“.
- AK2: Gegeben Mia markiert die Stücke Nr. 1–8 und trägt „Prüfung durchgeführt am 15.12.2026“ ein, dann haben alle 8 Stücke diese letzte Prüfung (außer ausgesonderten).
- AK3: Gegeben Mia ändert den Prüfabstand des Materials auf 6 Monate, dann wird die nächste Prüfung aller Stücke neu berechnet.
- AK4: Gegeben eine letzte Prüfung in der Zukunft, dann erscheint „Die letzte Prüfung kann nicht in der Zukunft liegen.“; Prüfabstand 0 oder über 120 Monate wird abgelehnt (Fehlerfall).
- AK5: Gegeben Rita (nur lesen), dann sieht sie Anschaffung und Prüfung, kann sie aber nicht ändern (Rechte-Fall).

**Nicht Teil dieser Story:** Prüfprotokoll mit Prüfer:in und Ergebnis [ANNAHME: später], Lebensdauer.

### US-MA-09: Fällige Prüfungen finden
**Als** Nutzer mit „Materialausleihe lesen“
**möchte ich** sehen, welche Stücke bald zu prüfen oder überfällig sind,
**damit** keine Schutzausrüstung ungeprüft ausgegeben wird.
**Priorität:** Must · **Regeln:** R13 · **Abhängig von:** US-MA-08

**Akzeptanzkriterien**
- AK1: Gegeben heute 22.12.2026 und Stück mit nächster Prüfung 10.01.2027, dann zeigt es den Hinweis „bald fällig“; mit 01.12.2026 „überfällig“; das Material in der Übersicht trägt den Hinweis, sobald ein Stück betroffen ist.
- AK2: Gegeben Filter „Prüfung fällig“, dann sieht Rita alle Materialien mit mindestens einem bald fälligen, überfälligen oder nicht geprüften Stück und die Anzahl je Hinweis.
- AK3: Gegeben ein ausgesondertes Stück mit überfälliger Prüfung, dann erscheint kein Hinweis (Fehlerfall: kein falscher Alarm).
- AK4: Gegeben ein Material ohne Prüfabstand, dann gibt es keine Hinweise zur Prüfung.

**Nicht Teil dieser Story:** E-Mail-Erinnerung über SC [ANNAHME: später].

### US-MA-10: Stück aussondern
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** ein Stück mit Grund aussondern,
**damit** es nicht mehr im Bestand zählt, der Verlauf aber erhalten bleibt.
**Priorität:** Must · **Regeln:** R10, R12 · **Abhängig von:** US-MA-07

**Akzeptanzkriterien**
- AK1: Gegeben „Helm Test“ mit 5 Stücken, wenn Mia Stück Nr. 3 mit Grund „Sturz, Schale gebrochen“ aussondert, dann zeigt die Übersicht „verfügbar 4 von 4“ und Stück Nr. 3 erscheint nur unter „ausgesonderte Stücke anzeigen“.
- AK2: Gegeben Aussondern ohne Grund, dann erscheint „Bitte beschreibe kurz, was los ist.“ (Fehlerfall).
- AK3: Gegeben ein ausgesondertes Stück, wenn Mia es zurückholen will, dann ist das nicht möglich; Gerd (Geschäftsstelle) kann es mit Bemerkung auf „gebraucht“ zurücksetzen (Rechte-Fall).
- AK4: Gegeben alle Stücke eines Materials sind ausgesondert, dann erscheint das Material nur noch mit Filter „ausgesondertes Material anzeigen“.

**Nicht Teil dieser Story:** Verkauf oder Entsorgung des Stücks.

### US-MA-11: Material löschen
**Als** Nutzer mit Rechtevorlage Geschäftsstelle (MA verwalten)
**möchte ich** ein falsch angelegtes Material samt Stücken endgültig löschen,
**damit** Fehler bei der Erfassung keine Leichen im Bestand hinterlassen.
**Priorität:** Should · **Regeln:** R18, R32 (ab Iteration 1a) · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben Gerd, wenn er bei „Kindergurt (doppelt)“ „löschen“ wählt und „Material und alle Stücke endgültig löschen?“ bestätigt, dann sind Material, Stücke, Verlauf, Zusatzfelder und Foto gelöscht.
- AK2: Gegeben Mia (bearbeiten), dann sieht sie keine Schaltfläche „löschen“; die Datenbank lehnt ab (Rechte-Fall).
- AK3: Gegeben Gerd bricht die Bestätigung ab, dann bleibt alles erhalten (Fehlerfall).
- AK4 (ab Iteration 1a): Gegeben ein Stück von „Helm Test“ war schon ausgeliehen, wenn Gerd das Material löschen will, dann erscheint „Dieses Material war schon ausgeliehen. Sondere die Stücke aus, statt es zu löschen.“ und alles bleibt erhalten (Fehlerfall).

### US-MA-12: Rechte und Startwerte
**Als** Admin
**möchte ich** das Modul MA mit der neuen Rechtevorlage „Materialausleihe“ und Startwerten vorfinden,
**damit** ich den Ehrenamtlichen der Ausleihe einen Zugang mit passenden Rechten geben kann.
**Priorität:** Must · **Regeln:** R16 · **Abhängig von:** Kern der Administration

**Akzeptanzkriterien**
- AK1: Gegeben die Migration ist eingespielt, dann gibt es das Modul MA (Name „Materialausleihe“) und die Rechtevorlage „Materialausleihe“ mit MA bearbeiten, Reichweite alle [ANNAHME].
- AK2: Startwerte [ANNAHME]: Geschäftsstelle MA verwalten; Admin, Referent:in, Freigabe Touren und Kurse, Vorstand und alle übrigen Vorlagen MA lesen (Product Owner 22.12.2026: alle dürfen den Bestand lesen).
- AK3: Gegeben eine Person mit Login-Adresse @dav-leipzig.de, wenn der Admin ihr die Vorlage „Materialausleihe“ zuweist, dann kann sie nach der Anmeldung Material anlegen.
- AK4: Gegeben ein Zugang ohne Recht auf MA, dann ist der Menüpunkt „Materialausleihe“ nicht sichtbar und die Datenbank liefert keine Daten (Rechte-Fall).
- AK5: Jede Tabelle des Moduls (`ma_`) hat RLS; Rechte nur an `authenticated`, nie an `anon`.

**Nicht Teil dieser Story:** Rechte für Ausleihende ohne Zugang (Iteration 2).

### US-MA-13: Testdaten
**Als** Entwickler:in
**möchte ich** fiktive Testdaten für TEST und den lokalen Stack,
**damit** alle Stories ohne Echtdaten prüfbar sind.
**Priorität:** Must · **Regeln:** – · **Abhängig von:** US-MA-12

**Akzeptanzkriterien**
- AK1: `supabase/seed.sql` enthält die Kategorien Klettergurt, Helm, LVS-Gerät, Lawinenschaufel, Lawinensonde, Steigeisen, Klettersteigset und 6–8 fiktive Materialien, darunter „Kindergurt“ mit Größen S und L, ein Material mit Zusatzfeld „Seriennummer“, ein defektes, ein ausgesondertes Stück sowie je ein Stück mit bald fälliger und überfälliger Prüfung (relativ zum Datum des Seed-Laufs).
- AK2: Testzugang „Mia Ausleihe“ mit Rechtevorlage Materialausleihe (`@dav-leipzig.de`-Testadresse wie bei den übrigen Testzugängen).
- AK3: Der Seed bricht bei PROD ab (seed.sh) (Fehlerfall).

**Nicht Teil dieser Story:** Fotos im Seed (Platzhalter genügt).

---

## Iteration 1a – Belegungsplan und Ausleihen (abgestimmt v0.4)

Quellen: 00-steckbrief.md v1.4 (Iteration 1), 01-erhebung.md v0.9 (R19–R26). Weitere fiktive Personen: **Erik Ehrenamt** (Aktiver, Ehrenamtsstatus aktiv, ohne Zugang), **Paula Probe** (Mitglied, paula.probe@example.test).

### Zusätzliche Regeln Iteration 1a (Ergänzung zu R19–R26)

- **R27 – Belegt:** Ein Stück ist an einem Tag belegt, wenn eine nicht abgesagte Ausleihe es von Ausgabedatum bis Rückgabedatum (einschließlich) enthält. Am Rückgabetag einer Ausleihe darf eine neue Ausleihe beginnen (Q-MA31); die Überschneidung prüft die Datenbank („Stück Nr. 3 ist vom 13.01. bis 20.01. schon ausgeliehen.“).
- **R28 – Ändern und absagen:** Eine Ausleihe lässt sich ändern und absagen, solange ihr Rückgabedatum nicht vorbei ist [ANNAHME]; danach bleibt sie unverändert (bis Iteration 1b sie als zurückgegeben führt). Abgesagte Ausleihen bleiben im Verlauf sichtbar, blocken aber nichts.
- **R29 – Namen:** Name und E-Mail-Adresse der Ausleihenden sehen nur Nutzer mit MA bearbeiten oder verwalten; mit MA lesen zeigt der Belegungsplan „belegt“ ohne Namen (Q-MA33). Die Datenbank liefert die Namen nicht aus (nicht nur die Oberfläche).
- **R30 – Aktive wählen:** Zur Auswahl stehen Personen mit Ehrenamtsstatus „aktiv“ (R1), mit Name und Funktion; die Auswahl geht über eine Datenbankfunktion, die nur Name und Funktion liefert, auch ohne Recht auf das Ehrenamtsmanagement [ANNAHME].
- **R31 – Zählung:** Eine Ausleihe zählt in der Häufigkeit (R25), sobald ihr Ausgabedatum erreicht und sie nicht abgesagt ist [ANNAHME, ab Iteration 1b: sobald ausgegeben]. Ausgeliehene Tage = Rückgabedatum − Ausgabedatum + 1.
- **R32 – Löschen mit Ausleihen:** Ein Material, das schon Ausleihen hat, lässt sich nicht löschen, auch nicht durch die Geschäftsstelle. Seine Stücke werden ausgesondert (Product Owner 23.12.2026; ergänzt R18).

### Übersicht Iteration 1a

| ID | Titel | Priorität | Rechtevorlage | Regeln |
|---|---|---|---|---|
| US-MA-14 | Belegungsplan ansehen | Must | alle mit MA lesen (Namen nur bearbeiten) | R27, R29 |
| US-MA-15 | Freie Stücke für einen Zeitraum finden | Must | alle mit MA lesen | R20, R27 |
| US-MA-16 | Ausleihe anlegen | Must | Materialausleihe, Geschäftsstelle | R19–R21, R23, R27, R30 |
| US-MA-17 | Ausleihe ändern | Must | Materialausleihe, Geschäftsstelle | R21, R27, R28 |
| US-MA-18 | Ausleihe absagen | Must | Materialausleihe, Geschäftsstelle | R28 |
| US-MA-19 | Ausfall eines gebuchten Stücks erkennen | Must | Materialausleihe, Geschäftsstelle | R22 |
| US-MA-20 | Anschaffungspreis erfassen | Should | Materialausleihe, Geschäftsstelle | R26 |
| US-MA-21 | Häufigkeit der Ausleihen sehen | Should | alle mit MA lesen | R25, R31 |
| US-MA-22 | Personendaten nach 6 Monaten unkenntlich machen | Must | – (täglicher Job) | R24 |
| US-MA-23 | Rechte und Testdaten Iteration 1a | Must | Admin (Migration), Seed | R29 |

### US-MA-14: Belegungsplan ansehen
**Als** Nutzer mit MA lesen (Ehrenamtliche, Geschäftsstelle, übrige Nutzer)
**möchte ich** einen Belegungsplan mit den Stücken als Zeilen und den Tagen als Spalten sehen und über Wochen und Monate hinweg blättern,
**damit** ich ohne den Excel-Kalender sehe, wann welches Stück ausgeliehen ist.
**Priorität:** Must · **Regeln:** R27, R29 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben „LVS-Gerät Test“ mit Stücken Nr. 1–4 und einer Ausleihe von Nr. 3 vom Mi 13.01. bis Mi 20.01.2027 für Paula Probe, wenn Mia den Plan in der Ansicht „4 Wochen“ zum 10.01.2027 öffnet, dann ist bei Nr. 3 der Balken vom 13. bis 20. mit „Paula Probe“ und „13.01.–20.01.“ zu sehen.
- AK2: Gegeben heute Do 24.12.2026 und die Ansicht „4 Wochen“ (Standard), dann zeigt der Plan fortlaufend 28 Tage vom 21.12.2026 bis 17.01.2027 (Beginn 3 Tage vor heute); „1 Woche“ zeigt 7 Tage, „8 Wochen“ 56 Tage, jeweils ab 3 Tagen vor dem gewählten Tag. „vor“ und „zurück“ verschieben den Plan um eine Woche; „Heute“ springt zurück; über ein Datumsfeld springt sie zu einem beliebigen Tag, der dann an 4. Stelle steht.
- AK8: Gegeben eine Ausleihe vom 23.12.2026 bis 05.01.2027, dann läuft der Balken über den Monatswechsel durch; über den Tagen stehen die Monate („Dezember 2026“, „Januar 2027“), der Monatswechsel ist mit einem Strich markiert. Reicht eine Ausleihe über den Rand des Plans hinaus, zeigt der Balken einen Pfeil und „seit 14.12.“ bzw. „bis 22.01.“.
- AK3: Gegeben Filter Kategorie „LVS-Gerät“ oder Auswahl einzelner Materialien, dann zeigt der Plan nur deren Stücke; defekte und ausgesonderte Stücke sind als solche gekennzeichnet, ausgesonderte nur mit Schalter „ausgesonderte zeigen“.
- AK4: Gegeben Rita (nur lesen), dann sieht sie den Balken bei Nr. 3 als „belegt“ ohne Namen; ein direkter Abruf über die API liefert keine Namen oder E-Mail-Adressen (Rechte-Fall).
- AK5: Gegeben ein Klick auf einen Balken (mit MA bearbeiten), dann öffnet sich die Ausleihe mit Ausleihender:m, allen Stücken und Zeitraum.
- AK6: Gegeben 375 px Breite, dann zeigt der Plan standardmäßig die Woche, ohne waagrechtes Scrollen der ganzen Seite [ANNAHME].
- AK7: Gegeben keine Ausleihe im Zeitraum, dann sind alle Stücke frei; gegeben kein Material, dann „Es ist noch kein Material angelegt.“ (leerer Zustand).

**Nicht Teil dieser Story:** Pakete (Iteration 1c), Ausgabe und Rücknahme (Iteration 1b), Anzeige auf der Homepage (Iteration 2).

### US-MA-15: Freie Stücke für einen Zeitraum finden
**Als** Nutzer mit MA lesen
**möchte ich** einen Zeitraum wählen und je Material sehen, welche Stücke darin frei sind,
**damit** ich eine Anfrage per E-Mail schnell beantworten kann.
**Priorität:** Must · **Regeln:** R20, R27 · **Abhängig von:** US-MA-14

**Akzeptanzkriterien**
- AK1: Gegeben Nr. 3 ist vom 13.01. bis 20.01. ausgeliehen, wenn Mia den Zeitraum 15.01.–17.01. wählt, dann zeigt „LVS-Gerät Test“ „frei 3 von 4“ (Nr. 1, 2, 4); bei Größen je Größe (z. B. Kindergurt S „2 von 3“).
- AK2: Gegeben Zeitraum 20.01.–27.01., dann ist Nr. 3 frei (Rückgabetag = Ausgabetag, Q-MA31).
- AK3: Gegeben Nr. 2 defekt, dann zählt Nr. 2 nie als frei.
- AK4: Gegeben Rückgabe vor Ausgabe, dann „Die Rückgabe kann nicht vor der Ausgabe liegen.“ (Fehlerfall).
- AK5: Gegeben ein gewählter Zeitraum mit freien Stücken und MA bearbeiten, dann führt „Ausleihe anlegen“ mit Zeitraum und gewählten Stücken zu US-MA-16.

**Nicht Teil dieser Story:** Pakete, Vorschlag von Alternativen bei keinem freien Stück.

### US-MA-16: Ausleihe anlegen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** eine Ausleihe mit ausleihender Person, einem oder mehreren bestimmten Stücken und Zeitraum anlegen,
**damit** die Stücke in dem Zeitraum geblockt sind und niemand sie doppelt vergibt.
**Priorität:** Must · **Regeln:** R19, R20, R21, R23, R27, R30 · **Abhängig von:** US-MA-15

**Akzeptanzkriterien**
- AK1: Gegeben Mia wählt Mitglied mit Name „Paula Probe“ und E-Mail „paula.probe@example.test“, Zeitraum Mi 13.01.–Mi 20.01.2027 und die Stücke LVS-Gerät Test Nr. 3, Lawinenschaufel Test Nr. 1, Lawinensonde Test Nr. 2, wenn sie speichert, dann entsteht eine Ausleihe „reserviert“ und alle drei Stücke erscheinen im Belegungsplan belegt.
- AK2: Gegeben Mia wählt „Aktive:r“, wenn sie „Erik“ tippt, dann schlägt das Modul Erik Ehrenamt (mit Funktion) vor; Name und E-Mail werden nicht von Hand erfasst. Personen ohne Ehrenamtsstatus „aktiv“ erscheinen nicht.
- AK3: Gegeben Nr. 3 ist vom 13.01. bis 20.01. ausgeliehen, wenn Gerd eine zweite Ausleihe mit Nr. 3 vom 18.01. bis 25.01. speichert, dann „Stück Nr. 3 ist vom 13.01. bis 20.01. schon ausgeliehen.“ und nichts wird gespeichert; auch zwei gleichzeitige Speichervorgänge führen nie zu einer Doppelbelegung (Prüfung in der Datenbank) (Fehlerfall).
- AK4: Gegeben fehlende Angaben, dann „Bitte gib an, für wen die Ausleihe ist.“, „Bitte wähle mindestens ein Stück.“, „Bitte gib eine gültige E-Mail-Adresse ein.“, „Die Ausgabe kann nicht in der Vergangenheit liegen.“ (Fehlerfälle).
- AK5: Gegeben ein defektes oder ausgesondertes Stück, dann lässt es sich nicht wählen.
- AK6: Gegeben ein Ausgabedatum an einem anderen Tag als Mittwoch, dann ist das erlaubt (Q-MA24); vorgeschlagen ist der nächste Mittwoch, von Hand auf jedes andere Datum änderbar (A18).
- AK7: Gegeben Rita (nur lesen), dann gibt es keine Schaltfläche „Ausleihe anlegen“; die Datenbank lehnt ab („Dafür fehlt dir das Recht.“) (Rechte-Fall).
- AK8: Gegeben 375 px Breite, dann ist das Anlegen in einer Spalte bedienbar.

**Nicht Teil dieser Story:** Gebühr und Kaution (Iteration 1b), Pakete (Iteration 1c), Bestätigung per E-Mail an das Mitglied, Prüfung der Mitgliedschaft.

### US-MA-17: Ausleihe ändern
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** Zeitraum, Stücke, Bemerkung und ausleihende Person einer Ausleihe ändern,
**damit** ich Verschiebungen oder einen Tausch (z. B. anderes LVS-Gerät) abbilden kann.
**Priorität:** Must · **Regeln:** R21, R27, R28 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben die Ausleihe von Paula vom 13.01. bis 20.01., wenn Mia das Rückgabedatum auf 27.01. verschiebt und Nr. 3 frei ist, dann ist Nr. 3 bis 27.01. belegt.
- AK2: Gegeben Nr. 3 ist ab 22.01. für eine andere Ausleihe belegt, wenn Mia auf 27.01. verlängert, dann „Stück Nr. 3 ist vom 22.01. bis … schon ausgeliehen.“ (Fehlerfall); sie kann Nr. 3 gegen das freie Nr. 4 tauschen.
- AK3: Gegeben eine Ausleihe mit vergangenem Rückgabedatum, dann ist „Ändern“ nicht möglich (R28) [ANNAHME].
- AK4: Gegeben Rita (nur lesen), dann keine Schaltfläche, Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** Verlauf der Änderungen einer Ausleihe [ANNAHME: nur „geändert am / von“].

### US-MA-18: Ausleihe absagen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** eine Ausleihe absagen,
**damit** die Stücke wieder frei sind, die Absage aber nachvollziehbar bleibt.
**Priorität:** Must · **Regeln:** R28 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben die Ausleihe von Paula, wenn Mia „Absagen“ wählt und bestätigt („Ausleihe absagen? Die Stücke werden wieder frei.“), optional mit Grund, dann ist sie „abgesagt“ und Nr. 3 ist im Zeitraum frei.
- AK2: Gegeben eine abgesagte Ausleihe, dann erscheint sie nicht im Belegungsplan, aber in einer Liste der Ausleihen mit Filter „abgesagte zeigen“ [ANNAHME].
- AK3: Gegeben Rita (nur lesen), dann keine Schaltfläche, Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** endgültiges Löschen einer Ausleihe (nur über US-MA-22).

### US-MA-19: Ausfall eines gebuchten Stücks erkennen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** sehen, wenn ein Stück einer künftigen Ausleihe defekt oder ausgesondert wurde,
**damit** ich rechtzeitig ein anderes Stück einplane.
**Priorität:** Must · **Regeln:** R22 · **Abhängig von:** US-MA-16, US-MA-07

**Akzeptanzkriterien**
- AK1: Gegeben Nr. 3 ist ab 13.01. ausgeliehen, wenn Mia Nr. 3 am 05.01. auf „defekt“ setzt, dann zeigt der Belegungsplan die Ausleihe mit dem Hinweis „Stück fällt aus“, und die Ausleihe zeigt ihn beim betroffenen Stück.
- AK2: Gegeben mindestens eine solche Ausleihe, dann zeigt die Startseite bei MA bearbeiten „1 Ausleihe mit ausgefallenem Stück“ mit Link; nach dem Tausch (US-MA-17) verschwindet der Hinweis.
- AK3: Gegeben Mia setzt ein Stück mit künftiger Ausleihe auf defekt, dann weist der Dialog vorher darauf hin („Stück Nr. 3 ist ab 13.01. ausgeliehen.“), verhindert es aber nicht [ANNAHME].
- AK4: Gegeben Rita (nur lesen), dann kein Hinweis auf der Startseite.

**Nicht Teil dieser Story:** automatischer Tausch, Benachrichtigung des Mitglieds.

### US-MA-20: Anschaffungspreis erfassen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** je Stück den Anschaffungspreis erfassen,
**damit** ich später die Wirtschaftlichkeit berechnen kann.
**Priorität:** Should · **Regeln:** R26 · **Abhängig von:** US-MA-08

**Akzeptanzkriterien**
- AK1: Gegeben „Helm Test“ mit 5 Stücken, wenn Mia bei Nr. 1 „40,00“ einträgt, dann zeigt das Stück 40,00 €.
- AK2: Gegeben Mia legt ein Material an oder erhöht die Anzahl, dann kann sie einen Anschaffungspreis für alle neuen Stücke vorgeben [ANNAHME].
- AK3: Gegeben „-5“ oder „abc“, dann „Bitte gib einen Betrag ab 0 ein.“ (Fehlerfall).
- AK4: Gegeben Rita (nur lesen), dann sieht sie den Preis [ANNAHME], kann ihn aber nicht ändern (Rechte-Fall).

**Nicht Teil dieser Story:** Abschreibung, Buchhaltung (DATEV).

### US-MA-21: Häufigkeit der Ausleihen sehen
**Als** Nutzer mit MA lesen (z. B. Product Owner, Geschäftsstelle)
**möchte ich** je Stück, Material und Kategorie sehen, wie oft und wie viele Tage ausgeliehen wurde,
**damit** ich erkenne, welche Kategorien sich lohnen, und später die Wirtschaftlichkeit rechne.
**Priorität:** Should · **Regeln:** R25, R31 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben Helm Nr. 1 war 10-mal je 3 Tage ausgeliehen (davon 1 abgesagt), dann zeigt das Stück „9 Ausleihen, 27 Tage“.
- AK2: Gegeben eine Auswertungsseite mit Zeitraum (Standard: laufendes Jahr), dann zeigt sie je Kategorie und Material Anzahl Ausleihen, ausgeliehene Tage, Anzahl Stücke im Bestand und Summe der Anschaffungspreise; sortierbar [ANNAHME].
- AK3: Gegeben eine Ausleihe, deren Personendaten unkenntlich sind (US-MA-22), dann zählt sie weiter mit.
- AK4: Gegeben Stücke ohne Anschaffungspreis, dann zeigt die Summe einen Hinweis „Preis fehlt bei 2 Stücken“.

**Nicht Teil dieser Story:** Einnahmen aus Gebühren und Überschuss (Iteration 1b), Export.

### US-MA-22: Personendaten nach 6 Monaten unkenntlich machen
**Als** Geschäftsstelle (Datenschutz)
**möchte ich**, dass Name, E-Mail-Adresse und der Verweis auf die Person 6 Monate nach dem Rückgabedatum automatisch entfernt werden,
**damit** wir nicht länger als nötig Personendaten speichern.
**Priorität:** Must · **Regeln:** R24 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben eine Ausleihe mit Rückgabedatum 20.01.2027, wenn der tägliche Job am 21.07.2027 läuft, dann sind Name, E-Mail und Personenverweis leer; im Plan steht „unkenntlich“; Stücke, Zeitraum und Zustand bleiben.
- AK2: Gegeben eine abgesagte Ausleihe, dann gilt dieselbe Frist ab dem geplanten Rückgabedatum.
- AK3: Gegeben eine Bemerkung, dann wird sie ebenfalls geleert [ANNAHME], weil sie Personendaten enthalten kann.
- AK4: Der Job läuft auch, wenn niemand angemeldet ist (pg_cron), und wird mit pgTAP geprüft.

**Nicht Teil dieser Story:** Löschung der Personen im Vereins OS (AD).

### US-MA-23: Rechte und Testdaten Iteration 1a
**Als** Admin bzw. Entwickler:in
**möchte ich** die Rechte der Ausleihen nach den bestehenden Rechtevorlagen und fiktive Ausleihen im Seed,
**damit** alles ohne neue Vorlage und ohne Echtdaten prüfbar ist.
**Priorität:** Must · **Regeln:** R29 · **Abhängig von:** US-MA-12, US-MA-13

**Akzeptanzkriterien**
- AK1: Keine neue Rechtevorlage: MA bearbeiten legt Ausleihen an, ändert, sagt ab und sieht Namen; MA lesen sieht den Plan ohne Namen; neue Tabellen (`ma_loans`, `ma_loan_pieces` o. ä.) mit RLS, Rechte nur an `authenticated`.
- AK2: Der Seed (SEED_WITH_MA=1) enthält fiktive Ausleihen relativ zum Datum des Seed-Laufs: eine laufende, eine künftige, eine abgesagte, eine mit ausgefallenem Stück, eine Rückgabe-gleich-Ausgabe-Kette, eine mit Erik Ehrenamt; Anschaffungspreise bei einigen Stücken.
- AK3: Der Seed bricht bei PROD ab (Fehlerfall).

---

## Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution (abgestimmt v0.9)

Grundlage: 01-erhebung.md v0.14 Abschnitt H (R33 bis R44), Ausleihordnung (Vorstandsbeschluss 11.03.2025), Preisliste Stand 01.01.2026. Gruppen der Sektion (R45) sind nicht im Scope (Product Owner 25.12.2026).

Durchgehendes Beispiel: Paula Probe (Mitglied) leiht LVS-Gerät Test LVS-01 (Ausleihgebühr 25 €, Kaution 240 €), Lawinenschaufel Test LS-01 und Lawinensonde Test SO-01 (je 10 €, je 60 €) von Mi 13.01. bis Mi 20.01.2027. Ausleihgebühr 45 €, Kaution 360 €.

### Zusätzliche Regeln

- **R46 – Zustände:** reserviert → ausgegeben → zurückgegeben; Absagen und Verschieben nur vor der Ausgabe. „Nicht abgeholt“ (reserviert, Ausgabedatum vorbei) und „überfällig“ (ausgegeben, Rückgabedatum vorbei) sind Hinweise, keine Zustände.
- **R47 – Tatsächliche Daten:** Ausgabe und Rücknahme speichern das tatsächliche Datum. Vorgeschlagen ist heute; ein früherer Tag ist möglich (Nachtrag vom Übergabezettel), ein späterer nicht (A34). Mit der Ausgabe wird das tatsächliche Datum zum Ausgabedatum der Ausleihe; die Ausleihgebühr rechnet von diesem Tag bis zum vereinbarten Rückgabedatum (A35).
- **R48 – Offener Betrag:** Ausleihgebühr (auch aus Verlängerungen) plus Überziehungsgebühr minus bestätigte Eingänge. Bezahlt wird per Überweisung außerhalb des Vereins OS; die Bearbeitenden bestätigen den Eingang, das Vereins OS prüft ihn nicht (Q-MA49, Q-MA50). Der Eingang lässt sich schon vor der Ausgabe bestätigen.
- **R49 – Stand der Kaution:** keine → erhalten → freigegeben → zurückgezahlt. Verrechnen lassen sich Schaden, Verlust und offener Betrag, zusammen höchstens die Kaution (R40).
- **R50 – Erinnerungen:** für ausgegebene Ausleihen; für nicht abgeholte nur die Nachfrage (R51). Jede Erinnerung geht je Ausleihe und Termin höchstens einmal raus; nach Verlängerung gelten die Termine des neuen Rückgabedatums.
- **R51 – Nicht abgeholt** (Product Owner 25.12.2026): Holt jemand das Material nicht ab, fragt das Vereins OS nach. Die Ausleihe wird verschoben, nicht neu angelegt; bestätigte Eingänge gelten weiter, bei gleicher Dauer entstehen keine neuen Kosten.

### Übersicht

| ID | Titel | Priorität | Rechtevorlage | Regeln |
|---|---|---|---|---|
| US-MA-24 | Art der Ausleihe angeben (Mitglied, Aktive, Familie) | Must | Materialausleihe, Geschäftsstelle | R35, R44 |
| US-MA-25 | Gebühr und Kaution berechnen und anpassen | Must | Materialausleihe, Geschäftsstelle | R33–R37, R39 |
| US-MA-26 | Ausleihe ausgeben | Must | Materialausleihe, Geschäftsstelle | R36, R46, R47, R48 |
| US-MA-27 | Ausleihe verlängern | Must | Materialausleihe, Geschäftsstelle | R21, R34, R38 |
| US-MA-28 | Ausleihe zurücknehmen | Must | Materialausleihe, Geschäftsstelle | R12, R38, R43, R47 |
| US-MA-29 | Heute Fälliges und Überfälliges sehen | Must | Materialausleihe, Geschäftsstelle | R41, R46 |
| US-MA-30 | Kaution freigeben und zurückzahlen | Must | Materialausleihe; Geschäftsstelle (Rückzahlung) | R40, R49 |
| US-MA-31 | Erinnerungen per E-Mail | Must | – (täglicher Job) | R50 |
| US-MA-32 | Einnahmen und Überschuss auswerten | Should | alle mit MA lesen | R31 |
| US-MA-33 | Löschfrist ab tatsächlicher Rückgabe | Must | – (täglicher Job) | R24, R42 |
| US-MA-34 | Ausgabe oder Rücknahme korrigieren | Should | Materialausleihe, Geschäftsstelle | R46 |
| US-MA-35 | Rechte, Umstellung und Testdaten Iteration 1b | Must | Admin (Migration), Seed | R29 |
| US-MA-36 | Nicht abgeholte Ausleihe nachfragen und verschieben | Must | Materialausleihe, Geschäftsstelle | R48, R51 |

---

### US-MA-24: Art der Ausleihe angeben (Mitglied, Aktive, Familie)
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** angeben, ob eine Ausleihe für ein Mitglied, eine:n Aktive:n oder Familienangehörige von Aktiven ist,
**damit** Gebühr und Kaution nach der Ausleihordnung stimmen.
**Priorität:** Must · **Regeln:** R35, R44 · **Abhängig von:** US-MA-16

**Akzeptanzkriterien**
- AK1: Gegeben Mia legt eine Ausleihe an, dann wählt sie unter „Für wen?“ zwischen „Mitglied“, „Aktive:r“ und „Familie einer/eines Aktiven“.
- AK2: Gegeben „Familie einer/eines Aktiven“, dann erfasst sie Name und E-Mail wie bei einem Mitglied; der Name der aktiven Person wird nicht erfasst (A36).
- AK3: Gegeben „Aktive:r“, dann steht dort der Hinweis „Nur für die Person selbst. Für andere Aktive lege eine eigene Ausleihe an.“ (Ausleihordnung Punkt 2).
- AK4: Gegeben Rita (nur lesen), dann sieht sie die Art nicht; ein direkter Abruf über die API liefert sie nicht (Rechte-Fall).

**Nicht Teil dieser Story:** Gruppen der Sektion mit Zustimmung des Referats, Ablage der schriftlichen Bestellung, Prüfung der Mitgliedschaft.

### US-MA-25: Gebühr und Kaution berechnen und anpassen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** Ausleihgebühr und Kaution schon beim Anlegen sehen und mit Grund ändern,
**damit** ich dem Mitglied vor der Überweisung den richtigen Betrag nennen kann.
**Priorität:** Must · **Regeln:** R33, R34, R35, R36, R37, R39 · **Abhängig von:** US-MA-24

**Akzeptanzkriterien**
- AK1: Gegeben Paulas Ausleihe (7 Tage), dann zeigt sie je Stück und als Summe „Ausleihgebühr 45,00 €“ und „Kaution 360,00 €“.
- AK2: Gegeben Rückgabe am 03.02. (21 Tage), dann bleibt es bei 45,00 €; am 04.02. (22 Tage) sind es 90,00 €, am 24.02. (42 Tage) 90,00 €, am 25.02. (43 Tage) 135,00 € (Q-MA51).
- AK3: Gegeben dieselben Stücke für Erik Ehrenamt (Aktiver), dann Gebühr 0 € und Kaution „keine“; für Familienangehörige Gebühr 45,00 € und Kaution „keine“.
- AK4: Gegeben Mia ändert die Gebühr oder verringert die Kaution (z. B. auf 200,00 €), dann ist ein Grund Pflicht („Bitte gib einen Grund an.“); berechneter Betrag, geänderter Betrag und Grund bleiben sichtbar.
- AK5: Gegeben Klettergurt, Klettersteigset und Helm als Komplettset, dann ändert Mia die Summe von 35 € von Hand auf 25 €, bis es Pakete gibt (Iteration 1c).
- AK6: Gegeben die Ausleihe ist nur reserviert und der Preis am Material ändert sich, dann rechnet das Modul neu; ab der Ausgabe bleiben die Beträge fest (R36). Ändert sich der berechnete Betrag durch andere Stücke, Zeiträume oder Art, verfällt eine Anpassung von Hand mit Hinweis (A38).
- AK7: Gegeben ein Material, bei dem die Ausleihgebühr „noch nicht eingetragen“ ist, dann steht beim Stück „Ausleihgebühr fehlt“, und die Ausleihe lässt sich nicht ausgeben, außer sie ist kostenfrei (Fehlerfall).
- AK8: Gegeben Rita (nur lesen), dann sieht sie keine Beträge einer Ausleihe (Rechte-Fall).

**Nicht Teil dieser Story:** Pakete, Online-Zahlung, Rechnung oder Quittung, feste Obergrenze der Kaution.

### US-MA-26: Ausleihe ausgeben
**Als** Ehrenamtliche:r in der Übergabezeit
**möchte ich** eine reservierte Ausleihe am Handy abhaken und ausgeben,
**damit** festgehalten ist, wer welche Stücke hat und was bezahlt ist.
**Priorität:** Must · **Regeln:** R36, R46, R47, R48 · **Abhängig von:** US-MA-25

**Akzeptanzkriterien**
- AK1: Gegeben Paulas Ausleihe am 13.01., wenn Mia alle drei Stücke abhakt, „Ausleihgebühr eingegangen“ und „Kaution eingegangen“ bestätigt und „Ausgeben“ wählt, dann ist sie „ausgegeben“ mit Datum und Mia als ausgebender Person.
- AK2: Gegeben ein Stück ist nicht abgehakt oder ein Eingang nicht bestätigt, dann „Bitte hake alle Stücke ab.“ bzw. „Bitte bestätige zuerst, dass Gebühr und Kaution eingegangen sind.“ (Fehlerfälle).
- AK3: Gegeben eine kostenfreie Ausleihe, dann entfallen beide Bestätigungen; ohne Kaution entfällt nur diese.
- AK4: Gegeben LVS-01 liegt nicht bereit, dann tauscht Mia es direkt gegen ein freies Stück; Gebühr und Kaution werden neu berechnet.
- AK5: Gegeben ein Stück ist defekt, ausgesondert oder noch nicht zurück, dann ist die Ausgabe gesperrt, z. B. „Stück LVS-01 ist noch nicht zurück.“ (Fehlerfall).
- AK6: Gegeben Mia gibt schon am Di 12.01. aus, dann beginnt die Ausleihe am 12.01., sofern die Stücke frei sind; sonst erscheint die Meldung zur Doppelbelegung (US-MA-16 AK3) (A35).
- AK7: Gegeben ein Datum in der Zukunft, dann „Das Datum kann nicht in der Zukunft liegen.“ (Fehlerfall).
- AK8: Gegeben die Ausleihe ist ausgegeben, dann sind Stücke, Ausleihende:r und Art nicht mehr änderbar und „Absagen“ entfällt.
- AK9: Gegeben 375 px Breite, dann ist der ganze Ablauf in einer Spalte bedienbar; zwei schnelle Klicks geben nur einmal aus.
- AK10: Gegeben Rita (nur lesen), dann keine Schaltfläche, die Datenbank lehnt ab (Rechte-Fall).
- AK11: Gegeben Paula hat schon am 08.01. überwiesen, dann bestätigt Mia den Eingang an der reservierten Ausleihe; bei der Ausgabe steht „eingegangen am 08.01.“.

**Nicht Teil dieser Story:** Unterschrift, Übergabeprotokoll als PDF, Abgleich mit dem Bankkonto.

### US-MA-27: Ausleihe verlängern
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** das Rückgabedatum einer ausgegebenen Ausleihe nach hinten legen,
**damit** ein Mitglied das Material länger behalten kann, ohne als überfällig zu gelten.
**Priorität:** Must · **Regeln:** R21, R34, R38 · **Abhängig von:** US-MA-26

**Akzeptanzkriterien**
- AK1: Gegeben Paulas Ausleihe bis 20.01., wenn Mia am 18.01. auf den 03.02. verlängert, dann bleibt es bei 45,00 € (21 Tage).
- AK2: Gegeben eine Verlängerung auf den 10.02. (28 Tage), dann zeigt das Modul vor dem Speichern „zusätzlich 45,00 €“; der Betrag gilt als offen, bis der Eingang bestätigt ist.
- AK3: Gegeben LVS-01 ist ab 27.01. für eine andere Ausleihe reserviert, dann wird die Verlängerung auf den 03.02. abgelehnt; die Meldung nennt Stück und Zeitraum (Fehlerfall).
- AK4: Gegeben das Rückgabedatum ist vorbei, dann ist Verlängern nicht möglich: „Diese Ausleihe ist überfällig und lässt sich nicht mehr verlängern.“ (Fehlerfall). Am Rückgabetag selbst geht es noch (A39).
- AK5: Gegeben Rita (nur lesen), dann keine Schaltfläche, die Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** Verlängerung durch das Mitglied selbst, Höchstdauer einer Ausleihe.

### US-MA-28: Ausleihe zurücknehmen
**Als** Ehrenamtliche:r in der Übergabezeit
**möchte ich** alle Stücke einer Ausleihe prüfen und zurücknehmen,
**damit** sie wieder frei sind und Schäden festgehalten werden.
**Priorität:** Must · **Regeln:** R12, R38, R43, R47 · **Abhängig von:** US-MA-26

**Akzeptanzkriterien**
- AK1: Gegeben Paula bringt am 20.01. alles zurück, wenn Mia je Stück den Zustand bestätigt oder ändert und „Zurücknehmen“ wählt, dann ist die Ausleihe „zurückgegeben“ und die Stücke sind ab dem 20.01. wieder frei.
- AK2: Gegeben LS-01 wird auf „defekt“ gesetzt, dann ist eine Bemerkung Pflicht (R12), der Eintrag steht im Verlauf des Stücks, und bei künftigen Ausleihen erscheint „Stück fällt aus“ (US-MA-19).
- AK3: Gegeben Rückgabe am Sa 23.01. (3 Tage zu spät, 3 Stücke), dann zeigt das Modul „Überziehungsgebühr 45,00 €“ (3 × 3 × 5 €). Das gilt auch für Aktive und ihre Familienangehörigen (Q-MA52).
- AK4: Gegeben Mia ändert oder erlässt die Überziehungsgebühr, dann ist ein Grund Pflicht (R37).
- AK5: Gegeben ein offener Betrag, dann bestätigt Mia den Eingang oder lässt ihn offen; er wird dann mit der Kaution verrechnet (US-MA-30) oder bleibt als „offen“ in der Liste sichtbar (A40).
- AK6: Gegeben ein Stück fehlt, dann ist die Rücknahme nicht möglich („Bitte prüfe alle Stücke.“). Ist es verloren, wählt Mia „verloren“: Das Stück wird mit der Bemerkung „verloren“ ausgesondert, und die Rücknahme geht weiter (A41).
- AK7: Gegeben Rückgabe schon am 16.01., dann sind die Stücke ab dann frei; die Gebühr bleibt 45,00 €.
- AK8: Gegeben Rita (nur lesen), dann keine Schaltfläche, die Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** einzelne Rückgabe (Q-MA47), Höhe des Schadenersatzes berechnen.

### US-MA-29: Heute Fälliges und Überfälliges sehen
**Als** Ehrenamtliche:r in der Übergabezeit
**möchte ich** sehen, was heute ausgegeben und zurückgebracht wird und was überfällig ist,
**damit** ich in der Übergabezeit nichts suche und Fehlendes auffällt.
**Priorität:** Must · **Regeln:** R41, R46 · **Abhängig von:** US-MA-26, US-MA-28

**Akzeptanzkriterien**
- AK1: Gegeben Mi 20.01., wenn Mia „Ausleihen“ öffnet, dann stehen oben „überfällig“, „heute zurück“, „heute auszugeben“ und „nicht abgeholt“, jeweils mit Anzahl; leere Gruppen werden ausgeblendet, darunter folgt die bisherige Liste.
- AK2: Gegeben Paulas Ausleihe ist am 23.01. noch nicht zurück, dann steht dort „3 Tage überfällig“, und der Belegungsplan zeigt die Stücke bis heute als belegt.
- AK3: Gegeben LVS-01 ist überfällig und ab 27.01. für Paul Muster reserviert, dann zeigt dessen Ausleihe „Stück LVS-01 ist noch nicht zurück“; die Reservierung bleibt bestehen.
- AK4: Gegeben mindestens eine überfällige Ausleihe, dann zeigt die Startseite bei MA bearbeiten „1 Ausleihe überfällig“ mit Link; Rita sieht den Hinweis nicht (Rechte-Fall).
- AK5: Gegeben eine Ausleihe wurde nicht abgeholt, dann bleibt sie unter „nicht abgeholt“, bis Mia sie ausgibt, verschiebt (US-MA-36) oder absagt; auch nach dem Rückgabedatum (A42).
- AK6: Gegeben nichts ist fällig, dann „Heute steht nichts an.“ (leerer Zustand).

**Nicht Teil dieser Story:** automatisches Absagen nicht abgeholter Ausleihen, Mahnverfahren.

### US-MA-30: Kaution freigeben und zurückzahlen
**Als** Geschäftsstelle
**möchte ich** sehen, welche Kaution in welcher Höhe zurückzuzahlen ist,
**damit** Mitglieder ihr Geld zuverlässig bekommen und nichts doppelt überwiesen wird.
**Priorität:** Must · **Regeln:** R40, R49 · **Abhängig von:** US-MA-28

**Akzeptanzkriterien**
- AK1: Gegeben Paulas Ausleihe ist zurück und nichts offen, wenn Mia „Kaution freigeben“ wählt, dann steht sie mit 360,00 € in der Liste „Kaution zurückzuzahlen“.
- AK2: Gegeben LS-01 ist beschädigt, wenn Mia 20,00 € mit Grund „Blatt verbogen“ einbehält, dann sind 340,00 € zurückzuzahlen; einbehaltener Betrag und Grund bleiben sichtbar.
- AK3: Gegeben 45,00 € Überziehungsgebühr sind offen, dann verrechnet das Modul sie mit der Kaution; zurückzuzahlen sind 315,00 €.
- AK4: Gegeben der Einbehalt ist höher als die Kaution oder ohne Grund, dann „Du kannst höchstens 360,00 € einbehalten.“ bzw. „Bitte gib einen Grund an.“ (Fehlerfälle).
- AK5: Gegeben Gerd hat überwiesen, wenn er „zurückgezahlt“ mit Datum bestätigt, dann verschwindet der Eintrag aus der Liste; an der Ausleihe steht, wann und durch wen.
- AK6: Gegeben die ganze Kaution ist einbehalten, dann ist sie sofort erledigt, ohne Eintrag in der Liste.
- AK7: Gegeben Mia (MA bearbeiten), dann sieht sie die Liste, kann aber „zurückgezahlt“ nicht bestätigen; die Datenbank lehnt ab. Rita sieht die Liste nicht (Rechte-Fall).
- AK8: Gegeben Paulas bezahlte Ausleihe wird vor der Ausgabe abgesagt, dann stehen 405,00 € (Gebühr und Kaution) in der Liste.
- AK9: Das Vereins OS speichert keine Bankdaten; die Liste sagt: „Die Bankverbindung findest du in der eingegangenen Überweisung.“

**Nicht Teil dieser Story:** Überweisung auslösen, DATEV (Q-MA40), Schadenersatz über die Kaution hinaus.

### US-MA-31: Erinnerungen per E-Mail
**Als** Geschäftsstelle
**möchte ich**, dass Ausleihende automatisch an die Rückgabe erinnert werden,
**damit** weniger Material zu spät kommt und niemand von Hand nachfassen muss.
**Priorität:** Must · **Regeln:** R50 · **Abhängig von:** US-MA-26, Erweiterung im Schnittstellen-Connector (freie Empfängeradresse)

**Akzeptanzkriterien**
- AK1: Gegeben Rückgabe am 20.01., dann bekommt Paula am 18.01. eine E-Mail mit Rückgabedatum, Stücken und Übergabezeit.
- AK2: Gegeben die Ausleihe ist nicht zurück, dann bekommt sie am 21.01. eine E-Mail mit Bitte um Rückgabe und Hinweis auf 5 € pro Teil und Tag; danach wöchentlich am 28.01., 04.02. und 11.02., dann keine mehr (Q-MA46).
- AK3: Gegeben 7 Tage überfällig (27.01.), dann bekommt die Geschäftsstelle einmal eine E-Mail an geschaeftsstelle@dav-leipzig.de mit Link zur Ausleihe, ohne Namen der Person (A43).
- AK4: Gegeben Ausgabe und Rückgabe liegen weniger als 2 Tage auseinander, dann entfällt die Erinnerung vorab. Gegeben die Ausleihe ist zurück, dann geht keine E-Mail mehr raus.
- AK5: Gegeben der Job läuft an einem Tag zweimal, dann kommt jede E-Mail nur einmal an. Gegeben er fällt einen Tag aus, dann holt er am nächsten Tag die letzte fällige Erinnerung nach, keine älteren.
- AK6: Gegeben die Person ist Aktive:r, dann geht die E-Mail an die Adresse aus dem Vereins OS; fehlt sie, zeigt die Ausleihe „Keine E-Mail-Adresse, bitte selbst erinnern.“
- AK7: Gegeben eine E-Mail lässt sich nicht zustellen, dann steht das im Postausgang der Schnittstellen und als Hinweis an der Ausleihe (A44).
- AK8: E-Mails an Ausleihende nennen keinen Namen und enthalten keinen Link ins Vereins OS.

**Nicht Teil dieser Story:** Bestätigung bei Reservierung oder Ausgabe, E-Mail zur Kaution, frei änderbare Termine.

### US-MA-32: Einnahmen und Überschuss auswerten
**Als** Geschäftsstelle
**möchte ich** je Stück, Material und Kategorie die Ausleihgebühren gegen den Anschaffungspreis sehen,
**damit** ich erkenne, was sich lohnt und was ersetzt werden sollte.
**Priorität:** Should · **Regeln:** R31 · **Abhängig von:** US-MA-21, US-MA-26

**Akzeptanzkriterien**
- AK1: Gegeben Helm Test HE-01 (Anschaffung 40,00 €) wurde 5-mal für 10,00 € ausgeliehen, dann zeigt die Auswertung Einnahmen 50,00 € und Überschuss 10,00 €.
- AK2: Gegeben eine Gebühr wurde von Hand geändert (z. B. 35 € auf 25 €), dann verteilt sie sich im Verhältnis der berechneten Beträge auf die Stücke (A45).
- AK3: Gegeben Überziehungsgebühren und einbehaltene Kautionen, dann zählen sie nicht zu den Einnahmen je Stück (A45).
- AK4: Gegeben nur reservierte oder abgesagte Ausleihen, dann zählen sie nicht; gezählt wird ab der Ausgabe.
- AK5: Gegeben ein Stück ohne Anschaffungspreis, dann steht statt des Überschusses „Preis fehlt“.
- AK6: Gegeben Rita (nur lesen), dann sieht sie die Summen ohne Namen (Rechte-Fall).

**Nicht Teil dieser Story:** Export, Abschreibung, Abgleich mit DATEV; das Dashboard zeigt weiter nur Beträge aus DATEV.

### US-MA-33: Löschfrist ab tatsächlicher Rückgabe
**Als** Geschäftsstelle (Datenschutz)
**möchte ich**, dass die 6 Monate erst ab der tatsächlichen Rückgabe und nach erledigter Kaution zählen,
**damit** wir bei fehlendem Material oder offener Kaution noch wissen, an wen wir uns wenden.
**Priorität:** Must · **Regeln:** R24, R42 · **Abhängig von:** US-MA-22, US-MA-28, US-MA-30

**Akzeptanzkriterien**
- AK1: Gegeben Rückgabe am 23.01. und Kaution zurückgezahlt am 29.01.2027, dann zählt die Frist ab dem späteren Datum; am 30.07.2027 sind Name, E-Mail und Verweis auf die Person entfernt.
- AK2: Gegeben eine Ausleihe ist nicht zurück, die Kaution nicht erledigt oder ein Betrag offen, dann bleibt der Name erhalten (A46).
- AK3: Gegeben eine Ausleihe wurde abgesagt oder nie abgeholt, dann gilt weiter das geplante Rückgabedatum.
- AK4: Gegeben die Daten sind unkenntlich, dann sind auch Gründe und Bemerkungen geleert; Beträge und Stücke bleiben für die Auswertung.

**Nicht Teil dieser Story:** Aufbewahrung von Belegen in der Buchhaltung.

### US-MA-34: Ausgabe oder Rücknahme korrigieren
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** eine versehentliche Ausgabe oder Rücknahme zurücksetzen,
**damit** ein falscher Klick am Handy den Bestand nicht verfälscht.
**Priorität:** Should · **Regeln:** R46 · **Abhängig von:** US-MA-26, US-MA-28

**Akzeptanzkriterien**
- AK1: Gegeben Mia hat die falsche Ausleihe ausgegeben, wenn sie „Ausgabe zurücksetzen“ bestätigt, dann ist sie wieder „reserviert“ (A47).
- AK2: Gegeben eine versehentliche Rücknahme, dann setzt Mia die Ausleihe auf „ausgegeben“ zurück, solange keine Kaution zurückgezahlt ist und die Stücke nicht neu vergeben sind; sonst „Das lässt sich nicht mehr zurücksetzen.“ (Fehlerfall).
- AK3: Gegeben bei der Rücknahme wurden Zustände geändert, dann bleiben sie bestehen; das Modul weist darauf hin.
- AK4: Gegeben Rita (nur lesen), dann keine Schaltfläche, die Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** Verlauf aller Änderungen.

### US-MA-35: Rechte, Umstellung und Testdaten Iteration 1b
**Als** Admin bzw. Entwickler:in
**möchte ich** die neuen Funktionen in den bestehenden Rechten, eine saubere Übernahme vorhandener Ausleihen und fiktive Testdaten,
**damit** der Umstieg ohne Nacharbeit gelingt und alles prüfbar ist.
**Priorität:** Must · **Regeln:** R29 · **Abhängig von:** US-MA-23

**Akzeptanzkriterien**
- AK1: Keine neue Rechtevorlage: MA bearbeiten gibt aus, verlängert, nimmt zurück, setzt zurück und gibt Kautionen frei; MA verwalten bestätigt zusätzlich Rückzahlungen und ändert den Satz der Überziehungsgebühr (Startwert 5,00 €).
- AK2: Gegeben Ausleihen aus Iteration 1a mit vergangenem Rückgabedatum, dann gelten sie als zurückgegeben, ohne Gebühr und Kaution, und zählen weiter in der Auswertung. Laufende und künftige bleiben „reserviert“; laufende werden mit dem früheren Datum nachträglich ausgegeben (A34).
- AK3: Der Seed (SEED_WITH_MA=1) enthält zusätzlich je eine ausgegebene, überfällige, nicht abgeholte und zurückgegebene Ausleihe mit offener Kaution sowie eine für Familienangehörige.
- AK4: Der Seed bricht bei PROD ab (Fehlerfall).

**Nicht Teil dieser Story:** Übernahme offener Kautionen aus der Excel-Liste.

### US-MA-36: Nicht abgeholte Ausleihe nachfragen und verschieben
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich**, dass Ausleihende bei nicht abgeholtem Material gefragt werden, ob sie es noch brauchen, und die Ausleihe verschieben,
**damit** niemand eine schon bezahlte Ausleihe neu anlegen und noch einmal bezahlen muss.
**Priorität:** Must · **Regeln:** R48, R51 · **Abhängig von:** US-MA-26; Nachfrage per E-Mail zusätzlich wie US-MA-31

**Akzeptanzkriterien**
- AK1: Gegeben Paula hat bezahlt, das Material am Mi 13.01. aber nicht abgeholt, dann bekommt sie am 14.01. einmal eine E-Mail: Das Material liegt noch bereit; brauchst du es noch? Bitte melde dich bei der Geschäftsstelle, dann verschieben wir den Zeitraum.
- AK2: Gegeben Paula meldet sich, wenn Mia „Verschieben“ wählt, dann sind der nächste Mittwoch und dieselbe Dauer vorgeschlagen (20.01. bis 27.01.); nach dem Speichern ist der alte Zeitraum frei, und die Ausleihe bleibt „reserviert“.
- AK3: Gegeben 45,00 € Gebühr und 360,00 € Kaution sind bestätigt, dann gelten sie nach dem Verschieben weiter; bei gleicher Dauer zeigt das Modul „keine weiteren Kosten“.
- AK4: Gegeben ein längerer neuer Zeitraum mit höherer Gebühr, dann ist nur der Unterschied offen.
- AK5: Gegeben ein Stück ist im neuen Zeitraum belegt, dann nennt die Meldung Stück und Zeitraum, und Mia kann es tauschen (Fehlerfall).
- AK6: Gegeben das alte Rückgabedatum ist schon vorbei, dann lässt sich die Ausleihe trotzdem noch verschieben oder absagen.
- AK7: Gegeben Paula braucht das Material nicht mehr, dann sagt Mia ab; Gebühr und Kaution sind zurückzuzahlen (US-MA-30 AK8).
- AK8: Gegeben Rita (nur lesen), dann keine Schaltfläche, die Datenbank lehnt ab (Rechte-Fall).

**Nicht Teil dieser Story:** automatisches Verschieben oder Absagen, Antwort über einen Link in der E-Mail.

---

## Iteration 2 – Verfügbarkeit und Reservierung auf der Homepage

Grundlage: 01-erhebung.md v0.15 Abschnitt I, Entscheidungen des Product Owners vom 31.12.2026. Bezahlt wird weiter per Überweisung (Online-Zahlung in Iteration 3).

Durchgehendes Beispiel: Paula Probe (Mitglied, Mitgliedsnummer 318/00/000001, fiktiv) reserviert auf der Homepage ein LVS-Gerät Test (25 €, Kaution 240 €) und eine Lawinenschaufel Test (10 €, Kaution 60 €) von Mi 13.01. bis Mi 20.01.2027. Ausleihgebühr 35 €, Kaution 300 €.

### Zusätzliche Regeln

- **R52 – Öffentlich sichtbar** sind nur Material (Name, Kategorie, Größe, Foto), Ausleihgebühr, Kaution und freie Zeiträume. Nie sichtbar: Namen, Nummern der Stücke, Bemerkungen, Zustand, Anschaffungspreis und wer etwas reserviert hat (Product Owner 31.12.2026).
- **R53 – Sofort reserviert** (Product Owner 31.12.2026): Niemand muss die Reservierung freigeben. Mit dem Absenden ist das Material blockiert, mit dem Klick auf den Link in der E-Mail ist die Ausleihe „reserviert“. Dazwischen heißt sie „angefragt“.
- **R54 – Unbestätigt:** Wird die E-Mail-Adresse nicht innerhalb von 24 Stunden bestätigt, verfällt die Anfrage, das Material ist wieder frei und die Personendaten werden gelöscht (A58).
- **R55 – Angaben:** Name, E-Mail-Adresse und Mitgliedsnummer, ohne Login (Product Owner 31.12.2026). Das Vereins OS prüft die Mitgliedschaft nicht; das machen die Bearbeitenden bei Bedarf.
- **R56 – Stück zuordnen:** Mitglieder wählen Material, Größe und Anzahl. Das Vereins OS ordnet freie Stücke zu; die Bearbeitenden können sie später tauschen.
- **R57 – Eingebettet:** Die Seite läuft im Vereins OS und erscheint innerhalb der Homepage dav-leipzig.de, ohne dass Besucher:innen sie verlassen. Zugriff nur serverseitig, keine Rechte für `anon`.

### Übersicht

| ID | Titel | Priorität | Rechtevorlage | Regeln |
|---|---|---|---|---|
| US-MA-37 | Material auf der Homepage ansehen | Must | – (öffentlich) | R52 |
| US-MA-38 | Freie Zeiträume sehen | Must | – (öffentlich) | R21, R52 |
| US-MA-39 | Material reservieren | Must | – (öffentlich) | R33, R34, R53, R55, R56 |
| US-MA-40 | E-Mail-Adresse bestätigen | Must | – (öffentlich) | R53, R54 |
| US-MA-41 | Reservierungen von der Homepage bearbeiten | Must | Materialausleihe, Geschäftsstelle | R53, R55 |
| US-MA-42 | Seite in die Homepage einbinden | Must | – | R57 |
| US-MA-43 | Material für die Homepage auswählen, Einstellungen | Must | Materialausleihe; Geschäftsstelle (Einstellungen) | R52 |
| US-MA-44 | Schutz vor Missbrauch, Löschung, Testdaten | Must | – | R54, R57 |

---

### US-MA-37: Material auf der Homepage ansehen
**Als** Mitglied
**möchte ich** auf dav-leipzig.de sehen, was ich ausleihen kann und was es kostet,
**damit** ich nicht per E-Mail nachfragen muss.
**Priorität:** Must · **Regeln:** R52 · **Abhängig von:** US-MA-43

**Akzeptanzkriterien**
- AK1: Gegeben die Seite, dann sehe ich je Material Foto, Name, Größen, Ausleihgebühr („10,00 € für 3 Wochen“) und Kaution, geordnet nach Kategorie.
- AK2: Gegeben ich suche „Helm“ oder wähle eine Kategorie, dann bleiben nur passende Materialien.
- AK3: Gegeben kein Treffer, dann „Kein Material gefunden.“ (leer).
- AK4: Gegeben die Daten lassen sich nicht laden, dann „Das Material konnte nicht geladen werden. Bitte versuche es später noch einmal.“, nie eine leere Liste (Fehlerfall).
- AK5: Gegeben ein Material ohne Ausleihgebühr oder nicht für die Homepage ausgewählt, dann erscheint es nicht.
- AK6: Gegeben ich sehe mir die Antworten des Servers an, dann enthalten sie keine Daten, die R52 ausschließt (Rechte-Fall).

**Nicht Teil dieser Story:** Pakete (Iteration 1c), Bibliothek.

---

### US-MA-38: Freie Zeiträume sehen
**Als** Mitglied
**möchte ich** sehen, wann ein Material frei ist,
**damit** ich einen passenden Zeitraum finde.
**Priorität:** Must · **Regeln:** R21, R52 · **Abhängig von:** US-MA-37

**Akzeptanzkriterien**
- AK1: Gegeben ich wähle 13.01. bis 20.01., dann steht je Material und Größe, wie viele frei sind, z. B. „3 frei“.
- AK2: Gegeben alle LVS-Geräte sind in dieser Zeit vergeben, dann „In diesem Zeitraum nicht frei“ und der nächste Mittwoch, ab dem dieselbe Dauer möglich ist.
- AK3: Gegeben ein Stück ist defekt, ausgesondert, überfällig oder seine Prüfung fällig, dann zählt es nicht als frei (A64).
- AK4: Gegeben eine noch nicht bestätigte Anfrage, dann sind ihre Stücke nicht frei (R53).
- AK5: Gegeben belegte Tage, dann steht nirgends, wer das Material hat oder wie viele Personen es reserviert haben.

---

### US-MA-39: Material reservieren
**Als** Mitglied
**möchte ich** Material für einen Zeitraum reservieren,
**damit** es für mich bereitliegt.
**Priorität:** Must · **Regeln:** R33, R34, R53, R55, R56 · **Abhängig von:** US-MA-38

**Akzeptanzkriterien**
- AK1: Gegeben Paula wählt 1 LVS-Gerät und 1 Schaufel vom 13.01. bis 20.01., dann sieht sie vor dem Absenden 35,00 € Ausleihgebühr und 300,00 € Kaution.
- AK2: Gegeben sie trägt Name, E-Mail-Adresse und Mitgliedsnummer ein, bestätigt die Ausleihordnung und sendet ab, dann sind die Stücke sofort blockiert und die Seite sagt: „Fast geschafft: Bitte bestätige deine E-Mail-Adresse innerhalb von 24 Stunden.“
- AK3: Gegeben eine Angabe fehlt oder die E-Mail-Adresse ist ungültig, dann steht die Meldung am Feld (Fehlerfall).
- AK4: Gegeben jemand war schneller, dann „Das LVS-Gerät ist in diesem Zeitraum nicht mehr frei.“; die übrige Auswahl bleibt erhalten (Fehlerfall).
- AK5: Gegeben zwei Mitglieder senden gleichzeitig für das letzte Stück, dann bekommt es genau eines.
- AK6: Gegeben ein Datum, das nicht wählbar ist, dann nennt die Seite die Regel: Ausgabe und Rückgabe mittwochs, Ausgabe frühestens in 3 Tagen, höchstens 6 Monate im Voraus, höchstens 6 Wochen lang (A59, A60).
- AK7: Gegeben 375 px Breite oder Bedienung nur mit der Tastatur, dann ist der ganze Ablauf bedienbar.
- AK8: Gegeben Paula ist Aktive oder Familie einer/eines Aktiven, dann sagt ein Hinweis: „Du bist ehrenamtlich aktiv? Dann melde dich bei der Geschäftsstelle.“ (A61)

**Nicht Teil dieser Story:** Login, Prüfung der Mitgliedschaft, Bezahlung auf der Seite, Reservierung durch Externe.

---

### US-MA-40: E-Mail-Adresse bestätigen
**Als** Mitglied
**möchte ich** meine Reservierung über einen Link bestätigen,
**damit** sie gilt und ich weiß, was ich überweisen muss.
**Priorität:** Must · **Regeln:** R53, R54 · **Abhängig von:** US-MA-39

**Akzeptanzkriterien**
- AK1: Gegeben Paula hat abgesendet, dann bekommt sie eine E-Mail mit Zeitraum, Material und dem Link zum Bestätigen.
- AK2: Gegeben sie öffnet den Link und klickt auf „Reservierung bestätigen“, dann ist die Ausleihe „reserviert“. Das bloße Öffnen genügt nicht, weil Mailprogramme Links selbst aufrufen.
- AK3: Gegeben die Reservierung ist bestätigt, dann bekommt sie eine zweite E-Mail mit Zeitraum, Material, 35,00 € Ausleihgebühr, 300,00 € Kaution, Bankverbindung der Sektion, Verwendungszweck, Übergabezeit und dem Weg zum Absagen.
- AK4: Gegeben 24 Stunden sind vorbei, dann ist das Material wieder frei und der Link zeigt „Die Anfrage ist abgelaufen. Bitte reserviere noch einmal.“ (Fehlerfall).
- AK5: Gegeben sie klickt zweimal, dann „Deine Reservierung ist schon bestätigt.“, ohne zweite E-Mail.
- AK6: Gegeben ein erfundener oder veränderter Link, dann „Der Link ist ungültig.“, ohne Angaben zu einer Ausleihe (Rechte-Fall).

**Nicht Teil dieser Story:** selbst ändern oder absagen über einen Link; das läuft über die Geschäftsstelle (A62).

---

### US-MA-41: Reservierungen von der Homepage bearbeiten
**Als** Ehrenamtliche:r der Materialausleihe
**möchte ich** Reservierungen von der Homepage erkennen,
**damit** ich das Material bereitlege und bei Bedarf die Mitgliedschaft prüfe.
**Priorität:** Must · **Regeln:** R53, R55 · **Abhängig von:** US-MA-40

**Akzeptanzkriterien**
- AK1: Gegeben Paulas bestätigte Reservierung, dann steht sie bei „Ausleihen“ mit dem Kennzeichen „Homepage“ und ihrer Mitgliedsnummer; ein Filter zeigt nur diese.
- AK2: Gegeben sie ist reserviert, dann gelten alle Abläufe wie bisher: ändern, Stück tauschen, Eingang bestätigen, ausgeben, verschieben, absagen.
- AK3: Gegeben Mia sagt ab, weil die Mitgliedschaft fehlt, dann ist das Material frei; auf Wunsch geht eine E-Mail mit dem eingetragenen Grund an Paula.
- AK4: Gegeben eine noch nicht bestätigte Anfrage, dann zeigt der Belegungsplan sie als „angefragt“ mit Ablaufzeit; Mia kann sie absagen.
- AK5: Gegeben Rita (nur lesen), dann sieht sie nur „belegt“, ohne Namen und Mitgliedsnummer (Rechte-Fall).

---

### US-MA-42: Seite in die Homepage einbinden
**Als** Mitglied
**möchte ich** beim Reservieren auf dav-leipzig.de bleiben,
**damit** ich weiß, dass ich bei meiner Sektion bin.
**Priorität:** Must · **Regeln:** R57 · **Abhängig von:** US-MA-37

**Akzeptanzkriterien**
- AK1: Gegeben die Seite „Materialausleihe“ auf dav-leipzig.de, dann stehen Kopf, Menü und Fuß der Homepage um die Ausleihe herum; die Adresse im Browser bleibt dav-leipzig.de.
- AK2: Gegeben 375 px Breite, dann passt sich die Ausleihe an, ohne waagerechtes Scrollen.
- AK3: Gegeben Farben und Schrift, dann folgen sie dem DAV-Design; Kopf und Navigation des Vereins OS erscheinen nicht.
- AK4: Gegeben die Einbettung wird nicht geladen (z. B. Einwilligung abgelehnt), dann führt ein Link zur selben Seite in einem eigenen Fenster.
- AK5: Gegeben eine andere Website versucht die Seite einzubetten, dann verhindert das der Browser. Alle übrigen Seiten des Vereins OS lassen sich weiter nirgends einbetten (Rechte-Fall).
- AK6: Gegeben die Einbettung, dann setzt die Seite keine Cookies und lädt nichts von Dritten.

---

### US-MA-43: Material für die Homepage auswählen, Einstellungen
**Als** Ehrenamtliche:r der Materialausleihe
**möchte ich** festlegen, welches Material auf der Homepage steht,
**damit** nur Passendes reserviert wird.
**Priorität:** Must · **Regeln:** R52 · **Abhängig von:** US-MA-04

**Akzeptanzkriterien**
- AK1: Gegeben ein Material, dann gibt es „auf der Homepage zeigen“; beim Start ist es überall aus (A63).
- AK2: Gegeben die Ausleihgebühr fehlt, dann steht dort „Erst nach Eintragen der Ausleihgebühr sichtbar“.
- AK3: Gegeben Gerd öffnet die Einstellungen, dann pflegt er Bankverbindung der Sektion, Vorlauf, längste Dauer und den Link zur Ausleihordnung.
- AK4: Gegeben Gerd schaltet „Reservieren über die Homepage“ aus, dann zeigt die Seite das Material weiter, aber statt des Formulars die Adresse der Geschäftsstelle.
- AK5: Gegeben die Bankverbindung fehlt, dann lässt sich das Reservieren nicht einschalten (Fehlerfall).

---

### US-MA-44: Schutz vor Missbrauch, Löschung, Testdaten
**Als** Geschäftsstelle
**möchte ich**, dass niemand das Material mit falschen Anfragen blockiert,
**damit** Mitglieder verlässlich reservieren können.
**Priorität:** Must · **Regeln:** R54, R57 · **Abhängig von:** US-MA-39

**Akzeptanzkriterien**
- AK1: Gegeben eine E-Mail-Adresse hat schon eine unbestätigte Anfrage, dann „Bitte bestätige zuerst deine letzte Anfrage.“ (Fehlerfall).
- AK2: Gegeben sehr viele Anfragen in kurzer Zeit, dann nimmt der Server vorübergehend keine weiteren an und blockiert kein Material.
- AK3: Gegeben eine Anfrage umfasst mehr als 10 Stücke, dann „Für größere Mengen melde dich bei der Geschäftsstelle.“ (A65)
- AK4: Gegeben eine verfallene Anfrage, dann sind Name, E-Mail-Adresse und Mitgliedsnummer am selben Tag gelöscht. Für bestätigte Ausleihen gilt die bisherige Frist von 6 Monaten, auch für die Mitgliedsnummer.
- AK5: Gegeben das Testsystem, dann gibt es fiktive Reservierungen von der Homepage in jedem Zustand.

---

## Annahmen Iteration 2 (bestätigt vom Product Owner 31.12.2026)

| Nr. | Annahme | Story |
|---|---|---|
| A58 | Zum Bestätigen der E-Mail-Adresse bleiben 24 Stunden. | US-MA-40 |
| A59 | Auf der Homepage sind Ausgabe und Rückgabe nur mittwochs wählbar, weil dann Übergabezeit ist. Andere Tage vereinbart die Geschäftsstelle. | US-MA-39 |
| A60 | Ausgabe frühestens in 3 Tagen, höchstens 6 Monate im Voraus, höchstens 6 Wochen lang (zwei Ausleihgebühren). Längeres geht über Verlängern. | US-MA-39 |
| A61 | Auf der Homepage reservieren nur Mitglieder. Für Aktive und ihre Familien legen die Bearbeitenden die Ausleihe an, weil die Homepage den Status nicht prüfen kann. | US-MA-39 |
| A62 | Absagen und Ändern läuft über die Geschäftsstelle, nicht über einen Link. | US-MA-40 |
| A63 | Material erscheint erst auf der Homepage, wenn jemand es dafür auswählt. | US-MA-43 |
| A64 | Stücke mit fälliger Prüfung werden auf der Homepage nicht angeboten. | US-MA-38 |
| A65 | Höchstens 10 Stücke je Reservierung. | US-MA-44 |
| A66 | Für die Überweisung gibt es keine Frist; das Geld muss wie bisher bis zur Ausgabe da sein. | US-MA-40 |

## Annahmen Iteration 1b (bestätigt vom Product Owner 25.12.2026)

| Nr. | Annahme | Story |
|---|---|---|
| A34 | Ausgabe und Rücknahme lassen sich mit einem früheren Datum nachtragen, nie mit einem künftigen. | US-MA-26, 28, 35 |
| A35 | Die Gebühr rechnet ab der tatsächlichen Ausgabe bis zum vereinbarten Rückgabedatum. | US-MA-26 |
| A36 | Bei Familienangehörigen wird der Name der aktiven Person nicht erfasst. | US-MA-24 |
| A37 | Entfällt: Gruppen sind nicht im Scope von 1b (Product Owner 25.12.2026). | – |
| A38 | Von Hand geänderte Beträge verfallen, wenn sich der berechnete Betrag durch Stücke, Zeitraum oder Art ändert. | US-MA-25 |
| A39 | Verlängern geht bis einschließlich Rückgabetag; danach gilt die Überziehungsgebühr. | US-MA-27 |
| A40 | Eine Rücknahme ist auch mit offenem Betrag möglich; er bleibt sichtbar oder wird verrechnet. | US-MA-28 |
| A41 | Verlorene Stücke werden bei der Rücknahme ausgesondert. | US-MA-28 |
| A42 | Nicht abgeholte Ausleihen werden nicht automatisch abgesagt. Das Vereins OS fragt nach, und die Ausleihe lässt sich ohne neue Zahlung verschieben (Product Owner 25.12.2026). | US-MA-29, 36 |
| A43 | Der Hinweis nach 7 Tagen geht an geschaeftsstelle@dav-leipzig.de, ohne Namen der Person. | US-MA-31 |
| A44 | Nicht zustellbare E-Mails erscheinen als Hinweis an der Ausleihe. | US-MA-31 |
| A45 | Einnahmen je Stück sind nur Ausleihgebühren; geänderte Summen werden anteilig verteilt. | US-MA-32 |
| A46 | Auch ein offener Betrag hält die Löschung auf, bis er bezahlt, verrechnet oder erlassen ist. | US-MA-33 |
| A47 | Ausgabe und Rücknahme setzen Geschäftsstelle und Rechtevorlage Materialausleihe zurück (Product Owner 25.12.2026). | US-MA-34 |

## Annahmen Iteration 1a (bestätigt vom Product Owner 22.12.2026)

| Nr. | Annahme | Story |
|---|---|---|
| A15 | Pakete insgesamt erst in Iteration 1c; 1a = mehrere einzelne Stücke je Ausleihe. | alle 1a |
| A16 | Ändern und Absagen nur, solange das Rückgabedatum nicht vorbei ist. | US-MA-17, 18 |
| A17 | Aktive werden über eine Datenbankfunktion gewählt, die nur Name und Funktion liefert (kein Recht auf EA nötig). | US-MA-16 |
| A18 | Ausgabe darf beim Anlegen nicht in der Vergangenheit liegen; Vorschlag für das Datum ist der nächste Mittwoch, von Hand auf jedes andere Datum änderbar (Product Owner 22.12.2026). | US-MA-16 |
| A19 | Ein Stück mit künftiger Ausleihe darf auf defekt gesetzt werden (mit Hinweis); der Plan markiert „Stück fällt aus“. | US-MA-19 |
| A20 | Anschaffungspreis optional, beim Anlegen/Erhöhen für alle neuen Stücke vorgebbar; alle mit MA lesen sehen ihn. | US-MA-20 |
| A21 | Gezählt wird eine Ausleihe ab Ausgabedatum, wenn nicht abgesagt (ab 1b: sobald ausgegeben). | US-MA-21 |
| A22 | Auswertungsseite je Kategorie und Material mit Zeitraum; ohne Export. | US-MA-21 |
| A23 | Bei der Löschung nach 6 Monaten wird auch die Bemerkung geleert. | US-MA-22 |
| A24 | Mobil (375 px) zeigt der Belegungsplan standardmäßig die Woche; abgesagte Ausleihen in einer Liste mit Filter. | US-MA-14, 18 |

## Annahmen MVP (bestätigt vom Product Owner 22.12.2026)

| Nr. | Annahme | Story |
|---|---|---|
| A1 | Rechtevorlage „Materialausleihe“ mit MA bearbeiten pflegt den ganzen Bestand inkl. Kategorien und Gebühren; Löschen nur Geschäftsstelle. | US-MA-02, 11, 12 |
| A2 | Startwerte: Geschäftsstelle verwalten, alle übrigen Vorlagen lesen. | US-MA-12 |
| A3 | Neue Stücke starten mit Zustand „neu“; Bemerkung Pflicht bei defekt und ausgesondert; Zurückholen ausgesonderter Stücke nur durch die Geschäftsstelle. | US-MA-03, 07, 10 |
| A4 | Ein Foto je Material, verkleinert gespeichert. | US-MA-05 |
| A5 | Hinweis „bald fällig“ 30 Tage vor der nächsten Prüfung. | US-MA-09 |
| A6 | Kaution optional, Gebühren Pflicht (auch 0,00 € möglich). | US-MA-03 |
| A7 | Art eines Zusatzfelds gesperrt, sobald ein Wert existiert. | US-MA-06 |
