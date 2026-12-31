# Tasks: Materialausleihe (MA) – MVP Bestand

Stand: 22.12.2026 (Teil A umgesetzt; Teil B Iteration 1a am Ende) · Grundlage: spec.md v0.2 (Ready), 02-stories.md v0.2, [plan.md](plan.md), [data-model.md](data-model.md), [contracts/](contracts/) · Umsetzungsdatei (pflegt Claude Code)

Story-Kürzel: [US1] = US-MA-01 … [US13] = US-MA-13. In Klammern der Spec-Task (T1–T15 aus spec.md Abschnitt 10). Tests sind gefordert (spec.md T6, Constitution Arbeitsablauf 4): pgTAP je Story vor der Funktion.

## Regeln für alle Tasks

- Keine Echtdaten; Testzugänge und Materialien fiktiv. `.env.local` nie lesen, anzeigen oder ändern. Nie gegen PROD.
- Jede Migration: RLS, `revoke all … from public, anon[, authenticated]`, `grant … to authenticated` ausdrücklich.
- Funktionen `security definer`, `set search_path = ''`, Fehler `raise exception using errcode = 'P0001', message = 'MA_…'`.
- UI-Texte deutsch mit „du“, Begriffe nach glossar.md v1.13; mobil ab 375 px.
- Phase 1–2 und alle Datenbank-Tasks der Stories: Pull Request mit Auto-Merge (nur Migrationen, Tests, Seed, Umsetzungsdateien). Oberfläche (`src/`), Anleitung: eigener Pull Request, Merge durch den Product Owner.

## Phase 1: Setup

- [x] T001 *(verschoben in Pull Request 2, weil es `package.json` und `src/` betrifft)* Feature-Ordner `src/features/ma/` und `scripts/ma/` anlegen (leere `index`-Dateien vermeiden; erste Dateien entstehen in den Tasks); Testskript `"ma:test": "tsx --test \"scripts/ma/*.test.ts\""` in `package.json` ergänzen
- [x] T002 [P] Bucket für den lokalen Stack in `supabase/config.toml` eintragen: `[storage.buckets.ma-photos]` mit `public = false`, `file_size_limit = "2MiB"`, `allowed_mime_types = ["image/jpeg", "image/png", "image/webp"]` (plan.md P8, research.md R6)
- [x] T003 [P] *(entfällt: Die CI nutzt den lokalen Supabase-Stack mit echtem Schema `storage`; lokal ohne Docker liegen die Platzhalter außerhalb des Repos.)* Platzhalter-Schema `storage` (Tabellen `storage.buckets`, `storage.objects` mit `bucket_id`, `name`, `owner`) für lokale Tests ohne Docker in `supabase/tests/bootstrap/` ergänzen, nur falls dort noch nicht vorhanden (plan.md P10)

## Phase 2: Foundational (blockiert alle Stories)

- [x] T004 (spec T1) Migration `supabase/migrations/20261223000100_ma_module.sql` nach Muster `20261104000100_ad_tk_module.sql`: Modul `('MA', 'Materialausleihe', <sort_order hinter TK>, false)` idempotent einfügen (folgende `sort_order` verschieben); je Vorlage eine Zeile MA (`on conflict do nothing`); Startwerte nur für Zeilen mit `level = 'none'`, `scope = 'all'`, `not can_approve`: Geschäftsstelle `manage`, alle übrigen vorhandenen Vorlagen `read` (A2); Vorlage „Materialausleihe“ mit Beschreibung „Ehrenamtliche der Materialausleihe: Bestand pflegen, Zustand und Prüfung erfassen.“ und MA `edit`, Reichweite „alle“ (A1)
- [x] T005 (spec T2) Migration `supabase/migrations/20261223000200_ma_tables.sql`: Typen `ma_condition` (`new`, `good`, `used`, `defective`, `retired`), `ma_field_type` (`text`, `date`, `number`), `ma_inspection_hint` (`none`, `not_inspected`, `due_soon`, `overdue`); Funktion `ma_today()` (`(now() at time zone 'Europe/Berlin')::date`); Tabellen `ma_categories`, `ma_materials`, `ma_sizes`, `ma_pieces`, `ma_piece_conditions`, `ma_fields`, `ma_field_values` mit Spalten nach spec.md 2.2 und allen Constraints und Indizes aus data-model.md (u. a. `check (char_length(btrim(name)) between 1 and 60)` für Kategorien, `between 1 and 80` für Materialien, `between 1 and 20` für Größen, `between 1 and 40` für Zusatzfelder; `check (inspection_interval_months is null or inspection_interval_months between 1 and 120)`; `check ((condition = 'retired') = (retired_at is not null))`; `check (num_nonnulls(value_text, value_date, value_number) = 1)`; `value_text` ≤ 200, `note` ≤ 500, `description` ≤ 1000 Zeichen); FKs mit `on delete restrict` (Kategorie, Größe am Stück) bzw. `cascade` (übrige)
- [x] T006 Trigger in `supabase/migrations/20261223000200_ma_tables.sql`: `ma_pieces_guard` (Größe gehört zum Material; Pflicht bei sichtbaren Größen `sort_order >= 0` für nicht ausgesonderte Stücke → `MA_SIZE_REQUIRED`; ohne Größen null), `ma_field_values_guard` (gleiches Material, Spalte passt zur Art → `MA_VALUE_INVALID`), `ma_fields_type_guard` (Art gesperrt bei Werten → `MA_FIELD_TYPE_LOCKED`), Stempel `updated_at`/`updated_by` (data-model.md „Trigger“)
- [x] T007 RLS in `supabase/migrations/20261223000200_ma_tables.sql`: auf allen sieben Tabellen `enable row level security`, `revoke all … from public, anon, authenticated`, `grant select … to authenticated`, Policy `for select to authenticated using (public.ad_has_level('MA', 'read'))`; keine Schreib-Policies (A8)
- [x] T008 Views in `supabase/migrations/20261223000200_ma_tables.sql`: `ma_pieces_v` und `ma_materials_v` mit `security_invoker = true` nach data-model.md (nächste Prüfung = `last_inspection_on + make_interval(months => …)`; Hinweis nach R13 mit 30 Tagen; `is_available` = neu, gut, gebraucht; Summen, `sizes` als jsonb nur sichtbarer Größen, `all_retired`); `grant select` an `authenticated`, `revoke` von `public, anon`
- [x] T009 [P] pgTAP-Grundgerüst `supabase/tests/database/910_ma_rights.test.sql`: Strukturtests (Tabellen, RLS an, keine Rechte für `anon`, Views `security_invoker`), Modul MA in `ad_modules`, Startwerte je Vorlage (Geschäftsstelle manage, übrige read, Vorlage „Materialausleihe“ edit); Testdaten im Test selbst anlegen (Kategorie, Material, Stücke) und Lesen je Testzugang prüfen (Admin, Geschäftsstelle, Referent:in, Vorstand lesen; Nutzer ohne MA sieht nichts)
- [x] T010 [P] Fehlertexte `src/features/ma/errors.ts`: Zuordnung aller Codes aus spec.md 2.3 und `MA_SIZE_REQUIRED` („Bitte wähle eine Größe.“) zu deutschen Texten; `MA_NAME_TAKEN` je Funktion (Material, Kategorie, Zusatzfeld)
- [x] T011 [P] Rechte und Datenzugriff `src/features/ma/access.ts` und `src/features/ma/data.ts`: Stufen über `hasLevel`/`requireLevel` aus `src/lib/rights.ts`; Typen der Views; Loader-Grundgerüst; Labels `CONDITION_LABELS` (neu, gut, gebraucht, defekt, ausgesondert), `FIELD_TYPE_LABELS`, `HINT_LABELS` (bald fällig, überfällig, nicht geprüft)

**Checkpoint:** Migrationen laufen in CI durch, `910_ma_rights` grün.

## Phase 3: US-MA-12 Rechte und Startwerte (Must) 🎯 Grundlage

**Ziel:** Modul MA mit Vorlage „Materialausleihe“ und Startwerten. **Unabhängig prüfbar:** Admin sieht die Vorlage; Zugang mit der Vorlage sieht den Menüpunkt.

- [x] T012 [US12] pgTAP in `supabase/tests/database/910_ma_rights.test.sql`: Migration ist idempotent (zweiter Lauf ändert keine vom Admin geänderte Zeile); neue Vorlage startet mit MA „kein Zugriff“
- [x] T013 [US12] Menüpunkt und Route-Rahmen `src/features/ma/MaLayout.tsx`, Routen aus contracts/routes.md in `src/App.tsx` eintragen (`/materialausleihe`, `/neu`, `/:id`, `/:id/bearbeiten`), Mindeststufe je Route

## Phase 4: US-MA-02 Kategorien pflegen (Must)

**Ziel:** Kategorien anlegen, umbenennen, löschen. **Unabhängig prüfbar:** Dialog mit Mia Ausleihe.

- [x] T014 [US2] pgTAP in `supabase/tests/database/920_ma_functions.test.sql`: `ma_save_category` (anlegen, umbenennen, `MA_NAME_TAKEN` ohne Groß-/Kleinschreibung, `MA_FORBIDDEN` mit lesen), `ma_delete_category` (leer ok, mit Material `MA_CATEGORY_IN_USE`)
- [x] T015 [US2] (spec T3) Funktionen `ma_save_category`, `ma_delete_category` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T016 [US2] (spec T9) Dialog `src/features/ma/kategorien/KategorienDialog.tsx`: Liste mit Anzahl Materialien, anlegen, inline umbenennen, löschen mit Bestätigung; nur mit bearbeiten

## Phase 5: US-MA-03 Material anlegen (Must)

**Ziel:** Material mit Größen und Anzahl, Stücke entstehen. **Unabhängig prüfbar:** „Kindergurt“ S 3 / L 5 → 8 Stücke Nr. 1–8.

- [x] T017 [US3] pgTAP in `920_ma_functions.test.sql`: `ma_save_material` anlegen mit und ohne Größen (Stücke, Nummern, Zustand `new`, Verlaufseintrag); Pflichtfelder, negative Beträge, mehr als zwei Nachkommastellen → `MA_VALUE_INVALID`; Anzahl 0 → `MA_COUNT_REQUIRED`; doppelter Name in Kategorie → `MA_NAME_TAKEN`; lesen → `MA_FORBIDDEN`
- [x] T018 [US3] (spec T3) Funktionen `ma_add_pieces` (1–200 Stücke, Zeilensperre auf `next_piece_number`, Verlaufseintrag `new`) und `ma_save_material` (Anlegen inkl. Größen und Stücke) in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T019 [US3] (spec T10) Seite `src/features/ma/bearbeiten/MaterialForm.tsx` (Route `/materialausleihe/neu`): Name, Kategorie (mit „neue Kategorie“), Beschreibung, Gebühr je Tag, je Woche, Kaution (optional), Prüfabstand (optional, Hinweis „leer = keine Prüfung“), Schalter „hat Größen“ mit Liste Größe + Anzahl bzw. eine Anzahl; Beträge mit Komma eingeben (Umwandlung über `src/lib/money.ts`); Fehler am Feld

## Phase 6: US-MA-01 Bestand ansehen und suchen (Must)

**Ziel:** Übersicht mit Suche und Filtern. **Unabhängig prüfbar:** Rita Referentin sieht „verfügbar 7 von 8“ beim Kindergurt.

- [x] T020 [P] [US1] Reine Filterlogik `src/features/ma/filter.ts` (Suche in Name, Kategorie, Beschreibung ohne Groß-/Kleinschreibung; Kategorien; nur verfügbare; ausgesondertes Material) mit Tests `scripts/ma/filter.test.ts` (`node:test`)
- [x] T021 [US1] (spec T8) Übersicht `src/features/ma/liste/UebersichtPage.tsx`: Loader `ma_materials_v` + `ma_categories`; Tabelle (Desktop) bzw. Karten (< 768 px) mit Foto bzw. Platzhalter, Name, Kategorie, „verfügbar x von y“, Größen, Gebühren, Kaution, Badges zur Prüfung (mit Text, nicht nur Farbe); Filter in der URL (`?q=&kategorie=&verfuegbar=1&pruefung=1&ausgesondert=1`); leere Zustände „Es ist noch kein Material angelegt.“ / „Kein Material passt zu deiner Suche.“; Schaltflächen nur mit bearbeiten
- [x] T022 [US1] pgTAP in `910_ma_rights.test.sql`: `ma_materials_v` liefert Zählungen je Material und Größe korrekt (defekt zählt im Bestand, nicht verfügbar; ausgesondert in keinem)

## Phase 7: US-MA-04 Material ändern und Anzahl erhöhen (Must)

**Ziel:** Angaben ändern, Größe ergänzen, Anzahl erhöhen. **Unabhängig prüfbar:** Größe L +2 → Stück Nr. 9 und 10.

- [x] T023 [US4] pgTAP in `920_ma_functions.test.sql`: Bearbeiten mit `add_count`, neue Größe, Größe entfernen mit Stücken → `MA_SIZE_IN_USE`, ohne Stücke im Bestand → ausgeblendet (`sort_order = -1`); Wechsel „ohne“ → „mit Größen“ bei Stücken im Bestand → `MA_SIZES_LOCKED` (A12); Nummern nach Aussondern nicht wiederverwendet
- [x] T024 [US4] (spec T3) Bearbeiten-Zweig von `ma_save_material` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T025 [US4] (spec T10) Bearbeiten-Modus in `src/features/ma/bearbeiten/MaterialForm.tsx` (Route `/:id/bearbeiten`): je Größe „im Bestand x“ und „Anzahl erhöhen um“, Hinweis „Weniger Stücke? Sondere das Stück aus.“, Größe entfernen nur ohne Stücke im Bestand, Reihenfolge per Pfeilen

## Phase 8: US-MA-07 Stücke ansehen und Zustand erfassen (Must)

**Ziel:** Detail mit Stücken, Zustand ändern, Verlauf. **Unabhängig prüfbar:** Helm Stück 3 defekt → verfügbar 4 von 5.

- [x] T026 [US7] pgTAP in `920_ma_functions.test.sql`: `ma_set_condition` für mehrere Stücke; Bemerkung Pflicht bei `defective`/`retired` → `MA_NOTE_REQUIRED`; Stücke anderer Materialien in einem Aufruf abgelehnt; `ma_piece_history` liefert Verlauf mit Anzeigename (neueste zuerst), „unbekannt“ ohne Person
- [x] T027 [US7] (spec T3) Funktionen `ma_set_condition` (ohne Zurückholen) und `ma_piece_history` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T028 [US7] (spec T12) Detailseite `src/features/ma/detail/DetailPage.tsx`: Kopf (Foto, Angaben, Kennzahlen); Tabelle der Stücke mit Auswahlkästchen (nur bearbeiten), Nummer, Größe, Zustand, Anschaffung, letzte und nächste Prüfung; Filter Größe, „ausgesonderte Stücke anzeigen“; mobil aufklappbare Liste und feste Aktionsleiste unten
- [x] T029 [US7] Dialog „Zustand ändern“ `src/features/ma/detail/ZustandDialog.tsx` und Seitenleiste Verlauf `src/features/ma/detail/VerlaufSheet.tsx`

## Phase 9: US-MA-08 Anschaffung und Prüfung erfassen (Must)

**Ziel:** Daten für mehrere Stücke, nächste Prüfung berechnet. **Unabhängig prüfbar:** letzte Prüfung 01.05.2026, 12 Monate → 01.05.2027.

- [x] T030 [US8] pgTAP in `920_ma_functions.test.sql`: `ma_set_dates` für mehrere Stücke (ausgesonderte übersprungen); Zukunft → `MA_DATE_FUTURE`; nächste Prüfung in `ma_pieces_v` inkl. Monatsende (31.01. + 1 Monat); Prüfabstand geändert → neu berechnet; Prüfabstand 0 oder 121 → `MA_VALUE_INVALID`
- [x] T031 [US8] (spec T3) Funktion `ma_set_dates` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T032 [US8] (spec T12) Dialoge „Prüfung eintragen“ (Standard heute) und „Anschaffung eintragen“ `src/features/ma/detail/DatumDialog.tsx`

## Phase 10: US-MA-09 Fällige Prüfungen finden (Must)

**Ziel:** Hinweise und Filter. **Unabhängig prüfbar:** Filter „Prüfung fällig“ zeigt Kinder- und Erwachsenengurt.

- [x] T033 [US9] pgTAP in `910_ma_rights.test.sql`: `inspection_hint` mit festem Datum (`ma_today` im Test überschrieben bzw. Daten relativ zu `ma_today()`): `due_soon` bis 30 Tage, `overdue`, `not_inspected`, kein Hinweis bei `retired` oder ohne Prüfabstand
- [x] T034 [US9] Filter „Prüfung fällig“ in `src/features/ma/filter.ts` (+ Test in `scripts/ma/filter.test.ts`) und Badges je Hinweis in `src/features/ma/liste/UebersichtPage.tsx` mit Anzahl der Stücke

## Phase 11: US-MA-10 Stück aussondern (Must)

**Ziel:** Aussondern mit Grund, Zurückholen nur Geschäftsstelle. **Unabhängig prüfbar:** ausgesondertes Stück zählt nicht mehr.

- [x] T035 [US10] pgTAP in `920_ma_functions.test.sql`: `retired` setzt `retired_at`; Zurückholen mit bearbeiten → `MA_RETIRED_LOCKED`, mit verwalten ok (Bemerkung Pflicht, `retired_at` leer); alle Stücke ausgesondert → `all_retired`
- [x] T036 [US10] (spec T3) Zurückholen-Zweig in `ma_set_condition` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T037 [US10] (spec T12) Aktion „aussondern“ (Dialog mit Grund) und „zurückholen“ (nur verwalten) in `src/features/ma/detail/ZustandDialog.tsx`; Filter „ausgesondertes Material anzeigen“ in der Übersicht

## Phase 12: US-MA-06 Zusatzfelder (Must)

**Ziel:** Felder am Material, Werte je Stück. **Unabhängig prüfbar:** „Seriennummer“ bei LVS-Gerät Stück 2.

- [x] T038 [US6] pgTAP in `920_ma_functions.test.sql`: `ma_save_field` (anlegen, umbenennen, `MA_NAME_TAKEN`, Art ändern mit Werten → `MA_FIELD_TYPE_LOCKED`), `ma_delete_field` (Werte weg), `ma_set_field_value` (Text bis 200 Zeichen, Datum `YYYY-MM-DD`, Zahl; falsch → `MA_VALUE_INVALID`; leer löscht; Feld eines anderen Materials abgelehnt)
- [x] T039 [US6] (spec T3) Funktionen `ma_save_field`, `ma_delete_field`, `ma_set_field_value` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T040 [US6] (spec T10) Abschnitt Zusatzfelder in `src/features/ma/bearbeiten/ZusatzfelderEditor.tsx` (Name + Art, sortieren, löschen mit Bestätigung „Feld und alle Werte löschen?“)
- [x] T041 [US6] (spec T12) Spalten der Zusatzfelder in der Stücktabelle mit Eingabe nach Art (Text, Datumsauswahl, Zahl mit Komma) in `src/features/ma/detail/ZusatzfeldZelle.tsx`

## Phase 13: US-MA-05 Foto hinterlegen (Must)

**Ziel:** Foto hochladen, ersetzen, entfernen. **Unabhängig prüfbar:** Handyfoto 6 MB erscheint verkleinert.

- [x] T042 [US5] (spec T4) Migration `supabase/migrations/20261223000400_ma_storage.sql`: Bucket `ma-photos` (`public = false`, `file_size_limit = 2097152`, Typen JPG/PNG/WebP, `on conflict (id) do nothing`); Policies auf `storage.objects` für `authenticated`: select mit `bucket_id = 'ma-photos' and public.ad_has_level('MA','read')`, insert/update/delete mit `… 'edit'`
- [x] T043 [US5] pgTAP in `910_ma_rights.test.sql`: Storage-Policies (lesen mit read, schreiben nur mit edit, `anon` nichts); `ma_set_photo` (Pfad muss mit `<material_id>/` beginnen, gibt alten Pfad zurück)
- [x] T044 [US5] (spec T3) Funktion `ma_set_photo` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T045 [P] [US5] (spec T11) `src/features/ma/photo.ts`: Prüfung Typ und ≤ 10 MB („Bitte lade ein Foto (JPG, PNG oder WebP) bis 10 MB hoch.“), Verkleinern auf ≤ 1600 px WebP 0,8 (bei > 1 MB 0,6), Upload `<material_id>/<uuid>.webp`, `ma_set_photo`, alte Datei entfernen, `createSignedUrls` (1 h); Test der Zielgröße in `scripts/ma/photo.test.ts`
- [x] T046 [US5] Foto-Abschnitt in `src/features/ma/bearbeiten/FotoUpload.tsx` (Datei oder Kamera `accept="image/*" capture="environment"`, ersetzen, entfernen) und Anzeige mit Alternativtext = Name in Übersicht und Detail

## Phase 14: US-MA-11 Material löschen (Should)

**Ziel:** Falsch angelegtes Material löschen. **Unabhängig prüfbar:** Geschäftsstelle löscht „Kindergurt 2“ mit Foto.

- [x] T047 [US11] pgTAP in `920_ma_functions.test.sql`: `ma_delete_material` nur mit verwalten (`MA_FORBIDDEN` mit bearbeiten), löscht Größen, Stücke, Verlauf, Felder, Werte; gibt Foto-Pfad zurück
- [x] T048 [US11] (spec T3) Funktion `ma_delete_material` in `supabase/migrations/20261223000300_ma_functions.sql`
- [x] T049 [US11] (spec T13) Aktion „löschen“ im Detail (nur verwalten, Bestätigung „Material und alle Stücke endgültig löschen?“, danach Foto entfernen) in `src/features/ma/detail/DetailPage.tsx`

## Phase 15: US-MA-13 Testdaten (Must)

**Ziel:** fiktive Daten in TEST. **Unabhängig prüfbar:** `SEED_WITH_MA=1 supabase/seed.sh` liefert 8 Materialien.

- [x] T050 [US13] (spec T7) `supabase/seed-ma.sql` nach spec.md Abschnitt 9 (Kategorien inkl. „Bibliothek (Test)“, Materialien 1–8 mit Stücken, Zuständen, Prüfdaten relativ zu `ma_today()`, Zusatzfeldern); Testzugang Mia Ausleihe (Person `a0000000-0000-4000-8000-000000000801`, Auth `b0000000-0000-4000-8000-000000000801`, `test.ausleihe@dav-leipzig.de`, Passwort aus `test_password`, Vorlage „Materialausleihe“); idempotent
- [x] T051 [US13] `supabase/seed.sh`: Abschnitt `SEED_WITH_MA=1` (mit `-v test_password`), Kopfkommentar ergänzen

## Phase 16: Polish & Querschnitt

- [x] T052 *(Teil 1 in Pull Request 1; Teil 2 `is_available = true` in Pull Request 2 als Migration `20261223000600_ma_available.sql`)* (spec T5) Migration `supabase/migrations/20261223000500_ma_daily.sql`: `ma_daily()` (löscht Stücke mit `retired_at < now() - interval '5 years'`, A9), `cron.schedule('ma_daily', '10 3 * * *', …)` idempotent; `update ad_modules set is_available = true where code = 'MA'`; pgTAP für `ma_daily` in `920_ma_functions.test.sql`
- [x] T053 [P] Startseiten-Kachel mit „x Stücke überfällig zur Prüfung“ für bearbeiten (A13, plan.md P13) in `src/features/start/` (Muster `src/features/sc/StartHinweise.tsx`)
- [x] T054 [P] Fehlercodes `MA_*` in `docs/specs/ad-administration/contracts/error-codes.md` ergänzen (Muster SC)
- [x] T055 (spec T14) Anleitung: neuer Teil „Materialausleihe“ in `docs/anleitung/` (einfache Sprache), Bilder in `scripts/anleitung/screenshots.ts` (gegen den lokalen Stack), Ablaufbild `docs/anleitung/diagramme/materialausleihe.mmd`, Tabelle „Welche Module gibt es?“ und neue Hauptversion in `docs/anleitung/README.md`
- [x] T056 (spec T15) `docs/specs/ma-materialausleihe/abnahme-test.md` mit den Schritten aus quickstart.md Abschnitt 4 und Spalte „Ergebnis“
- [x] T057 Gesamtprüfung: `npm run build`, `npm run lint`, `npm run ma:test`, pgTAP in CI grün; Ansicht bei 375 px prüfen

## Dependencies & Execution Order

- Phase 1 → Phase 2 (T004 vor T005; T005 vor T006–T008) → Stories.
- US12 (Rahmen, Routen) zuerst; dann US2 (Kategorien) → US3 (Anlegen) → US1 (Übersicht braucht Daten) → US4 → US7 → US8 → US9 → US10 → US6 → US5 → US11; US13 (Seed) nach US6, damit Zusatzfelder im Seed verfügbar sind.
- Alle Funktionen liegen in einer Migration `…0300`: Tasks T015, T018, T024, T027, T031, T036, T039, T044, T048 nacheinander in derselben Datei (nicht parallel).
- pgTAP-Tasks je Story vor der Funktion (rot → grün).
- T052 (`is_available`) erst, wenn die Oberfläche bereit ist (plan.md P14).

## Parallel Opportunities

- Phase 1: T002, T003 parallel.
- Phase 2: T009, T010, T011 parallel nach T008.
- Frontend und Datenbank je Story parallel, sobald der Contract steht (z. B. T019 parallel zu T017/T018 gegen contracts/database-api.md).
- T020, T045 (reine Logik mit Tests) parallel zu allem.
- Polish: T053, T054 parallel.

Beispiel US7: `T026` (pgTAP) und `T028` (Detailseite) gleichzeitig beginnen; `T027` nach `T026`; `T029` nach `T027`.

## Implementation Strategy

1. **Pull Request 1 – Datenbank (ohne Auto-Merge, Freigabe durch den Product Owner nach der Einrichtung von PROD; Entscheidung 22.12.2026):** Phase 1–2 und alle Datenbank-Tasks der Stories (T001–T009, T012, T014, T015, T017, T018, T022–T024, T026, T027, T030, T031, T033, T035, T036, T038, T039, T042–T044, T047, T048, T050–T052 ohne `is_available`), Umsetzungsdateien. T001 wandert in Pull Request 2.
2. **Pull Request 2 – Oberfläche (Product Owner):** T010, T011, T013, T016, T019–T021, T025, T028, T029, T032, T034, T037, T040, T041, T045, T046, T049, T053, `is_available` (Teil von T052), T055–T057; Abnahme in der Cloudflare-Vorschau gegen TEST.
3. MVP-Kern zum frühen Zeigen: US12 + US2 + US3 + US1 (Bestand anlegen und ansehen) – damit kann die Erfassung aus der Excel-Liste beginnen; danach Zustand, Prüfung, Zusatzfelder, Foto.

## Abweichungen bei der Umsetzung (Pull Request 1)

- `ma_piece_conditions.recorded_at` hat den Standardwert `clock_timestamp()` statt `now()`, damit die Reihenfolge im Verlauf auch bei mehreren Änderungen in einer Transaktion eindeutig ist.
- Zusätzlicher Fehlercode `MA_NOT_FOUND` (unbekannte ID; die Oberfläche bietet den Fall nicht an) und `MA_SIZE_REQUIRED` auch in `ma_add_pieces`.
- `ma_save_material` erkennt Größen ohne `id` über den Namen (auch ausgeblendete, die so wieder sichtbar werden).
- Startwerte MA lesen gelten auch für die Vorlagen „Budgetpflege“ und „Freigabe Touren und Kurse“ (spec.md 3: „alle übrigen Vorlagen“); bestehende pgTAP-Tests mit festen Modul- und Vorlagenlisten sind angepasst.
- Der Job `ma_daily` läuft täglich um 03:10 Uhr Serverzeit (UTC), wie die übrigen Jobs.

## Abweichungen bei der Umsetzung (Pull Request 2)

- Dateien liegen flach unter `src/features/ma/` statt in Unterordnern (`liste/`, `bearbeiten/`, `detail/`, `kategorien/`); das Modul ist klein genug.
  Nachtrag 24.12.2026: Mit Ausleihe und Belegungsplan ist das Modul gewachsen, die Seiten liegen jetzt in `liste/`, `bearbeiten/`,
  `detail/` und `ausleihe/`, gemeinsame Bausteine in `shared/`. Die Pfade in den erledigten Aufgaben sind nicht nachgezogen.
- Der Verlauf ist ein Dialog (`VerlaufDialog.tsx`) statt einer Seitenleiste; im Projekt gibt es keine Sheet-Komponente.
- `is_available = true` steht in einer eigenen Migration `20261223000600_ma_available.sql` (die Migration `…0500` ist schon auf `main`); pgTAP `910_ma_rights` und `010_foundation` erwarten MA verfügbar.
- Die Tests der Foto-Zielgröße und der Zahlen der Zusatzfelder stehen mit der Filterlogik in `scripts/ma/filter.test.ts` (reine Funktionen in `filter.ts`), nicht in `scripts/ma/photo.test.ts`.
- Neue Kategorien beim Anlegen eines Materials werden beim Speichern über `ma_save_category` angelegt; Foto und Zusatzfelder eines neuen Materials werden nach dem Speichern hochgeladen bzw. angelegt.
- Mobil (< 640 px) zeigt die Übersicht Karten (Umschaltpunkt von `ResponsiveTable`), die Detailseite die aufklappbare Liste unter 768 px.
- Bilder der Anleitung (`ma-*` in `scripts/anleitung/screenshots.ts`) konnten in dieser Umgebung nicht erzeugt werden (kein lokaler Stack); sie folgen über den Workflow „Anleitung: Bilder erzeugen“, sobald TEST Migrationen und `SEED_WITH_MA=1` hat.

---

# Teil B: Tasks Iteration 1a – Belegungsplan und Ausleihen

Stand: 23.12.2026 (Datenbank umgesetzt) · Grundlage: spec.md v0.5 Teil B (Ready), 02-stories.md v0.5, [plan.md](plan.md) Teil B (P15–P27), [data-model.md](data-model.md) Teil B, [contracts/](contracts/)

Story-Kürzel: [US14] = US-MA-14 … [US23] = US-MA-23. In Klammern der Spec-Task (B-T1 bis B-T13). Die Regeln für alle Tasks aus Teil A gelten weiter; Begriffe nach glossar.md v1.17.

## Pull Request 1: Datenbank

**Voraussetzung:** #120 ist gemergt (plan.md P27).

### Grundlage

- [x] T101 [US23] pgTAP `supabase/tests/database/940_ma_loans.test.sql` anlegen (930 belegt #120): Struktur, RLS an, nichts für `anon`; `ma_loans` mit lesen leer, mit bearbeiten lesbar; `ma_loan_pieces` mit lesen lesbar
- [x] T102 (B-T1) [US16] [US20] Migration `supabase/migrations/20261225000100_ma_loans.sql`: Typen `ma_loan_status`, `ma_borrower_kind`; `ma_pieces.purchase_price` mit Check; `ma_pieces_v` um `purchase_price` ergänzt (P21); Tabellen `ma_loans`, `ma_loan_pieces` mit Checks, Ausschlussbedingung (P16), Indizes, RLS, Grants
- [x] T103 Trigger in derselben Migration: Stempel; Unkenntlich beim Löschen der Person (P18), mit pgTAP

### Funktionen (Migration `20261225000200_ma_loan_functions.sql`, B-T2; pgTAP jeweils vor der Funktion)

- [x] T104 [US16] `ma_active_persons`: nur Ehrenamtsstatus aktiv und Menschen, ab 2 Zeichen, höchstens 20 Treffer, nur Name und Funktion; mit lesen `MA_FORBIDDEN`
- [x] T105 [US16] [US17] `ma_save_loan`: anlegen und ändern; alle Fehlercodes aus Spec B2.3; Rückgabetag = Ausgabetag erlaubt; eintägige Ausleihe; defektes Stück nur bei neuen Stücken abgelehnt; `MA_PIECE_TAKEN` mit `detail` (P17); vergangene und abgesagte Ausleihe `MA_LOAN_LOCKED`
- [x] T106 [US18] `ma_cancel_loan`: Stücke wieder frei; zweite Absage und vergangene Ausleihe `MA_LOAN_LOCKED`
- [x] T107 [US14] [US19] `ma_occupancy` (ohne bearbeiten `borrower_label` null, „unkenntlich“, über 93 Tage `MA_RANGE_TOO_LONG`), `ma_failed_loans`, `ma_loan_labels` (P19)
- [x] T108 [US11] [US20] `ma_set_purchase_price`, `ma_add_pieces` mit Preis, `ma_save_material` liest `purchase_price` (P20); `ma_delete_material` lehnt Material mit Ausleihen ab (`MA_HAS_LOANS`, R32), ohne Ausleihen wie bisher
- [x] T109 [US21] `ma_piece_stats`: abgesagte und künftige zählen nicht, unkenntliche zählen, Tage = Rückgabe − Ausgabe + 1

### Job, Seed, Abschluss

- [x] T110 (B-T3) [US22] Migration `20261225000300_ma_daily_loans.sql`: `ma_daily()` erweitert (P22); pgTAP mit festem Datum: genau 6 Monate bleibt, ein Tag mehr wird unkenntlich, auch abgesagte
- [x] T111 (B-T5) [US23] `supabase/seed-ma.sql`: Ausleihen L1–L8 nach Spec B9, Erik Ehrenamt, Anschaffungspreise; wiederholbar, unabhängig vom Wochentag
- [x] T112 [P] Fehlercodes in `docs/specs/ad-administration/contracts/error-codes.md` ergänzen
- [x] T113 `versionen.json`: MA 1.1.0 mit Zeile in „aenderungen“; gesamte pgTAP-Suite und `versionen-pruefen` grün

**Checkpoint:** Product Owner spielt die Migrationen in TEST ein und lädt den Seed neu.

## Pull Request 2: Oberfläche

- [x] T114 [P] Reine Logik `src/features/ma/zeitraum.ts` mit `scripts/ma/zeitraum.test.ts`: Woche ab Montag, Monat, vor und zurück, nächster Mittwoch, Überschneidung wie in der Datenbank, freie Stücke je Material und Größe, Lage der Balken
- [x] T115 Daten und Texte: `ausleihen.ts` (Loader, Aufrufe), `errors.ts` (neue Codes, `MA_PIECE_TAKEN` mit Stück und Zeitraum), `labels.ts`
- [x] T116 (B-T6) Reiter in `MaLayout.tsx` und Routen aus contracts/routes.md in `src/App.tsx`; „Ausleihen“ nur mit bearbeiten
- [x] T117 (B-T6) [US14] `BelegungsplanPage.tsx`: Woche und Monat, „‹“, „Heute“, „›“, Datum, Filter, Balken, defekte und ausgesonderte Stücke, Tastatur, 375 px
- [x] T118 (B-T7) [US15] „Zeitraum prüfen“ mit „frei x von y“, Auswahl freier Stücke, weiter zu „Ausleihe anlegen“
- [x] T119 (B-T8) [US16] `AusleiheForm.tsx`: Für wen, Wann (Vorschlag nächster Mittwoch, frei änderbar), Was, Bemerkung; Fehler am Feld bzw. Stück
- [x] T120 (B-T8) [US17] [US18] Ausleihe ansehen, ändern, Stück tauschen, absagen; abgesagte und vergangene nur lesend
- [x] T121 (B-T8) Liste `AusleihenPage.tsx` mit Filtern und Suche
- [x] T122 (B-T9) [US19] „Stück fällt aus“ in Plan, Liste und Ausleihe; Hinweis im Zustand-Dialog; Hinweis auf der Startseite
- [x] T123 (B-T10) [US20] Anschaffungspreis in Detail und Materialformular
- [x] T123a [US11] Meldung `MA_HAS_LOANS` beim Löschen im Detail (`DetailPage.tsx`, `errors.ts`)
- [x] T124 (B-T11) [US21] `AuswertungPage.tsx` und Zählung je Stück im Detail
- [x] T125 (B-T12) Anleitung Teil Materialausleihe, Bilder, Ablaufbild, neue Unterversion
- [x] T126 (B-T13) `abnahme-test.md` Teil Iteration 1a
- [x] T127 `versionen.json`: MA 2.0.0, AD-Korrektur für den Hinweis auf der Startseite, falls `src/features/start/` geändert wird; `npm run build`, `npm run lint`, `npm test`, Ansicht bei 375 px

## Reihenfolge (Teil B)

- T101 → T102, T103 → T104 bis T109 nacheinander (eine Migration) → T110 → T111 → T113; T112 parallel.
- T114 kann parallel zu Pull Request 1 beginnen. T115 → T116 → T117 → T118 → T119 → T120 → T121; danach T122, T123, T124 parallel; zuletzt T125 bis T127.
- Früh vorzeigbar: nach T121 lassen sich Ausleihen anlegen, ändern, absagen und im Plan sehen.

## Abweichungen bei der Umsetzung (Teil B, Pull Request 1)

- `ma_save_loan` und `ma_delete_material` sperren die Stücke in fester Reihenfolge, damit gleichzeitiges Speichern nacheinander geprüft wird. Die Ausschlussbedingung bleibt als zweite Sicherung.
- Funktionen zum Lesen (`ma_occupancy`, `ma_piece_stats`) melden ohne Recht `MA_FORBIDDEN`; `ma_piece_stats` liefert jedes Stück, auch mit 0 Ausleihen.
- Wird eine wegen gelöschter Person unkenntliche, noch laufende Ausleihe geändert, bekommt sie wieder eine:n Ausleihende:n und zählt nicht mehr als unkenntlich.
- Seed: Ausleihen stehen direkt in den Tabellen, weil die Funktionen Ausgaben in der Vergangenheit ablehnen. „Nächster Mittwoch“ ist immer ein Tag nach heute.

## Abweichungen bei der Umsetzung (Teil B, Pull Request 2)

- Belegungsplan (P23): Balken liegen in Prozent der sichtbaren Tage statt in CSS-Rasterspalten; Wochenenden, Mittwoch und heute sind ein gemeinsamer Hintergrund. So bleibt der Plan auch mit 300 Stücken schnell (gemessen 0,4 Sekunden).
- Freie Tage im Plan lassen sich nur mit Maus oder Finger anklicken. Mit der Tastatur führt „Zeitraum prüfen“ mit Auswahlkästchen zum selben Ergebnis; Balken sind Links und mit der Tastatur erreichbar.
- Adresse des Plans zusätzlich mit `von`, `bis` (geprüfter Zeitraum) und `ausgesondert`; Liste zusätzlich mit `ausfall=1` (Link von der Startseite).
- Im Formular wird die Belegung für Zeiträume über 93 Tage in Abschnitten geladen; „Bitte wähle höchstens drei Monate.“ gilt nur für „Zeitraum prüfen“.
- Auswertung: Bestand, Preise und „Preis fehlt“ ohne ausgesonderte Stücke; Ausleihen zählen auch für inzwischen ausgesonderte Stücke (R25). Gezählt wird je Stück.
- Liste „vergangen“ zeigt die letzten 500 Ausleihen.
- Anschaffungspreis im Formular: ein Feld für alle neuen Stücke, auch bei mehreren Größen.

## Nachtrag: Nummern frei wählbar (Product Owner 23.12.2026, plan.md P28–P32)

- [x] T130 Migration `20261229000100_ma_piece_numbers.sql`: `number` als Text, `next_piece_number` entfernt, Views neu, `ma_check_numbers`, `ma_add_pieces` mit Nummern, `ma_set_piece_number`, `ma_save_material` mit `numbers`
- [x] T131 pgTAP `910`, `920`, `940` auf Nummern umgestellt; neue Fälle: doppelt in der Eingabe, bei anderem Material, ausgesondertes Stück, Länge, leer, alte Form `add_count`, Nummer ändern mit Rechten
- [x] T132 Seed `seed-ma.sql` mit Kürzeln (KIG-01, EG-01, HE-01, LVS-01 …)
- [x] T133 Oberfläche: `NummernEingabe` im Formular, `NummerDialog` auf der Detailseite, Meldung `MA_NUMBER_TAKEN`, natürliche Sortierung; Unit-Tests `scripts/ma/nummern.test.ts`
- [x] T134 Anleitung Materialausleihe (v5.8) mit neuen Bildern
- Außerdem: Content-Security-Policy erlaubt Bilder der eigenen Supabase-Instanz (`img-src`), sonst lädt der Browser die Fotos der Materialien über signierte URLs nicht.

## Nachtrag: Ausleihgebühr für 3 Wochen (Product Owner 25.12.2026, 01-erhebung.md R5, R34)

- [x] T140 Migration `20270103000800_ma_loan_fee.sql`: `loan_fee`, View `ma_materials_v` und `ma_save_material` mit einer Gebühr; vorhandenes Material bleibt ohne Betrag, nichts wird umgerechnet
- [x] T141 pgTAP `910`, `920`, `940` und Seed `seed-ma.sql` umgestellt; neue Fälle: Material ohne Ausleihgebühr lesen, Speichern ohne Betrag abgelehnt, Betrag nachtragen
- [x] T142 Oberfläche: Formular, Übersicht und Detailseite mit einer Ausleihgebühr, „noch nicht eingetragen“ bei fehlendem Betrag
- [x] T143 Anleitung Materialausleihe (v6.3) mit neuen Bildern
- [ ] T144 `fee_day` und `fee_week` entfernen, wenn alle Beträge in PROD eingetragen sind (eigene Migration, frühestens mit Iteration 1b)

# Teil C: Iteration 1b – Ausgabe, Rücknahme und Bezahlung

Quelle: spec.md MA Teil C (C-T1 bis C-T12). Drei Pull Requests in dieser Reihenfolge, jeder baut auf dem vorigen auf.

## Pull Request 1: Datenbank

- [x] T150 Migration `20270104000400_ma_issue_types.sql`: Zustände „ausgegeben“ und „zurückgegeben“, Art „Familie“ (C-T1)
- [x] T151 Migration `20270104000500_ma_issue_tables.sql`: Beträge und Zeitpunkte, `ma_loan_charges`, `ma_loan_mails`, `ma_settings`, Umstellung der Ausleihen aus 1a (C-T2)
- [x] T152 Migration `20270104000600_ma_loan_money.sql`: Beträge berechnen und ändern, Eingänge, Einstellungen (C-T3)
- [x] T153 Migration `20270104000700_ma_issue_functions.sql`: Ausgeben, Verlängern, Verschieben, Zurücknehmen, Kaution, Rückzahlung, Zurücksetzen (C-T4)
- [x] T154 Migration `20270104000800_ma_issue_views.sql`: Belegung, Hinweise, Aufgaben, Auswertung, Löschung (C-T5)
- [x] T155 pgTAP `950` ff. aus spec.md C9, `940` angepasst, Seed L9 bis L14 (C-T6)

## Pull Request 2: Oberfläche

- [x] T160 Formular mit Kosten, Abschnitt „Kosten“, Eingänge (C-T7)
- [x] T161 Ausgeben, Zurücknehmen, Verlängern, Verschieben, Zurücksetzen (C-T8)
- [x] T162 Liste, Rückzahlungen, Belegungsplan, Startseite, Einstellungen, Auswertung (C-T9)
- [x] T163 Anleitung mit Bildern und Ablaufbild, `abnahme-test.md` (C-T10)

## Pull Request 3: E-Mails

- [x] T170 Schnittstellen-Connector: E-Mail an eine Adresse ohne Person (C-T11)
- [x] T171 Nachfrage und Erinnerungen, Hinweise an der Ausleihe, Anleitung (C-T12)

## Abweichungen bei der Umsetzung (Teil C, Pull Request 2)

- Belegungsplan: Reservierte Balken waren schon ausgefüllt (grün). Ausgegebene sind dunkel mit Zeichen, überfällige rot mit „überfällig“, dazu eine Legende (C6.8).
- Verlängern bei belegtem Stück: nur die Meldung, kein Link zum Tauschen, weil Stücke nach der Ausgabe nicht mehr änderbar sind (C6.6).
- Rücknahme: „unverändert“ steht zuerst, ist aber nicht vorgewählt; sonst könnte „Bitte prüfe alle Stücke.“ nie erscheinen (US-MA-28 AK6).
- Auswertung: Material lässt sich bis zum einzelnen Stück aufklappen (US-MA-32 AK1, AK5).
- `FormDialog` hat die Option `touch` für größere Schaltflächen am Handy.

## Abweichungen bei der Umsetzung (Teil C, Pull Request 3)

- Der Link einer E-Mail darf Platzhalter enthalten (`/materialausleihe/ausleihen/{ausleihe}`), nur im Pfad.
- Lehnt der Schnittstellen-Connector eine E-Mail ab (z. B. Modul nicht freigegeben), versucht es der nächste Lauf erneut, solange der Schritt noch der letzte fällige ist.
- Eine ungültige Adresse zählt wie keine Adresse.
- Neue Leseabfrage `ma_loan_mail_state` für die Hinweise an der Ausleihe.

## Fehlerbehebung nach Iteration 1b

- [x] T172 [US-MA-26] Ausgabe vor dem geplanten Beginn nachtragen, wenn dadurch die Gebühr steigt: `ma_set_issue_day` setzt den Beginn schon vor der Ausgabe (R47), danach lässt sich der offene Betrag bestätigen. Migration `20270104001900_ma_issue_day.sql`, `AusgebenPage`.

# Tasks: Teil D – Iteration 2 (Homepage)

Grundlage: spec.md v0.9 Teil D (Ready). Drei Pull Requests (A74).

## Pull Request 1: Datenbank und Schnittstelle

- [x] T180 Zustand `requested`, Migration `20270106000100` (D-T1)
- [x] T181 Tabellen, Spalten, Einstellungen, RLS, Migration `20270106000200` (D-T2)
- [x] T182 Öffentliche Funktionen, Migration `20270106000400` (D-T3)
- [x] T183 Bearbeitung im Vereins OS, Ablauf, Löschung, Migration `20270106000500` (D-T4)
- [x] T184 SC: `sc_mail_forget`, `sc_mail_ready`, Beispielwerte, Migration `20270106000300`; drei Anlässe (D-T5)
- [x] T185 Edge Function `ma-public` mit Tests (D-T6)
- [x] T186 pgTAP `970_ma_public`, Testdaten L15 bis L17 (D-T7)

## Pull Request 2: Vereins OS

- [x] T190 Material, Ausleihen, Belegungsplan, Absagen, Einstellungen (D-T8)
- [x] T191 Anleitung, Modulversion (D-T9)

## Pull Request 3: Öffentliche Seite

- [x] T195 Zweiter Einstieg, Security-Header, Auslieferung in der Vorschau prüfen (D-T10)
- [x] T196 Seite nach D7.1 mit Browser-Tests (D-T11)
- [x] T197 Anleitung, Modulversion 3.0.0, `abnahme-test.md` (D-T12)

## Abweichungen und Ergänzungen bei der Umsetzung (Teil D, Pull Request 1)

- Reservieren geht nur, wenn die E-Mail-Anbindung aktiv und für die Materialausleihe freigegeben ist (`sc_mail_ready`). Sonst zeigt die Seite von Anfang an die Adresse der Geschäftsstelle, statt erst nach dem Absenden abzulehnen.
- Zwei zusätzliche Fehlercodes für die Einstellungen: `MA_IBAN_INVALID`, `MA_URL_INVALID`.
- Der nächste freie Mittwoch liegt möglichst nach dem gewählten Tag; gibt es danach keinen, wird ein früherer genannt.
- Das unsichtbare Feld führt zu `MA_PUBLIC_BUSY` statt zu einer vorgetäuschten Bestätigung, falls es ein Browser doch einmal ausfüllt.
- Der Platzhalter für das Material ohne Nummern heißt `{material}` (`{stuecke}` enthält Nummern).

## Abweichungen und Ergänzungen bei der Umsetzung (Teil D, Pull Request 2)

- Der Code zum Einbetten nennt die Adresse, unter der das Vereins OS gerade läuft; in Produktiv ist das `https://vereins-os-leipzig.de`. So lässt er sich auch im Testsystem ausprobieren.
- In den Einstellungen steht, dass die Seite für Mitglieder noch folgt. Der Hinweis entfällt mit Pull Request 3.

## Abweichungen und Ergänzungen bei der Umsetzung (Teil D, Pull Request 3)

- Die Seite ruft `ma-public` mit `fetch` auf statt mit `callFunction`, wie in spec.md D2 vorgesehen. `npm test` prüft, dass sie weder Anmelde-Client noch Router lädt (Regel „oeffentlich“).
- `FormError` und die Umgebung (`src/lib/umgebung.ts`) haben eigene Dateien, damit die Seite den Router und die Liste der Änderungen nicht mitlädt.
- Der Code zum Einbetten enthält zusätzlich `style="border:0"`, sonst zeichnet der Browser einen grauen Rand (Probe in Pimcore 31.12.2026).
- Das Logo erscheint nur im eigenen Fenster (Link aus der E-Mail), nicht eingebettet.
- „Zurück“ im Browser geht einen Schritt zurück, statt die Homepage zu verlassen; Auswahl und Angaben bleiben erhalten.
- Die Kategorie steht auf der Karte statt als Zwischenüberschrift; geordnet ist weiter nach Kategorie.
- Der Aufruf `/ausleihe.html` wird von Cloudflare auf `/ausleihe` umgeleitet.
