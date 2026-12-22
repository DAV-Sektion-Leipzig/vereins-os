# Steckbrief: Materialausleihe

Stand: 22.12.2026 · Version 0.1 · Kürzel: MA [ANNAHME] · Priorität: [OFFEN] · Ablage: docs/specs/ma-materialausleihe/ · Status: Entwurf (Gerüst für die Anforderungsaufnahme) · Product Owner: Toni Werner
Grundlage: vision.md v0.4, modul-landkarte.md v2.25, rollen.md v1.4, glossar.md v1.12, vorlagen.md, offene-punkte.md v5.28 (Abschnitt MA); Bezüge aus tk-touren-kurse/00-steckbrief.md v0.8 (Material der Sektion „später, eigenes Modul“), ds-dashboard/00-steckbrief.md v0.13 (Gesamtbudget „Ausleihe/Bibliothek“, ohne Referat), ea-ehrenamt/02-stories.md (Eigenschaftsart „Schlüssel Materiallager“).
Änderungen v0.1: Gerüst angelegt (Auftrag Product Owner 22.12.2026: „neue Anforderungsaufnahme für ein neues Modul Materialausleihe“). Noch keine fachlichen Inhalte des Product Owners; Abschnitte mit [OFFEN] werden in der Erhebung gefüllt. Bekannte Bezüge aus anderen Modulen eingetragen.

**Problem heute:**
[OFFEN] Wird mit dem Product Owner erhoben (Q-MA1): Wie läuft die Ausleihe heute (Liste, Excel, Papier, Ausleihstelle), wer gibt aus, was geht schief? Ein konkretes Beispiel.

**Ziel / Erfolgsmessung:**
- [OFFEN] Messbares Ziel (Q-MA2), z. B. kein Material ohne bekannte:n Ausleiher:in, Rückgabe überfälliger Ausleihen innerhalb von x Tagen, Zeitaufwand der Ausgabe.

**Nutzer & Rechtevorlagen:**
- [OFFEN] Wer verwaltet den Bestand, wer gibt aus und nimmt zurück, wer leiht (Q-MA3)?
- [ANNAHME] Rechte wie in allen Modulen über die Administration (Modul MA, Aktionen lesen / bearbeiten / verwalten, Reichweite „alle“ oder „Referat“); Durchsetzung per RLS.
- [OFFEN] Leihen auch Personen ohne Zugang (Mitglieder, Teilnehmende von Kursen)? Dann braucht es eine Person im gemeinsamen Personenmodell ohne Login oder nur einen Namen (Datenschutz, Q-MA4).

**Begriffe [ANNAHME: Vorschlag, nach Bestätigung ins Glossar]:**
- **Material:** Gegenstand aus dem Bestand der Sektion, der ausgeliehen werden kann (z. B. Seil, Gurt, Helm, LVS-Gerät, Zelt). [OFFEN] Abgrenzung zur „Ausrüstungsliste“ der Planungshilfe (Text für Teilnehmende, kein Bestand).
- **Ausleihe:** Ausgabe eines oder mehrerer Materialien an eine Person für einen Zeitraum, mit Rückgabe.
- [OFFEN] Weitere Begriffe (z. B. Reservierung, Materialart, Exemplar, Prüfung/Wartung, Ausleihstelle) entstehen in der Erhebung.

**Im Scope (MVP):**
- [OFFEN] Wird mit dem Product Owner festgelegt (Q-MA5).

**Iterationen danach:**
- [OFFEN]

**Nicht im Scope:**
- [ANNAHME] Verkauf von Material, Buchhaltung der Leihgebühren (Buchung bleibt in DATEV; Kennzahlen ggf. über Finanzen/Dashboard).
- [OFFEN] Bibliothek (Bücher, Karten, Führer): im Finanzplan zusammen mit der Ausleihe als „Ausleihe/Bibliothek“ (Q-MA6).

**Abhängigkeiten (bekannt):**
- AD → Zugang, Rechte, Rechtevorlagen, Personenmodell, ggf. Stammdaten (z. B. Orte, Materialarten) [ANNAHME].
- TK → Planungshilfe Touren und Kurse: „Benötigtes Material der Sektion (Ausleihe) – später (eigenes Modul)“; im MVP der Planungshilfe nur Ausrüstungsliste als Text (tk-touren-kurse/00-steckbrief.md, Entscheidung Product Owner 26.10.2026). [OFFEN] Reservierung von Material aus einer Planung (Q-MA7).
- EA → Eigenschaftsart „Schlüssel Materiallager“ (ausgegeben am / zurückgegeben am) existiert als Beispiel in EA. [OFFEN] Bleiben Schlüssel eine Eigenschaft in EA oder werden sie Material in MA (Q-MA8)?
- FI / DS → Gesamtbudget „Ausleihe/Bibliothek“ (ohne Referat) im Finanzplan; [OFFEN] Leihgebühren und Kaution (Q-MA9).
- SC → E-Mail-Versand (Brevo) für Erinnerungen an die Rückgabe [ANNAHME], Anlass im Modul MA.
- GR / EZ → [OFFEN] Ausleihe für Gruppen, Fahrten oder Einsätze (z. B. Material für eine Ausfahrt).

**Risiken / Besonderheiten:**
- Datenschutz: Ausleihen sind personenbezogen; Löschfrist nach Rückgabe [OFFEN] (Regel im Projekt: 5 Jahre nach Ende der Gültigkeit, ggf. kürzer).
- Sicherheitsrelevantes Material (PSA, z. B. Seile, Gurte, Helme, LVS-Geräte) hat Prüfpflichten und Ablaufdaten; [OFFEN] gehört das Prüfbuch in den MVP (Q-MA10)?
- [OFFEN] Kosten, externe Dienste (z. B. Etiketten/QR-Codes, Scanner).

**Offene Fragen:**
- [OFFEN] Q-MA1 Wie läuft die Ausleihe heute (Ablauf, Werkzeuge, Beispiel)?
- [OFFEN] Q-MA2 Woran messen wir den Erfolg?
- [OFFEN] Q-MA3 Wer nutzt das Modul (Bestand pflegen, ausgeben, zurücknehmen, leihen), welches Referat ist zuständig?
- [OFFEN] Q-MA4 Leihen nur Personen im Vereins OS (Aktive) oder auch Mitglieder und Externe ohne Zugang?
- [OFFEN] Q-MA5 Was gehört in den MVP?
- [OFFEN] Q-MA6 Gehört die Bibliothek dazu?
- [OFFEN] Q-MA7 Reservieren Touren und Kurse (TK) Material?
- [OFFEN] Q-MA8 Schlüssel als Material oder weiter als Eigenschaft in EA?
- [OFFEN] Q-MA9 Leihgebühr, Kaution, Verlust und Schaden?
- [OFFEN] Q-MA10 Prüfung und Wartung von PSA im MVP?
- [OFFEN] Q-MA11 Kürzel „MA“ und Name in der Oberfläche „Materialausleihe“ bestätigen.
