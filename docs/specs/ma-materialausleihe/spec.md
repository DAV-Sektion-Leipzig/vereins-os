# Spec: Materialausleihe (MA)

Teil A: MVP Bestand (umgesetzt) · Teil B: Iteration 1a – Belegungsplan und Ausleihen

Version: 0.7 · Status: Teil A Ready (freigegeben 22.12.2026), Teil B Ready (freigegeben 22.12.2026) · Stand: 23.12.2026 · Product Owner: Toni Werner
Hinweis 25.12.2026: `fee_day` und `fee_week` beschreiben den umgesetzten Stand; vor Iteration 1b ersetzt sie eine Ausleihgebühr für 3 Wochen, als eigene Umstellung vorgezogen (Product Owner 25.12.2026; 01-erhebung.md R5, R34).
Stories: docs/specs/ma-materialausleihe/02-stories.md (US-MA-01 bis US-MA-13, v0.2)
Grundlage: 00-steckbrief.md v1.0, 01-erhebung.md v0.5 (Regeln R1–R7), 02-stories.md v0.2 (R8–R18, Annahmen A1–A7 bestätigt am 22.12.2026), rollen.md v1.5, glossar.md v1.13 (Abschnitt „Materialausleihe“), tech-stack.md, spec.md AD (Module, Rechtevorlagen, `ad_has_level`, Muster der Modul-Migrationen wie `ad_tk_module`), spec.md SC (Muster „Schreiben nur über Funktionen“).
Änderungen v0.7: Belegungsplan (B6, B6.1, US-MA-14 AK2/AK8): fortlaufender Zeitraum „1 Woche“, „4 Wochen“ (Standard) oder „8 Wochen“, Beginn 3 Tage vor heute bzw. dem gewählten Tag, „‹“/„›“ je eine Woche; Monatsband über den Tagen, Strich am Monatswechsel, vergangene Tage schraffiert; angeschnittene Balken mit Pfeil und „seit …“/„bis …“; breite Ansicht mit „Breiter anzeigen“ und Zeilen im Wechsel wie die Tabellen. Ersetzt Woche ab Montag und Kalendermonat (Product Owner 23.12.2026). Nur Oberfläche, `ma_occupancy` (höchstens 93 Tage) bleibt.
Änderungen v0.6: Nummer eines Stücks frei wählbar statt fortlaufend (R10 neu gefasst): Text mit 1–20 Zeichen, z. B. „KG-01“, beim Anlegen und Ergänzen je Stück eingegeben, im ganzen Bestand eindeutig ohne Groß-/Kleinschreibung, nachträglich änderbar (`ma_set_piece_number`, `MA_NUMBER_TAKEN`); `next_piece_number` entfällt; Testdaten mit Kürzeln (Product Owner 23.12.2026, umgesetzt mit Migration `20261229000100`).
Änderungen v0.5: Material mit Ausleihen lässt sich nicht löschen, nur aussondern (R32, `MA_HAS_LOANS`; Product Owner 23.12.2026); Annahme A33 bestätigt. Testdaten L2 berichtigt: Kindergurt Nr. 3 hat Größe S (B9).
Änderungen v0.4: Teil B Ready; Annahmen A25 bis A32 bestätigt (Product Owner 22.12.2026).
Änderungen v0.3: Teil B – Iteration 1a (US-MA-14 bis US-MA-23) mit Annahmen A25 bis A32 zur Bestätigung; bisheriger Inhalt = Teil A.
Änderungen v0.2: Status Ready (Product Owner 22.12.2026); Annahmen A8 bis A14 in Abschnitt 11 bestätigt.
Änderungen v0.1: Erster Entwurf (Auftrag Product Owner 22.12.2026).

Regelverweise: „R…“ = 01-erhebung.md MA (R1–R7) bzw. 02-stories.md MA (R8–R18).

# Teil A: MVP Bestand

## 1. Ziel und Scope

**Ziel:** Der Bestand an Leihmaterial liegt nicht mehr in der Excel-Liste der Geschäftsstelle, sondern im Modul „Materialausleihe“. Die Ehrenamtlichen der Ausleihe pflegen Materialien mit Kategorie, Größen, Anzahl, Foto, Gebühren, Kaution, Prüfabstand und Zusatzfeldern; je Stück Zustand, Anschaffungsdatum und letzte Prüfung. Alle Nutzer sehen und durchsuchen den Bestand und erkennen fällige Prüfungen. Erfolg: Die Excel-Liste ist für den Bestand abgelöst (Q-MA2).

**Im Scope (MVP):**
- Übersicht mit Suche und Filtern, Detail eines Materials mit seinen Stücken (US-MA-01, US-MA-07).
- Kategorien, Materialien mit Größen und Anzahl, Foto, Zusatzfelder (US-MA-02 bis US-MA-06).
- Zustand mit Verlauf, Anschaffung, Prüfung mit berechneter nächster Prüfung, Hinweise und Filter für fällige Prüfungen (US-MA-07 bis US-MA-09).
- Aussondern und Zurückholen von Stücken, Löschen falsch angelegter Materialien (US-MA-10, US-MA-11).
- Modul MA in der Administration, neue Rechtevorlage „Materialausleihe“, Startwerte, Testdaten (US-MA-12, US-MA-13).
- Anleitung für Nutzer:innen: neuer Teil „Materialausleihe“ (CLAUDE.md, Abschnitt Anleitung).

**Nicht im Scope:**
- Ausleihen, Kalender, Verfügbarkeit in einem Zeitraum, Gebühren und Kaution berechnen, Erinnerungen (Iteration 1).
- Homepage, Buchung durch Mitglieder, Zahlung über Mollie oder Stripe (Iteration 2).
- Ausleihe an Externe; Prüfung der Mitgliedschaft im System; Bibliothek; Lebensdauer; Prüfprotokoll mit Prüfer:in; mehrere Fotos; Unterkategorien; Übernahme der Excel-Liste per Skript.

## 2. Datenmodell

Alle Tabellen im Schema `public`, Präfix `ma_`, RLS auf jeder Tabelle, `select` an `authenticated`; Schreiben nur über Funktionen (Abschnitt 2.3), keine Policies für insert, update, delete. Beträge `numeric(8,2)`; Datumsangaben `date`, „heute“ in `Europe/Berlin`. Zeitstempel `timestamptz`. `created_by`/`updated_by` verweisen auf `auth.users (id) on delete set null`.

### 2.1 Typen

| Typ | Werte (Oberfläche) |
|---|---|
| `ma_condition` | `new` (neu), `good` (gut), `used` (gebraucht), `defective` (defekt), `retired` (ausgesondert) |
| `ma_field_type` | `text` (Text), `date` (Datum), `number` (Zahl) |
| `ma_inspection_hint` | `none`, `not_inspected` (nicht geprüft), `due_soon` (bald fällig), `overdue` (überfällig) |

### 2.2 Tabellen

**`ma_categories`** – Kategorie

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| name | text | ja | – | 1–60 Zeichen, getrimmt; eindeutig über `lower(name)` |
| created_at, created_by, updated_at, updated_by | | | | Stempel |

**`ma_materials`** – Material

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| category_id | uuid | ja | – | FK `ma_categories`, `on delete restrict` (R18) |
| name | text | ja | – | 1–80 Zeichen; eindeutig je Kategorie über `(category_id, lower(name))` (R8) |
| description | text | nein | – | bis 1000 Zeichen |
| fee_day | numeric(8,2) | ja | – | Gebühr je Tag, ≥ 0 (R5, R8, A6) |
| fee_week | numeric(8,2) | ja | – | Gebühr je Woche, ≥ 0 |
| deposit | numeric(8,2) | nein | – | Kaution, ≥ 0; null = keine (A6) |
| inspection_interval_months | int | nein | – | Prüfabstand 1–120; null = keine Prüfung (R13, Q-MA23) |
| photo_path | text | nein | – | Pfad im Bucket `ma-photos` (R15) |
| created_at, created_by, updated_at, updated_by | | | | Stempel |

**`ma_sizes`** – Größe

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| material_id | uuid | ja | – | FK `ma_materials`, `on delete cascade` |
| name | text | ja | – | 1–20 Zeichen; eindeutig je Material über `(material_id, lower(name))` (R9) |
| sort_order | int | ja | 0 | Reihenfolge in der Oberfläche |

**`ma_pieces`** – Stück

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| material_id | uuid | ja | – | FK `ma_materials`, `on delete cascade` |
| size_id | uuid | nein | – | FK `ma_sizes`, `on delete restrict`; Pflicht, wenn das Material Größen hat (Trigger) |
| number | text | ja | – | frei gewählt, 1–20 Zeichen, ohne Leerzeichen am Rand; im ganzen Bestand eindeutig ohne Groß-/Kleinschreibung (R10). Die Tabelle sichert hart `unique (material_id, lower(number))`, bestandsweit prüfen die Funktionen; Stücke von vor v0.6 dürfen materialübergreifend dieselbe Zahl tragen, bis sie umbenannt werden |
| condition | ma_condition | ja | `new` | aktueller Zustand (A3) |
| condition_changed_at | timestamptz | ja | now() | |
| retired_at | timestamptz | nein | – | gesetzt mit `retired`, geleert beim Zurückholen |
| purchased_on | date | nein | – | Anschaffungsdatum, nicht in der Zukunft |
| last_inspection_on | date | nein | – | letzte Prüfung, nicht in der Zukunft (R13) |
| created_at, created_by, updated_at, updated_by | | | | Stempel |

Index: `(material_id, condition)`.

**`ma_piece_conditions`** – Verlauf des Zustands (R12)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| piece_id | uuid | ja | – | FK `ma_pieces`, `on delete cascade` |
| condition | ma_condition | ja | – | neuer Zustand |
| note | text | nein | – | bis 500 Zeichen; Pflicht bei `defective`, `retired` und beim Zurückholen (R12) |
| recorded_at | timestamptz | ja | now() | |
| recorded_by | uuid | nein | auth.uid() | FK `auth.users`, `on delete set null` |

Index: `(piece_id, recorded_at desc)`. Der erste Eintrag (`new`, ohne Bemerkung) entsteht mit dem Stück.

**`ma_fields`** – Zusatzfeld (Definition am Material, R14)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| material_id | uuid | ja | – | FK `ma_materials`, `on delete cascade` |
| name | text | ja | – | 1–40 Zeichen; eindeutig `(material_id, lower(name))` |
| field_type | ma_field_type | ja | – | nicht änderbar, sobald ein Wert existiert (A7) |
| sort_order | int | ja | 0 | Spaltenreihenfolge |

**`ma_field_values`** – Wert eines Zusatzfelds am Stück (R7)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| piece_id | uuid | ja | – | FK `ma_pieces`, `on delete cascade`; PK mit `field_id` |
| field_id | uuid | ja | – | FK `ma_fields`, `on delete cascade` |
| value_text | text | nein | – | bis 200 Zeichen |
| value_date | date | nein | – | |
| value_number | numeric | nein | – | |
| updated_at, updated_by | | | | Stempel |

Check: genau eine der drei Spalten ist gesetzt; Trigger prüft, dass sie zur Art des Felds passt und dass Feld und Stück zum selben Material gehören. Leerer Wert = Zeile löschen.

**Views (`security_invoker = true`, `select` an `authenticated`):**
- `ma_pieces_v`: alle Spalten von `ma_pieces` plus `size_name`, `next_inspection_on` (= `last_inspection_on + inspection_interval_months`, sonst null), `inspection_hint` (R13: `none` bei `retired` oder ohne Prüfabstand; `not_inspected` ohne letzte Prüfung; `overdue` bei `next_inspection_on < heute`; `due_soon` bei `next_inspection_on <= heute + 30` (A5); sonst `none`), `is_available` (R11).
- `ma_materials_v`: alle Spalten von `ma_materials` plus `category_name`, `pieces_in_stock` (ohne `retired`), `pieces_available`, `pieces_due_soon`, `pieces_overdue`, `pieces_not_inspected`, `sizes` (jsonb: Name, im Bestand, verfügbar je Größe, nach `sort_order`), `all_retired` (es gibt Stücke und alle sind `retired`).

### 2.3 Funktionen

Alle `security definer`, `set search_path = ''`, `revoke all … from public, anon, authenticated`, dann `grant execute … to authenticated`; Rechteprüfung im Rumpf mit `public.ad_has_level('MA', …)`; Fehler als `raise exception using errcode = 'P0001', message = 'MA_…'`. Stempel `updated_at`/`updated_by` setzen die Funktionen.

| Funktion | Recht | Wirkung |
|---|---|---|
| `ma_save_category(p_id uuid, p_name text) returns uuid` | edit | anlegen oder umbenennen; `MA_NAME_TAKEN` |
| `ma_delete_category(p_id uuid)` | edit | nur ohne Material, sonst `MA_CATEGORY_IN_USE` (R18) |
| `ma_save_material(p_id uuid, p_category uuid, p_name text, p_description text, p_fee_day numeric, p_fee_week numeric, p_deposit numeric, p_interval int, p_sizes jsonb) returns uuid` | edit | anlegen oder ändern. `p_sizes` = Liste `{id?, name, numbers}` (`numbers` = Nummern der neuen Stücke); ohne Größen ein Eintrag mit `name = null`. Beim Anlegen muss jede Größe mindestens eine Nummer haben (`MA_COUNT_REQUIRED`). Neue Stücke über `ma_add_pieces`. Größe entfernen nur ohne Stücke im Bestand (`MA_SIZE_IN_USE`); ausgesonderte Stücke einer entfernten Größe behalten die Größe [ANNAHME: Größe wird nur ausgeblendet, `sort_order = -1`]. Wechsel von „ohne Größen“ zu „mit Größen“ nur, solange alle Stücke ausgesondert sind (`MA_SIZES_LOCKED`) [ANNAHME]. `MA_NAME_TAKEN`, `MA_VALUE_INVALID` |
| `ma_add_pieces(p_material uuid, p_size uuid, p_numbers text[]) returns text[]` | edit | legt je Nummer (1–200 Nummern, je 1–20 Zeichen, getrimmt) ein Stück mit Zustand `new` und Verlaufseintrag an; doppelt in der Liste oder im Bestand vergeben → `MA_NUMBER_TAKEN` mit `detail` (JSON: `number`, `material`; `material` leer bei doppelter Eingabe), Prüfung unter Sperre (R10) |
| `ma_set_piece_number(p_piece uuid, p_number text) returns text` | edit | ändert die Nummer eines Stücks, auch eines ausgesonderten; gleiche Prüfungen wie `ma_add_pieces` ohne das Stück selbst (R10) |
| `ma_set_photo(p_material uuid, p_path text) returns text` | edit | setzt den Pfad (Präfix `<material_id>/` Pflicht) oder null; gibt den alten Pfad zurück, damit die Oberfläche die alte Datei löscht (R15) |
| `ma_set_condition(p_pieces uuid[], p_condition ma_condition, p_note text)` | edit | Zustand für ein oder mehrere Stücke desselben Materials; `retired` setzt `retired_at`; Bemerkung nach R12 (`MA_NOTE_REQUIRED`); ein `retired` Stück ändern nur mit manage (`MA_RETIRED_LOCKED`, A3) – das ist das Zurückholen, Bemerkung Pflicht, `retired_at` wird geleert; je Stück ein Verlaufseintrag |
| `ma_set_dates(p_pieces uuid[], p_purchased_on date, p_last_inspection_on date, p_set_purchase boolean, p_set_inspection boolean)` | edit | setzt Anschaffung und/oder letzte Prüfung für mehrere Stücke; `retired` werden übersprungen; Datum in der Zukunft → `MA_DATE_FUTURE` (R13) |
| `ma_save_field(p_id uuid, p_material uuid, p_name text, p_type ma_field_type, p_sort int) returns uuid` | edit | anlegen, umbenennen, sortieren; Art ändern mit Werten → `MA_FIELD_TYPE_LOCKED`; `MA_NAME_TAKEN` |
| `ma_delete_field(p_id uuid)` | edit | löscht Feld und alle Werte |
| `ma_set_field_value(p_piece uuid, p_field uuid, p_value text)` | edit | wandelt `p_value` nach der Art um (Datum ISO `YYYY-MM-DD`, Zahl mit Punkt); ungültig → `MA_VALUE_INVALID`; leer → Wert löschen |
| `ma_delete_material(p_id uuid) returns text` | manage | löscht Material mit Größen, Stücken, Verlauf, Feldern, Werten; gibt `photo_path` zurück, damit die Oberfläche das Foto löscht (R18, A1); ab Iteration 1a nicht bei Material mit Ausleihen (B2.3, R32) |
| `ma_piece_history(p_piece uuid) returns table(condition, note, recorded_at, recorded_by_name)` | read | Verlauf mit Anzeigename der erfassenden Person (Rufname, sonst Vorname, und Nachname aus dem Personenmodell; „unbekannt“, wenn gelöscht) – nur dieser Name, keine weiteren Personendaten |

Fehlercodes in der Oberfläche (deutsch, „du“): `MA_FORBIDDEN` „Dafür fehlt dir das Recht.“ · `MA_NAME_TAKEN` „Dieses Material gibt es in der Kategorie schon.“ bzw. „Diese Kategorie gibt es schon.“ bzw. „Dieses Zusatzfeld gibt es schon.“ (je nach Funktion) · `MA_CATEGORY_IN_USE` „Der Kategorie ist noch Material zugeordnet.“ · `MA_COUNT_REQUIRED` „Bitte gib jedem neuen Stück eine Nummer.“ · `MA_NUMBER_TAKEN` „Die Nummer {n} gibt es schon bei {Material}.“ bzw. „Die Nummer {n} steht doppelt in deiner Eingabe.“ · `MA_SIZE_IN_USE` „Zu dieser Größe gibt es noch Stücke.“ · `MA_SIZES_LOCKED` „Größen kannst du nur ergänzen, wenn das Material schon Größen hat.“ · `MA_NOTE_REQUIRED` „Bitte beschreibe kurz, was los ist.“ · `MA_RETIRED_LOCKED` „Ausgesonderte Stücke kann nur die Geschäftsstelle zurückholen.“ · `MA_DATE_FUTURE` „Die letzte Prüfung kann nicht in der Zukunft liegen.“ bzw. „Das Anschaffungsdatum kann nicht in der Zukunft liegen.“ · `MA_FIELD_TYPE_LOCKED` „Die Art kannst du nicht mehr ändern, weil schon Werte eingetragen sind.“ · `MA_VALUE_INVALID` „Bitte gib ein Datum ein.“ / „Bitte gib eine Zahl ein.“ / „Bitte gib einen gültigen Betrag ein.“

**Job (pg_cron, Eigentümer postgres):** `ma_daily()` täglich 03:10: löscht Stücke mit `retired_at` älter als 5 Jahre samt Verlauf und Werten (Projektregel Historie und Löschung; [ANNAHME]); Materialien ohne verbleibende Stücke bleiben bestehen.

### 2.4 Storage

- Bucket `ma-photos`, privat (`public = false`), `file_size_limit` 2 MB, erlaubte Typen `image/jpeg`, `image/png`, `image/webp`; angelegt per Migration (`insert into storage.buckets … on conflict do nothing`).
- Pfad `<material_id>/<uuid>.<ext>`.
- Policies auf `storage.objects` für `authenticated`: `select` mit `bucket_id = 'ma-photos' and public.ad_has_level('MA','read')`; `insert`, `update`, `delete` mit `… and public.ad_has_level('MA','edit')`. Keine Policy für `anon`.
- Die Oberfläche verkleinert vor dem Hochladen auf höchstens 1600 px Kantenlänge als WebP (Qualität 0,8, Ziel ≤ 1 MB); die Datei vor dem Verkleinern darf bis 10 MB groß sein (R15, A4). Anzeige über signierte URLs (`createSignedUrls`, 1 Stunde).
- Alte Dateien löscht die Oberfläche über die Storage-API nach `ma_set_photo` bzw. `ma_delete_material` (Supabase erlaubt kein direktes Löschen in den Storage-Tabellen per SQL). Verwaiste Dateien sind harmlos [ANNAHME: kein Aufräumjob im MVP].

## 3. Rechte / RLS

| Rechtevorlage | Lesen (alle Tabellen, Views, Fotos) | Anlegen / Ändern (Funktionen) | Aussondern | Zurückholen | Material löschen |
|---|---|---|---|---|---|
| Materialausleihe (MA bearbeiten) | ja | ja | ja | – | – |
| Geschäftsstelle (MA verwalten) | ja | ja | ja | ja | ja |
| Admin, Referent:in, Freigabe Touren und Kurse, Vorstand, Notfall-Admin, alle übrigen Vorlagen (MA lesen) | ja | – | – | – | – |
| ohne Recht auf MA / `anon` | – | – | – | – | – |

- Policies: `select` für `authenticated` mit `public.ad_has_level('MA', 'read')` auf `ma_categories`, `ma_materials`, `ma_sizes`, `ma_pieces`, `ma_piece_conditions`, `ma_fields`, `ma_field_values`. Keine Policies für insert, update, delete; `grant select` an `authenticated`, sonst `revoke all … from public, anon`.
- Modul (Migration `ma_module`, Muster `ad_tk_module`): `ad_modules` erhält `('MA', 'Materialausleihe', <hinter TK>, false)`; je Vorlage eine Zeile MA mit „kein Zugriff“; `is_available = true` setzt die Migration des Moduls nach den Tabellen.
- Startwerte (A2, nur Zeilen mit `level = 'none'`, Reichweite „alle“, ohne „darf freigeben“; überschreibt keine Änderungen des Admins): Geschäftsstelle `manage`; alle übrigen vorhandenen Vorlagen `read`.
- Neue Vorlage „Materialausleihe“ (Beschreibung „Ehrenamtliche der Materialausleihe: Bestand pflegen, Zustand und Prüfung erfassen.“) mit MA `edit`, Reichweite „alle“; in allen anderen Modulen „kein Zugriff“ (A1).
- Neue Vorlagen, die der Admin später anlegt, starten wie überall mit „kein Zugriff“ (Trigger `ad_templates_init_rights`); „alle lesen“ ist ein Startwert, keine Regel [ANNAHME].

## 4. Zustände und Übergänge

**Zustand eines Stücks** (`ma_condition`):

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | neu | MA bearbeiten | Anlegen bzw. Stücke ergänzen (R10) |
| neu, gut, gebraucht, defekt | neu, gut, gebraucht, defekt | MA bearbeiten | Bemerkung Pflicht bei defekt (R12) |
| neu, gut, gebraucht, defekt | ausgesondert | MA bearbeiten | Bemerkung Pflicht; setzt `retired_at` |
| ausgesondert | neu, gut, gebraucht, defekt | MA verwalten | Bemerkung Pflicht; leert `retired_at` (A3) |
| ausgesondert | gelöscht | System (`ma_daily`) | 5 Jahre nach `retired_at` [ANNAHME] |

**Hinweis zur Prüfung** (berechnet, R13): kein Prüfabstand oder ausgesondert → kein Hinweis; ohne letzte Prüfung → nicht geprüft; nächste Prüfung vor heute → überfällig; nächste Prüfung in 0–30 Tagen → bald fällig.

## 5. Geschäftsregeln

- R1–R3 (Aktive, Externe, Mitgliedschaft) wirken erst mit Ausleihen (Iteration 1).
- R4/R11: Wenn ein Stück defekt oder ausgesondert ist, dann zählt es nicht als verfügbar; ausgesondert zählt auch nicht im Bestand.
- R5/R8: Wenn Name, Kategorie, Gebühr je Tag oder Gebühr je Woche fehlt oder ein Betrag negativ ist oder mehr als zwei Nachkommastellen hat, dann wird nicht gespeichert („Bitte gib … an.“ bzw. „Bitte gib einen gültigen Betrag ein.“).
- R6/R13: Nächste Prüfung = letzte Prüfung + Prüfabstand in Monaten (Monatsende: 31.01. + 1 Monat = 28./29.02., Postgres-`interval`); letzte Prüfung in der Zukunft → „Die letzte Prüfung kann nicht in der Zukunft liegen.“
- R7/R14: Wenn ein Wert nicht zur Art des Zusatzfelds passt, dann „Bitte gib ein Datum ein.“ bzw. „Bitte gib eine Zahl ein.“; wenn ein Feld Werte hat, dann ist die Art gesperrt.
- R9: Wenn ein Material Größen hat, dann gehört jedes Stück im Bestand zu genau einer Größe; Größen je Material eindeutig.
- R10: Wenn Stücke dazukommen, dann wird je Stück die Nummer eingegeben (frei, z. B. „KG-01“, wie sie auf dem Stück steht); eine Nummer gibt es im ganzen Bestand nur einmal, auch bei ausgesonderten Stücken, ohne Groß-/Kleinschreibung („Die Nummer KG-01 gibt es schon bei Kindergurt.“); die Nummer lässt sich ändern; die Anzahl sinkt nur durch Aussondern („Weniger Stücke? Sondere das Stück aus.“).
- R12: Wenn der Zustand defekt oder ausgesondert wird oder ein Stück zurückgeholt wird, dann ist die Bemerkung Pflicht; jede Änderung kommt in den Verlauf.
- R15: Wenn die Datei kein JPG, PNG oder WebP ist oder größer als 10 MB, dann „Bitte lade ein Foto (JPG, PNG oder WebP) bis 10 MB hoch.“
- R16: Wenn das Recht fehlt, dann sind Schaltflächen nicht sichtbar und die Datenbank lehnt ab („Dafür fehlt dir das Recht.“).
- R18: Wenn eine Kategorie Material hat, dann kann sie nicht gelöscht werden; ein Material löscht nur die Geschäftsstelle nach Bestätigung.

## 6. Screens und Interaktionen

Route `/materialausleihe`, Menüpunkt „Materialausleihe“ (nur mit MA lesen, `ad_my_modules`). Gestaltung nach DESIGN.md, shadcn/ui; mobil ab 375 px.

**6.1 Übersicht (`/materialausleihe`)**
- Zeigt: Suchfeld („Material suchen“, durchsucht Name, Kategorie, Beschreibung, ohne Groß-/Kleinschreibung); Filter Kategorie (Mehrfachauswahl), „nur verfügbare“, „Prüfung fällig“, „ausgesondertes Material anzeigen“. Je Material eine Zeile (Desktop: Tabelle; mobil: Karte) mit Foto (Vorschau, sonst Platzhalter), Name, Kategorie, „verfügbar x von y“, Größen mit „verfügbar x von y“, Gebühr je Tag / je Woche, Kaution, Hinweis zur Prüfung (Badge „überfällig“ rot, „bald fällig“ gelb, „nicht geprüft“ grau mit Anzahl der Stücke). Sortierung: Kategorie, dann Name.
- Aktionen (MA bearbeiten): „Material anlegen“, „Kategorien“ (Dialog). Klick auf eine Zeile öffnet das Detail.
- Leer: „Es ist noch kein Material angelegt.“ (mit „Material anlegen“, wenn berechtigt); ohne Treffer: „Kein Material passt zu deiner Suche.“ (R17).

**6.2 Kategorien (Dialog)**
- Liste mit Anzahl der Materialien; anlegen, umbenennen (inline), löschen (nur leere, mit Bestätigung).

**6.3 Material anlegen / bearbeiten (Seite `/materialausleihe/neu` bzw. `/materialausleihe/:id/bearbeiten`)**
- Felder: Name, Kategorie (Auswahl, mit „neue Kategorie“), Beschreibung, Gebühr je Tag, Gebühr je Woche, Kaution (optional), Prüfabstand in Monaten (optional, Hinweis „leer = keine Prüfung“), Schalter „hat Größen“; ohne Größen: „Nummern der Stücke“ (je Stück ein Feld, „Stück hinzufügen“, Enter legt das nächste Feld an, eine eingefügte Liste verteilt sich auf mehrere Felder, Anzeige „x neue Stücke“); mit Größen: je Größe Name und darunter die Nummern ihrer Stücke, „Größe hinzufügen“, Reihenfolge per Pfeilen. Eine doppelte Nummer in der Eingabe oder bei diesem Material meldet schon das Formular.
- Beim Bearbeiten: je Größe „im Bestand x“ und „Neue Stücke“ mit „Stück hinzufügen“; Hinweis „Weniger Stücke? Sondere das Stück aus.“; Größe entfernen nur ohne Stücke im Bestand.
- Foto: hochladen (Datei oder Kamera, `accept="image/*" capture="environment"`), ersetzen, entfernen.
- Zusatzfelder: Liste Name + Art, hinzufügen, umbenennen, sortieren, löschen (Bestätigung „Feld und alle Werte löschen?“).
- Speichern zeigt Fehler am Feld.

**6.4 Detail (`/materialausleihe/:id`)**
- Kopf: Foto, Name, Kategorie, Beschreibung, Gebühren, Kaution, Prüfabstand, Kennzahlen (im Bestand, verfügbar, Hinweise zur Prüfung). Aktionen „bearbeiten“ (MA bearbeiten), „löschen“ (MA verwalten, Bestätigung „Material und alle Stücke endgültig löschen?“).
- Stücke: Tabelle mit Auswahlkästchen, Nummer, Größe, Zustand, Anschaffung, letzte Prüfung, nächste Prüfung (mit Hinweis), Spalten der Zusatzfelder; sortiert nach Nummer in natürlicher Reihenfolge (KG-2 vor KG-10). Je Stück „Nummer ändern“ (Stift, MA bearbeiten; mobil im aufgeklappten Stück). Filter nach Größe; „ausgesonderte Stücke anzeigen“. Mobil: Liste mit Nummer, Größe, Zustand; Rest im aufgeklappten Stück.
- Aktionen für ausgewählte Stücke (MA bearbeiten): „Zustand ändern“ (Dialog: Zustand, Bemerkung), „Prüfung eintragen“ (Datum, Standard heute), „Anschaffung eintragen“, „aussondern“ (Dialog: Grund). „Zurückholen“ nur MA verwalten.
- Zusatzfelder je Stück inline bearbeitbar (Desktop) bzw. im aufgeklappten Stück (mobil); Eingabe nach Art (Text, Datumsauswahl, Zahl).
- Verlauf je Stück (Seitenleiste): Zustand, Bemerkung, Datum, erfasst von (`ma_piece_history`), neueste oben.
- Nur lesen: keine Auswahlkästchen und Aktionen.

**6.5 Startseite:** Kachel „Materialausleihe“ wie andere Module; [ANNAHME] mit Hinweis „x Stücke überfällig zur Prüfung“ für MA bearbeiten.

## 7. Schnittstellen

- AD: `ad_modules`, `ad_template_rights`, `ad_templates`, `ad_has_level`, `ad_my_modules`; Personenmodell nur für den Anzeigenamen im Verlauf.
- Supabase Storage: Bucket `ma-photos` (erste Nutzung im Projekt).
- Keine Schnittstelle zu EA, TK, SC, FI, DS im MVP (Ehrenamtsstatus und E-Mail ab Iteration 1).

## 8. Nicht-funktionale Anforderungen

- Mobil ab 375 px ohne waagrechtes Scrollen in der Übersicht; Bedienelemente ≥ 44 px.
- Übersicht lädt bei 500 Materialien und 3000 Stücken in unter 2 Sekunden [ANNAHME: Mengengerüst unbekannt, großzügig]; Suche und Filter im Browser.
- Barrierefreiheit: Badges zusätzlich mit Text, nicht nur Farbe; Fotos mit Alternativtext = Name des Materials.
- Sicherheit: RLS auf allen Tabellen und `storage.objects`; keine Rechte an `anon`; Prüfung in jeder Funktion.
- Datenschutz: Im MVP nur die erfassende Person im Verlauf (Anzeigename); keine Daten von Ausleihenden.
- pgTAP-Tests für Rechte, Funktionen, Regeln (Abschnitt 10).

## 9. Testdaten (supabase/seed.sql, Abschnitt MA, nur fiktiv, nur TEST und lokal)

| Nr. | Material | Kategorie | Größen / Nummern | Gebühr Tag / Woche, Kaution | Prüfabstand | Besonderheit |
|---|---|---|---|---|---|---|
| 1 | Kindergurt | Klettergurt | S: KIG-01–03, L: KIG-04–08 | 2,00 / 8,00 €, 30,00 € | 12 | KIG-02 defekt („Schnalle klemmt“); KIG-04 letzte Prüfung heute − 11,5 Monate (bald fällig) |
| 2 | Erwachsenengurt | Klettergurt | S: EG-01–02, M: EG-03–06, L: EG-07–10 | 2,00 / 8,00 €, 30,00 € | 12 | EG-01 letzte Prüfung heute − 13 Monate (überfällig); übrige geprüft heute − 2 Monate |
| 3 | Helm Test | Helm | ohne Größen: HE-01–05 | 1,00 / 4,00 €, 20,00 € | 12 | HE-03 ausgesondert („Riss in der Schale“); HE-05 ohne Prüfung (nicht geprüft) |
| 4 | LVS-Gerät Test | LVS-Gerät | ohne Größen: LVS-01–04 | 5,00 / 20,00 €, 100,00 € | 12 | Zusatzfeld „Seriennummer“ (Text) mit SN-TEST-0001 bis -0004; Zusatzfeld „Batterie gewechselt“ (Datum) bei LVS-01 |
| 5 | Lawinenschaufel Test | Lawinenschaufel | ohne Größen: LS-01–04 | 1,00 / 4,00 €, keine | – | keine Prüfung |
| 6 | Lawinensonde Test | Lawinensonde | ohne Größen: SO-01–04 | 1,00 / 4,00 €, keine | – | |
| 7 | Steigeisen Test | Steigeisen | ohne Größen: ST-01–03 | 3,00 / 12,00 €, 50,00 € | 24 | Zusatzfeld „Bindung“ (Text) |
| 8 | Klettersteigset Test | Klettersteigset | ohne Größen: KS-01–04 | 3,00 / 12,00 €, 50,00 € | 12 | Anschaffung heute − 3 Jahre |

Kategorien zusätzlich: „Bibliothek (Test)“ ohne Material (zum Löschen in US-MA-02). Datumsangaben relativ zu `current_date` des Seed-Laufs. Testzugang „Mia Ausleihe“ (Vorlage Materialausleihe, Testadresse `@dav-leipzig.de` nach dem Muster der übrigen Testzugänge); „Gerd Geschäftsstelle“ und „Rita Referentin“ bestehen. Seed bricht bei PROD ab (seed.sh).

## 10. Umsetzungs-Tasks

- [ ] T1: Migration `ma_module` – Modul MA in `ad_modules` (hinter TK), Zeilen je Vorlage, Startwerte (A2), Vorlage „Materialausleihe“ (A1) (US-MA-12)
- [ ] T2: Migration `ma_tables` – Typen, Tabellen, Indizes, Trigger (Größe Pflicht, Wert passt zur Art, Feld und Stück im selben Material, Stempel), RLS, Grants, Views `ma_pieces_v`, `ma_materials_v` (US-MA-01, 03, 06, 07, 09)
- [ ] T3: Migration `ma_functions` – Funktionen aus 2.3 mit Fehlercodes (US-MA-02 bis 08, 10, 11)
- [ ] T4: Migration `ma_storage` – Bucket `ma-photos`, Policies auf `storage.objects`; lokaler Stack: Bucket auch in `supabase/config.toml` (US-MA-05)
- [ ] T5: Migration `ma_daily` – pg_cron-Job Löschung ausgesonderter Stücke nach 5 Jahren; `is_available = true` für MA (US-MA-10, 12)
- [ ] T6: pgTAP `supabase/tests/database/9xx_ma_*.test.sql` – RLS je Vorlage (lesen, bearbeiten, verwalten, ohne Recht, anon), alle Fehlercodes, Nummern (frei, eindeutig im Bestand, ändern), Prüfhinweise mit festem Datum, Zusatzfeld-Typen, Zurückholen nur manage, Storage-Policies (US-MA-01 bis 12)
- [ ] T7: Seed nach Abschnitt 9 inkl. Testzugang Mia Ausleihe (US-MA-13)
- [ ] T8: Frontend Übersicht mit Suche, Filtern, Karten mobil, leere Zustände (US-MA-01, 09)
- [ ] T9: Frontend Kategorien-Dialog (US-MA-02)
- [ ] T10: Frontend Material anlegen/bearbeiten mit Größen, Stücke mit Nummern ergänzen, Zusatzfeld-Definitionen (US-MA-03, 04, 06)
- [ ] T11: Frontend Foto: Verkleinern im Browser, Upload, signierte URLs, altes Foto löschen (US-MA-05)
- [ ] T12: Frontend Detail mit Stücken, Mehrfachauswahl, Zustand, Prüfung, Anschaffung, Aussondern, Zurückholen, Zusatzfeld-Werte, Verlauf (US-MA-06, 07, 08, 10)
- [ ] T13: Frontend Material löschen (US-MA-11); Menüpunkt und Startseiten-Kachel (US-MA-12)
- [ ] T14: Anleitung: neuer Teil „Materialausleihe“ (einfache Sprache), Screenshots in `scripts/anleitung/screenshots.ts`, Ablaufbild, Tabelle „Welche Module gibt es?“, neue Hauptversion in `docs/anleitung/README.md`
- [ ] T15: Abnahme-Test `abnahme-test.md` mit den Testzugängen (US-MA-01 bis 13)

## 11. Annahmen und offene Punkte

Bestätigt vom Product Owner (22.12.2026): A1 bis A7 aus 02-stories.md und A8 bis A14 dieser Spec.

Annahmen dieser Spec (bestätigt 22.12.2026):

| Nr. | Annahme | Abschnitt |
|---|---|---|
| A8 | Schreiben nur über Funktionen (wie SC), keine Schreib-Policies auf den Tabellen. | 2.3, 3 |
| A9 | Ausgesonderte Stücke werden 5 Jahre nach dem Aussondern mit Verlauf gelöscht (Projektregel Historie und Löschung). | 2.3, 4 |
| A10 | Fotos werden im Browser auf höchstens 1600 px als WebP verkleinert; Bucket privat, Anzeige über signierte URLs; kein Aufräumjob für verwaiste Dateien. | 2.4 |
| A11 | Der Verlauf zeigt den Anzeigenamen der erfassenden Person allen mit MA lesen. | 2.3, 8 |
| A12 | Wechsel „ohne Größen“ → „mit Größen“ nur, solange keine Stücke im Bestand sind; entfernte Größen ausgesonderter Stücke bleiben ausgeblendet erhalten. | 2.3 |
| A13 | Startseiten-Kachel mit Hinweis auf überfällige Prüfungen für MA bearbeiten. | 6.5 |
| A14 | Mengengerüst großzügig angenommen (500 Materialien, 3000 Stücke). | 8 |

Offen für spätere Iterationen (00-steckbrief.md): Q-MA6 Bibliothek, Q-MA7 Reservierung aus TK, Q-MA8 Schlüssel Materiallager, Q-MA9 Verlust und Schaden, Q-MA15 Homepage, Q-MA16 Zahlungsdienstleister, Q-MA20 Berechnung gemischter Zeiträume.

Hinweis (Rechte-Matrix): Für den Vorstand gilt sonst „Startwerte ohne Rechte“ (rollen.md 5); für MA erhält er „lesen“, weil alle Nutzer den Bestand lesen dürfen (Q-MA3, A2).

---

# Teil B: Iteration 1a – Belegungsplan und Ausleihen

Version: 0.5 · Status: Ready (freigegeben 22.12.2026, Annahmen A25–A33 bestätigt) · Stand: 23.12.2026
Stories: 02-stories.md v0.5 (US-MA-14 bis US-MA-23, US-MA-11 AK4, Regeln R27–R32, Annahmen A15–A24 bestätigt am 22.12.2026)
Grundlage: 00-steckbrief.md v1.4, 01-erhebung.md v0.9 (R19–R26), glossar.md v1.17 (Ausleihe, Ausleihende:r, Belegungsplan, Paket), Teil A dieser Spec (umgesetzt, Migrationen `20261223000100`–`…0600`), spec.md EA (`ea_persons.volunteer_status`).

Regelverweise: R19–R26 = 01-erhebung.md, R27–R32 = 02-stories.md. Es gelten alle Festlegungen aus Teil A (Schema `public`, Präfix `ma_`, RLS, Schreiben nur über Funktionen, Fehler `MA_…`, „heute“ in `Europe/Berlin`).

## B1. Ziel und Scope

**Ziel:** Die Ausleihen liegen nicht mehr im Kalender der Excel-Liste. Geschäftsstelle und Ehrenamtliche legen Ausleihen bestimmter Stücke für eine:n Ausleihende:n und einen Zeitraum an; der Belegungsplan zeigt, wann welches Stück frei ist; die Datenbank verhindert Doppelbelegung. Personendaten werden 6 Monate nach der Rückgabe unkenntlich, die Häufigkeit je Stück bleibt für Auswertungen.

**Im Scope:** US-MA-14 bis US-MA-23: Belegungsplan (Woche, Monat), freie Stücke im Zeitraum, Ausleihe anlegen, ändern, absagen, Hinweis „Stück fällt aus“, Anschaffungspreis je Stück, Auswertung der Häufigkeit, Löschung der Personendaten, Rechte und Testdaten.

**Nicht im Scope:** Ausgabe und Rücknahme bestätigen, Zustand bei Rückgabe, Gebühr, Kaution, Erinnerung, überfällig (Iteration 1b); Pakete (Iteration 1c, A15); Homepage und Anfrage durch Mitglieder (Iteration 2); E-Mail an Ausleihende; Prüfung der Mitgliedschaft.

## B2. Datenmodell

### B2.1 Typen

| Typ | Werte (Oberfläche) |
|---|---|
| `ma_loan_status` | `reserved` (reserviert), `cancelled` (abgesagt). Iteration 1b ergänzt weitere Werte per `alter type … add value`. |
| `ma_borrower_kind` | `active` (Aktive:r), `member` (Mitglied) |

Erweiterung: `create extension if not exists btree_gist` (für die Ausschlussbedingung).

### B2.2 Tabellen

**`ma_pieces`** – neue Spalte

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| purchase_price | numeric(8,2) | nein | – | Anschaffungspreis, ≥ 0 (R26, A20) |

`ma_pieces_v` erhält `purchase_price` (View neu anlegen).

**`ma_loans`** – Ausleihe

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| borrower_kind | ma_borrower_kind | ja | – | Aktive:r oder Mitglied (R23) |
| person_id | uuid | nein | – | FK `ea_persons`, `on delete set null`; Pflicht bei `active`, solange nicht unkenntlich |
| borrower_name | text | nein | – | 1–120 Zeichen; Pflicht bei `member`, solange nicht unkenntlich; bei `active` leer (Name kommt aus der Person) |
| borrower_email | text | nein | – | bis 254 Zeichen, einfache Formprüfung; Pflicht bei `member`, solange nicht unkenntlich |
| starts_on | date | ja | – | Ausgabedatum (R19) |
| ends_on | date | ja | – | Rückgabedatum, `>= starts_on` (R19) |
| status | ma_loan_status | ja | `reserved` | |
| note | text | nein | – | Bemerkung, bis 500 Zeichen |
| cancel_reason | text | nein | – | Grund der Absage, bis 500 Zeichen |
| cancelled_at, cancelled_by | timestamptz, uuid | nein | – | gesetzt bei Absage; `cancelled_by` FK `auth.users`, `on delete set null` |
| anonymized_at | timestamptz | nein | – | gesetzt durch `ma_daily` (R24) |
| created_at, created_by, updated_at, updated_by | | | | Stempel |

Checks: `ends_on >= starts_on`; `anonymized_at is not null or (borrower_kind = 'active' and person_id is not null and borrower_name is null) or (borrower_kind = 'member' and borrower_name is not null and borrower_email is not null)`. Indizes: `(ends_on)`, `(starts_on)`, `(status)`.

**`ma_loan_pieces`** – Stück einer Ausleihe

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| loan_id | uuid | ja | – | FK `ma_loans`, `on delete cascade`; PK mit `piece_id` |
| piece_id | uuid | ja | – | FK `ma_pieces`, `on delete cascade` (A26) |
| starts_on, ends_on | date | ja | – | Kopie aus der Ausleihe (gepflegt von den Funktionen), für die Ausschlussbedingung |
| is_active | boolean | ja | true | `false`, wenn die Ausleihe abgesagt ist |

Ausschlussbedingung (R21, R27, Q-MA31): `exclude using gist (piece_id with =, daterange(starts_on, greatest(ends_on, starts_on + 1), '[)') with &&) where (is_active)`. Damit darf eine Ausleihe am Rückgabetag einer anderen beginnen; eine eintägige Ausleihe belegt ihren Tag. Index `(piece_id, starts_on)`.

### B2.3 Funktionen

Alle wie in Teil A 2.3 (`security definer`, `set search_path = ''`, nur `authenticated`, Rechteprüfung mit `ad_has_level`).

| Funktion | Recht | Wirkung |
|---|---|---|
| `ma_active_persons(p_search text) returns table(person_id uuid, display_name text, functions text)` | edit | Personen mit `volunteer_status = 'active'` und `kind = 'human'`, deren Name `p_search` enthält (mindestens 2 Zeichen, höchstens 20 Treffer); `display_name` = Rufname, sonst Vorname, und Nachname; `functions` = heute gültige Funktionen bzw. Ämter aus den Eigenschaften, kommagetrennt. Keine weiteren Personendaten (R30, A17) |
| `ma_save_loan(p_id uuid, p_kind ma_borrower_kind, p_person uuid, p_name text, p_email text, p_starts date, p_ends date, p_pieces uuid[], p_note text) returns uuid` | edit | Anlegen (`p_id` null) oder Ändern. Prüft: Ausleihende:r (`MA_BORROWER_REQUIRED`, `MA_EMAIL_INVALID`, `MA_PERSON_NOT_ACTIVE`), mindestens ein Stück (`MA_PIECES_REQUIRED`), Reihenfolge (`MA_DATE_ORDER`), Ausgabe nicht vor heute beim Anlegen bzw. beim Ändern des Ausgabedatums (`MA_DATE_PAST`, A18), Stücke nicht defekt oder ausgesondert – beim Ändern gilt das nur für neu hinzugefügte Stücke (`MA_PIECE_UNAVAILABLE`), Änderung nur bei `reserved` und `ends_on >= heute` (`MA_LOAN_LOCKED`, R28, A16). Schreibt `ma_loan_pieces` neu; eine Verletzung der Ausschlussbedingung wird zu `MA_PIECE_TAKEN` mit Stück und Zeitraum der anderen Ausleihe im `detail` (JSON: `material`, `number`, `starts_on`, `ends_on`) |
| `ma_cancel_loan(p_id uuid, p_reason text)` | edit | `reserved` → `cancelled`, setzt `cancelled_at/_by`, `ma_loan_pieces.is_active = false`; nur bei `ends_on >= heute` (`MA_LOAN_LOCKED`) |
| `ma_occupancy(p_from date, p_to date) returns table(loan_id uuid, piece_id uuid, starts_on date, ends_on date, borrower_label text, piece_fails boolean)` | read | Alle aktiven Belegungen, die `[p_from, p_to]` schneiden (höchstens 93 Tage, sonst `MA_RANGE_TOO_LONG`). `borrower_label` = Name der Person bzw. `borrower_name`, „unkenntlich“ nach der Löschung; **null ohne MA bearbeiten** (R29, Q-MA33). `piece_fails` = Stück defekt oder ausgesondert und `ends_on >= heute` (R22) |
| `ma_failed_loans() returns table(loan_id uuid, starts_on date, pieces text)` | edit | Ausleihen `reserved` mit `ends_on >= heute` und mindestens einem defekten oder ausgesonderten Stück; für Startseite und Hinweis (US-MA-19) |
| `ma_set_purchase_price(p_pieces uuid[], p_price numeric)` | edit | setzt den Anschaffungspreis (null = leeren) für Stücke desselben Materials; `< 0` oder mehr als 2 Nachkommastellen → `MA_VALUE_INVALID` (R26) |
| `ma_add_pieces(p_material uuid, p_size uuid, p_numbers text[], p_purchase_price numeric default null) returns text[]` | edit | wie Teil A, zusätzlich Anschaffungspreis für alle neuen Stücke (A20); alte Signatur wird ersetzt |
| `ma_piece_stats(p_from date, p_to date) returns table(piece_id uuid, loan_count int, loan_days int)` | read | je Stück (auch ausgesonderte) Ausleihen mit `status = 'reserved'`, `starts_on` in `[p_from, p_to]` und `starts_on <= heute` (R31, A21); `loan_days` = Summe `ends_on − starts_on + 1`. Unkenntliche Ausleihen zählen mit (R25) |
| `ma_delete_material(p_id uuid) returns text` | manage | wie Teil A; steckt ein Stück des Materials in einer Ausleihe (auch künftig, vergangen, unkenntlich oder abgesagt, A33) → `MA_HAS_LOANS`, nichts wird gelöscht (R32) |

Fehlercodes in der Oberfläche: `MA_BORROWER_REQUIRED` „Bitte gib an, für wen die Ausleihe ist.“ · `MA_EMAIL_INVALID` „Bitte gib eine gültige E-Mail-Adresse ein.“ · `MA_PERSON_NOT_ACTIVE` „Diese Person ist nicht als aktiv geführt.“ · `MA_PIECES_REQUIRED` „Bitte wähle mindestens ein Stück.“ · `MA_DATE_ORDER` „Die Rückgabe kann nicht vor der Ausgabe liegen.“ · `MA_DATE_PAST` „Die Ausgabe kann nicht in der Vergangenheit liegen.“ · `MA_PIECE_UNAVAILABLE` „Stück Nr. {n} ist defekt oder ausgesondert.“ · `MA_PIECE_TAKEN` „Stück Nr. {n} ist vom {von} bis {bis} schon ausgeliehen.“ · `MA_LOAN_LOCKED` „Diese Ausleihe kannst du nicht mehr ändern.“ · `MA_RANGE_TOO_LONG` „Bitte wähle höchstens drei Monate.“ · `MA_HAS_LOANS` „Dieses Material war schon ausgeliehen. Sondere die Stücke aus, statt es zu löschen.“

**Job `ma_daily()` (erweitert, R24, A23):** zusätzlich je Ausleihe mit `ends_on < heute − 6 Monate` und `anonymized_at is null` (auch abgesagte): `person_id`, `borrower_name`, `borrower_email`, `note`, `cancel_reason` auf null, `anonymized_at = now()`. Stücke, Zeitraum und Status bleiben.

## B3. Rechte / RLS

| Rechtevorlage | Belegungsplan, freie Stücke, Auswertung | Namen und E-Mail der Ausleihenden, Liste der Ausleihen | Ausleihe anlegen, ändern, absagen; Anschaffungspreis |
|---|---|---|---|
| Materialausleihe (MA bearbeiten) | ja | ja | ja |
| Geschäftsstelle (MA verwalten) | ja | ja | ja |
| alle übrigen (MA lesen) | ja, „belegt“ ohne Namen | – | – |
| ohne Recht auf MA / `anon` | – | – | – |

- `ma_loans`: Policy `select` nur mit `ad_has_level('MA','edit')` (R29); `ma_loan_pieces`: `select` mit `ad_has_level('MA','read')` (enthält keine Personendaten). Keine Schreib-Policies (A8). `grant select` an `authenticated`, `revoke all … from public, anon`.
- Keine neue Rechtevorlage, keine neuen Startwerte (US-MA-23).

## B4. Zustände und Übergänge

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | reserviert | MA bearbeiten | alle Stücke im Zeitraum frei und nicht defekt/ausgesondert (R20, R21); Ausgabe ≥ heute (A18) |
| reserviert | reserviert (geändert) | MA bearbeiten | `ends_on >= heute` (A16); neue Belegung frei |
| reserviert | abgesagt | MA bearbeiten | `ends_on >= heute`; Bestätigung, Grund optional |
| reserviert, abgesagt | unkenntlich (Personendaten leer) | System (`ma_daily`) | `ends_on < heute − 6 Monate` (R24) |

Eine abgesagte Ausleihe lässt sich nicht wieder aktivieren [ANNAHME A27: neu anlegen].

## B5. Geschäftsregeln

- R19/R21/R27: Wenn ein Stück in einer anderen nicht abgesagten Ausleihe steckt, deren Zeitraum den neuen schneidet, dann wird nicht gespeichert („Stück Nr. KIG-03 ist vom 13.01. bis 20.01. schon ausgeliehen.“). Rückgabetag = Ausgabetag der nächsten ist erlaubt (Q-MA31). Gilt auch bei gleichzeitigen Speichervorgängen (Ausschlussbedingung).
- R20: Wenn ein Stück defekt oder ausgesondert ist, dann ist es nicht wählbar; in einer bestehenden Ausleihe bleibt es und wird als „Stück fällt aus“ markiert (R22, A19).
- R23/R30: Wenn „Aktive:r“, dann eine Person mit Ehrenamtsstatus „aktiv“; wenn „Mitglied“, dann Name und E-Mail-Adresse.
- R24: Wenn das Rückgabedatum mehr als 6 Monate zurückliegt, dann werden Personendaten und Bemerkungen geleert.
- R26: Wenn ein Anschaffungspreis negativ ist oder mehr als zwei Nachkommastellen hat, dann „Bitte gib einen Betrag ab 0 ein.“
- R28: Wenn das Rückgabedatum vorbei oder die Ausleihe abgesagt ist, dann ist sie nicht mehr änderbar.
- R29: Ohne MA bearbeiten liefert die Datenbank keine Namen oder E-Mail-Adressen.
- R31: Eine Ausleihe zählt in der Auswertung ab ihrem Ausgabedatum, wenn sie nicht abgesagt ist.
- R32: Wenn ein Material schon Ausleihen hat, dann kann es nicht gelöscht werden; seine Stücke werden ausgesondert.

## B6. Screens und Interaktionen

Unterseiten im Bereich „Materialausleihe“ mit Reitern **Bestand** (`/materialausleihe`, Teil A), **Belegungsplan** (`/materialausleihe/belegung`), **Ausleihen** (`/materialausleihe/ausleihen`, nur MA bearbeiten), **Auswertung** (`/materialausleihe/auswertung`). Zeitraum und Ansicht stehen in der URL (`?ansicht=4-wochen&datum=2027-01-13`; ältere Links mit `ansicht=monat` zeigen 4 Wochen), damit „zurück“ und Links funktionieren [A28].

**B6.1 Belegungsplan**
- Kopf: Umschalter „1 Woche“ / „4 Wochen“ (Standard) / „8 Wochen“; „‹“, „Heute“, „›“ (je eine Woche); Datumsfeld zum Springen; Anzeige des Zeitraums („21.12.2026 – 17.01.2027“); Filter Kategorie (Mehrfachauswahl) und Material (Suche, Mehrfachauswahl); Schalter „ausgesonderte zeigen“.
- Raster: Zeilen = Stücke gruppiert nach Kategorie → Material (→ Größe), Zeilenkopf „Material Nr. n (Größe)“ fixiert; Spalten = fortlaufende Tage ab 3 Tagen vor heute bzw. dem gewählten Tag, über Monatsgrenzen hinweg; darüber ein Monatsband („Dezember 2026 | Januar 2027“), am Monatswechsel ein Strich durch alle Zeilen; Tage mit Wochentag (bei 8 Wochen nur Tageszahl), Wochenenden schwach hinterlegt, heute markiert, vergangene Tage leicht schraffiert, Mittwoch (Übergabezeit) dezent hervorgehoben [A29]. Breite Ansicht wie die Tabellen (bis 1280 px, „Breiter anzeigen“ bis 1512 px), Zeilen im Wechsel hinterlegt, Zeile unter der Maus hervorgehoben. Belegungen als Balken über die Tage, beschriftet mit `borrower_label` bzw. „belegt“ und dem Zeitraum („13.01.–20.01.“, bei 8 Wochen nur im Tooltip); reicht ein Balken über den Rand, mit Pfeil und „seit …“ bzw. „bis …“; ausgefallene mit Warnsymbol und Text „Stück fällt aus“. Defekte Stücke mit Badge „defekt“.
- Klick auf einen Balken (MA bearbeiten): Ausleihe öffnen (B6.4). Klick auf freie Tage (MA bearbeiten): Zeitraum markieren (erster und letzter Tag) und „Ausleihe anlegen“ mit diesem Stück und Zeitraum.
- Mobil (375 px): Standard „1 Woche“, „8 Wochen“ nicht angeboten; das Raster scrollt innerhalb seines Rahmens waagrecht, der Zeilenkopf bleibt stehen (A24).
- Freie Stücke (US-MA-15): Feld „Zeitraum prüfen“ (von, bis) über dem Raster; dann je Material „frei x von y“ (je Größe) und Auswahlkästchen an freien Stücken; mit Auswahl „Ausleihe anlegen“.

**B6.2 Ausleihen (Liste, MA bearbeiten)**
- Tabelle bzw. Karten: Zeitraum, Ausleihende:r (mit „Aktive:r“/„Mitglied“), Stücke (z. B. „LVS-Gerät Test Nr. LVS-03, Lawinenschaufel Test Nr. LS-01“), Status, Hinweis „Stück fällt aus“. Filter: „laufend und künftig“ (Standard), „vergangen“, „abgesagte zeigen“; Suche nach Name. Schaltfläche „Ausleihe anlegen“.

**B6.3 Ausleihe anlegen / ändern (Seite `/materialausleihe/ausleihen/neu` bzw. `/:id`)**
- Abschnitt „Für wen?“: Umschalter „Aktive:r“ (Suchfeld mit Vorschlägen aus `ma_active_persons`, Anzeige Name und Funktion) / „Mitglied“ (Name, E-Mail).
- Abschnitt „Wann?“: Ausgabe, Rückgabe; Vorschlag Ausgabe = nächster Mittwoch, Rückgabe = Mittwoch danach (A18, frei änderbar).
- Abschnitt „Was?“ (Warenkorb): Liste der gewählten Stücke mit Entfernen; „Stück hinzufügen“ öffnet Auswahl Material → freie Stücke im Zeitraum (belegte und defekte ausgegraut mit Grund). Ändert sich der Zeitraum, werden nicht mehr freie Stücke markiert.
- Bemerkung. Speichern; Fehler am Feld bzw. am Stück.
- Beim Ändern zusätzlich: „Absagen“ (Bestätigung „Ausleihe absagen? Die Stücke werden wieder frei.“, Grund optional); abgesagte und vergangene Ausleihen nur lesend; angelegt/geändert am und von.

**B6.4 Ausleihe ansehen:** Wie B6.3 lesend, mit Hinweis „Stück fällt aus“ beim betroffenen Stück und Schaltfläche „Stück tauschen“ (öffnet B6.3).

**B6.5 Detail eines Materials (Ergänzung Teil A 6.4):** Spalte „Anschaffungspreis“ und Aktion „Anschaffungspreis eintragen“ für ausgewählte Stücke; je Stück „x Ausleihen, y Tage“ (laufendes Jahr) [A30]. Beim Zustand „defekt“/„ausgesondert“ für ein Stück mit künftiger Ausleihe zeigt der Dialog „Stück Nr. KIG-03 ist ab 13.01. ausgeliehen.“ (A19). Formular Material: beim Anlegen und Ergänzen von Stücken optional „Anschaffungspreis je Stück“.

**B6.6 Auswertung:** Zeitraum (Standard laufendes Kalenderjahr, Auswahl Jahr oder von–bis); Tabelle je Kategorie mit aufklappbaren Materialien: Stücke im Bestand, Ausleihen, ausgeliehene Tage, Ausleihen je Stück, Summe Anschaffungspreise (Hinweis „Preis fehlt bei n Stücken“); sortierbar nach jeder Spalte (A22). Ohne Namen.

**B6.7 Startseite:** Für MA bearbeiten zusätzlich „n Ausleihen mit ausgefallenem Stück“ mit Link zur Liste (gefiltert) (US-MA-19).

## B7. Schnittstellen

- EA: `ea_persons.volunteer_status`, Name und heute gültige Funktionen über `ma_active_persons` (nur lesend, security definer).
- AD: wie Teil A.
- Keine E-Mail (SC) in Iteration 1a.

## B8. Nicht-funktionale Anforderungen

- Belegungsplan Monat mit 300 Stücken lädt in unter 2 Sekunden (eine Abfrage `ma_occupancy` + Bestand) [A31].
- Bedienbar mit Tastatur: Balken als Schaltflächen mit Beschriftung (z. B. „Stück Nr. KIG-03, 13.01. bis 20.01., Paula Probe“); Farben nicht allein bedeutungstragend.
- Datenschutz: Namen nur für MA bearbeiten (RLS und Funktion); Löschung nach 6 Monaten per Job; keine Personendaten in der Auswertung.
- pgTAP für Ausschlussbedingung (inkl. Rückgabetag = Ausgabetag, eintägige Ausleihe, Absage gibt frei), alle Fehlercodes, Namen für lesen leer, Löschung mit festem Datum, Zählung.

## B9. Testdaten (Seed, Abschnitt MA, nur mit `SEED_WITH_MA=1`, relativ zu `current_date`)

| Nr. | Ausleihende:r | Stücke | Zeitraum | Besonderheit |
|---|---|---|---|---|
| L1 | Mitglied Paula Probe, paula.probe@example.test | LVS-Gerät Test LVS-01, Lawinenschaufel Test LS-01, Lawinensonde Test SO-01 | heute − 2 bis heute + 5 | laufend |
| L2 | Aktiver Erik Ehrenamt | Kindergurt KIG-03 (S), Helm Test HE-01 | nächster Mittwoch bis Mittwoch danach | künftig |
| L3 | Mitglied Paul Muster, paul.muster@example.test | LVS-Gerät Test LVS-02 | heute + 14 bis heute + 21 (Ausgabe am Rückgabetag von L4) | Kette Rückgabe = Ausgabe |
| L4 | Mitglied Petra Probe, petra.probe@example.test | LVS-Gerät Test LVS-02 | heute + 7 bis heute + 14 | vor L3 |
| L5 | Mitglied Paula Probe | Kindergurt KIG-02 (S, defekt) | heute + 10 bis heute + 12 | Stück fällt aus |
| L6 | Mitglied Peter Test, peter.test@example.test | Helm Test HE-02 | heute + 3 bis heute + 6 | abgesagt („Tour fällt aus“) |
| L7 | – (unkenntlich) | Steigeisen Test ST-01 | heute − 8 Monate bis heute − 7 Monate | bereits unkenntlich |
| L8 | Mitglied Paula Probe | Helm Test HE-04 | heute − 40 bis heute − 33 | vergangen, zählt in der Auswertung |

Erik Ehrenamt: fiktive Person ohne Zugang mit Ehrenamtsstatus „aktiv“ und einer Funktion, falls im Seed keine passende aktive Person besteht. Anschaffungspreise: Helm Test 40,00 €, LVS-Gerät Test 280,00 €, Kindergurt 45,00 €; die übrigen leer (Hinweis „Preis fehlt“).

## B10. Umsetzungs-Tasks

- [ ] B-T1: Migration `ma_loans` – Typen, `btree_gist`, `ma_pieces.purchase_price`, `ma_pieces_v` neu, Tabellen `ma_loans`, `ma_loan_pieces` mit Checks, Ausschlussbedingung, Indizes, RLS, Grants (US-MA-16, 20, 23)
- [ ] B-T2: Migration `ma_loan_functions` – `ma_active_persons`, `ma_save_loan`, `ma_cancel_loan`, `ma_occupancy`, `ma_failed_loans`, `ma_set_purchase_price`, `ma_add_pieces` (neu), `ma_piece_stats`, `ma_delete_material` (Sperre bei Ausleihen) (US-MA-11, US-MA-14 bis 21)
- [ ] B-T3: Migration `ma_daily_loans` – `ma_daily()` um die Löschung erweitern (US-MA-22)
- [ ] B-T4: pgTAP `9xx_ma_loans_*.test.sql` nach B8 (US-MA-14 bis 23)
- [ ] B-T5: Seed nach B9 (US-MA-23)
- [ ] B-T6: Frontend Reiter und Routen; Belegungsplan Woche/Monat mit Navigation, Filtern, Balken, mobil (US-MA-14)
- [ ] B-T7: Frontend freie Stücke im Zeitraum und Auswahl (US-MA-15)
- [ ] B-T8: Frontend Ausleihe anlegen/ändern/absagen mit Personensuche und Warenkorb, Liste der Ausleihen (US-MA-16, 17, 18)
- [ ] B-T9: Frontend Hinweis „Stück fällt aus“ im Plan, in der Ausleihe, im Zustand-Dialog und auf der Startseite (US-MA-19)
- [ ] B-T10: Frontend Anschaffungspreis im Detail und im Materialformular (US-MA-20)
- [ ] B-T11: Frontend Auswertung und Zählung je Stück (US-MA-21)
- [ ] B-T12: Anleitung Teil „Materialausleihe“ ergänzen (Belegungsplan, Ausleihen, Auswertung), Screenshots, Ablaufbild, Unterversion bzw. Version nach CLAUDE.md
- [ ] B-T13: Abnahme-Test Iteration 1a in `abnahme-test.md`

## B11. Annahmen und offene Punkte

Bestätigt vom Product Owner (22.12.2026): A15 bis A24 aus 02-stories.md.

Annahmen dieser Spec (bestätigt 22.12.2026):

| Nr. | Annahme | Abschnitt |
|---|---|---|
| A25 | Doppelbelegung verhindert eine Ausschlussbedingung in der Datenbank (sicher auch bei gleichzeitigem Speichern). | B2.2 |
| A26 | Wird ein ausgesondertes Stück nach 5 Jahren gelöscht (Teil A, A9), fallen seine Zeilen in `ma_loan_pieces` mit weg; die Ausleihe selbst bleibt. | B2.2 |
| A27 | Eine abgesagte Ausleihe lässt sich nicht wieder aktivieren; sie wird neu angelegt. | B4 |
| A28 | Ansicht und Datum des Belegungsplans stehen in der Adresszeile (Links teilbar, „zurück“ funktioniert). | B6 |
| A29 | Mittwoch (Übergabezeit) ist im Plan dezent hervorgehoben; Wochenenden schwach hinterlegt. | B6.1 |
| A30 | Im Detail eines Materials zeigt jedes Stück seine Ausleihen und Tage im laufenden Jahr. | B6.5 |
| A31 | Mengengerüst: bis 300 Stücke im Monatsplan, Zeitraum je Abfrage höchstens drei Monate. | B2.3, B8 |
| A32 | Iteration 1a wird in zwei Pull Requests umgesetzt wie der MVP: Datenbank (B-T1 bis B-T5), dann Oberfläche mit Anleitung (B-T6 bis B-T13). | B10 |

Ergänzt und bestätigt am 23.12.2026:

| Nr. | Annahme | Abschnitt |
|---|---|---|
| A33 | Auch eine künftige oder abgesagte Ausleihe sperrt das Löschen eines Materials (R32). | B2.3 |

Offen: Q-MA35 Aufbau eines Pakets (vor Iteration 1c); Q-MA20 Gebühr gemischter Zeiträume (vor Iteration 1b); Q-MA6 bis Q-MA9, Q-MA15, Q-MA16 (später).
