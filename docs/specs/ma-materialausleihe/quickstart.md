# Quickstart: Materialausleihe (MA) prüfen

Umsetzungsdatei zu [plan.md](plan.md). Prüfablauf für Entwicklung und Abnahme; Einzelheiten in [contracts/](contracts/) und [data-model.md](data-model.md). Nie gegen PROD.

## Voraussetzungen

- Lokaler Supabase-Stack (CI) bzw. Supabase TEST (`vereins-os-test`); Werte in `.env.local` (nicht lesen, nicht anzeigen).
- Migrationen `20261223000100` bis `…0500` eingespielt.

## 1. Datenbanktests

```bash
supabase test db
```

Erwartet: `910_ma_rights` und `920_ma_functions` grün (in CI Job `db-tests`). Prüfen u. a.: RLS je Vorlage, `anon` ohne Zugriff, alle Fehlercodes, Nummern nach Aussondern nicht wieder vergeben, Prüfhinweise mit festem Datum, Zusatzfeld-Typen, Zurückholen nur mit verwalten, Storage-Policies.

## 2. Frontend-Hilfsfunktionen

```bash
npx tsx --test "scripts/ma/*.test.ts"
```

Erwartet: Filter (Suche ohne Groß-/Kleinschreibung, Kategorie, verfügbar, Prüfung fällig) und Zielgröße der Fotos grün.

## 3. Testdaten in TEST

```bash
SEED_WITH_MA=1 supabase/seed.sh
```

Erwartet: 8 Materialien nach spec.md Abschnitt 9, Testzugang „Mia Ausleihe“ (`test.ausleihe@dav-leipzig.de`).

## 4. Durchklicken (Vorschau-Deployment gegen TEST)

| # | Zugang | Schritt | Erwartet | Story |
|---|---|---|---|---|
| 1 | Rita Referentin | `/materialausleihe` | Übersicht mit 8 Materialien, keine Schaltflächen zum Ändern | US-MA-01 |
| 2 | Rita Referentin | Suche „gurt“, Filter „Prüfung fällig“ | Kinder- und Erwachsenengurt; mit Filter beide (bald fällig bzw. überfällig) | US-MA-01, 09 |
| 3 | Mia Ausleihe | Kategorie „Bibliothek (Test)“ löschen; „Helm“ löschen | erste gelöscht; zweite: „Der Kategorie ist noch Material zugeordnet.“ | US-MA-02 |
| 4 | Mia Ausleihe | Material „Kindergurt 2“ mit Größen S 2, M 1 anlegen | 3 Stücke Nr. 1–3, Zustand neu | US-MA-03 |
| 5 | Mia Ausleihe | Anzahl Größe M um 2 erhöhen; Anzahl verringern versuchen | Stücke Nr. 4–5; Hinweis „Weniger Stücke? Sondere das Stück aus.“ | US-MA-04 |
| 6 | Mia Ausleihe | Handyfoto hochladen (375 px Breite) | Foto in Übersicht und Detail, verkleinert | US-MA-05 |
| 7 | Mia Ausleihe | Zusatzfeld „Seriennummer“ an „LVS-Gerät Test“, Wert bei Stück 2; Datum-Feld mit Text | Wert gespeichert; „Bitte gib ein Datum ein.“ | US-MA-06 |
| 8 | Mia Ausleihe | „Helm Test“ Stück 1 defekt ohne Bemerkung, dann mit | Fehlermeldung, dann „verfügbar“ sinkt; Verlauf zeigt Eintrag | US-MA-07 |
| 9 | Mia Ausleihe | Stücke 1–8 „Kindergurt“ markieren, Prüfung heute | alle mit nächster Prüfung in 12 Monaten, Hinweise weg | US-MA-08 |
| 10 | Mia Ausleihe | Stück aussondern; zurückholen versuchen | „verfügbar x von y“ angepasst; Zurückholen nicht möglich | US-MA-10 |
| 11 | Geschäftsstelle (Testzugang) | Stück zurückholen; Material „Kindergurt 2“ löschen | Stück wieder gebraucht; Material mit Foto gelöscht | US-MA-10, 11 |
| 12 | Admin | Rechtevorlagen ansehen | Vorlage „Materialausleihe“ (MA bearbeiten); übrige Vorlagen MA lesen, Geschäftsstelle verwalten | US-MA-12 |

Die vollständige Abnahme folgt in `abnahme-test.md` (T15).

---

# Teil B: Iteration 1a prüfen

1. **Lokal/CI:** `db-tests` (Datei `940_ma_loans.test.sql`), `npm test`, `npm run build`.
2. **TEST:** Migrationen einspielen, danach `SEED_WITH_MA=1 supabase/seed.sh` (beides Product Owner).
3. **Mia Ausleihe:** Belegungsplan öffnen, LVS-Gerät Test Nr. 1 ist belegt; Ausleihe für ein Mitglied mit drei Stücken anlegen; dieselbe Nummer im selben Zeitraum noch einmal → Meldung mit Zeitraum; am Rückgabetag neu ausleihen → geht; Zeitraum verlängern, Stück tauschen, absagen.
4. **Mia Ausleihe:** ein gebuchtes Stück auf „defekt“ setzen → „Stück fällt aus“ im Plan und Hinweis auf der Startseite.
5. **Rita Referentin (nur lesen):** Plan zeigt „belegt“ ohne Namen; kein Reiter „Ausleihen“; Auswertung sichtbar.
6. **375 px:** Plan startet mit der Woche, die Seite scrollt nicht waagrecht.
