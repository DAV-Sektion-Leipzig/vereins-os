# Steckbrief: Materialausleihe

Stand: 22.12.2026 · Version 0.3 · Kürzel: MA [ANNAHME] · Priorität: [OFFEN] · Ablage: docs/specs/ma-materialausleihe/ · Status: Entwurf · Product Owner: Toni Werner
Grundlage: vision.md v0.4, modul-landkarte.md v2.27, rollen.md v1.4, glossar.md v1.12, tech-stack.md, vorlagen.md, offene-punkte.md v5.30 (Abschnitt MA); Bezüge aus tk-touren-kurse/00-steckbrief.md v0.8 (Material der Sektion „später, eigenes Modul“), ds-dashboard/00-steckbrief.md v0.13 (Gesamtbudget „Ausleihe/Bibliothek“, ohne Referat), ea-ehrenamt/02-stories.md (Eigenschaftsart „Schlüssel Materiallager“).
Änderungen v0.3: Angaben des Product Owners vom 22.12.2026 eingearbeitet: Aufbau Kategorie → Material → Größe mit Anzahl (z. B. Klettergurt → Kindergurt → Größe S); Gebühr je Tag und je Woche, gleich für alle Mitglieder; Aktive = Personen, die im Ehrenamtsmanagement als aktiv geführt sind; Zustandsstufen bestätigt; keine Übernahme der Excel-Liste per Skript, sondern Erfassung von Hand; alle Nutzer dürfen den Bestand lesen. Q-MA3, Q-MA17, Q-MA18, Q-MA19 entschieden; neue Frage Q-MA20.
Änderungen v0.2: Angaben des Product Owners vom 22.12.2026 eingearbeitet: Ablauf heute (Excel-Liste mit Kalender, Anfragen per E-Mail, Übergabe mittwochs durch Ehrenamtliche in der Geschäftsstelle, Kaution und Rücküberweisung), Nutzer (Ehrenamtliche pflegen den Bestand; Aktive und Mitglieder leihen, Externe nicht; Aktive ohne Gebühr und Kaution), MVP = Bestand mit Übersicht, Suche, Zustand, Foto, Kategorien, Gebühren; Iteration 2 = Verfügbarkeit und Buchung auf der Homepage; Zahlungsdienstleister (Mollie oder Stripe) denkbar. Neue Fragen Q-MA12 bis Q-MA19.
Änderungen v0.1: Gerüst angelegt (Auftrag Product Owner 22.12.2026).

**Problem heute:**
Die Geschäftsstelle führt den Bestand und die Ausleihen in einer Excel-Liste mit einer Art Kalender. Mitglieder kennen die Ausleihe von der Homepage (Inventarliste und Kosten, von Hand gepflegt), fragen per E-Mail einen Zeitraum an; die Geschäftsstelle prüft die Verfügbarkeit in der Excel-Liste und klärt die Übergabe ebenfalls per E-Mail. Übergabe und Rücknahme machen ehrenamtliche Mitarbeitende zur festen Übergabezeit mittwochs in der Geschäftsstelle: Sie schauen in den Kalender, geben aus, nehmen zurück, prüfen den Zustand, rechnen ab und geben die Kaution frei; die Rücküberweisung veranlasst eine hauptamtliche Mitarbeiter:in der Geschäftsstelle. Beispiel [ANNAHME: typischer Fall]: Ein Mitglied möchte für ein Wochenende zwei LVS-Geräte, Schaufel und Sonde; ob alles frei ist, weiß nur, wer die aktuelle Excel-Datei offen hat, und Bestand, Zustand und Preise auf der Homepage laufen auseinander.

**Ziel / Erfolgsmessung:**
- MVP: Der Bestand liegt nicht mehr in der Excel-Liste, sondern im Modul; jede:r Berechtigte sieht und sucht ihn an einer Stelle mit Anzahl, Zustand, Foto, Kategorie und Gebühren.
- [OFFEN] Messgröße (Q-MA2), z. B. Excel-Liste für den Bestand abgelöst bis <Datum>; später: keine Verfügbarkeitsanfrage mehr per E-Mail (Iteration 2).

**Nutzer & Rechtevorlagen:**
- **Ehrenamtliche Mitarbeitende der Materialausleihe** – pflegen den Bestand, erfassen den Zustand, geben später aus und nehmen zurück. [ANNAHME] neue Rechtevorlage „Materialausleihe“ mit MA bearbeiten, Reichweite „alle“ (die Ausleihe gehört zu keinem Referat, Finanzplan „ohne Referat“). [OFFEN] Diese Personen brauchen einen Zugang; die Login-Adresse ist immer @dav-leipzig.de (glossar.md „Login-Adresse“) (Q-MA12).
- **Geschäftsstelle (Hauptamt)** – MA verwalten [ANNAHME]: Gebühren und Kategorien pflegen, später Kaution und Rücküberweisung.
- **Admin** – vergibt die Rechte (AD).
- **Ausleihende** (keine Nutzer im MVP): Aktive (keine Gebühr, keine Kaution) und Mitglieder. Externe leihen nicht. Die Prüfung der Mitgliedschaft macht die Geschäftsstelle, zunächst optional.
- **Alle übrigen Nutzer** – dürfen den Bestand lesen (Product Owner 22.12.2026, Q-MA3). [ANNAHME] Startwert „MA lesen“ für alle Rechtevorlagen.

**Begriffe [ANNAHME: Vorschlag, nach Bestätigung ins Glossar]:**
- **Material:** Gegenstand aus dem Bestand der Sektion, der ausgeliehen werden kann (z. B. Klettergurt, Steigeisen, Lawinenschaufel, Lawinensonde, LVS-Gerät, Helm, Klettersteigset). Nicht zu verwechseln mit der „Ausrüstungsliste“ der Planungshilfe (Text für Teilnehmende).
- **Kategorie:** frei pflegbare Gruppierung von Material (z. B. „Klettergurt“, „Helm“, „LVS-Gerät“).
- **Größe:** Ausprägung eines Materials (z. B. S, L); optional; je Größe wird die Anzahl geführt (Product Owner 22.12.2026). Beispiel: Kategorie Klettergurt → Material „Kindergurt“ und „Erwachsenengurt“ → je Größe S und L.
- **Anzahl:** wie viele gleiche Stücke eines Materials (je Größe) vorhanden sind, z. B. ein Steigeisen 3-mal, ein Helm 5-mal.
- **Zustand:** Bewertung eines Stücks: neu, gut, gebraucht, defekt, ausgesondert (Product Owner 22.12.2026).
- **Gebühr:** Ausleihgebühr je Material, je Tag und je Woche; für alle Mitglieder gleich (Product Owner 22.12.2026).
- **Kaution:** Betrag, der bei der Ausgabe hinterlegt und nach ordnungsgemäßer Rückgabe zurückgezahlt wird.
- **Ausleihe:** Ausgabe eines oder mehrerer Materialien an eine Person für einen Zeitraum, mit Rückgabe (ab Iteration 1).
- **Übergabezeit:** feste Zeit für Ausgabe und Rücknahme (heute mittwochs in der Geschäftsstelle).

**Im Scope (MVP) – Bestand (Product Owner 22.12.2026):**
- Bestand pflegen: Material anlegen, ändern, aussondern; Name, Kategorie, Größen (optional) mit Anzahl je Größe, Zustand, Foto, Beschreibung [ANNAHME], Gebühr je Tag und je Woche, Kaution.
- Kategorien frei erweiterbar; neue Arten von Material ohne Code-Änderung.
- Übersicht mit Suche und Filter (Kategorie, Zustand, verfügbar).
- Zustand an einem Material erfassen (mit Datum und wer, Historie [ANNAHME]).
- „Verfügbar“ im MVP = Anzahl ohne defekte und ausgesonderte Stücke [ANNAHME]; Verfügbarkeit in einem Zeitraum erst mit den Ausleihen (Iteration 1) (Q-MA14).
- Keine Übernahme per Skript: Die Ehrenamtlichen erfassen den Bestand von Hand aus der Excel-Liste (Product Owner 22.12.2026, Q-MA17).
- Mobil nutzbar ab 375 px (Übergabe in der Geschäftsstelle).

**Iteration 1 [ANNAHME: Vorschlag, Q-MA13]:**
- Ausleihen im Modul statt im Excel-Kalender: Zeitraum, Person, Material, Ausgabe und Rücknahme an der Übergabezeit, Zustand bei Rückgabe, Gebühr und Kaution (Aktive frei; Berechnung aus Tagen und Wochen, Q-MA20), Kaution zur Rücküberweisung an die Geschäftsstelle, Kalender bzw. Verfügbarkeit im Zeitraum.
- Erinnerung zur Rückgabe per E-Mail über SC [ANNAHME].

**Iteration 2 (Product Owner 22.12.2026):**
- Verfügbarkeit des Materials auf der Homepage anzeigen und dort buchbar machen.
- [OFFEN] Zahlung von Gebühr und Kaution über einen Zahlungsdienstleister (Mollie oder Stripe), als Anbindung im Schnittstellen-Connector (Q-MA16).

**Nicht im Scope:**
- Ausleihe an Externe (Product Owner 22.12.2026).
- Buchhaltung der Gebühren und Kautionen (bleibt in DATEV) [ANNAHME].
- Automatische Prüfung der Mitgliedschaft gegen die Mitgliederverwaltung (keine Schnittstelle zu Salesforce, glossar.md); Prüfung durch die Geschäftsstelle, zunächst optional.
- [OFFEN] Bibliothek (Q-MA6).

**Abhängigkeiten:**
- AD → Zugang, Rechte, neue Rechtevorlage [ANNAHME], Personenmodell.
- EA → Ehrenamtsstatus „aktiv“ (Personen mit Amt oder Funktion im Ehrenamtsmanagement) als Grundlage für „Aktive leihen ohne Gebühr und Kaution“ (Product Owner 22.12.2026, ab Iteration 1); Eigenschaftsart „Schlüssel Materiallager“ (Q-MA8).
- TK → Reservierung von Material aus einer Planung [OFFEN] (Q-MA7).
- SC → E-Mail (Brevo) für Erinnerungen [ANNAHME]; Zahlungsdienstleister in Iteration 2 [OFFEN].
- FI / DS → Gesamtbudget „Ausleihe/Bibliothek“; Kennzahlen [OFFEN] (Q-MA9).
- Homepage der Sektion → Inventarliste und Kosten heute von Hand; Iteration 2 Anzeige und Buchung (Q-MA15).

**Risiken / Besonderheiten:**
- **Homepage und öffentlicher Zugriff (Iteration 2):** Das Vereins OS vergibt Rechte nie an `anon` (CLAUDE.md); die Homepage braucht einen eigenen, serverseitigen Weg (z. B. Edge Function mit nur öffentlichen Bestandsdaten). Buchung durch Mitglieder ohne Zugang bedeutet Mitgliederdaten im Vereins OS, das bisher getrennt von der Mitgliederverwaltung ist (Q-MA15).
- **Zahlungen:** Mollie/Stripe sind neue externe Dienste mit Vertrag, Gebühren, Auftragsverarbeitung und Rückerstattung der Kaution (Q-MA16).
- **Fotos:** erste Nutzung von Supabase Storage im Projekt (Bucket mit RLS, Größe, Speicherplatz) [ANNAHME].
- **Datenschutz:** Ausleihen sind personenbezogen; Löschfrist nach Rückgabe [OFFEN] (ab Iteration 1).
- **Schutzausrüstung (PSA):** Gurte, Helme, Klettersteigsets, LVS-Geräte haben Prüfpflichten und Ablaufdaten (Q-MA10).

**Offene Fragen:**
- Entschieden 22.12.2026 (Product Owner): **Q-MA1** Ablauf heute (siehe oben); **Q-MA4** Aktive und Mitglieder leihen, Externe nicht, Prüfung der Mitgliedschaft optional durch die Geschäftsstelle; **Q-MA5** MVP = Bestand, Iteration 2 = Homepage; **Q-MA3** alle Nutzer lesen den Bestand; **Q-MA17** Bestand von Hand erfassen, keine Übernahme per Skript; **Q-MA18** Gebühr je Tag und je Woche, gleich für alle Mitglieder; **Q-MA19** Zustand neu, gut, gebraucht, defekt, ausgesondert.
- [OFFEN] Q-MA2 Messgröße.
- [OFFEN] Q-MA6 Gehört die Bibliothek dazu?
- [OFFEN] Q-MA7 Reservieren Touren und Kurse (TK) Material?
- [OFFEN] Q-MA8 Schlüssel Materiallager als Material oder weiter als Eigenschaft in EA?
- [OFFEN] Q-MA9 Verlust und Schaden (Abzug von der Kaution, Ersatz)?
- [OFFEN] Q-MA10 Prüfung von PSA (Prüfdatum, Ablaufdatum, Prüfbuch) im MVP?
- [OFFEN] Q-MA11 Kürzel „MA“ und Name „Materialausleihe“ bestätigen.
- [OFFEN] Q-MA12 Haben die Ehrenamtlichen eine Adresse @dav-leipzig.de, oder wie melden sie sich an?
- [OFFEN] Q-MA13 Ist Iteration 1 = Ausleihen und Kalender im Modul (vor der Homepage)?
- [OFFEN] Q-MA14 Größen entschieden (je Material optional, Anzahl je Größe). Offen: Zustand je Stück oder je Material? Vorschlag [ANNAHME]: Aus der Anzahl entstehen nummerierte Stücke (Helm 1 bis 5), der Zustand wird je Stück erfasst; nur so zählt ein defekter Helm nicht mehr als verfügbar.
- [OFFEN] Q-MA15 Homepage: welches System (z. B. WordPress, DAV-Portal), und buchen Mitglieder ohne Login?
- [OFFEN] Q-MA16 Zahlungsdienstleister: Mollie oder Stripe, ab wann, auch Kaution online?
- [OFFEN] Q-MA20 Berechnung der Gebühr bei gemischten Zeiträumen (z. B. 9 Tage = 1 Woche + 2 Tage oder 2 Wochen?), ab Iteration 1.
