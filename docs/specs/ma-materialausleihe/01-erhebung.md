# Erhebung: Materialausleihe

Datum: 23.12.2026 · Version 0.9 · Beteiligte: Product Owner (Toni Werner), Claude als Referent:in
Grundlage: 00-steckbrief.md v1.4.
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

## Offene Fragen (Frage | Wer klärt | bis wann)

| Frage | Wer klärt | bis wann |
|---|---|---|
| Q-MA35 Aufbau eines Pakets | Product Owner | vor Iteration 1c |
| Q-MA20 Gebühr gemischter Zeiträume (zurückgestellt) | Product Owner | vor Iteration 1b |
| Q-MA6 bis Q-MA9, Q-MA15, Q-MA16 (später) | Product Owner | – |
