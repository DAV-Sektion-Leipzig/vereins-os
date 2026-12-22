# Stories: Materialausleihe

Stand: 22.12.2026 · Version 0.2 · Kürzel: MA · Status: abgestimmt (Annahmen bestätigt 22.12.2026)
Quellen: 00-steckbrief.md (v1.0), 01-erhebung.md (v0.5, Regeln R1–R7), rollen.md (v1.4), glossar.md (v1.13, Abschnitt „Materialausleihe“), tech-stack.md.
Umfang: MVP – Bestand: Kategorien, Materialien mit Größen, Anzahl, Foto, Gebühren, Kaution, Prüfabstand und Zusatzfeldern; Stücke mit Zustand, Anschaffungsdatum, Prüfung und Zusatzfeldern; Übersicht mit Suche und Filter. Nicht: Ausleihen und Kalender (Iteration 1), Homepage und Zahlung (Iteration 2), Bibliothek, Lebensdauer.
Änderungen v0.2: Annahmen A1 bis A7 bestätigt (Product Owner 22.12.2026); Spec v0.1.
Änderungen v0.1: Erster Entwurf (Auftrag Product Owner 22.12.2026).

Beispiele sind fiktiv (Personen, Materialien, Beträge). Name in der Oberfläche: „Materialausleihe“. Testzugänge (fiktiv): **Mia Ausleihe** (Rechtevorlage Materialausleihe), **Gerd Geschäftsstelle** (Geschäftsstelle), **Rita Referentin** (Referent:in, nur lesen).

## Zusätzliche Regeln (Ergänzung zu 01-erhebung.md, Abschnitt D)

- **R8 – Material:** Name und Kategorie sind Pflicht; der Name ist innerhalb einer Kategorie eindeutig („Dieses Material gibt es in der Kategorie schon.“). Gebühr je Tag, Gebühr je Woche und Kaution sind Beträge ≥ 0 mit zwei Nachkommastellen; Gebühren sind Pflicht, Kaution optional [ANNAHME].
- **R9 – Größen und Anzahl:** Größen sind optional. Ohne Größen hat das Material eine Anzahl, mit Größen eine Anzahl je Größe (mindestens 1). Größen sind je Material eindeutig.
- **R10 – Stücke:** Beim Anlegen und beim Erhöhen der Anzahl entstehen Stücke mit Zustand „neu“ [ANNAHME] und fortlaufender Nummer je Material (über alle Größen); eine Nummer wird nie wieder vergeben. Die Anzahl sinkt nur, indem ein Stück ausgesondert wird; Stücke werden nicht gelöscht (Verlauf bleibt).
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
| US-MA-04 | Material ändern und Anzahl erhöhen | Must | Materialausleihe, Geschäftsstelle | R8, R9, R10 |
| US-MA-05 | Foto hinterlegen | Must | Materialausleihe, Geschäftsstelle | R15 |
| US-MA-06 | Zusatzfelder anlegen und am Stück ausfüllen | Must | Materialausleihe, Geschäftsstelle | R7, R14 |
| US-MA-07 | Stücke ansehen und Zustand erfassen | Must | Materialausleihe, Geschäftsstelle (alle lesen) | R11, R12 |
| US-MA-08 | Anschaffung und Prüfung erfassen | Must | Materialausleihe, Geschäftsstelle | R6, R13 |
| US-MA-09 | Fällige Prüfungen finden | Must | alle mit MA lesen | R13 |
| US-MA-10 | Stück aussondern | Must | Materialausleihe, Geschäftsstelle | R10, R12 |
| US-MA-11 | Material löschen | Should | Geschäftsstelle | R18 |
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
**möchte ich** ein Material mit Name, Kategorie, Beschreibung, Größen mit Anzahl, Gebühr je Tag und je Woche, Kaution und Prüfabstand anlegen,
**damit** ich den Bestand aus der Excel-Liste von Hand übertragen kann.
**Priorität:** Must · **Regeln:** R5, R8, R9, R10, R13 · **Abhängig von:** US-MA-02

**Akzeptanzkriterien**
- AK1: Gegeben Mia, wenn sie „Kindergurt“, Kategorie Klettergurt, Größen S (Anzahl 3) und L (Anzahl 5), Gebühr 2,00 € je Tag und 8,00 € je Woche, Kaution 30,00 €, Prüfabstand 12 Monate speichert, dann gibt es das Material mit 8 Stücken (Nr. 1–3 Größe S, Nr. 4–8 Größe L), alle im Zustand „neu“.
- AK2: Gegeben „Lawinenschaufel“ ohne Größen mit Anzahl 4, dann entstehen 4 Stücke ohne Größe.
- AK3: Gegeben ein Material ohne Name, ohne Kategorie, ohne Gebühr oder mit Anzahl 0, dann wird nicht gespeichert und das Feld markiert („Bitte gib … an.“) (Fehlerfall).
- AK4: Gegeben „Kindergurt“ in Klettergurt existiert, wenn Mia ein zweites „Kindergurt“ in Klettergurt anlegt, dann erscheint „Dieses Material gibt es in der Kategorie schon.“ (Fehlerfall).
- AK5: Gegeben Rita (nur lesen), dann lehnt die Datenbank das Anlegen ab (Rechte-Fall).

**Nicht Teil dieser Story:** Foto (US-MA-05), Zusatzfelder (US-MA-06), Übernahme per Skript (nicht im Scope).

### US-MA-04: Material ändern und Anzahl erhöhen
**Als** Nutzer mit Rechtevorlage Materialausleihe oder Geschäftsstelle
**möchte ich** die Angaben eines Materials ändern, eine Größe ergänzen und die Anzahl erhöhen,
**damit** der Bestand nach Neuanschaffungen und Preisänderungen stimmt.
**Priorität:** Must · **Regeln:** R8, R9, R10 · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben „Kindergurt“ mit 8 Stücken, wenn Mia bei Größe L die Anzahl um 2 erhöht, dann entstehen Stück Nr. 9 und 10 (Größe L, Zustand „neu“).
- AK2: Gegeben Mia ergänzt die Größe M mit Anzahl 2, dann entstehen Stück Nr. 11 und 12 mit Größe M.
- AK3: Gegeben Mia ändert die Gebühr je Woche auf 10,00 €, dann zeigt die Übersicht den neuen Betrag.
- AK4: Gegeben Mia will die Anzahl verringern, dann ist das Feld nicht verkleinerbar und es erscheint der Hinweis „Weniger Stücke? Sondere das Stück aus.“ (Fehlerfall, R10).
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
**Priorität:** Should · **Regeln:** R18 · **Abhängig von:** US-MA-03

**Akzeptanzkriterien**
- AK1: Gegeben Gerd, wenn er bei „Kindergurt (doppelt)“ „löschen“ wählt und „Material und alle Stücke endgültig löschen?“ bestätigt, dann sind Material, Stücke, Verlauf, Zusatzfelder und Foto gelöscht.
- AK2: Gegeben Mia (bearbeiten), dann sieht sie keine Schaltfläche „löschen“; die Datenbank lehnt ab (Rechte-Fall).
- AK3: Gegeben Gerd bricht die Bestätigung ab, dann bleibt alles erhalten (Fehlerfall).

**Nicht Teil dieser Story:** Löschen, sobald es Ausleihen gibt (Regel ab Iteration 1).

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

## Annahmen (bestätigt vom Product Owner 22.12.2026)

| Nr. | Annahme | Story |
|---|---|---|
| A1 | Rechtevorlage „Materialausleihe“ mit MA bearbeiten pflegt den ganzen Bestand inkl. Kategorien und Gebühren; Löschen nur Geschäftsstelle. | US-MA-02, 11, 12 |
| A2 | Startwerte: Geschäftsstelle verwalten, alle übrigen Vorlagen lesen. | US-MA-12 |
| A3 | Neue Stücke starten mit Zustand „neu“; Bemerkung Pflicht bei defekt und ausgesondert; Zurückholen ausgesonderter Stücke nur durch die Geschäftsstelle. | US-MA-03, 07, 10 |
| A4 | Ein Foto je Material, verkleinert gespeichert. | US-MA-05 |
| A5 | Hinweis „bald fällig“ 30 Tage vor der nächsten Prüfung. | US-MA-09 |
| A6 | Kaution optional, Gebühren Pflicht (auch 0,00 € möglich). | US-MA-03 |
| A7 | Art eines Zusatzfelds gesperrt, sobald ein Wert existiert. | US-MA-06 |
