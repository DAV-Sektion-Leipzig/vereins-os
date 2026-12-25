# Steckbrief: Materialausleihe

Stand: 25.12.2026 · Version 1.6 · Kürzel: MA · Priorität: [OFFEN] · Ablage: docs/specs/ma-materialausleihe/ · Status: MVP umgesetzt; Iteration 1 in der Anforderungsaufnahme · Product Owner: Toni Werner
Grundlage: vision.md v0.4, modul-landkarte.md v2.30, rollen.md v1.4, glossar.md v1.13, tech-stack.md, vorlagen.md, offene-punkte.md v5.33 (Abschnitt MA); Bezüge aus tk-touren-kurse/00-steckbrief.md v0.8 (Material der Sektion „später, eigenes Modul“), ds-dashboard/00-steckbrief.md v0.13 (Gesamtbudget „Ausleihe/Bibliothek“, ohne Referat), ea-ehrenamt/02-stories.md (Eigenschaftsart „Schlüssel Materiallager“).
Änderungen v1.6: Antworten des Product Owners vom 25.12.2026: Q-MA38, Q-MA39, Q-MA42, Q-MA45, Q-MA47 entschieden, Q-MA15 und Q-MA43 teilweise; neue Fragen Q-MA48 bis Q-MA50 (01-erhebung.md v0.11).
Änderungen v1.5: Anforderungsaufnahme Iteration 1b begonnen (Auftrag Product Owner 23.12.2026): Entwurf in 01-erhebung.md Abschnitt H; neue Fragen Q-MA42 bis Q-MA47.
Änderungen v1.4: Pakete (Product Owner 22.12.2026): Begriff „Paket“ (Q-MA34); ein Paket hat eigene Gebühr und Kaution (Q-MA36) und wird nur vollständig ausgeliehen (Q-MA37), beides in einer späteren Iteration. [ANNAHME] Pakete insgesamt in Iteration 1c; Iteration 1a mit Ausleihe mehrerer einzelner Stücke. Stories Iteration 1a v0.3 (Entwurf).
Änderungen v1.3: Q-MA31 bis Q-MA33 entschieden (Product Owner 22.12.2026): ein zurückgegebenes Stück kann nach der Kontrolle am Rückgabetag wieder ausgegeben werden; Anschaffungspreis je Stück für die Wirtschaftlichkeit; Belegungsplan für alle mit MA lesen ohne Namen. Annahmen bestätigt: mehrere Stücke je Ausleihe (wie ein Warenkorb), tageweise ohne Uhrzeit, Ehrenamtliche legen Ausleihen an, ändern und sagen ab, Mitglieder nicht als Person, Absagen nach 6 Monaten unkenntlich. Neu: Sets (z. B. LVS-Gerät, Schaufel und Sonde) mit Fragen Q-MA34 bis Q-MA37.
Änderungen v1.2: Anforderungsaufnahme Iteration 1 (Product Owner 22.12.2026): Ausleihen nicht an den Mittwoch gebunden, Übergabezeit ist der Regelfall (Q-MA24); gebucht wird ein bestimmtes Stück (Q-MA25); Belegungsplan mit Wechsel zwischen Wochen und Monaten (Q-MA26); buchen in Iteration 1 die Geschäftsstelle und die Ehrenamtlichen, ab Iteration 2 Mitglieder über die Homepage; jede Ausleihe nennt die ausleihende Person (Q-MA27); Aktive aus den Personen, Mitglieder mit Name und E-Mail, Personendaten 6 Monate nach Rückgabe unkenntlich (Q-MA28); Häufigkeit der Ausleihen je Stück für Auswertungen und Wirtschaftlichkeit (Q-MA29); Gebühr bleibt je Tag und je Woche, Q-MA20 zurückgestellt; Schnitt in Iteration 1a (Belegungsplan und Ausleihen) und 1b (Ausgabe, Rücknahme, Gebühr, Kaution, Erinnerung); keine Überbuchung, Hinweis bei Ausfall eines Stücks (Q-MA30). Neue Fragen Q-MA31 bis Q-MA33.
Änderungen v1.1: Q-MA16 entschieden (Product Owner 22.12.2026): Zahlungsdienstleister Stripe mit eigenem Konto der Sektion; Kaution als Zahlung mit automatischer Erstattung, keine Kartenreservierung; PayPal Pflicht; Begründung und Anforderungen in uebergabe-zahlungsdienstleister.md v1.1. Neue Fragen Q-MA38 bis Q-MA41. Kein DATEV Datenservice Zahlungsdienstleister (Product Owner 23.12.2026).
Änderungen v1.0: Q-MA23 entschieden (Product Owner 22.12.2026): „Material“ = Modell mit Kategorie, Größen, Foto, Gebühr und Prüfabstand; „Stück“ = einzelnes Exemplar mit Zustand, Anschaffung, letzter Prüfung und Zusatzfeldern; Prüfabstand beim Material für alle Stücke. Alle Fragen zum MVP geklärt; Begriffe ins Glossar (v1.13); Stories v0.1. Rechte im MVP präzisiert [ANNAHME]: Die Rechtevorlage Materialausleihe pflegt den ganzen Bestand inkl. Kategorien und Gebühren; Löschen falsch angelegter Materialien nur mit MA verwalten.
Änderungen v0.5: Entscheidungen des Product Owners vom 22.12.2026: Zusatzfelder immer am einzelnen Stück, Art Text, Datum oder Zahl (Q-MA21); Prüfung = Datum der letzten Prüfung plus Prüfabstand in Monaten, die nächste Prüfung berechnet das Modul (Q-MA22). Neue Frage Q-MA23 (Bedeutung von „Gegenstand“, Prüfabstand je Stück oder je Material).
Änderungen v0.4: Entscheidungen des Product Owners vom 22.12.2026: Zustand je Stück (Q-MA14), Kürzel MA (Q-MA11), Ehrenamtliche mit Login-Adresse @dav-leipzig.de (Q-MA12), Prüfdatum und Anschaffungsdatum im MVP (Q-MA10), frei benannte Zusatzfelder je Material wie eine weitere Excel-Spalte, Erfolg = Excel-Liste abgelöst (Q-MA2), Iteration 1 = Ausleihen mit Kalender (Q-MA13). Neue Fragen Q-MA21, Q-MA22.
Änderungen v0.3: Angaben des Product Owners vom 22.12.2026 eingearbeitet: Aufbau Kategorie → Material → Größe mit Anzahl (z. B. Klettergurt → Kindergurt → Größe S); Gebühr je Tag und je Woche, gleich für alle Mitglieder; Aktive = Personen, die im Ehrenamtsmanagement als aktiv geführt sind; Zustandsstufen bestätigt; keine Übernahme der Excel-Liste per Skript, sondern Erfassung von Hand; alle Nutzer dürfen den Bestand lesen. Q-MA3, Q-MA17, Q-MA18, Q-MA19 entschieden; neue Frage Q-MA20.
Änderungen v0.2: Angaben des Product Owners vom 22.12.2026 eingearbeitet: Ablauf heute (Excel-Liste mit Kalender, Anfragen per E-Mail, Übergabe mittwochs durch Ehrenamtliche in der Geschäftsstelle, Kaution und Rücküberweisung), Nutzer (Ehrenamtliche pflegen den Bestand; Aktive und Mitglieder leihen, Externe nicht; Aktive ohne Gebühr und Kaution), MVP = Bestand mit Übersicht, Suche, Zustand, Foto, Kategorien, Gebühren; Iteration 2 = Verfügbarkeit und Buchung auf der Homepage; Zahlungsdienstleister (Mollie oder Stripe) denkbar. Neue Fragen Q-MA12 bis Q-MA19.
Änderungen v0.1: Gerüst angelegt (Auftrag Product Owner 22.12.2026).

**Problem heute:**
Die Geschäftsstelle führt den Bestand und die Ausleihen in einer Excel-Liste mit einer Art Kalender. Mitglieder kennen die Ausleihe von der Homepage (Inventarliste und Kosten, von Hand gepflegt), fragen per E-Mail einen Zeitraum an; die Geschäftsstelle prüft die Verfügbarkeit in der Excel-Liste und klärt die Übergabe ebenfalls per E-Mail. Übergabe und Rücknahme machen ehrenamtliche Mitarbeitende zur festen Übergabezeit mittwochs in der Geschäftsstelle: Sie schauen in den Kalender, geben aus, nehmen zurück, prüfen den Zustand, rechnen ab und geben die Kaution frei; die Rücküberweisung veranlasst eine hauptamtliche Mitarbeiter:in der Geschäftsstelle. Beispiel [ANNAHME: typischer Fall]: Ein Mitglied möchte für ein Wochenende zwei LVS-Geräte, Schaufel und Sonde; ob alles frei ist, weiß nur, wer die aktuelle Excel-Datei offen hat, und Bestand, Zustand und Preise auf der Homepage laufen auseinander.

**Ziel / Erfolgsmessung:**
- **Erfolg = die Excel-Liste ist abgelöst** (Product Owner 22.12.2026, Q-MA2): MVP für den Bestand, Iteration 1 für den Kalender der Ausleihen.
- MVP: Jede:r Berechtigte sieht und sucht den Bestand an einer Stelle mit Anzahl, Zustand, nächster Prüfung, Foto, Kategorie und Gebühren.

**Nutzer & Rechtevorlagen:**
- **Ehrenamtliche Mitarbeitende der Materialausleihe** – pflegen den ganzen Bestand (Materialien, Kategorien, Gebühren, Stücke, Zustand, Prüfung), geben später aus und nehmen zurück. [ANNAHME] neue Rechtevorlage „Materialausleihe“ mit MA bearbeiten, Reichweite „alle“ (die Ausleihe gehört zu keinem Referat, Finanzplan „ohne Referat“). Sie haben eine Adresse @dav-leipzig.de und erhalten einen Zugang über die Administration (Product Owner 22.12.2026, Q-MA12).
- **Geschäftsstelle (Hauptamt)** – MA verwalten [ANNAHME]: alles wie Materialausleihe, zusätzlich falsch angelegte Materialien löschen; später Kaution und Rücküberweisung.
- **Admin** – vergibt die Rechte (AD).
- **Ausleihende** (keine Nutzer im MVP): Aktive (keine Gebühr, keine Kaution) und Mitglieder. Externe leihen nicht. Die Prüfung der Mitgliedschaft macht die Geschäftsstelle, zunächst optional.
- **Alle übrigen Nutzer** – dürfen den Bestand lesen (Product Owner 22.12.2026, Q-MA3). [ANNAHME] Startwert „MA lesen“ für alle Rechtevorlagen.

**Begriffe (glossar.md v1.13, Abschnitt „Materialausleihe“):**
- **Material:** Modell aus dem Bestand der Sektion, das ausgeliehen werden kann, mit Kategorie, Größen, Foto, Gebühren, Kaution und Prüfabstand; hat ein oder mehrere Stücke. „Gegenstand“ wird nicht verwendet (Q-MA23) (z. B. Klettergurt, Steigeisen, Lawinenschaufel, Lawinensonde, LVS-Gerät, Helm, Klettersteigset). Nicht zu verwechseln mit der „Ausrüstungsliste“ der Planungshilfe (Text für Teilnehmende).
- **Kategorie:** frei pflegbare Gruppierung von Material (z. B. „Klettergurt“, „Helm“, „LVS-Gerät“).
- **Größe:** Ausprägung eines Materials (z. B. S, L); optional; je Größe wird die Anzahl geführt (Product Owner 22.12.2026). Beispiel: Kategorie Klettergurt → Material „Kindergurt“ und „Erwachsenengurt“ → je Größe S und L.
- **Anzahl:** wie viele gleiche Stücke eines Materials (je Größe) vorhanden sind, z. B. ein Steigeisen 3-mal, ein Helm 5-mal.
- **Stück:** einzelnes, nummeriertes Exemplar eines Materials (Helm 1 bis 5); entsteht aus der Anzahl; trägt Zustand, Anschaffungsdatum, letzte Prüfung und Zusatzfelder; der Prüfabstand kommt vom Material (Product Owner 22.12.2026, Q-MA14, Q-MA21 bis Q-MA23).
- **Zusatzfeld:** frei benannte weitere Angabe, wie eine zusätzliche Spalte in der Excel-Liste (z. B. „Seriennummer“); Art Text, Datum oder Zahl; der Wert wird immer am einzelnen Stück gepflegt (Product Owner 22.12.2026, Q-MA21).
- **Prüfung:** Kontrolle eines Stücks (z. B. PSA). Gepflegt werden das Datum der letzten Prüfung (je Stück) und der Prüfabstand in Monaten (beim Material, für alle Stücke); die **nächste Prüfung** berechnet das Modul (Product Owner 22.12.2026, Q-MA22). Beispiel: letzte Prüfung 01.05.2026, Prüfabstand 12 Monate → nächste Prüfung 01.05.2027.
- **Zustand:** Bewertung eines Stücks (je Stück, nicht je Material): neu, gut, gebraucht, defekt, ausgesondert (Product Owner 22.12.2026).
- **Gebühr:** Ausleihgebühr je Material, je Tag und je Woche; für alle Mitglieder gleich (Product Owner 22.12.2026).
- **Kaution:** Betrag, der bei der Ausgabe hinterlegt und nach ordnungsgemäßer Rückgabe zurückgezahlt wird.
- **Ausleihe:** Ausgabe eines oder mehrerer Materialien an eine Person für einen Zeitraum, mit Rückgabe (ab Iteration 1).
- **Übergabezeit:** feste Zeit für Ausgabe und Rücknahme (heute mittwochs in der Geschäftsstelle).

**Im Scope (MVP) – Bestand (Product Owner 22.12.2026):**
- Bestand pflegen: Material anlegen, ändern, aussondern; Name, Kategorie, Größen (optional) mit Anzahl je Größe, Foto, Beschreibung [ANNAHME], Gebühr je Tag und je Woche, Kaution.
- Stücke: aus der Anzahl entstehen nummerierte Stücke; je Stück Zustand, Anschaffungsdatum und letzte Prüfung; Prüfabstand in Monaten beim Material; nächste Prüfung wird berechnet (Product Owner 22.12.2026). [ANNAHME] Überfällige und in den nächsten 30 Tagen fällige Prüfungen werden in der Übersicht hervorgehoben und lassen sich filtern.
- Zusatzfelder: frei benannte weitere Angaben mit Art Text, Datum oder Zahl; Wert immer am einzelnen Stück (Product Owner 22.12.2026). [ANNAHME] Das Feld wird beim Material angelegt und gilt für alle seine Stücke (so bleibt es eine Spalte, wie in Excel).
- [ANNAHME] Lebensdauer (Hinweis zur Aussonderung nach x Jahren ab Anschaffung) nicht im MVP; das Anschaffungsdatum ist sichtbar und filterbar.
- Kategorien frei erweiterbar; neue Arten von Material ohne Code-Änderung.
- Übersicht mit Suche und Filter (Kategorie, Zustand, verfügbar).
- Zustand an einem Stück erfassen (mit Datum und wer, Historie [ANNAHME]).
- „Verfügbar“ im MVP = Stücke ohne Zustand defekt oder ausgesondert [ANNAHME]; Verfügbarkeit in einem Zeitraum erst mit den Ausleihen (Iteration 1).
- Keine Übernahme per Skript: Die Ehrenamtlichen erfassen den Bestand von Hand aus der Excel-Liste (Product Owner 22.12.2026, Q-MA17).
- Mobil nutzbar ab 375 px (Übergabe in der Geschäftsstelle).

**Iteration 1 (Product Owner 22.12.2026, Q-MA13; Anforderungsaufnahme 22.12.2026):**
- **Zeitraum:** Eine Ausleihe hat ein Ausgabedatum und ein Rückgabedatum. Sie ist nicht an den Mittwoch gebunden: Die meisten Ausgaben und Rücknahmen fallen in die Übergabezeit (mittwochs, wenn die zwei Verantwortlichen da sind); in Ausnahmefällen werden Ausgabe oder Rückgabe an einem anderen Tag vereinbart, da die Geschäftsstelle besetzt ist (Q-MA24). Tageweise ohne Uhrzeit (Product Owner 22.12.2026).
- **Gebucht wird ein bestimmtes Stück** (z. B. LVS-Gerät Nr. 13, Kindergurt Nr. 4); genau dieses Stück wird ausgegeben (Q-MA25). Eine Ausleihe umfasst ein oder mehrere Stücke, wie ein Warenkorb (Product Owner 22.12.2026).
- **Pakete:** Übliche Zusammenstellungen werden gemeinsam ausgeliehen, z. B. Paket „Lawine“ (LVS-Gerät, Schaufel, Sonde) oder Paket „Klettersteig“ (Klettergurt, Klettersteigset, Helm) (Product Owner 22.12.2026, Q-MA34). Ein Paket hat eine eigene Gebühr und Kaution (Q-MA36) und wird nur vollständig ausgeliehen (Q-MA37); beides kommt in einer späteren Iteration. [ANNAHME] Pakete insgesamt in Iteration 1c; Aufbau [OFFEN] Q-MA35.
- **Belegungsplan:** Materialien bzw. Stücke als Zeilen, Tage als Spalten; Wechsel zwischen Wochen und Monaten, Sprung zu einem Datum, Auswahl der Materialien; man sieht, welche Stücke in einem Zeitraum frei sind (Q-MA26).
- **Verfügbar im Zeitraum:** Ein Stück ist in einem Zeitraum frei, wenn es nicht defekt oder ausgesondert ist und keine andere Ausleihe den Zeitraum überschneidet. Nach der Kontrolle kann ein Stück am Rückgabetag wieder ausgegeben werden: Der Rückgabetag einer Ausleihe darf der Ausgabetag der nächsten sein (Q-MA31).
- **Wer bucht:** in Iteration 1 die Geschäftsstelle und die Ehrenamtlichen der Materialausleihe (MA bearbeiten: anlegen, ändern, absagen); ab Iteration 2 auch Mitglieder über die Homepage. Den Belegungsplan mit Namen sehen Ehrenamtliche und Hauptamtliche der Geschäftsstelle (Q-MA27); alle übrigen mit MA lesen sehen ihn ohne Namen (Q-MA33). Jede Ausleihe nennt die ausleihende Person.
- **Ausleihende:** Aktive werden aus den Personen im Vereins OS gewählt (Ehrenamtsstatus „aktiv“, R1); für Mitglieder werden Name und E-Mail-Adresse erfasst, ohne Anlage als Person (Q-MA28).
- **Löschung:** 6 Monate nach der Rückgabe werden die Personendaten der Ausleihe gelöscht bzw. unkenntlich gemacht; die Ausleihe selbst (Stücke, Zeitraum) bleibt für die Auswertung erhalten (Q-MA28); abgesagte Ausleihen ebenso 6 Monate nach dem geplanten Rückgabedatum (Product Owner 22.12.2026).
- **Historie und Auswertung:** Je Stück wird festgehalten, wie oft und wie lange es ausgeliehen war; später Auswertungen je Material und Kategorie (welche Kategorien sich besonders lohnen) und eine Wirtschaftlichkeitsrechnung (Q-MA29). Dafür wird je Stück der Anschaffungspreis erfasst (Q-MA32); Beispiel: Helm für 40 €, 10-mal für 5 € ausgeliehen = 10 € Überschuss. Die Einnahmen je Ausleihe kommen mit der Gebühr in Iteration 1b.
- **Keine Überbuchung:** Ein Stück lässt sich nicht für einen Zeitraum buchen, der eine andere Ausleihe überschneidet. Wird ein gebuchtes Stück defekt oder ausgesondert, zeigt der Belegungsplan die betroffenen Ausleihen als „Stück fällt aus“ und die Startseite einen Hinweis (Q-MA30).
- **Gebühr und Kaution:** Gebühr je Tag und je Woche wie im MVP; die Berechnung gemischter Zeiträume ist zurückgestellt (Q-MA20, Product Owner 22.12.2026).
- **Schnitt (Q-MA30):**
  - **Iteration 1a – Belegungsplan und Ausleihen:** Ausleihe anlegen (Person, ein oder mehrere Stücke, Zeitraum), ändern, absagen; Anschaffungspreis je Stück; Belegungsplan; Verfügbarkeit im Zeitraum; Überbuchung verhindern; Hinweis bei Ausfall; Häufigkeit der Ausleihen je Stück; Löschung nach 6 Monaten.
  - **Iteration 1c – Pakete [ANNAHME]:** Pakete anlegen (Materialien mit Anzahl), eigene Gebühr und Kaution, nur vollständig ausleihen (Q-MA34 bis Q-MA37).
  - **Iteration 1b – Ausgabe und Rücknahme:** Ausgabe und Rücknahme bestätigen (auch außerhalb der Übergabezeit), Zustand bei Rückgabe, Gebühr und Kaution (Aktive frei), Kaution zur Rücküberweisung an die Geschäftsstelle, Erinnerung zur Rückgabe per E-Mail über SC [ANNAHME], überfällige Rückgaben.

**Iteration 2 (Product Owner 22.12.2026):**
- Verfügbarkeit des Materials auf der Homepage anzeigen und dort buchbar machen.
- Zahlung von Gebühr und Kaution über **Stripe** (eigenes Konto der Sektion, nicht das Subkonto bei Yolawo), als Anbindung im Schnittstellen-Connector (Q-MA16, Product Owner 22.12.2026). Zahlarten: Überweisung über Stripe (Product Owner 25.12.2026, Q-MA43); Karte und PayPal bisher Pflicht, [OFFEN] ob weiterhin (Q-MA49); keine SEPA-Lastschrift (Q-MA39).
- Kaution als Zahlung mit automatischer Erstattung auf dasselbe Zahlungsmittel nach „Kaution freigegeben“, bei Schaden Teilerstattung (Q-MA9); keine Kartenreservierung, weil Reservierungen bei Visa nach 5 bis 7 Tagen verfallen und eine Ausleihe mindestens 7 Tage dauert (uebergabe-zahlungsdienstleister.md).

**Nicht im Scope:**
- Ausleihe an Externe (Product Owner 22.12.2026).
- Buchhaltung der Gebühren und Kautionen (bleibt in DATEV) [ANNAHME].
- Automatische Prüfung der Mitgliedschaft gegen die Mitgliederverwaltung (keine Schnittstelle zu Salesforce, glossar.md); Prüfung durch die Geschäftsstelle, zunächst optional.
- [OFFEN] Bibliothek (Q-MA6).

**Abhängigkeiten:**
- AD → Zugang, Rechte, neue Rechtevorlage [ANNAHME], Personenmodell.
- EA → Ehrenamtsstatus „aktiv“ (Personen mit Amt oder Funktion im Ehrenamtsmanagement) als Grundlage für „Aktive leihen ohne Gebühr und Kaution“ (Product Owner 22.12.2026, ab Iteration 1); Eigenschaftsart „Schlüssel Materiallager“ (Q-MA8).
- TK → Reservierung von Material aus einer Planung [OFFEN] (Q-MA7).
- SC → E-Mail (Brevo) für Erinnerungen [ANNAHME]; Anbindung Stripe in Iteration 2 (uebergabe-zahlungsdienstleister.md).
- FI → Verbuchung von Gebühren und Kautionen in DATEV: Verrechnungskonto für Kautionen, Weg der Stripe-Daten nach DATEV [OFFEN] (Q-MA40; uebergabe-zahlungsdienstleister.md).
- FI / DS → Gesamtbudget „Ausleihe/Bibliothek“; Kennzahlen [OFFEN] (Q-MA9).
- Homepage der Sektion → Inventarliste und Kosten heute von Hand; Iteration 2 Anzeige und Buchung (Q-MA15).

**Risiken / Besonderheiten:**
- **Homepage und öffentlicher Zugriff (Iteration 2):** Das Vereins OS vergibt Rechte nie an `anon` (CLAUDE.md); die Homepage braucht einen eigenen, serverseitigen Weg (z. B. Edge Function mit nur öffentlichen Bestandsdaten). Buchung durch Mitglieder ohne Zugang bedeutet Mitgliederdaten im Vereins OS, das bisher getrennt von der Mitgliederverwaltung ist (Q-MA15).
- **Zahlungen:** Stripe ist ein neuer externer Dienst mit eigenem Vertrag, Gebühren und Auftragsverarbeitung (Q-MA16). Das Subkonto bei Yolawo ist nicht nutzbar (keine Einstellungen, keine eigenen API-Schlüssel). Kosten je Kaution von 100 € ca. 1,75 € bei Karte, ca. 3,40 € bei PayPal (Gebühr der Zahlung wird bei Erstattung nicht zurückgegeben); der DATEV Datenservice Zahlungsdienstleister wird nicht genutzt (Product Owner 23.12.2026) – berührt „Betriebskosten 0 €“. Datenschutz: neuer Verarbeitungszweck, Konzernmutter in den USA; Verarbeitungsverzeichnis und Datenschutzhinweis anpassen [OFFEN]. Erstattungen brauchen Guthaben bei Stripe (Auszahlungsrhythmus, Q-MA41).
- **Fotos:** erste Nutzung von Supabase Storage im Projekt (Bucket mit RLS, Größe, Speicherplatz) [ANNAHME].
- **Datenschutz:** Ausleihen sind personenbezogen (Name, E-Mail-Adresse von Mitgliedern); Personendaten 6 Monate nach der Rückgabe löschen bzw. unkenntlich machen, die Ausleihe ohne Person bleibt für die Auswertung (Q-MA28). Mitglieder ohne Zugang werden nicht als Person angelegt [ANNAHME].
- **Homepage (Iteration 2):** Die Ausleihen aus Iteration 1 müssen so angelegt sein, dass später Mitglieder über die Homepage buchen können (Zustand „angefragt“, Bestätigung durch die Geschäftsstelle [ANNAHME]).
- **Schutzausrüstung (PSA):** Gurte, Helme, Klettersteigsets, LVS-Geräte haben Prüfpflichten und eine begrenzte Lebensdauer; letzte Prüfung, Prüfabstand und Anschaffungsdatum je Stück im MVP (Q-MA10, Q-MA22).

**Offene Fragen:** Für den MVP sind alle geklärt. Offen bleiben die Fragen zu späteren Iterationen.
- Entschieden 22.12.2026 (Product Owner): **Q-MA1** Ablauf heute (siehe oben); **Q-MA4** Aktive und Mitglieder leihen, Externe nicht, Prüfung der Mitgliedschaft optional durch die Geschäftsstelle; **Q-MA5** MVP = Bestand, Iteration 2 = Homepage; **Q-MA3** alle Nutzer lesen den Bestand; **Q-MA17** Bestand von Hand erfassen, keine Übernahme per Skript; **Q-MA18** Gebühr je Tag und je Woche, gleich für alle Mitglieder; **Q-MA19** Zustand neu, gut, gebraucht, defekt, ausgesondert; **Q-MA2** Erfolg = Excel-Liste abgelöst; **Q-MA10** Prüfdatum und Anschaffungsdatum im MVP; **Q-MA11** Kürzel MA, Name „Materialausleihe“; **Q-MA12** Ehrenamtliche mit Login-Adresse @dav-leipzig.de; **Q-MA13** Iteration 1 = Ausleihen mit Kalender; **Q-MA14** Größen je Material mit Anzahl, Zustand je Stück; **Q-MA21** Zusatzfelder am einzelnen Stück, Text, Datum oder Zahl; **Q-MA22** letzte Prüfung plus Prüfabstand in Monaten, nächste Prüfung berechnet; **Q-MA23** Begriffe Material und Stück, Prüfabstand beim Material.
- [OFFEN] Q-MA6 Gehört die Bibliothek dazu?
- [OFFEN] Q-MA7 Reservieren Touren und Kurse (TK) Material?
- [OFFEN] Q-MA8 Schlüssel Materiallager als Material oder weiter als Eigenschaft in EA?
- [OFFEN] Q-MA9 Verlust und Schaden (Abzug von der Kaution, Ersatz)?
- [OFFEN] Q-MA15 Homepage: Das System ist Pimcore (Product Owner 25.12.2026). Offen: Weg der Einbindung und Anfrage ohne Login (Vorschlag in 01-erhebung.md Abschnitt I).
- Entschieden 22.12.2026 (Product Owner): **Q-MA16** Stripe mit eigenem Konto der Sektion, Iteration 2, Kaution online als Zahlung mit automatischer Erstattung; PayPal ist Pflicht; mehr als 200 Ausleihen im Jahr.
- Entschieden 25.12.2026 (Product Owner): **Q-MA38** Die Zahlungsgebühren trägt vorerst die Sektion; **Q-MA39** keine SEPA-Lastschrift; **Q-MA42** Mittwoch bis Mittwoch zählt als 7 Tage; **Q-MA45** Kaution = Summe aller Stücke, Obergrenze später prüfen; **Q-MA47** einzelne Rückgabe nicht im Scope; **Q-MA43** (teilweise) Zahlweg Überweisung über Stripe, keine IBAN im Vereins OS.
- [OFFEN] Q-MA40 Weg der Stripe-Zahlungen nach DATEV (Export oder von Hand; **entschieden 23.12.2026:** ohne DATEV Datenservice Zahlungsdienstleister) und Verrechnungskonto für Kautionen; wie kommen die Yolawo-Zahlungen heute nach DATEV?
- [OFFEN] Q-MA41 Auszahlungsrhythmus bei Stripe, damit Guthaben für Erstattungen bleibt.
- Entschieden 22.12.2026 (Product Owner, Iteration 1): **Q-MA24** Ausleihen nicht an den Mittwoch gebunden, Übergabezeit ist der Regelfall; **Q-MA25** gebucht wird ein bestimmtes Stück; **Q-MA26** Belegungsplan mit Wechsel zwischen Wochen und Monaten; **Q-MA27** buchen: Geschäftsstelle und Ehrenamtliche, später Mitglieder über die Homepage; sehen: Ehrenamtliche und Hauptamtliche; jede Ausleihe nennt die Person; **Q-MA28** Aktive aus den Personen, Mitglieder mit Name und E-Mail, Personendaten nach 6 Monaten unkenntlich; **Q-MA29** Häufigkeit der Ausleihen je Stück für Auswertungen und Wirtschaftlichkeit; **Q-MA30** Schnitt Iteration 1a/1b, keine Überbuchung, Hinweis bei Ausfall.
- [OFFEN] Q-MA20 Berechnung der Gebühr bei gemischten Zeiträumen (z. B. 9 Tage = 1 Woche + 2 Tage oder 2 Wochen?); entfällt, falls die Pauschale für 3 Wochen gilt (Q-MA48).
- [OFFEN] Q-MA48 Gebührenmodell: Laut Homepage gilt die Ausleihgebühr für 3 Wochen, das Vereins OS rechnet je Tag und je Woche. Preisliste 2026 und Ausleihordnung liefert der Product Owner (01-erhebung.md R34).
- [OFFEN] Q-MA49 Nur Überweisung über Stripe, oder zusätzlich Karte und PayPal?
- [OFFEN] Q-MA50 Überweisung über Stripe schon in Iteration 1b oder erst in Iteration 2?
- [OFFEN] Q-MA44 Verspätete Rückgabe: immer die gleiche Ausleihgebühr (Product Owner 25.12.2026) oder 5 € pro Tag und Teil (Vorstandsbeschluss 11.03.2025)? Frühere Rückgabe? (01-erhebung.md R38)
- [OFFEN] Q-MA46 Erinnerung per E-Mail: Vorschlag in 01-erhebung.md H5 bestätigen. Für Mitglieder ist eine Erweiterung des Schnittstellen-Connectors nötig.
- Entschieden 22.12.2026 (Product Owner, Iteration 1): **Q-MA31** nach der Kontrolle am Rückgabetag wieder ausleihbar; **Q-MA32** Anschaffungspreis je Stück; **Q-MA33** Belegungsplan für alle mit MA lesen, ohne Namen.
- Entschieden 22.12.2026 (Product Owner, Pakete): **Q-MA34** Begriff „Paket“; **Q-MA36** eigene Gebühr und Kaution; **Q-MA37** nur vollständig ausleihen; beides in einer späteren Iteration.
- [OFFEN] Q-MA35 Aufbau eines Pakets: Vorlage aus Materialien mit Anzahl (das konkrete Stück wird bei der Ausleihe gewählt) oder feste Gruppe bestimmter Stücke? Klärung vor Iteration 1c.
