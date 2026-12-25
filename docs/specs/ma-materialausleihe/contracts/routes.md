# Contract: Routen und Seiten Materialausleihe (MA)

Umsetzungsdatei zu [plan.md](../plan.md). Screens nach [spec.md](../spec.md) Abschnitt 6.

| Route | Seite | Mindeststufe | Loader lädt |
|---|---|---|---|
| `/materialausleihe` | Übersicht mit Suche, Filtern (Kategorie, nur verfügbare, Prüfung fällig, ausgesondertes Material), Kategorien-Dialog | lesen | `ma_materials_v`, `ma_categories`, signierte URLs |
| `/materialausleihe/neu` | Material anlegen | bearbeiten | `ma_categories` |
| `/materialausleihe/:id` | Detail mit Stücken, Mehrfachauswahl, Dialogen, Verlauf | lesen | `ma_materials_v` (eine Zeile), `ma_pieces_v`, `ma_fields`, `ma_field_values`, signierte URL |
| `/materialausleihe/:id/bearbeiten` | Material bearbeiten, Größen, Anzahl erhöhen, Foto, Zusatzfelder | bearbeiten | wie Detail plus `ma_sizes`, `ma_categories` |

- Ohne Mindeststufe leitet `requireLevel` wie in den anderen Modulen auf die Startseite um; ohne MA lesen fehlt der Menüpunkt (`ad_my_modules`).
- Suchparameter der Übersicht in der URL (`?q=…&kategorie=…&verfuegbar=1&pruefung=1&ausgesondert=1`), damit der Zurück-Knopf den Filter erhält.
- Schaltflächen nach Stufe: bearbeiten (anlegen, ändern, Zustand, Prüfung, Anschaffung, aussondern, Zusatzfelder, Foto, Kategorien); verwalten zusätzlich „zurückholen“, „löschen“.
- Startseite: Kachel „Materialausleihe“; mit bearbeiten zusätzlich „x Stücke überfällig zur Prüfung“, Link auf `/materialausleihe?pruefung=1` (A13).
- Mobil (< 768 px): Übersicht als Karten, Stücke als aufklappbare Liste; Aktionen für ausgewählte Stücke als feste Leiste unten.

## Teil B: Iteration 1a

| Route | Seite | Mindeststufe | Loader lädt |
|---|---|---|---|
| `/materialausleihe/belegung` | Belegungsplan (`?ansicht=woche\|4-wochen\|8-wochen&datum=…&kategorie=…&material=…&ausgesondert=1&von=…&bis=…`), Zeitraum prüfen | lesen | `ma_pieces_v`, `ma_materials_v`, `ma_occupancy` |
| `/materialausleihe/ausleihen` | Liste (`?zeit=vergangen&abgesagt=1&ausfall=1&offen=1&rueckzahlung=1&q=…`) | bearbeiten | `ma_loans`, `ma_loan_pieces`, `ma_loan_labels`, `ma_failed_loans`, `ma_loan_finance`, `ma_settings` |
| `/materialausleihe/ausleihen/neu` | Ausleihe anlegen (`?von=…&bis=…&stueck=…`) | bearbeiten | Bestand, `ma_occupancy` |
| `/materialausleihe/ausleihen/:loanId` | Ausleihe ansehen, ändern (`?bearbeiten=1`), absagen | bearbeiten | wie Liste, eine Ausleihe |
| `/materialausleihe/rueckzahlungen` | Kaution zurückzuzahlen; bestätigen nur verwalten | bearbeiten | `ma_loans`, `ma_loan_labels`, `ma_loan_finance`, `ma_confirm_refund` |
| `/materialausleihe/auswertung` | Auswertung (`?von=…&bis=…`) | lesen | `ma_piece_stats`, `ma_pieces_v`, `ma_materials_v` |

Diese festen Pfade stehen in `src/App.tsx` vor `/:id`. Reiter „Ausleihen“ nur mit bearbeiten; Namen stehen nie in der Adresszeile außer als eigene Sucheingabe.
