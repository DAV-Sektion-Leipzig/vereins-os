# Stories: Materialausleihe

Stand: 23.12.2026 · Version 0.7 · Kürzel: MA · Status: MVP abgestimmt und umgesetzt; Iteration 1a abgestimmt (Annahmen A15–A24 bestätigt 22.12.2026)
Quellen: 00-steckbrief.md (v1.4), 01-erhebung.md (v0.9, Regeln R1–R7, R19–R26), rollen.md (v1.4), glossar.md (v1.17, Abschnitt „Materialausleihe“), tech-stack.md.
Umfang: Iteration 1a – Belegungsplan und Ausleihen (US-MA-14 bis US-MA-23). MVP – Bestand: Kategorien, Materialien mit Größen, Anzahl, Foto, Gebühren, Kaution, Prüfabstand und Zusatzfeldern; Stücke mit Zustand, Anschaffungsdatum, Prüfung und Zusatzfeldern; Übersicht mit Suche und Filter. Nicht: Ausleihen und Kalender (Iteration 1), Homepage und Zahlung (Iteration 2), Bibliothek, Lebensdauer.
Hinweis 25.12.2026: „Gebühr je Tag“ und „Gebühr je Woche“ (R8, US-MA-03, US-MA-04) beschreiben den umgesetzten Stand. Vor Iteration 1b ersetzt sie eine Ausleihgebühr für 3 Wochen, als eigene Umstellung vorgezogen (Product Owner 25.12.2026; 01-erhebung.md R5, R34); eigene Stories folgen.
Änderungen v0.7: US-MA-14: Belegungsplan zeigt einen fortlaufenden Zeitraum von 1, 4 (Standard) oder 8 Wochen, der 3 Tage vor heute bzw. dem gewählten Tag beginnt; „vor“/„zurück“ blättern um eine Woche; Monate stehen über den Tagen, Ausleihen laufen über den Monatswechsel durch (Product Owner 23.12.2026, ersetzt Woche ab Montag und Kalendermonat).
Änderungen v0.6: R10, US-MA-03 und US-MA-04: Nummer eines Stücks frei eingeben (z. B. „KG-01“), im ganzen Bestand eindeutig, änderbar; statt Anzahl und fortlaufender Nummer (Product Owner 23.12.2026).
Änderungen v0.5: Regel R32 und US-MA-11 AK4: Material mit Ausleihen nur aussondern, nicht löschen (Product Owner 23.12.2026).
Änderungen v0.4: Annahmen A15 bis A24 bestätigt (Product Owner 22.12.2026); A18 ergänzt: Der Vorschlag „nächster Mittwoch“ lässt sich von Hand auf ein anderes Datum legen.
Änderungen v0.3: Stories Iteration 1a (US-MA-14 bis US-MA-23, Regeln R27–R31, Annahmen A15–A24) nach der Anforderungsaufnahme vom 22.12.2026 (Steckbrief v1.4, Erhebung v0.9).
Änderungen v0.2: Annahmen A1 bis A7 bestätigt (Product Owner 22.12.2026); Spec v0.1.
Änderungen v0.1: Erster Entwurf (Auftrag Product Owner 22.12.2026).

Beispiele sind fiktiv (Personen, Materialien, Beträge). Name in der Oberfläche: „Materialausleihe“. Testzugänge (fiktiv): **Mia Ausleihe** (Rechtevorlage Materialausleihe), **Gerd Geschäftsstelle** (Geschäftsstelle), **Rita Referentin** (Referent:in, nur lesen).

## Zusätzliche Regeln (Ergänzung zu 01-erhebung.md, Abschnitt D)

- **R8 – Material:** Name und Kategorie sind Pflicht; der Name ist innerhalb einer Kategorie eindeutig („Dieses Material gibt es in der Kategorie schon.“). Gebühr je Tag, Gebühr je Woche und Kaution sind Beträge ≥ 0 mit zwei Nachkommastellen; Gebühren sind Pflicht, Kaution optional [ANNAHME].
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
**möchte ich** auf der Seite „Materialausleihe“ alle Materialien mit Foto, Kategorie, Größen, verfügbaren Stücken, Gebühren und Kaution sehen, suchen und filtern,
**damit** ich ohne die Excel-Liste weiß, was die Sektion hat und was verfügbar ist.
**Priorität:** Must · **Regeln:** R4, R11, R13, R16, R17 · **Abhängig von:** US-MA-12

**Akzeptanzkriterien**
- AK1: Gegeben Material „Kindergurt“ (Kategorie Klettergurt) mit Größe S: 3 Stücke (davon 1 defekt) und Größe L: 5 Stücke, wenn Rita die Übersicht öffnet, dann sieht sie eine Zeile „Kindergurt“ mit Kategorie, Foto, „verfügbar 7 von 8“, Größe S „2 von 3“, Größe L „5 von 5“, Gebühr je Tag und je Woche und Kaution.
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
**möchte ich** ein Material mit Name, Kategorie, Beschreibung, Größen mit den Nummern ihrer Stücke, Gebühr je Tag und je Woche, Kaution und Prüfabstand anlegen,
**damit** ich den Bestand aus der Excel-Liste von Hand übertragen kann.
**Priorität:** Must · **Regeln:** R5, R8, R9, R10, R13 · **Abhängig von:** US-MA-02

**Akzeptanzkriterien**
- AK1: Gegeben Mia, wenn sie „Kindergurt“, Kategorie Klettergurt, Größen S (Nummern KG-01 bis KG-03) und L (KG-04 bis KG-08), Gebühr 2,00 € je Tag und 8,00 € je Woche, Kaution 30,00 €, Prüfabstand 12 Monate speichert, dann gibt es das Material mit 8 Stücken mit genau diesen Nummern, alle im Zustand „neu“.
- AK2: Gegeben „Lawinenschaufel“ ohne Größen mit den Nummern LS-01 bis LS-04, dann entstehen 4 Stücke ohne Größe.
- AK2a: Gegeben die Nummer KG-01 gibt es schon (bei irgendeinem Material) oder sie steht zweimal in der Eingabe, dann wird nicht gespeichert: „Die Nummer KG-01 gibt es schon bei Kindergurt.“ bzw. „Die Nummer KG-01 steht doppelt in deiner Eingabe.“ (Fehlerfall, R10).
- AK3: Gegeben ein Material ohne Name, ohne Kategorie, ohne Gebühr oder ohne Nummer eines Stücks, dann wird nicht gespeichert und das Feld markiert („Bitte gib … an.“) (Fehlerfall).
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
- AK3: Gegeben Mia ändert die Gebühr je Woche auf 10,00 €, dann zeigt die Übersicht den neuen Betrag.
- AK4: Gegeben Mia will weniger Stücke, dann geht das beim Bearbeiten nicht und es erscheint der Hinweis „Weniger Stücke? Sondere das Stück aus.“ (Fehlerfall, R10).
- AK5: Gegeben eine Größe hat noch Stücke im Bestand, wenn Mia sie entfernen will, dann erscheint „Zu dieser Größe gibt es noch Stücke.“ (Fehlerfall).
- AK6: Gegeben Rita (nur lesen), dann lehnt die Datenbank Änderungen ab (Rechte-Fall).

**Nicht Teil dieser Story:** Historie von Preisänderungen (Gebühr gilt ab Iteration 1 zum Zeitpunkt der Ausleihe [ANNAHME]).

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
