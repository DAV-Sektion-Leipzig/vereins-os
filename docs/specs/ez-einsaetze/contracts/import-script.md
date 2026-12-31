# Vertrag: Import der Anwesenheiten 2025 und 2026 (`scripts/ez-import/`)

Grundlage: spec.md EZ v0.9 Abschnitt 7a. Läufe führt nur der Admin aus, nicht Claude Code. Gegen TEST nur die fiktive `scripts/ez-import/beispiel.xlsx`; die echte Datei (Probelauf und Lauf) nur gegen PROD, weil Echtdaten nie nach TEST gehören.

## Aufruf

```bash
npm run ez:import -- --file ~/Downloads/forms.xlsx --dry-run [--zuordnung ~/Downloads/zuordnung.csv] [--abgerechnet-bis 30.11.2026]
npm run ez:import -- --file ~/Downloads/forms.xlsx --run [--zuordnung …]
```

- Fragt Projekt-URL und Secret Key (verdeckt); `--run` verlangt die Projekt-Ref und macht vorher einen Probelauf.
- Excel und Zuordnungstabelle dürfen nicht im Repository liegen (außer `scripts/ez-import/beispiel.xlsx`).
- Kommt eine ID in der Datei zweimal vor, ist die zweite Zeile ein Fehler (sonst würde sie als „schon importiert“ übersprungen).
- Exitcodes: 0 ohne Fehler bzw. geschrieben, 1 Befunde oder Abbruch, 2 falscher Aufruf.
- Bericht `<datei>.pruefbericht.md` bzw. `.abschlussbericht.md` neben der Excel.

## Übergabe an `ez_import_events(p_rows, p_mapping, p_settled_until, p_dry_run)`

Je Zeile der Excel (ohne E-Mail):

```json
{ "row": 2, "forms_id": "9001", "kind": "training", "group": "Jugendgruppe Test 1", "date": "2026-10-13",
  "start_date": null, "end_date": null, "start_time": null, "day_category": null, "hours": 1.5,
  "location": "Kletterhalle Test", "title": null, "organizer": null,
  "trainers": ["Lars Lehrer"], "children": ["Mia", "Paula"], "remark": "Beispiel" }
```

`kind`: `training`, `day_trip`, `multi_day_trip`, `training_trip`, `competition`, `training_camp`. Daten als JJJJ-MM-TT, `start_time` als HH:MM, `day_category` `under_8h`/`at_least_8h`, `hours` als Zahl. Datum außerhalb 2025 und 2026 = Fehler. „vor 16:00 Uhr“ u. ä. bei „Beginn“ steht in `remark`, `start_time` bleibt leer (Warnung nur nach dem Stichtag).

Zuordnungstabelle (`p_mapping`), Schlüssel klein geschrieben:

```json
{ "groups": { "spiderkids": "5a" }, "locations": { "halle nord": "Kletterhalle Nord" },
  "children": { "spiderkids|anna": "<person-id>" }, "persons": { "max muster": "<person-id>" },
  "open_groups": ["kader", "ohne feste gruppe"] }
```

`open_groups` setzt das Skript fest: Gruppen ohne eigene Teilnehmer:innen (Wert der Spalte „Gruppe“); Kinder werden dort wie bei der Wettkampfbetreuung in allen Gruppen gesucht.

Rückgabe: `{ "errors": [{row, forms_id, message}], "warnings": [...], "counts": { rows, events, settled_outside, merged,
skipped_imported, skipped_existing, attendances, former_persons }, "written": true|false }`.

## Zuordnungstabelle (CSV)

```
Art;Gruppe;Forms;Vereins OS
Gruppe;;Spiderkids;5a
Ort;;Halle Nord;Kletterhalle Nord
Kind;Spiderkids;Anna;<Person-ID>
Person;;Max Muster;<Person-ID>
```

Person-IDs stehen in der Adresse der Personenseite. Die Datei bleibt lokal (`.gitignore`: `scripts/ez-import/*.csv`).
