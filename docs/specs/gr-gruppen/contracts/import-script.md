# Contract: Importskript Teilnehmer:innen

Stand: 25.12.2026 · Normativ: [spec.md](../spec.md) v0.7 Abschnitt 7 und US-GR-16 v0.10. O1 entschieden: Schlüssel verdeckt im Terminal.

Aufbau der Datei nach Angaben des Product Owners vom 25.12.2026 (weicht von spec.md 7 ab, Anpassung der Spec vorgeschlagen): Gruppenname in C1 statt F1, Daten ab Zeile 4, zwei Zeilen je Kind, Spalten über die Kopfzeile in Zeile 3, Abschnitt „gekündigt“.

## Aufruf

```text
npm run gr:import -- --file <pfad> --dry-run [--blatt "<Name>" …] [--ohne-blatt "<Name>" …] [--import-date TT.MM.JJJJ] [--erste-zeile 4]
npm run gr:import -- --file <pfad> --run     [--blatt "<Name>" …] [--ohne-blatt "<Name>" …] [--import-date TT.MM.JJJJ] [--erste-zeile 4]
npm run gr:import:beispiel   # erzeugt beispiel.xlsx und beispiel-fehler.xlsx neu
npm run gr:import:test       # Unit-Tests des Skripts
```

- `--import-date`: Standard heute (Europe/Berlin); Datum von Fotoerlaubnis und Einwilligung. Nicht in der Zukunft.
- `--ohne-blatt`: diese Tabellenblätter auslassen (mehrfach möglich), z. B. `--ohne-blatt "Alpin-Gruppe"`: Die Alpingruppe wird nicht importiert und startet leer (Product Owner 25.12.2026). Ein Name, den es in der Datei nicht gibt, ist ein Fehler.
- `--blatt`: nur diese Tabellenblätter (ohne Groß-/Kleinschreibung; mehrfach möglich). Ein Name, den es in der Datei nicht gibt, ist ein Fehler.
- `--erste-zeile`: erste Datenzeile, Standard 4 (Zeile 2 Bereiche, Zeile 3 Spaltenköpfe).
- Liegt die Datei im Repository-Verzeichnis: Abbruch „Die Datei darf nicht im Repository liegen.“ Ausnahme: die fiktiven `scripts/gr-import/beispiel.xlsx` und `beispiel-fehler.xlsx` für den Probelauf gegen TEST.
- Projekt-URL (`https://<ref>.supabase.co`) und Secret Key werden beim Start abgefragt, der Schlüssel verdeckt; er bleibt im Arbeitsspeicher und kommt nie in eine Datei, ein Log oder einen Bericht. Leer: „Schlüssel fehlt.“
- `--run` fragt „Lauf gegen <Projekt-Ref> – zum Bestätigen Projekt-Ref eingeben:“ und führt vorher einen Probelauf aus (Fehler → „Probelauf hat Fehler. Lauf abgebrochen.“).
- Exitcodes: 0 Probelauf ohne Fehler bzw. Lauf geschrieben; 1 Befunde oder Abbruch; 2 falscher Aufruf.

## Ablauf

1. Excel mit `exceljs` lesen (`sheet.ts`). Gruppenblatt = B1 beginnt mit „Gruppenname“; andere Blätter („SEPA-Monat generiert“, „Mitgliederverwaltung generiert“, „No-Limit generiert“) werden still übersprungen (mit `--blatt` verlangt: Fehler). Gruppe = nicht aufgelöste Gruppe mit der **Gruppennummer aus F1** („Gruppe 5a“ → `5a`, Product Owner 25.12.2026); der Name in C1 wird nur angezeigt, weil er in der Datei anders geschrieben sein kann. Blätter ohne Gruppennummer in F1 (Alpingruppe) werden nicht importiert (Warnung). G1–K1 (Trainingszeit, Bedarf) werden nicht ausgewertet.
2. Zeilen ab der ersten Datenzeile bis zur Zeile „gekündigt“ (in A, B oder C); darunter stehen ehemalige Teilnehmer:innen, die nicht übernommen werden.
   - Zeile eines Kindes: B oder C gefüllt (A = laufende Nummer).
   - Zeile darunter mit leerem B und C und gefülltem G: zweite erziehungsberechtigte Person (nur G–K). Ohne eigene Adresse übernimmt sie die Adresse der ersten. Fehler in dieser Zeile → das Kind wird nicht übernommen.
   - Spalten **je Blatt über die Spaltenköpfe in Zeile 3** (Product Owner 25.12.2026: die Lage kann je Blatt abweichen). Vergleich ohne Groß-/Kleinschreibung, Leer- und Satzzeichen, nur der Anfang („Vertragsbegin“ passt); erste passende Spalte von links. PLZ und Ort = Spalte rechts neben „Anschrift“, Notfallkontakte = vier Spalten rechts neben „E-Mail“. Fehlt ein Kopf, wird das Blatt nicht importiert (Fehler „Spaltenkopf fehlt: …“; „IBAN korrekt“ darf fehlen). Weicht die Lage von der üblichen ab, nennt der Bericht das als Warnung. Übliche Lage:

   | Spalte | Kopf (Anfang) | Inhalt | Regel |
   |---|---|---|---|
   | B, C, D | Vorname, Nachname, Geb… | Vorname, Nachname, Geburtsdatum des Kindes | Excel-Datum, Seriennummer oder TT.MM.JJ(JJ); zweistelliges Jahr bis zum laufenden Jahr 20JJ, sonst 19JJ |
   | F | Mitglied… | Mitgliedsnummer | 6-stellig; fehlende führende 0 wird ergänzt |
   | G | …erzieh… | Name der erziehungsberechtigten Person | am letzten Leerzeichen geteilt; nicht teilbar = Fehler |
   | H | Anschrift / Straße | Straße und Hausnummer | – |
   | I | – (rechts neben H) | PLZ und Ort | „04109 Leipzig“; nicht lesbar = Fehler |
   | J | Tel… | Telefon | 01…, +491…, 00491… → mobil, sonst Festnetz |
   | K | E-Mail | E-Mail | – |
   | L, M / N, O | – (rechts neben K) | Notfallkontakt 1 / 2: Name, Telefon oder E-Mail | nicht immer gepflegt; „@“ → E-Mail; unvollständig = Warnung, nicht angelegt |
   | P–U | Kontoinhaber, IBAN, Mandat…, Unterschrift…, Verwendung…, Betrag | Kontoinhaber:in, IBAN, Mandatsreferenz, Unterschriftsdatum, Verwendungszweck, Betrag | Mandatsreferenz = Mitgliedsnummer (6-stellig ergänzt; weicht sie ab: Warnung); leerer Verwendungszweck → „<F1> Beitragszahlung“ (Monat und Jahr setzt erst der Einzug); Betrag als Zahl oder „15,50 €“ |
   | V | Vertragsbeg… | Vertragsbeginn | leer oder nicht lesbar → 01.07.2026 mit Warnung (Product Owner 25.12.2026) |
   | W | …Einschr… / …Gesundheit… | gesundheitliche Einschränkungen | Text → Einwilligung „ja“ und Gesundheitsangabe |
   | X | Foto… | Fotoerlaubnis | ja/x/1 → ja; nein/leer → nein; sonst Warnung, gilt als nein |
   | Y | IBAN korrekt | IBAN korrekt | FALSCH/nein → Warnung (die Datenbank prüft die IBAN selbst) |

   Zeilen mit Formatfehlern gehen nicht an die Datenbank (Fehler im Bericht).
3. Strukturierte Blätter an `gr_import_participants(p_sheets, p_import_date, p_dry_run)` übergeben. Die Datenbank prüft und schreibt in einer Transaktion; der Probelauf führt dieselben Schritte aus und nimmt sie zurück.
4. Bericht `<datei>.pruefbericht.md` bzw. `<datei>.abschlussbericht.md` neben der Excel.

## `p_sheets` (jsonb)

```json
[{
  "sheet": "Murmeltiere",
  "group_number": "2",
  "group_name": "Murmeltiere",
  "rows": [{
    "row": 3,
    "child": {"first_name", "last_name", "birth_date": "JJJJ-MM-TT", "member_number"},
    "guardians": [{"first_name", "last_name", "street", "postal_code", "city", "phone_mobile" | "phone_landline", "email"}],
    "emergency_contacts": [{"first_name", "last_name", "phone_mobile" | "phone_landline" | "email"}],
    "contract": {"account_holder", "iban", "mandate_reference", "mandate_signed_on", "purpose", "monthly_amount", "starts_on"},
    "health_note": "…" | null,
    "photo_consent": true
  }]
}]
```

## Regeln in der Datenbank

- Kennzeichen „prüfen“ (Product Owner 26.12.2026): ungültige IBAN, schon vorhandene Mandatsreferenz (im Vereins OS oder weiter oben in der Datei) oder „IBAN korrekt“ = FALSCH → kein Fehler, sondern Vertrag mit `gr_contracts.needs_review = true` und Grund in `review_note` (ohne IBAN); Warnung im Bericht, Zähler `contracts_review`. Diese Verträge kommen nicht in den Einzug (`gr_contracts_for_collection`). Das Format der Mandatsreferenz (R27) und alle übrigen Prüfungen bleiben. In der Oberfläche gelten R5 und R6 unverändert; Speichern mit gültigen Angaben (`gr_update_contract`) entfernt das Kennzeichen.
- Volljährige (Product Owner 26.12.2026, Jugendgruppen bis 27 Jahre): Ist die Teilnehmer:in am Vertragsbeginn volljährig und steht in der Zeile keine erziehungsberechtigte Person (Name leer oder der eigene Name), wird sie ohne Erziehungsberechtigte angelegt. Vertragsinhaber:in ist sie selbst (R4), Adresse und Kontakt aus G–K gehören ihr (Pflicht: Straße, PLZ, Ort), ein Notfallkontakt mit ihrem eigenen Namen wird übergangen; Warnung im Bericht. Minderjährige ohne erziehungsberechtigte Person bleiben ein Fehler.
- Gruppe: nicht aufgelöst, gleiche Gruppennummer (`group_number`, ohne Groß-/Kleinschreibung); ohne `group_number` gleicher Name; sonst Fehler `GR_IMPORT_GROUP_UNKNOWN` beim Blatt. Hat die Gruppe schon Teilnehmer:innen: Warnung beim Blatt.
- Kind: vorhandene Person mit gleichem Nachnamen, passendem Vor- oder Rufnamen (R3a) und gleichem Geburtsdatum wird übernommen; ist sie am Vertragsbeginn schon Teilnehmer:in der Gruppe, wird die Zeile übersprungen (Warnung, AK9). Ähnlicher Name mit anderem oder ohne Geburtsdatum: neue Person, Warnung „Dublettenverdacht“.
- Erziehungsberechtigte (`guardians`, eine oder zwei Personen; `guardian` mit einer Person wird weiter gelesen), je Person: aus diesem Lauf bei gleichem Namen und gleicher E-Mail (ohne E-Mail: gleiche Straße und PLZ); vorhandene Person bei gleichem Namen und gleicher E-Mail (Angaben bleiben unverändert); sonst neu, bei gleichem Namen mit Warnung.
- Notfallkontakt: gleicher Name wie eine erziehungsberechtigte Person → diese Person; schon Notfallkontakt des Kindes → nichts; gleicher Name und gleiche Erreichbarkeit wie ein Kontakt aus diesem Lauf → dieselbe Person; sonst neu.
- Adresse des Kindes = Adresse der ersten erziehungsberechtigten Person. Teilnahme mit Eintrittsdatum = Vertragsbeginn (A10). Vertragsinhaber:in = die erziehungsberechtigte Person, deren Name der Kontoinhaber:in entspricht; passt niemand, die erste (Warnung); Prüfung über `gr_check_contract` (R4–R6, R27).
- Fotoerlaubnis „ja“ und Einwilligung (bei Gesundheitsangabe) mit `effective_on = p_import_date`, nur wenn der aktuelle Stand nicht schon „ja“ ist.
- Fehler sammeln sich je Blatt und Zeile mit Code und Meldung; eine fehlerhafte Zeile nimmt nur ihre eigenen Schritte zurück. Gibt es Fehler oder ist es ein Probelauf, wird am Ende alles zurückgenommen (`written = false`).
- Personen erhalten `created_in = 'script'`.

Rückgabe: `{"errors": [{"sheet", "row", "code", "message"}], "warnings": [{"sheet", "row", "message"}], "counts": {"sheets", "rows", "children_new", "children_existing", "guardians_new", "guardians_existing", "emergency_contacts", "memberships", "contracts", "skipped", "photo_consents", "health_notes"}, "written": bool}`.

## Bericht

- Fehler und Warnungen je Blatt und Zeile mit Spalte und Grund; Zähler.
- Keine Namen, keine IBAN, keine Gesundheitsangaben (AK7 strenger umgesetzt: Meldungen nennen nur Blatt, Zeile und Spalte). Bei nicht lesbaren Zellen steht die Form ohne Inhalt dabei: Ziffer → 9, Buchstabe → a (z. B. „99.99.99“).

## Repository

- `scripts/gr-import/`: `index.ts` (Anbindung), `run.ts` (Ablauf), `sheet.ts` (Excel zerlegen), `report.ts` (Bericht), `beispiel-daten.ts` und `beispiel.ts` (Beispieldateien), Tests `*.test.ts`.
- `beispiel.xlsx` (fiktiv, fehlerfrei gegen den Startbestand) und `beispiel-fehler.xlsx` (jeder Fehlerfall).
- `.gitignore`: `scripts/gr-import/*.xlsx` außer den beiden Beispieldateien, `*.pruefbericht.md`, `*.abschlussbericht.md`.
