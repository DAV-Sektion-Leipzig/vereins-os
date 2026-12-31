# Erhebung: Materialausleihe

Datum: 31.12.2026 · Version 0.15 · Beteiligte: Product Owner (Toni Werner), Claude als Referent:in
Grundlage: 00-steckbrief.md v1.10; Ausleihordnung (Vorstandsbeschluss 11.03.2025) und Preisliste Materialausleihe (Stand 01.01.2026), beide vom Product Owner am 25.12.2026 geliefert.
Änderungen v0.15: Abschnitt I: Homepage eingebettet, sofort reserviert, Angaben ohne Login; Einbindung in Pimcore geprüft; Q-MA15 entschieden, neu Q-MA54 und Q-MA55 (Product Owner 31.12.2026).
Änderungen v0.14: Gruppen (R45, Q-MA53) nicht im Scope von 1b; nicht abgeholte Ausleihen nachfragen und verschieben (Product Owner 25.12.2026).
Änderungen v0.13: Q-MA51 bis Q-MA53 entschieden; Umstellung auf die Ausleihgebühr vor Iteration 1b vorgezogen (Product Owner 25.12.2026).
Änderungen v0.12: Ausleihordnung und Preisliste übernommen (Product Owner 25.12.2026): Ausleihgebühr für 3 Wochen statt je Tag und Woche (R5, R34), Überziehungsgebühr 5 € pro Teil und Tag (R38), Familienangehörige und Gruppen (R44, R45), Kaution reduzierbar (R39), Preisliste in H7. Q-MA20, Q-MA43, Q-MA44, Q-MA46, Q-MA48 bis Q-MA50 erledigt. Homepage zuerst ohne Zahlung (Iteration 2), Online-Zahlung über Stripe später (Iteration 3). Neue Fragen Q-MA51 bis Q-MA53.
Änderungen v0.11: Antworten des Product Owners vom 25.12.2026 zu Iteration 1b und zur Homepage: Q-MA38, Q-MA39, Q-MA42, Q-MA45, Q-MA47 entschieden, Q-MA15 und Q-MA43 teilweise; Q-MA20 und Q-MA44 bleiben offen, weil das Gebührenmodell nicht zur Ausleihordnung zu passen scheint (neue Frage Q-MA48); neue Fragen Q-MA49, Q-MA50; Vorschläge zu Erinnerungen (H5) und Homepage (Abschnitt I).
Änderungen v0.10: Iteration 1b aufgenommen (Auftrag Product Owner 23.12.2026): Abschnitt H mit Abläufen, Daten und Regeln R33 bis R42 als Entwurf; neue Fragen Q-MA42 bis Q-MA47.
Änderungen v0.9: Pakete (Q-MA34, Q-MA36, Q-MA37, Product Owner 22.12.2026), Iteration 1c [ANNAHME].
Änderungen v0.8: Q-MA31 bis Q-MA33 entschieden, Annahmen zur Ausleihe bestätigt (Product Owner 22.12.2026); Anschaffungspreis je Stück; Sets mit Fragen Q-MA34 bis Q-MA37.
Änderungen v0.7: Iteration 1 (Anforderungsaufnahme Product Owner 22.12.2026, Q-MA24 bis Q-MA30): Rechte, Abläufe und Zustände der Ausleihe, Daten (Ausleihe, Ausleihende:r), Regeln R19 bis R25, Datenschutz; neue Fragen Q-MA31 bis Q-MA33.
Änderungen v0.6: Zahlungsdienstleister Stripe entschieden (Q-MA16, Product Owner 22.12.2026).
Änderungen v0.5: Prüfabstand beim Material (Q-MA23); Rechte der Vorlage Materialausleihe präzisiert [ANNAHME] (Product Owner 22.12.2026).
Änderungen v0.4: Zusatzfelder am Stück (Text, Datum, Zahl), Prüfung mit Prüfabstand (Product Owner 22.12.2026).
Änderungen v0.3: Zustand je Stück, Anschaffungs- und Prüfdatum, Zusatzfelder, Zugang der Ehrenamtlichen, Iteration 1 (Product Owner 22.12.2026).
Änderungen v0.2: Aufbau Kategorie → Material → Größe mit Anzahl, Gebühr je Tag und Woche, Zustandsstufen, Aktive, Lesen für alle, Erfassung von Hand (Product Owner 22.12.2026).
Änderungen v0.1: Ablauf heute, Nutzer und Schnitt MVP / Iteration 2 nach Angaben des Product Owners (22.12.2026); Leitfragen für die offenen Teile.

## A. Rechtevorlagen & Rechte

| Rechtevorlage | Modul MA | Reichweite | Nutzung | Quelle |
|---|---|---|---|---|
| Materialausleihe (neu) [ANNAHME] | bearbeiten | alle | ganzen Bestand pflegen (Materialien, Kategorien, Gebühren, Stücke, Zustand, Prüfung, aussondern); ab Iteration 1 Belegungsplan mit Namen sehen, Ausleihen anlegen, ändern, absagen (Product Owner 22.12.2026), ab 1b ausgeben und zurücknehmen | Product Owner 22.12.2026 (Ehrenamtliche pflegen den Bestand; Q-MA27) |
| Geschäftsstelle | verwalten [ANNAHME] | alle | zusätzlich falsch angelegte Materialien löschen; ab Iteration 1 wie Materialausleihe, ab 1b Kaution und Rücküberweisung | Product Owner 22.12.2026 (Q-MA27) |
| Admin | verwalten (Startwert) | alle | Rechte vergeben | rollen.md |
| alle übrigen Vorlagen | lesen [ANNAHME: Startwert] | alle | Bestand ansehen und suchen; Belegungsplan ohne Namen der Ausleihenden (Q-MA33) | Product Owner 22.12.2026 (Q-MA3) |
| Mitglied (ohne Zugang) | – | – | ab Iteration 2 Material über die Homepage reservieren | Product Owner 22.12.2026 (Q-MA27) |

Die Ehrenamtlichen der Materialausleihe haben eine Login-Adresse @dav-leipzig.de (Product Owner 22.12.2026, Q-MA12).

## B. Abläufe (inkl. Zustände)

**Heute (Product Owner 22.12.2026):**
1. Mitglied informiert sich auf der Homepage (Inventarliste, Kosten).
2. Anfrage per E-Mail an die Geschäftsstelle mit Zeitraum.
3. Geschäftsstelle prüft die Verfügbarkeit im Kalender der Excel-Liste, sagt zu und klärt die Übergabe per E-Mail.
4. Übergabe zur festen Übergabezeit mittwochs in der Geschäftsstelle durch Ehrenamtliche: Blick in den Kalender, Ausgabe, Abrechnung (Gebühr, Kaution).
5. Rücknahme ebenfalls mittwochs: Prüfung des Zustands, Freigabe der Kaution.
6. Hauptamtliche Mitarbeiter:in der Geschäftsstelle veranlasst die Rücküberweisung der Kaution.

**MVP – Bestand:**
- Material anlegen (mit Größen und Anzahl) → Stücke werden nummeriert angelegt; Anzahl erhöhen legt weitere Stücke an [ANNAHME]; Zustand erfassen (beliebig oft); aussondern → ausgesondert (nicht mehr in der Übersicht, Historie bleibt) [ANNAHME].

**Iteration 1 – Ausleihe (Product Owner 22.12.2026, Q-MA24 bis Q-MA30; Zustände [ANNAHME]):**
1. Anfrage kommt per E-Mail (bis Iteration 2).
2. Geschäftsstelle oder Ehrenamtliche öffnen den Belegungsplan, wählen Zeitraum und Material und sehen die freien Stücke.
3. Sie legen die Ausleihe an: ausleihende Person (Aktive:r aus den Personen oder Mitglied mit Name und E-Mail), ein oder mehrere bestimmte Stücke, Ausgabedatum, Rückgabedatum. Die Stücke sind im Zeitraum geblockt.
4. Ausgabe und Rücknahme meist zur Übergabezeit mittwochs, in Ausnahmefällen an einem anderen Tag (Q-MA24); Bestätigung im Modul ab Iteration 1b.
5. 6 Monate nach der Rückgabe werden die Personendaten unkenntlich; die Ausleihe zählt weiter für die Auswertung (Q-MA28, Q-MA29).

Zustände: reserviert → ausgegeben → zurückgegeben (Zustand geprüft) → Kaution freigegeben → Kaution zurücküberwiesen; Nebenwege abgesagt, überfällig; ab Iteration 2 vorher „angefragt“ (Homepage). In Iteration 1a nur reserviert und abgesagt.

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | reserviert | MA bearbeiten | alle Stücke im Zeitraum frei (R21) |
| reserviert | reserviert (geändert) | MA bearbeiten | neuer Zeitraum bzw. neue Stücke frei (R21) |
| reserviert | abgesagt | MA bearbeiten | [ANNAHME] mit Grund optional |
| reserviert | ausgegeben | MA bearbeiten | Iteration 1b |
| ausgegeben | zurückgegeben | MA bearbeiten | Iteration 1b; Zustand je Stück geprüft |
| zurückgegeben | Kaution freigegeben / zurücküberwiesen | MA verwalten | Iteration 1b |
| – (Iteration 2) | angefragt | Mitglied über die Homepage | alle Stücke im Zeitraum frei (R21); Material ist ab hier blockiert |
| angefragt (Iteration 2) | reserviert | Mitglied | E-Mail-Adresse bestätigt; keine Freigabe nötig (Product Owner 31.12.2026) |
| angefragt (Iteration 2) | verfallen | Vereins OS | nicht innerhalb von 24 Stunden bestätigt [ANNAHME] |

## C. Daten (Feld | Typ | Pflicht | Beispiel | Quelle)

**Material (MVP):**

| Feld | Typ | Pflicht | Beispiel | Quelle |
|---|---|---|---|---|
| Name | Text | ja | „Kindergurt“ | Product Owner |
| Größen | Liste (Text) | nein | S, L | Product Owner 22.12.2026 |
| Kategorie | Auswahl (pflegbar) | ja | Klettergurt | Product Owner |
| Anzahl (je Größe) | Zahl | ja | Größe S: 3, Größe L: 5 | Product Owner 22.12.2026 |
| Foto | Bild | nein | – | Product Owner |
| Ausleihgebühr | Betrag, gilt für 3 Wochen | ja | 10,00 € | Preisliste 01.01.2026 (Product Owner 25.12.2026); ersetzt, vorgezogen vor Iteration 1b, „Gebühr je Tag“ und „Gebühr je Woche“ (so im MVP umgesetzt) |
| Kaution | Betrag | nein | 100 € | Product Owner |
| Beschreibung / Größe | Text | nein | „Größe M“ | [ANNAHME] |
| Zusatzfeld (Definition) | Name + Art (Text, Datum, Zahl) | nein | „Seriennummer“, Text | Product Owner 22.12.2026; [ANNAHME] beim Material angelegt |
| Prüfabstand | Zahl (Monate) | nein | 12 | Product Owner 22.12.2026 (beim Material, gilt für alle Stücke) |
| Lagerort | – | – | – | [OFFEN] |

**Stück (MVP, Product Owner 22.12.2026):**

| Feld | Typ | Pflicht | Beispiel | Quelle |
|---|---|---|---|---|
| Nummer | Zahl (automatisch) | ja | 3 | Q-MA14 |
| Größe | aus dem Material | nein | L | Product Owner |
| Zustand | Auswahl: neu, gut, gebraucht, defekt, ausgesondert | ja | gut | Product Owner |
| Anschaffungsdatum | Datum | nein [ANNAHME] | 15.03.2022 | Product Owner |
| Letzte Prüfung | Datum | nein [ANNAHME] | 01.05.2026 | Product Owner 22.12.2026 |
| Nächste Prüfung | Datum (berechnet: letzte Prüfung + Prüfabstand) | – | 01.05.2027 | Product Owner 22.12.2026 |
| Zusatzfelder (Wert) | Text, Datum oder Zahl | nein | „SN 48213“ | Product Owner 22.12.2026 (immer am Stück) |
| Anschaffungspreis | Betrag | nein [ANNAHME] | 40,00 € | Product Owner 22.12.2026 (Iteration 1, Q-MA32) |

**Zustandseintrag (MVP) [ANNAHME]:** Stück, Zustand, Bemerkung, erfasst am, erfasst von.

**Kategorie (MVP):** Name, aktiv/inaktiv [ANNAHME].

**Ausleihe (Iteration 1, Product Owner 22.12.2026):**

| Feld | Typ | Pflicht | Beispiel | Quelle |
|---|---|---|---|---|
| Ausleihende:r | Person (Aktive:r) oder Mitglied (Name, E-Mail) | ja | Mia Fiktiv, mia@example.test | Q-MA27, Q-MA28 |
| Stücke | Liste bestimmter Stücke (Material, Nummer), wie ein Warenkorb; ab Iteration 1c auch als Paket | ja, mindestens 1 | LVS-Gerät Test Nr. 3, Lawinenschaufel Test Nr. 1 | Q-MA25, Product Owner 22.12.2026 |
| Ausgabedatum | Datum | ja | Mi 13.01.2027 | Q-MA24 |
| Rückgabedatum | Datum (≥ Ausgabedatum) | ja | Mi 20.01.2027 | Q-MA24 |
| Zustand der Ausleihe | reserviert, abgesagt (1a); ausgegeben, zurückgegeben … (1b) | ja | reserviert | [ANNAHME] |
| Paket | Verweis auf ein Paket (ab Iteration 1c) | nein | Lawine | Q-MA34; Aufbau [OFFEN] Q-MA35 |
| Bemerkung | Text | nein | „Skitour Allgäu“ | [ANNAHME] |
| angelegt am / von | Zeitstempel, Person | ja | – | [ANNAHME] |

**Ausleihende:r (Iteration 1):** Aktive:r = Verweis auf eine Person im Vereins OS mit Ehrenamtsstatus „aktiv“ (R1); Mitglied = Name und E-Mail-Adresse, ohne Anlage als Person (Q-MA28, Product Owner 22.12.2026).

**Paket (Iteration 1c [ANNAHME], Product Owner 22.12.2026):** übliche Zusammenstellung, die gemeinsam ausgeliehen wird, z. B. Paket „Lawine“ (LVS-Gerät, Schaufel, Sonde), Paket „Klettersteig“ (Klettergurt, Klettersteigset, Helm) (Q-MA34). Eigene Ausleihgebühr und eigene Kaution (Q-MA36; Preisliste: Klettersteig Komplettset 25 € statt 35 € einzeln, Kaution 200 €); nur vollständig ausleihbar (Q-MA37). Aufbau [OFFEN] Q-MA35.

**Auswertung (Iteration 1, Q-MA29):** je Stück Anzahl der Ausleihen und ausgeliehene Tage; je Material und Kategorie summiert. Für die Wirtschaftlichkeit je Stück Anschaffungspreis gegen Summe der Gebühren (ab 1b); Beispiel Helm 40 €, 10 × 5 € = 10 € Überschuss (Q-MA32).

**Startbestand (Beispiele, Product Owner):** Klettergurte, Steigeisen, Lawinenschaufeln, Lawinensonden, LVS-Geräte, Helme, Klettersteigsets; beliebig erweiterbar. Erfassung von Hand durch die Ehrenamtlichen aus der Excel-Liste, keine Übernahme per Skript (Product Owner 22.12.2026).

## D. Regeln (R1, R2 …)

- R1: Aktive leihen ohne Gebühr und ohne Kaution (Product Owner 22.12.2026; wirksam ab Iteration 1). „Aktiv“ = im Ehrenamtsmanagement als aktiv geführt (meist Personen mit Funktion oder Amt), d. h. Ehrenamtsstatus „aktiv“ (Product Owner 22.12.2026).
- R2: Externe leihen nicht (Product Owner 22.12.2026).
- R3: Mitgliedschaft prüft die Geschäftsstelle, zunächst optional (Product Owner 22.12.2026).
- R4: [ANNAHME] Stücke mit Zustand defekt oder ausgesondert zählen nicht als verfügbar.
- R6: Nächste Prüfung = letzte Prüfung + Prüfabstand in Monaten (Product Owner 22.12.2026). [ANNAHME] Ohne Prüfabstand keine nächste Prüfung; überfällig ab dem Tag nach der nächsten Prüfung; Hinweis 30 Tage vorher.
- R7: Zusatzfelder werden immer am einzelnen Stück gepflegt; der Wert passt zur Art des Felds (Text, Datum, Zahl), sonst Fehlermeldung (Product Owner 22.12.2026).
- R5: Eine Ausleihgebühr je Material, gültig für 3 Wochen, für alle Mitglieder gleich (Preisliste 01.01.2026, Product Owner 25.12.2026). Ersetzt „je Tag und je Woche“ (Q-MA18); Berechnung in R34.
- R19 – Zeitraum: Ausgabedatum und Rückgabedatum sind Pflicht, Rückgabe nicht vor Ausgabe; nicht an den Mittwoch gebunden (Q-MA24). [ANNAHME] Ausgabe nicht in der Vergangenheit beim Anlegen.
- R20 – Stücke: Eine Ausleihe umfasst ein oder mehrere bestimmte Stücke (Q-MA25); ausgesonderte und defekte Stücke lassen sich nicht wählen.
- R21 – Keine Überbuchung: Ein Stück kann nicht in zwei Ausleihen mit überschneidendem Zeitraum stecken (abgesagte zählen nicht); die Datenbank lehnt ab (Q-MA30). Nach der Kontrolle kann ein Stück am Rückgabetag wieder ausgegeben werden: Rückgabetag der einen = Ausgabetag der nächsten Ausleihe ist erlaubt, jede weitere Überschneidung nicht (Q-MA31).
- R22 – Ausfall: Wird ein Stück mit künftiger Ausleihe defekt oder ausgesondert, markiert der Belegungsplan die Ausleihe als „Stück fällt aus“; Hinweis auf der Startseite für MA bearbeiten (Q-MA30).
- R26 – Anschaffungspreis: optionaler Betrag ≥ 0 je Stück; beim Anlegen bzw. Erhöhen der Anzahl für alle neuen Stücke vorgebbar [ANNAHME] (Q-MA32).
- R23 – Ausleihende:r: Jede Ausleihe nennt die ausleihende Person: Aktive:r aus den Personen oder Mitglied mit Name und E-Mail (Q-MA27, Q-MA28).
- R24 – Löschung: 6 Monate nach dem Rückgabedatum werden Name, E-Mail und Verweis auf die Person entfernt; Stücke und Zeitraum bleiben (Q-MA28); abgesagte Ausleihen ebenso (Product Owner 22.12.2026) [ANNAHME: täglicher Job wie ma_daily].
- R25 – Häufigkeit: Je Stück werden Anzahl der Ausleihen und ausgeliehene Tage gezählt, auch nach der Löschung der Personendaten (Q-MA29).
- [OFFEN] Höchstdauer, Verlust und Schaden (Q-MA9).

## E. Schnittstellen

- AD: Rechte, Rechtevorlage, Personen.
- EA: Ehrenamtsstatus (R1); Schlüssel Materiallager (Q-MA8).
- TK: Reservierung aus einer Planung (Q-MA7).
- SC: E-Mail-Erinnerung (Iteration 1b, H5); Zahlungsdienstleister Stripe mit eigenem Konto (Q-MA16; ab Iteration 3, uebergabe-zahlungsdienstleister.md).
- Homepage: Verfügbarkeit und Reservierung ohne Zahlung (Iteration 2, Abschnitt I); ohne Rechte für `anon`, nur serverseitig [ANNAHME].
- FI / DS: Gesamtbudget „Ausleihe/Bibliothek“ (Q-MA9).

## F. Datenschutz

- MVP: keine Personendaten außer „erfasst von“ am Zustand [ANNAHME].
- Ab Iteration 1: Ausleihende werden mit der Ausleihe gespeichert: Aktive als Verweis auf die Person, Mitglieder mit Name und E-Mail-Adresse (Product Owner 22.12.2026, Q-MA28). Sichtbar für MA bearbeiten (Ehrenamtliche und Geschäftsstelle, Q-MA27); übrige mit MA lesen sehen den Belegungsplan ohne Namen (Q-MA33). Löschfrist: 6 Monate nach der Rückgabe unkenntlich (R24).

## G. Nicht-funktional

- Mobil ab 375 px.
- Fotos in Supabase Storage, [ANNAHME] verkleinert auf höchstens 1 MB je Bild.
- [OFFEN] Mengengerüst (Anzahl Materialien, Ausleihen im Jahr).

## H. Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution (Entwurf)

Auftrag Product Owner 23.12.2026. Alles in diesem Abschnitt ist [ANNAHME], wenn keine Quelle genannt ist. In 1b wird wie bisher auf das Konto der Sektion überwiesen, außerhalb des Vereins OS; das Vereins OS berechnet die Beträge, und die Bearbeitenden bestätigen den Eingang [ANNAHME]. Die Online-Zahlung über Stripe folgt erst nach der Homepage, in Iteration 3 (Product Owner 25.12.2026, Q-MA50).

### H1. Abläufe

**Ausgabe** (MA bearbeiten, meist mittwochs, am Handy):
1. Reservierte Ausleihe öffnen; „heute auszugeben“ steht oben in der Liste.
2. Stücke abhaken; ein Stück lässt sich gegen ein freies tauschen.
3. Das Modul zeigt Gebühr und Kaution. Eingang bestätigen, „Ausgeben“. Beides wird vorzugsweise vorab überwiesen, die Kaution spätestens am Tag der Ausgabe (Ausleihordnung).

**Nicht abgeholt** (Product Owner 25.12.2026): Das Vereins OS fragt per E-Mail nach. Die Bearbeitenden verschieben die Ausleihe; bezahlte Beträge gelten weiter.

**Verlängerung** (MA bearbeiten) [ANNAHME]: Rückgabedatum einer ausgegebenen Ausleihe nach hinten legen, solange es nicht vorbei ist und alle Stücke frei sind (R21). Das Modul zeigt die zusätzliche Gebühr (R34).

**Rücknahme** (MA bearbeiten):
1. Ausgegebene Ausleihe öffnen; „heute zurück“ und „überfällig“ stehen oben.
2. Je Stück den Zustand bestätigen oder ändern (Verlauf wie im MVP, R12).
3. Ist die Rückgabe verspätet, zeigt das Modul die Überziehungsgebühr (R38).
4. Kaution freigeben, ganz oder mit Einbehalt und Grund.

**Rücküberweisung** (Geschäftsstelle, MA verwalten): Liste „Kaution zurückzuzahlen“; nach der Überweisung als erledigt markieren.

### H2. Zustände

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| reserviert | ausgegeben | MA bearbeiten | kein Stück defekt oder ausgesondert; Gebühr und Kaution bestätigt (Aktive: entfällt) |
| ausgegeben | zurückgegeben | MA bearbeiten | alle Stücke zurück, Zustand je Stück bestätigt |

Die Kaution hat einen eigenen Stand, damit Aktive und Material ohne Kaution keinen Sonderweg brauchen: keine → erhalten → freigegeben → zurückgezahlt. „Überfällig“ ist kein Zustand, sondern ein Hinweis: ausgegeben und Rückgabedatum vorbei.

### H3. Daten (Ergänzung der Ausleihe)

| Feld | Typ | Pflicht | Beispiel |
|---|---|---|---|
| ausgegeben am / von, zurückgegeben am / von | Zeitstempel, Person | bei Ausgabe bzw. Rücknahme | Mi 13.01.2027 |
| Ausleihgebühr | Betrag, berechnet und festgehalten | ja | 25,00 € |
| Überziehungsgebühr | Betrag, bei der Rücknahme berechnet | nein | 30,00 € |
| Art der Ausleihe | Aktive:r für sich selbst, Mitglied, Familienangehörige:r einer/eines Aktiven, Gruppe der Sektion (R35, R44, R45) | ja | Mitglied |
| Kaution | Betrag, berechnet und festgehalten | nein | 100,00 € |
| Zahlweg | Überweisung, einziger Weg (Product Owner 25.12.2026, Q-MA49); kein eigenes Feld nötig [ANNAHME] | – | – |
| Einbehalt und Grund | Betrag ≤ Kaution, Text | nein | 20,00 €, „Schnalle fehlt“ |
| Kaution zurückgezahlt am / von | Datum, Person | nein | 22.01.2027 |

### H4. Regeln

- R33 – Tage einer Ausleihe: Rückgabedatum minus Ausgabedatum; Mittwoch bis Mittwoch = 7 Tage (Product Owner 25.12.2026, Q-MA42). Drei Wochen von Mittwoch bis Mittwoch sind damit 21 Tage. Die Auswertung zählt weiter beide Tage mit (R31: 8 Tage).
- R34 – Ausleihgebühr je Stück (Product Owner 25.12.2026, Quelle Preisliste 01.01.2026): Die Gebühr gilt für 3 Wochen, auch bei kürzerer Ausleihe. Bei Verlängerung fällt sie ab der 4. Woche noch einmal an. Eine Gebühr je angefangene 3 Wochen (Product Owner 25.12.2026, Q-MA51; die Preisliste nennt für die dritte Gebühr „ab 6. Wo.“, es gilt die 7. Woche). Beispiel Kletterhelm 10 €: bis 21 Tage 10 €, 22 bis 42 Tage 20 €, ab 43 Tagen 30 €.
- R35 – Aktive zahlen für sich selbst weder Gebühr noch Kaution (R1, Ausleihordnung Punkt 1). Das gilt nicht stellvertretend für andere; Mitnahme für andere Aktive nur mit deren schriftlicher Bestellung (Punkt 2). [ANNAHME] Dafür wird eine eigene Ausleihe auf die andere Person angelegt; die Bestellung prüfen die Bearbeitenden, sie wird nicht im Vereins OS abgelegt.
- R44 – Familienangehörige von Aktiven zahlen die Gebühr, aber keine Kaution (Ausleihordnung Punkt 4). [ANNAHME] Erfasst wie ein Mitglied (Name, E-Mail) mit der Angabe „Familie einer/eines Aktiven“, ohne deren Namen.
- R45 – **Nicht im Scope von 1b** (Product Owner 25.12.2026, seltener Fall); bis dahin leiht eine aktive Person für sich [ANNAHME]. Für später festgehalten: Gruppen der Sektion leihen ohne Gebühr und Kaution, wenn das zuständige Referat zustimmt (Ausleihordnung Punkt 5). Die Bearbeitenden haken bei der Ausleihe „vom Referat bestätigt“ an (Product Owner 25.12.2026, Q-MA53). [ANNAHME] Sie wählen dazu die Gruppe; eine Person ist als Ausleihende:r eingetragen.
- R36 – Gebühr und Kaution werden bei der Ausgabe festgehalten; spätere Preisänderungen am Material wirken nicht auf ausgegebene Ausleihen.
- R37 – Abweichung: Gebühr und Überziehungsgebühr lassen sich mit Grund von Hand ändern (z. B. Erlass; bis zu den Paketen in 1c auch der Preis des Klettersteig Komplettsets) [ANNAHME].
- R38 – Verspätete Rückgabe (Product Owner 25.12.2026, Quelle Ausleihordnung; Q-MA44): Überziehungsgebühr 5 € pro Teil und Tag ab dem Tag nach dem Rückgabedatum, ohne Höchstbetrag. Beispiel: 2 Stücke, 3 Tage zu spät = 30 €. Abgrenzung [ANNAHME]: Wer vor dem Rückgabedatum verlängert, zahlt die Gebühr nach R34; wer ohne Verlängerung zu spät zurückgibt, zahlt die Überziehungsgebühr, nicht beides. [ANNAHME] Der Satz von 5 € ist in den Einstellungen änderbar (MA verwalten). Auch Aktive und Gruppen zahlen die Überziehungsgebühr; sie lässt sich mit Grund erlassen (R37) (Product Owner 25.12.2026, Q-MA52). Frühere Rückgabe: keine Erstattung, die Gebühr ist eine Pauschale [ANNAHME].
- R39 – Kaution: Summe der Kautionen aller Stücke (Product Owner 25.12.2026, Q-MA45). In Absprache lässt sie sich beschränken (Ausleihordnung): MA bearbeiten kann den Betrag mit Grund verringern [ANNAHME]. Eine feste Obergrenze wird später geprüft.
- R43 – Rückgabe nur vollständig: Alle Stücke einer Ausleihe kommen gemeinsam zurück; einzelne Rückgabe ist nicht im Scope (Product Owner 25.12.2026, Q-MA47).
- R40 – Schaden und Verlust: Zu ersetzen ist der Schaden, der Wiederbeschaffungswert oder der Zeitwert; die Kaution wird verrechnet, die Pflicht gilt auch ohne Kaution (Ausleihordnung). Einbehalt höchstens in Höhe der Kaution, mit Grund; weitergehender Ersatz läuft außerhalb des Vereins OS [ANNAHME]. [ANNAHME] Auch eine offene Überziehungsgebühr kann mit der Kaution verrechnet werden.
- R41 – Überfällig: Ein nicht zurückgegebenes Stück bleibt belegt, auch über das Rückgabedatum hinaus. Folgt eine andere Ausleihe, erscheint dort ein Hinweis wie bei „Stück fällt aus“ (R22).
- R42 – Löschung: Die Frist von 6 Monaten (R24) beginnt mit der tatsächlichen Rückgabe und erst, wenn die Kaution erledigt ist. Heute zählt nur das geplante Rückgabedatum; ohne Änderung verlöre eine überfällige Ausleihe den Namen, obwohl das Material fehlt.
- R31 ab 1b: Gezählt wird, sobald ausgegeben ist (bestätigt mit A21). Die Auswertung zeigt zusätzlich Einnahmen und Überschuss je Stück (Q-MA32).

### H5. Schnittstellen und Datenschutz

- **SC, E-Mail-Erinnerung** (Product Owner 25.12.2026, Q-MA46): Der Versand kennt bisher nur Personen aus dem Vereins OS. Für Mitglieder (Name und E-Mail an der Ausleihe) muss der Schnittstellen-Connector freie Empfängeradressen annehmen; das ändert R5 der Erhebung SC. Der Link ins Vereins OS entfällt in diesen E-Mails. Termine:

  | Wann | An wen | Inhalt |
  |---|---|---|
  | 1 Tag nach dem Ausgabedatum, nicht abgeholt (Product Owner 25.12.2026) | ausleihende Person | Nachfrage, ob das Material noch gebraucht wird; die Ausleihe wird dann verschoben |
  | 2 Tage vor Rückgabe | ausleihende Person | Termin, Stücke, Übergabezeit |
  | 1 Tag überfällig | ausleihende Person | Bitte um Rückgabe, Hinweis auf 5 € pro Teil und Tag |
  | danach wöchentlich, höchstens 3-mal | ausleihende Person | erneute Erinnerung |
  | 7 Tage überfällig | Geschäftsstelle | bitte persönlich nachfassen |

- **Zahlweg und Kontodaten:** nur Überweisung (Product Owner 25.12.2026, Q-MA49), in 1b auf das Konto der Sektion wie heute. Das Vereins OS speichert keine IBAN; die Kaution überweist die Geschäftsstelle zurück (Product Owner 25.12.2026, Q-MA43).
- **FI:** Gebühren und Kautionen bucht weiterhin die Buchhaltung; das Vereins OS zeigt nur Beträge (Q-MA40).

### H6. Nicht in 1b

Gruppen der Sektion (R45), Homepage (Iteration 2), Online-Zahlung (Iteration 3), einzelne Rückgabe von Stücken (Q-MA47), Pakete (1c), Verlust über die Kaution hinaus, Mahnverfahren, Quittung als PDF.

### H7. Preisliste (Stand 01.01.2026)

Quelle: Preisliste Materialausleihe, vom Product Owner am 25.12.2026 geliefert. Die Ausleihgebühr gilt für 3 Wochen. Die Beträge sind Daten am Material und werden dort gepflegt, nicht im Code. [ANNAHME] Beim Umstieg auf die eine Ausleihgebühr tragen die Ehrenamtlichen bzw. die Geschäftsstelle die Beträge nach dieser Liste ein; aus den alten Tages- und Wochenpreisen wird nichts umgerechnet.

| Kennung | Ausrüstung | Kaution | Ausleihgebühr |
|---|---|---|---|
| KH | Kletterhelm | 50,00 € | 10,00 € |
| KG | Klettergurt | 50,00 € | 10,00 € |
| KS | Klettersteigset (einzeln) | 100,00 € | 15,00 € |
| KS+KG+KH | Klettersteig Komplettset: Helm, Gurt, Set | 200,00 € | 25,00 € |
| SC | Schneeschuh | 200,00 € | 20,00 € |
| SE Alt | Steigeisen alt, Körbchenbindung ohne Antistollplatten | 50,00 € | 10,00 € |
| SE | Steigeisen, Körbchenbindung mit Antistollplatten | 100,00 € | 15,00 € |
| SE | Steigeisen, Kipphebel mit Antistollplatten | 170,00 € | 20,00 € |
| GR | Grödel | 50,00 € | 5,00 € |
| EP | Eispickel | 90,00 € | 15,00 € |
| EG | Eisgerät | 220,00 € | 20,00 € |
| SF | Schneeschaufel | 60,00 € | 10,00 € |
| LS | Lawinensonde | 60,00 € | 10,00 € |
| LV | LVS-Gerät | 240,00 € | 25,00 € |
| KK | Klemmkeile Set mit Klemmkeilentferner | 120,00 € | 20,00 € |
| KA HMS | HMS-Karabiner | 15,00 € | 3,00 € |
| KA Schraub | Schraubkarabiner | 15,00 € | 3,00 € |
| KA Schnapp | Schnappkarabiner | 15,00 € | 3,00 € |
| ES | Eisschrauben | 60,00 € | 15,00 € |
| FR | Friends Set | 300,00 € | 30,00 € |
| SK | Steigklemme | 50,00 € | 10,00 € |
| TB | Tibloc | 20,00 € | 5,00 € |
| WR | Winterraumschlüssel | 50,00 € | 2,50 € |

Das Komplettset ist günstiger als die Einzelteile (25 € statt 35 €) und braucht dafür die Pakete aus Iteration 1c; bis dahin wird der Betrag von Hand angepasst (R37).

## I. Iteration 2 – Homepage

- Schnitt (Product Owner 25.12.2026): Zuerst zeigt die Homepage, was verfügbar ist, und Mitglieder können reservieren. Die Zahlung kommt deutlich später (Iteration 3, Abschnitt J); bis dahin wird überwiesen wie in 1b.
- Die Homepage läuft mit **Pimcore** (Product Owner 25.12.2026, Q-MA15).

**Entschieden (Product Owner 31.12.2026):**
- Besucher:innen sollen dav-leipzig.de nicht verlassen; die Ausleihe erscheint wie ein Teil der Homepage.
- Angaben: Name, E-Mail-Adresse, Mitgliedsnummer, ohne Login. Die E-Mail-Adresse wird über einen Link bestätigt; die Mitgliedschaft prüfen die Bearbeitenden bei Bedarf.
- Die Reservierung gilt sofort, ohne Freigabe. Auch zwischen Absenden und Bestätigung der E-Mail-Adresse („angefragt“) ist das Material blockiert.
- Öffentlich sichtbar sind nur Material, Fotos, Preise und freie Zeiträume, keine Namen.

### I1. Einbindung in Pimcore (geprüft 31.12.2026)

| Weg | Ergebnis |
|---|---|
| **Eigene Seite des Vereins OS, per iframe eingebettet** | **Empfehlung.** Kopf, Menü und Adresse der Homepage bleiben, der Bestand ist immer aktuell. |
| Eigener Baustein („Brick“) in Pimcore | Geht, braucht aber Programmierung im Pimcore-System. Nur nötig, wenn die Höhe sich automatisch anpassen soll. |
| Daten in Pimcore pflegen | Nicht empfohlen: Entwicklung und zweiter Datenbestand. |

- Quelle Pimcore-Dokumentation, Version 2024.4: Das normale Textfeld (WYSIWYG) lässt in der Grundeinstellung das Element `iframe` mit `src`, `width`, `height` und `title` zu (https://docs.pimcore.com/platform/2024.4/Pimcore/Documents/Editables/WYSIWYG/). Bausteine entstehen dagegen als Programmcode (https://docs.pimcore.com/platform/2024.4/Pimcore/Documents/Editables/Areablock/Bricks/).
- Andere Sektionen betten laut Websuche bereits fremde Inhalte ein, z. B. Bremen Google Kalender und Karten und mehrere Sektionen das Buchungssystem von Yolawo; teils ist vorher eine Einwilligung nötig.
- **Nicht geprüft:** ob das Redaktionssystem unserer Homepage die Grundeinstellung nutzt, ob ein Feld für HTML-Code sichtbar ist und welche Pimcore-Version läuft. Die Homepage lehnt automatische Zugriffe ab.
- [OFFEN] **Q-MA54** Probe im Redaktionssystem: eine Testseite mit einem iframe anlegen und in der Vorschau ansehen. Geht es nicht, beim Bundesverband nach einem iframe-Baustein fragen.
- Grenze: Ohne Programmierung in Pimcore hat der iframe eine feste Höhe. Die Seite wird deshalb in kurzen Schritten aufgebaut (Material, Zeitraum, Angaben) und scrollt bei Bedarf in sich [ANNAHME].
- Rückfall: Geht das Einbetten nicht, wird dieselbe Seite verlinkt. Die Entwicklung ist in beiden Fällen gleich.

### I2. Folgen für das Vereins OS

- Das Vereins OS verbietet heute jeder Website, es einzubetten. Eine Ausnahme gilt nur für die öffentliche Seite und nur für dav-leipzig.de.
- Zugriff nur serverseitig, keine Rechte für `anon`.
- Der Schnittstellen-Connector lässt in E-Mails an Mitglieder bisher keinen Link zu (spec.md SC Abschnitt 14); für die Bestätigung braucht es eine Ausnahme.
- Die Mitgliedsnummer kommt als neues personenbezogenes Datum hinzu, mit derselben Löschfrist (R24, R42).
- [OFFEN] **Q-MA55** Datenschutz: Hinweistext am Formular und Ergänzung der Datenschutzerklärung und des Verarbeitungsverzeichnisses. Klärt: Geschäftsstelle, vor dem Start.

## J. Iteration 3 – Online-Zahlung über Stripe (Vorüberlegung)

- Überweisung über Stripe; Stripe meldet den Zahlungseingang (Product Owner 25.12.2026, Q-MA43, Q-MA49). Keine SEPA-Lastschrift, weil das Mitglied sie zurückfordern kann (Q-MA39). Karte und PayPal sind zum Start nicht dabei; das ersetzt „PayPal ist Pflicht“ aus Q-MA16.
- Gebühren von Stripe trägt vorerst die Sektion, wegen des geringeren Personalaufwands (Product Owner 25.12.2026, Q-MA38).
- Zu beachten (Dokumentation von Stripe, Websuche 25.12.2026, vor der Umsetzung prüfen):
  - Erstattung der Kaution: Fehlen Stripe die Bankdaten, fragt Stripe sie per E-Mail beim Mitglied ab; ohne Antwort scheitert die Erstattung nach 45 Tagen (https://docs.stripe.com/payments/customer-balance/refunding). Die Geschäftsstelle muss das sehen [ANNAHME].
  - Zu wenig überwiesen: Die Zahlung bleibt offen; die Ausleihe zeigt das an [ANNAHME].
  - Stripe verlangt in Deutschland zusätzliche Angaben zur Freischaltung (https://support.stripe.com/questions/bank-transfers-onboarding-requirements-in-germany). [OFFEN] Gebühr je Überweisung im Stripe-Konto prüfen.

## Offene Fragen (Frage | Wer klärt | bis wann)

| Frage | Wer klärt | bis wann |
|---|---|---|
| Q-MA35 Aufbau eines Pakets | Product Owner | vor Iteration 1c |
| Q-MA54 Probe: iframe im Redaktionssystem der Homepage (Abschnitt I1) | Product Owner | vor dem Bau der öffentlichen Seite |
| Q-MA55 Datenschutzhinweis und Verarbeitungsverzeichnis für die Homepage | Geschäftsstelle | vor dem Start |
| Q-MA6 bis Q-MA9 (später) | Product Owner | – |
