# Erhebung: Materialausleihe

Datum: 23.12.2026 · Version 0.10 · Beteiligte: Product Owner (Toni Werner), Claude als Referent:in
Grundlage: 00-steckbrief.md v1.5.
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
| Mitglied (ohne Zugang) | – | – | ab Iteration 2 Ausleihe über die Homepage anfragen | Product Owner 22.12.2026 (Q-MA27) |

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
| – (Iteration 2) | angefragt | Mitglied über die Homepage | Bestätigung durch MA bearbeiten [ANNAHME] |

## C. Daten (Feld | Typ | Pflicht | Beispiel | Quelle)

**Material (MVP):**

| Feld | Typ | Pflicht | Beispiel | Quelle |
|---|---|---|---|---|
| Name | Text | ja | „Kindergurt“ | Product Owner |
| Größen | Liste (Text) | nein | S, L | Product Owner 22.12.2026 |
| Kategorie | Auswahl (pflegbar) | ja | Klettergurt | Product Owner |
| Anzahl (je Größe) | Zahl | ja | Größe S: 3, Größe L: 5 | Product Owner 22.12.2026 |
| Foto | Bild | nein | – | Product Owner |
| Gebühr je Tag | Betrag | ja [ANNAHME] | 3,00 € | Product Owner 22.12.2026 |
| Gebühr je Woche | Betrag | ja [ANNAHME] | 12,00 € | Product Owner 22.12.2026 |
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

**Paket (Iteration 1c [ANNAHME], Product Owner 22.12.2026):** übliche Zusammenstellung, die gemeinsam ausgeliehen wird, z. B. Paket „Lawine“ (LVS-Gerät, Schaufel, Sonde), Paket „Klettersteig“ (Klettergurt, Klettersteigset, Helm) (Q-MA34). Eigene Gebühr je Tag und je Woche und eigene Kaution (Q-MA36); nur vollständig ausleihbar (Q-MA37). Aufbau [OFFEN] Q-MA35.

**Auswertung (Iteration 1, Q-MA29):** je Stück Anzahl der Ausleihen und ausgeliehene Tage; je Material und Kategorie summiert. Für die Wirtschaftlichkeit je Stück Anschaffungspreis gegen Summe der Gebühren (ab 1b); Beispiel Helm 40 €, 10 × 5 € = 10 € Überschuss (Q-MA32).

**Startbestand (Beispiele, Product Owner):** Klettergurte, Steigeisen, Lawinenschaufeln, Lawinensonden, LVS-Geräte, Helme, Klettersteigsets; beliebig erweiterbar. Erfassung von Hand durch die Ehrenamtlichen aus der Excel-Liste, keine Übernahme per Skript (Product Owner 22.12.2026).

## D. Regeln (R1, R2 …)

- R1: Aktive leihen ohne Gebühr und ohne Kaution (Product Owner 22.12.2026; wirksam ab Iteration 1). „Aktiv“ = im Ehrenamtsmanagement als aktiv geführt (meist Personen mit Funktion oder Amt), d. h. Ehrenamtsstatus „aktiv“ (Product Owner 22.12.2026).
- R2: Externe leihen nicht (Product Owner 22.12.2026).
- R3: Mitgliedschaft prüft die Geschäftsstelle, zunächst optional (Product Owner 22.12.2026).
- R4: [ANNAHME] Stücke mit Zustand defekt oder ausgesondert zählen nicht als verfügbar.
- R6: Nächste Prüfung = letzte Prüfung + Prüfabstand in Monaten (Product Owner 22.12.2026). [ANNAHME] Ohne Prüfabstand keine nächste Prüfung; überfällig ab dem Tag nach der nächsten Prüfung; Hinweis 30 Tage vorher.
- R7: Zusatzfelder werden immer am einzelnen Stück gepflegt; der Wert passt zur Art des Felds (Text, Datum, Zahl), sonst Fehlermeldung (Product Owner 22.12.2026).
- R5: Gebühr je Tag und je Woche, für alle Mitglieder gleich (Product Owner 22.12.2026); Berechnung gemischter Zeiträume [OFFEN] (Q-MA20).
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
- SC: E-Mail-Erinnerung (Iteration 1) [ANNAHME]; Zahlungsdienstleister Stripe mit eigenem Konto (Iteration 2, Q-MA16 entschieden 22.12.2026; uebergabe-zahlungsdienstleister.md).
- Homepage: Verfügbarkeit und Buchung (Iteration 2, Q-MA15); ohne Rechte für `anon`, nur serverseitig [ANNAHME].
- FI / DS: Gesamtbudget „Ausleihe/Bibliothek“ (Q-MA9).

## F. Datenschutz

- MVP: keine Personendaten außer „erfasst von“ am Zustand [ANNAHME].
- Ab Iteration 1: Ausleihende werden mit der Ausleihe gespeichert: Aktive als Verweis auf die Person, Mitglieder mit Name und E-Mail-Adresse (Product Owner 22.12.2026, Q-MA28). Sichtbar für MA bearbeiten (Ehrenamtliche und Geschäftsstelle, Q-MA27); übrige mit MA lesen sehen den Belegungsplan ohne Namen (Q-MA33). Löschfrist: 6 Monate nach der Rückgabe unkenntlich (R24).

## G. Nicht-funktional

- Mobil ab 375 px.
- Fotos in Supabase Storage, [ANNAHME] verkleinert auf höchstens 1 MB je Bild.
- [OFFEN] Mengengerüst (Anzahl Materialien, Ausleihen im Jahr).

## H. Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution (Entwurf)

Auftrag Product Owner 23.12.2026. Alles in diesem Abschnitt ist [ANNAHME], wenn keine Quelle genannt ist. Bezahlt wird in 1b außerhalb des Vereins OS; Online-Zahlung über Stripe folgt in Iteration 2 (Q-MA16).

### H1. Abläufe

**Ausgabe** (MA bearbeiten, meist mittwochs, am Handy):
1. Reservierte Ausleihe öffnen; „heute auszugeben“ steht oben in der Liste.
2. Stücke abhaken; ein Stück lässt sich gegen ein freies tauschen.
3. Das Modul zeigt Gebühr und Kaution. Erhalt bestätigen, „Ausgeben“.

**Rücknahme** (MA bearbeiten):
1. Ausgegebene Ausleihe öffnen; „heute zurück“ und „überfällig“ stehen oben.
2. Je Stück den Zustand bestätigen oder ändern (Verlauf wie im MVP, R12).
3. Kaution freigeben, ganz oder mit Einbehalt und Grund.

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
| Gebühr | Betrag, berechnet und festgehalten | ja | 12,00 € |
| Kaution | Betrag, berechnet und festgehalten | nein | 100,00 € |
| Zahlweg | Auswahl [OFFEN] (Q-MA43) | – | – |
| Einbehalt und Grund | Betrag ≤ Kaution, Text | nein | 20,00 €, „Schnalle fehlt“ |
| Kaution zurückgezahlt am / von | Datum, Person | nein | 22.01.2027 |

### H4. Regeln

- R33 – Gebührentage [OFFEN] (Q-MA42): Vorschlag: Rückgabedatum minus Ausgabedatum, mindestens 1; Mittwoch bis Mittwoch = 7 Tage = eine Woche. Die Auswertung zählt weiter beide Tage mit (R31: 8 Tage).
- R34 – Gebühr je Stück [OFFEN] (Q-MA20): Vorschlag: volle Wochen zum Wochenpreis, übrige Tage zum Tagespreis, die übrigen Tage höchstens zum Wochenpreis. Beispiel 3 € je Tag, 12 € je Woche: 5 Tage 12 €, 7 Tage 12 €, 9 Tage 18 €.
- R35 – Aktive zahlen weder Gebühr noch Kaution (R1).
- R36 – Gebühr und Kaution werden bei der Ausgabe festgehalten; spätere Preisänderungen am Material wirken nicht auf ausgegebene Ausleihen.
- R37 – Abweichung: Die Gebühr lässt sich mit Grund von Hand ändern (z. B. Erlass).
- R38 – Verspätete oder frühere Rückgabe [OFFEN] (Q-MA44): Vorschlag: verspätet wird nachberechnet, früher gibt es nichts zurück.
- R39 – Kaution [OFFEN] (Q-MA45): Vorschlag: Summe der Kautionen aller Stücke.
- R40 – Einbehalt höchstens in Höhe der Kaution, mit Grund (Teil von Q-MA9); weitergehender Ersatz läuft außerhalb des Vereins OS.
- R41 – Überfällig: Ein nicht zurückgegebenes Stück bleibt belegt, auch über das Rückgabedatum hinaus. Folgt eine andere Ausleihe, erscheint dort ein Hinweis wie bei „Stück fällt aus“ (R22).
- R42 – Löschung: Die Frist von 6 Monaten (R24) beginnt mit der tatsächlichen Rückgabe und erst, wenn die Kaution erledigt ist. Heute zählt nur das geplante Rückgabedatum; ohne Änderung verlöre eine überfällige Ausleihe den Namen, obwohl das Material fehlt.
- R31 ab 1b: Gezählt wird, sobald ausgegeben ist (bestätigt mit A21). Die Auswertung zeigt zusätzlich Einnahmen und Überschuss je Stück (Q-MA32).

### H5. Schnittstellen und Datenschutz

- **SC, E-Mail-Erinnerung** [OFFEN] (Q-MA46): Der Versand kennt bisher nur Personen aus dem Vereins OS. Für Mitglieder (Name und E-Mail an der Ausleihe) muss der Schnittstellen-Connector freie Empfängeradressen annehmen; das ändert R5 der Erhebung SC. Der Link ins Vereins OS entfällt in diesen E-Mails.
- **Kontodaten** [OFFEN] (Q-MA43): Vorschlag: keine IBAN im Vereins OS speichern; die Geschäftsstelle nutzt den heutigen Weg.
- **FI:** Gebühren und Kautionen bucht weiterhin die Buchhaltung; das Vereins OS zeigt nur Beträge (Q-MA40).

### H6. Nicht in 1b

Online-Zahlung (Iteration 2), Pakete (1c), Verlust über die Kaution hinaus, Mahngebühren, Quittung als PDF, Anfrage durch Mitglieder.

## Offene Fragen (Frage | Wer klärt | bis wann)

| Frage | Wer klärt | bis wann |
|---|---|---|
| Q-MA35 Aufbau eines Pakets | Product Owner | vor Iteration 1c |
| Q-MA20 Gebühr gemischter Zeiträume (R34) | Product Owner | vor den Stories 1b |
| Q-MA42 Zählt Mittwoch bis Mittwoch als 7 Tage? (R33) | Product Owner | vor den Stories 1b |
| Q-MA43 Wie werden Gebühr und Kaution heute bezahlt und zurückgezahlt; woher kommen die Kontodaten? | Product Owner, Geschäftsstelle | vor den Stories 1b |
| Q-MA44 Verspätete und frühere Rückgabe (R38) | Product Owner | vor den Stories 1b |
| Q-MA45 Kaution bei mehreren Stücken: Summe oder Obergrenze? (R39) | Product Owner | vor den Stories 1b |
| Q-MA46 Erinnerung: an wen, wann, wie oft? | Product Owner | vor den Stories 1b |
| Q-MA47 Dürfen Stücke einer Ausleihe einzeln zurückkommen? | Product Owner | vor den Stories 1b |
| Q-MA6 bis Q-MA9, Q-MA15, Q-MA16 (später) | Product Owner | – |
