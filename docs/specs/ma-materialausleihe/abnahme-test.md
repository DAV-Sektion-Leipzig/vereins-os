# Abnahme-Test: Materialausleihe (MA) – MVP Bestand

Umsetzungsdatei zu Spec T15 ([tasks.md](tasks.md), T056). Grundlage: spec.md v0.2 Abschnitte 6 und 9, [quickstart.md](quickstart.md) Abschnitt 4. Stand: 22.12.2026.

Legende: **erledigt** = von Claude Code geprüft · **offen (PO)** = mit Testzugang in der Vorschau gegen TEST, führt der Product Owner aus · **wartet** = Voraussetzung fehlt.

## 1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20261223000100`–`…0600` in TEST | offen (PO) |
| Storage-Bucket `ma-photos` in TEST (kommt mit Migration `…0400`) | offen (PO) |
| Seed `SEED_WITH_MA=1 supabase/seed.sh` in TEST (nach `seed.sql`) | offen (PO) |
| Testzugänge: Mia Ausleihe (`test.ausleihe@`, Vorlage „Materialausleihe“), Geschäftsstelle (`test.geschaeftsstelle@`), Rita Referentin (`test.referent@`), Admin (`test.admin@`) | Mia aus `seed-ma.sql`, übrige aus `seed.sql` |

## 2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `db-tests`: pgTAP `910_ma_rights`, `920_ma_functions` und alle übrigen (lokal 81 Dateien, 2524 Tests) | erledigt (lokal grün; CI im PR) |
| `npm run ma:test` (Filter, Adresse, Foto-Zielgröße, Dateiprüfung, Zahlen) | erledigt (7 Tests grün) |
| `tsc -b`, `oxlint`, `vite build` | erledigt |
| Oberfläche lokal im Browser (Playwright, simulierte Antworten) mit MA verwalten und MA lesen, 1280 px und 375 px: Übersicht, Filter, leere Suche, Kategorien, Anlegen mit Fehlern, Bearbeiten, Detail, Zustand (Bemerkung Pflicht bei defekt), Prüfung, Verlauf, Löschen, Startseite; ohne Fehler in der Konsole | erledigt |

## 3. Durchklicken (Vorschau-Deployment gegen TEST)

| # | Zugang | Schritt | Erwartet | Story | Ergebnis |
|---|---|---|---|---|---|
| 1 | Rita Referentin | `/materialausleihe` | Übersicht mit 8 Materialien, keine Schaltflächen zum Ändern | US-MA-01 | offen (PO) |
| 2 | Rita Referentin | Suche „gurt“, Filter „Prüfung fällig“ | Kinder- und Erwachsenengurt; mit Filter beide (bald fällig bzw. überfällig) | US-MA-01, 09 | offen (PO) |
| 3 | Mia Ausleihe | Kategorie „Bibliothek (Test)“ löschen; „Helm“ löschen | erste gelöscht; zweite nicht möglich (Knopf gesperrt, Hinweis „Der Kategorie ist noch Material zugeordnet.“) | US-MA-02 | offen (PO) |
| 4 | Mia Ausleihe | Material „Kindergurt 2“ mit Größen S 2, M 1 anlegen | 3 Stücke Nr. 1–3, Zustand neu | US-MA-03 | offen (PO) |
| 5 | Mia Ausleihe | Anzahl Größe M um 2 erhöhen; Anzahl verringern versuchen | Stücke Nr. 4–5; Hinweis „Weniger Stücke? Sondere das Stück aus.“ | US-MA-04 | offen (PO) |
| 6 | Mia Ausleihe | Handyfoto hochladen (375 px Breite) | Foto in Übersicht und Detail, verkleinert | US-MA-05 | offen (PO) |
| 7 | Mia Ausleihe | Zusatzfeld „Seriennummer“ an „LVS-Gerät Test“, Wert bei Stück 2; Datum-Feld mit Text | Wert gespeichert; „Bitte gib ein Datum ein.“ (Datumsauswahl lässt keinen Text zu) | US-MA-06 | offen (PO) |
| 8 | Mia Ausleihe | „Helm Test“ Stück 1 defekt ohne Bemerkung, dann mit | Fehlermeldung, dann „verfügbar“ sinkt; Verlauf zeigt Eintrag | US-MA-07 | offen (PO) |
| 9 | Mia Ausleihe | Stücke 1–8 „Kindergurt“ markieren, Prüfung heute | alle mit nächster Prüfung in 12 Monaten, Hinweise weg | US-MA-08 | offen (PO) |
| 10 | Mia Ausleihe | Stück aussondern; zurückholen versuchen | „verfügbar x von y“ angepasst; Knopf „Zurückholen“ fehlt | US-MA-10 | offen (PO) |
| 11 | Geschäftsstelle | Stück zurückholen; Material „Kindergurt 2“ löschen | Stück wieder im gewählten Zustand; Material mit Foto gelöscht | US-MA-10, 11 | offen (PO) |
| 12 | Admin | Rechtevorlagen ansehen | Vorlage „Materialausleihe“ (MA bearbeiten); übrige Vorlagen MA lesen, Geschäftsstelle verwalten | US-MA-12 | offen (PO) |
| 13 | Mia Ausleihe | Startseite | Hinweis „Materialausleihe: 1 Stück überfällig zur Prüfung“ (Erwachsenengurt Stück 1), Klick öffnet Übersicht mit „Prüfung fällig“ | A13 | offen (PO) |
| 14 | Mia Ausleihe | Übersicht und Detail auf dem Handy (375 px) | Karten; Stücke aufklappbar; Aktionsleiste unten bei Auswahl | spec.md 6 | offen (PO) |

## 4. Ergebnis

Abnahme durch den Product Owner nach den Schritten in Abschnitt 3. Abweichungen hier mit Datum eintragen.
