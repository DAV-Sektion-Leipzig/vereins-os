# Contract: Importskript Teilnehmer:innen

Stand: 25.12.2026 · Normativ: [spec.md](../spec.md) v0.7 Abschnitt 7 und US-GR-16 v0.10. O1 entschieden: Schlüssel verdeckt im Terminal.

## Aufruf

```text
npm run gr:import -- --file <pfad> --dry-run [--blatt "<Name>" …] [--import-date TT.MM.JJJJ] [--erste-zeile 3]
npm run gr:import -- --file <pfad> --run     [--blatt "<Name>" …] [--import-date TT.MM.JJJJ] [--erste-zeile 3]
npm run gr:import:beispiel   # erzeugt beispiel.xlsx und beispiel-fehler.xlsx neu
npm run gr:import:test       # Unit-Tests des Skripts
```

- `--import-date`: Standard heute (Europe/Berlin); Datum von Fotoerlaubnis und Einwilligung. Nicht in der Zukunft.
- `--blatt`: nur diese Tabellenblätter (ohne Groß-/Kleinschreibung; mehrfach möglich). Ein Name, den es in der Datei nicht gibt, ist ein Fehler.
- `--erste-zeile`: erste Datenzeile, Standard 3 [ANNAHME spec.md 7]; im Probelauf mit der echten Datei prüfen.
- Liegt die Datei im Repository-Verzeichnis: Abbruch „Die Datei darf nicht im Repository liegen.“ Ausnahme: die fiktiven `scripts/gr-import/beispiel.xlsx` und `beispiel-fehler.xlsx` für den Probelauf gegen TEST.
- Projekt-URL (`https://<ref>.supabase.co`) und Secret Key werden beim Start abgefragt, der Schlüssel verdeckt; er bleibt im Arbeitsspeicher und kommt nie in eine Datei, ein Log oder einen Bericht. Leer: „Schlüssel fehlt.“
- `--run` fragt „Lauf gegen <Projekt-Ref> – zum Bestätigen Projekt-Ref eingeben:“ und führt vorher einen Probelauf aus (Fehler → „Probelauf hat Fehler. Lauf abgebrochen.“).
- Exitcodes: 0 Probelauf ohne Fehler bzw. Lauf geschrieben; 1 Befunde oder Abbruch; 2 falscher Aufruf.

## Ablauf

1. Excel mit `exceljs` lesen (`sheet.ts`). Je Tabellenblatt eine vorhandene Gruppe: Name aus F1. C1 und H1 werden nicht ausgewertet.
2. Zeilen ab der ersten Datenzeile; leer, wenn Vor- und Nachname des Kindes fehlen. Spalten:

   | Spalte | Inhalt | Regel |
   |---|---|---|
   | B, C, D | Vorname, Nachname, Geburtsdatum des Kindes | Datum als Excel-Datum, Seriennummer oder TT.MM.JJJJ |
   | F | Mitgliedsnummer | optional |
   | G | Name der erziehungsberechtigten Person | am letzten Leerzeichen geteilt; nicht teilbar = Fehler |
   | H | Straße und Hausnummer | – |
   | I | PLZ und Ort | „04109 Leipzig“ [ANNAHME]; nicht lesbar = Fehler |
   | J | Telefon | 01…, +491…, 00491… → mobil, sonst Festnetz |
   | K | E-Mail | – |
   | L, M / N, O | Notfallkontakt 1 / 2: Name, Telefon oder E-Mail | [ANNAHME]; „@“ → E-Mail; unvollständig = Warnung, nicht angelegt |
   | P–V | Kontoinhaber:in, IBAN, Mandatsreferenz, Unterschriftsdatum, Verwendungszweck, Betrag, Vertragsbeginn | Betrag als Zahl oder „15,50 €“ |
   | W | gesundheitliche Einschränkungen | Text → Einwilligung „ja“ und Gesundheitsangabe |
   | X | Fotoerlaubnis | ja/x/1 → ja; nein/leer → nein; sonst Warnung, gilt als nein |

   Zeilen mit Formatfehlern gehen nicht an die Datenbank (Fehler im Bericht).
3. Strukturierte Blätter an `gr_import_participants(p_sheets, p_import_date, p_dry_run)` übergeben. Die Datenbank prüft und schreibt in einer Transaktion; der Probelauf führt dieselben Schritte aus und nimmt sie zurück.
4. Bericht `<datei>.pruefbericht.md` bzw. `<datei>.abschlussbericht.md` neben der Excel.

## `p_sheets` (jsonb)

```json
[{
  "sheet": "Murmeltiere",
  "group_name": "Murmeltiere",
  "rows": [{
    "row": 3,
    "child": {"first_name", "last_name", "birth_date": "JJJJ-MM-TT", "member_number"},
    "guardian": {"first_name", "last_name", "street", "postal_code", "city", "phone_mobile" | "phone_landline", "email"},
    "emergency_contacts": [{"first_name", "last_name", "phone_mobile" | "phone_landline" | "email"}],
    "contract": {"account_holder", "iban", "mandate_reference", "mandate_signed_on", "purpose", "monthly_amount", "starts_on"},
    "health_note": "…" | null,
    "photo_consent": true
  }]
}]
```

## Regeln in der Datenbank

- Gruppe: nicht aufgelöst, gleicher Name ohne Groß-/Kleinschreibung; sonst Fehler `GR_IMPORT_GROUP_UNKNOWN` beim Blatt. Hat die Gruppe schon Teilnehmer:innen: Warnung beim Blatt.
- Kind: vorhandene Person mit gleichem Nachnamen, passendem Vor- oder Rufnamen (R3a) und gleichem Geburtsdatum wird übernommen; ist sie am Vertragsbeginn schon Teilnehmer:in der Gruppe, wird die Zeile übersprungen (Warnung, AK9). Ähnlicher Name mit anderem oder ohne Geburtsdatum: neue Person, Warnung „Dublettenverdacht“.
- Erziehungsberechtigte:r: aus diesem Lauf bei gleichem Namen und gleicher E-Mail (ohne E-Mail: gleiche Straße und PLZ); vorhandene Person bei gleichem Namen und gleicher E-Mail (Angaben bleiben unverändert); sonst neu, bei gleichem Namen mit Warnung.
- Notfallkontakt: gleicher Name wie die erziehungsberechtigte Person → diese Person; schon Notfallkontakt des Kindes → nichts; gleicher Name und gleiche Erreichbarkeit wie ein Kontakt aus diesem Lauf → dieselbe Person; sonst neu.
- Adresse des Kindes = Adresse der erziehungsberechtigten Person. Teilnahme mit Eintrittsdatum = Vertragsbeginn (A10), Vertrag mit Vertragsinhaber:in = erziehungsberechtigte Person; Prüfung über `gr_check_contract` (R4–R6, R27).
- Fotoerlaubnis „ja“ und Einwilligung (bei Gesundheitsangabe) mit `effective_on = p_import_date`, nur wenn der aktuelle Stand nicht schon „ja“ ist.
- Fehler sammeln sich je Blatt und Zeile mit Code und Meldung; eine fehlerhafte Zeile nimmt nur ihre eigenen Schritte zurück. Gibt es Fehler oder ist es ein Probelauf, wird am Ende alles zurückgenommen (`written = false`).
- Personen erhalten `created_in = 'script'`.

Rückgabe: `{"errors": [{"sheet", "row", "code", "message"}], "warnings": [{"sheet", "row", "message"}], "counts": {"sheets", "rows", "children_new", "children_existing", "guardians_new", "guardians_existing", "emergency_contacts", "memberships", "contracts", "skipped", "photo_consents", "health_notes"}, "written": bool}`.

## Bericht

- Fehler und Warnungen je Blatt und Zeile mit Spalte und Grund; Zähler.
- Keine Namen, keine IBAN, keine Gesundheitsangaben (AK7 strenger umgesetzt: Meldungen nennen nur Blatt, Zeile und Spalte).

## Repository

- `scripts/gr-import/`: `index.ts` (Anbindung), `run.ts` (Ablauf), `sheet.ts` (Excel zerlegen), `report.ts` (Bericht), `beispiel-daten.ts` und `beispiel.ts` (Beispieldateien), Tests `*.test.ts`.
- `beispiel.xlsx` (fiktiv, fehlerfrei gegen den Startbestand) und `beispiel-fehler.xlsx` (jeder Fehlerfall).
- `.gitignore`: `scripts/gr-import/*.xlsx` außer den beiden Beispieldateien, `*.pruefbericht.md`, `*.abschlussbericht.md`.
