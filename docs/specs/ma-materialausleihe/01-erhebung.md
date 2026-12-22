# Erhebung: Materialausleihe

Datum: 22.12.2026 · Version 0.6 · Beteiligte: Product Owner (Toni Werner), Claude als Referent:in
Grundlage: 00-steckbrief.md v1.1.
Änderungen v0.6: Zahlungsdienstleister Stripe entschieden (Q-MA16, Product Owner 22.12.2026).
Änderungen v0.5: Prüfabstand beim Material (Q-MA23); Rechte der Vorlage Materialausleihe präzisiert [ANNAHME] (Product Owner 22.12.2026).
Änderungen v0.4: Zusatzfelder am Stück (Text, Datum, Zahl), Prüfung mit Prüfabstand (Product Owner 22.12.2026).
Änderungen v0.3: Zustand je Stück, Anschaffungs- und Prüfdatum, Zusatzfelder, Zugang der Ehrenamtlichen, Iteration 1 (Product Owner 22.12.2026).
Änderungen v0.2: Aufbau Kategorie → Material → Größe mit Anzahl, Gebühr je Tag und Woche, Zustandsstufen, Aktive, Lesen für alle, Erfassung von Hand (Product Owner 22.12.2026).
Änderungen v0.1: Ablauf heute, Nutzer und Schnitt MVP / Iteration 2 nach Angaben des Product Owners (22.12.2026); Leitfragen für die offenen Teile.

## A. Rechtevorlagen & Rechte

| Rechtevorlage | Modul MA | Reichweite | Nutzung | Quelle |
|---|---|---|---|---|
| Materialausleihe (neu) [ANNAHME] | bearbeiten | alle | ganzen Bestand pflegen (Materialien, Kategorien, Gebühren, Stücke, Zustand, Prüfung, aussondern); ab Iteration 1 ausgeben und zurücknehmen | Product Owner 22.12.2026 (Ehrenamtliche pflegen den Bestand) |
| Geschäftsstelle | verwalten [ANNAHME] | alle | zusätzlich falsch angelegte Materialien löschen; ab Iteration 1 Kaution und Rücküberweisung | Product Owner 22.12.2026 |
| Admin | verwalten (Startwert) | alle | Rechte vergeben | rollen.md |
| alle übrigen Vorlagen | lesen [ANNAHME: Startwert] | alle | Bestand ansehen und suchen | Product Owner 22.12.2026 (Q-MA3) |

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

**Iteration 1 – Ausleihe (Product Owner 22.12.2026; Zustände [ANNAHME]):** angefragt → reserviert → ausgegeben → zurückgegeben (Zustand geprüft) → Kaution freigegeben → Kaution zurücküberwiesen; Nebenwege abgesagt, überfällig.

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| [OFFEN, ab Iteration 1] | | | |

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

**Zustandseintrag (MVP) [ANNAHME]:** Stück, Zustand, Bemerkung, erfasst am, erfasst von.

**Kategorie (MVP):** Name, aktiv/inaktiv [ANNAHME].

**Startbestand (Beispiele, Product Owner):** Klettergurte, Steigeisen, Lawinenschaufeln, Lawinensonden, LVS-Geräte, Helme, Klettersteigsets; beliebig erweiterbar. Erfassung von Hand durch die Ehrenamtlichen aus der Excel-Liste, keine Übernahme per Skript (Product Owner 22.12.2026).

## D. Regeln (R1, R2 …)

- R1: Aktive leihen ohne Gebühr und ohne Kaution (Product Owner 22.12.2026; wirksam ab Iteration 1). „Aktiv“ = im Ehrenamtsmanagement als aktiv geführt (meist Personen mit Funktion oder Amt), d. h. Ehrenamtsstatus „aktiv“ (Product Owner 22.12.2026).
- R2: Externe leihen nicht (Product Owner 22.12.2026).
- R3: Mitgliedschaft prüft die Geschäftsstelle, zunächst optional (Product Owner 22.12.2026).
- R4: [ANNAHME] Stücke mit Zustand defekt oder ausgesondert zählen nicht als verfügbar.
- R6: Nächste Prüfung = letzte Prüfung + Prüfabstand in Monaten (Product Owner 22.12.2026). [ANNAHME] Ohne Prüfabstand keine nächste Prüfung; überfällig ab dem Tag nach der nächsten Prüfung; Hinweis 30 Tage vorher.
- R7: Zusatzfelder werden immer am einzelnen Stück gepflegt; der Wert passt zur Art des Felds (Text, Datum, Zahl), sonst Fehlermeldung (Product Owner 22.12.2026).
- R5: Gebühr je Tag und je Woche, für alle Mitglieder gleich (Product Owner 22.12.2026); Berechnung gemischter Zeiträume [OFFEN] (Q-MA20).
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
- Ab Iteration 1: Ausleihende (Mitglieder ohne Zugang) werden im Vereins OS gespeichert; [OFFEN] Umfang (Name, E-Mail, Mitgliedsnummer?), Sichtbarkeit, Löschfrist nach Rückgabe.

## G. Nicht-funktional

- Mobil ab 375 px.
- Fotos in Supabase Storage, [ANNAHME] verkleinert auf höchstens 1 MB je Bild.
- [OFFEN] Mengengerüst (Anzahl Materialien, Ausleihen im Jahr).

## Offene Fragen (Frage | Wer klärt | bis wann)

| Frage | Wer klärt | bis wann |
|---|---|---|
| Q-MA6 bis Q-MA9, Q-MA15, Q-MA16, Q-MA20 (später); MVP geklärt (siehe 00-steckbrief.md) | Product Owner | vor Steckbrief v1.0 |
