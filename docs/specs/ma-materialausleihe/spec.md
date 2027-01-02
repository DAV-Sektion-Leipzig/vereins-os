# Spec: Materialausleihe (MA)

Teil A: MVP Bestand (umgesetzt) · Teil B: Iteration 1a – Belegungsplan und Ausleihen (umgesetzt) · Teil C: Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution (umgesetzt) · Teil D: Iteration 2 – Homepage

Version: 0.10 · Status: Teil A Ready (freigegeben 22.12.2026), Teil B Ready (freigegeben 22.12.2026), Teil C Ready (freigegeben 25.12.2026), Teil D Ready (freigegeben 31.12.2026) · Stand: 02.01.2027 · Product Owner: Toni Werner
Stories: docs/specs/ma-materialausleihe/02-stories.md (US-MA-01 bis US-MA-13, v0.2)
Grundlage: 00-steckbrief.md v1.0, 01-erhebung.md v0.5 (Regeln R1–R7), 02-stories.md v0.2 (R8–R18, Annahmen A1–A7 bestätigt am 22.12.2026), rollen.md v1.5, glossar.md v1.13 (Abschnitt „Materialausleihe“), tech-stack.md, spec.md AD (Module, Rechtevorlagen, `ad_has_level`, Muster der Modul-Migrationen wie `ad_tk_module`), spec.md SC (Muster „Schreiben nur über Funktionen“).
Änderungen v0.10: Teil D: Versand der E-Mails jede Minute, Hinweis auf der Seite angepasst (Product Owner 02.01.2027).
Änderungen v0.9: Teil D – Iteration 2 (US-MA-37 bis US-MA-44) mit Annahmen A67 bis A75, bestätigt vom Product Owner 31.12.2026.
Änderungen v0.8: Teil C – Iteration 1b (US-MA-24 bis US-MA-36) mit Annahmen A48 bis A57, bestätigt vom Product Owner 25.12.2026; Teil A: eine Ausleihgebühr für 3 Wochen (`loan_fee`) statt `fee_day` und `fee_week` (Auftrag Product Owner 25.12.2026; umgesetzt mit Migration `20270103000800`).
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
| loan_fee | numeric(8,2) | nein | – | Ausleihgebühr für 3 Wochen, ≥ 0 (R5, R8, A6); beim Speichern Pflicht, leer nur bei Material von vor der Umstellung („noch nicht eingetragen“) |
| fee_day, fee_week | numeric(8,2) | nein | – | ungenutzt seit der Umstellung, werden später entfernt |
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
| `ma_save_material(p_id uuid, p_category uuid, p_name text, p_description text, p_loan_fee numeric, p_deposit numeric, p_interval int, p_sizes jsonb) returns uuid` | edit | anlegen oder ändern. `p_sizes` = Liste `{id?, name, numbers}` (`numbers` = Nummern der neuen Stücke); ohne Größen ein Eintrag mit `name = null`. Beim Anlegen muss jede Größe mindestens eine Nummer haben (`MA_COUNT_REQUIRED`). Neue Stücke über `ma_add_pieces`. Größe entfernen nur ohne Stücke im Bestand (`MA_SIZE_IN_USE`); ausgesonderte Stücke einer entfernten Größe behalten die Größe [ANNAHME: Größe wird nur ausgeblendet, `sort_order = -1`]. Wechsel von „ohne Größen“ zu „mit Größen“ nur, solange alle Stücke ausgesondert sind (`MA_SIZES_LOCKED`) [ANNAHME]. `MA_NAME_TAKEN`, `MA_VALUE_INVALID` |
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
- R5/R8: Wenn Name, Kategorie oder Ausleihgebühr fehlt oder ein Betrag negativ ist oder mehr als zwei Nachkommastellen hat, dann wird nicht gespeichert („Bitte gib … an.“ bzw. „Bitte gib einen gültigen Betrag ein.“).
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
- Zeigt: Suchfeld („Material suchen“, durchsucht Name, Kategorie, Beschreibung, ohne Groß-/Kleinschreibung); Filter Kategorie (Mehrfachauswahl), „nur verfügbare“, „Prüfung fällig“, „ausgesondertes Material anzeigen“. Je Material eine Zeile (Desktop: Tabelle; mobil: Karte) mit Foto (Vorschau, sonst Platzhalter), Name, Kategorie, „verfügbar x von y“, Größen mit „verfügbar x von y“, Ausleihgebühr, Kaution, Hinweis zur Prüfung (Badge „überfällig“ rot, „bald fällig“ gelb, „nicht geprüft“ grau mit Anzahl der Stücke). Sortierung: Kategorie, dann Name.
- Aktionen (MA bearbeiten): „Material anlegen“, „Kategorien“ (Dialog). Klick auf eine Zeile öffnet das Detail.
- Leer: „Es ist noch kein Material angelegt.“ (mit „Material anlegen“, wenn berechtigt); ohne Treffer: „Kein Material passt zu deiner Suche.“ (R17).

**6.2 Kategorien (Dialog)**
- Liste mit Anzahl der Materialien; anlegen, umbenennen (inline), löschen (nur leere, mit Bestätigung).

**6.3 Material anlegen / bearbeiten (Seite `/materialausleihe/neu` bzw. `/materialausleihe/:id/bearbeiten`)**
- Felder: Name, Kategorie (Auswahl, mit „neue Kategorie“), Beschreibung, Ausleihgebühr (Hinweis „gilt für 3 Wochen“), Kaution (optional), Prüfabstand in Monaten (optional, Hinweis „leer = keine Prüfung“), Schalter „hat Größen“; ohne Größen: „Nummern der Stücke“ (je Stück ein Feld, „Stück hinzufügen“, Enter legt das nächste Feld an, eine eingefügte Liste verteilt sich auf mehrere Felder, Anzeige „x neue Stücke“); mit Größen: je Größe Name und darunter die Nummern ihrer Stücke, „Größe hinzufügen“, Reihenfolge per Pfeilen. Eine doppelte Nummer in der Eingabe oder bei diesem Material meldet schon das Formular.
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

| Nr. | Material | Kategorie | Größen / Nummern | Ausleihgebühr, Kaution | Prüfabstand | Besonderheit |
|---|---|---|---|---|---|---|
| 1 | Kindergurt | Klettergurt | S: KIG-01–03, L: KIG-04–08 | 10,00 €, 50,00 € | 12 | KIG-02 defekt („Schnalle klemmt“); KIG-04 letzte Prüfung heute − 11,5 Monate (bald fällig) |
| 2 | Erwachsenengurt | Klettergurt | S: EG-01–02, M: EG-03–06, L: EG-07–10 | 10,00 €, 50,00 € | 12 | EG-01 letzte Prüfung heute − 13 Monate (überfällig); übrige geprüft heute − 2 Monate |
| 3 | Helm Test | Helm | ohne Größen: HE-01–05 | 10,00 €, 50,00 € | 12 | HE-03 ausgesondert („Riss in der Schale“); HE-05 ohne Prüfung (nicht geprüft) |
| 4 | LVS-Gerät Test | LVS-Gerät | ohne Größen: LVS-01–04 | 25,00 €, 240,00 € | 12 | Zusatzfeld „Seriennummer“ (Text) mit SN-TEST-0001 bis -0004; Zusatzfeld „Batterie gewechselt“ (Datum) bei LVS-01 |
| 5 | Lawinenschaufel Test | Lawinenschaufel | ohne Größen: LS-01–04 | 10,00 €, keine | – | keine Prüfung |
| 6 | Lawinensonde Test | Lawinensonde | ohne Größen: SO-01–04 | 10,00 €, keine | – | |
| 7 | Steigeisen Test | Steigeisen | ohne Größen: ST-01–03 | 15,00 €, 100,00 € | 24 | Zusatzfeld „Bindung“ (Text) |
| 8 | Klettersteigset Test | Klettersteigset | ohne Größen: KS-01–04 | 15,00 €, 100,00 € | 12 | Anschaffung heute − 3 Jahre |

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

Offen: Q-MA35 Aufbau eines Pakets (vor Iteration 1c); Q-MA6 bis Q-MA9, Q-MA15, Q-MA16 (später).

# Teil C: Iteration 1b – Ausgabe, Rücknahme, Gebühr und Kaution

Version: 0.8 · Status: Ready (freigegeben 25.12.2026, Annahmen A48–A57 bestätigt) · Stand: 25.12.2026
Stories: 02-stories.md v0.9 (US-MA-24 bis US-MA-36, Regeln R46–R51)
Grundlage: 01-erhebung.md v0.14 Abschnitt H (R33–R44), Ausleihordnung (Vorstandsbeschluss 11.03.2025), Preisliste (Stand 01.01.2026), glossar.md v1.20, Teil A und B dieser Spec (umgesetzt), spec.md SC v0.7 (Abschnitt 14).

Es gelten alle Festlegungen aus Teil A und B (Schema `public`, Präfix `ma_`, RLS, Schreiben nur über Funktionen, Fehler `MA_…`). „Heute“ ist `public.ad_today()`.

## C1. Ziel und Scope

**Ziel:** Ehrenamtliche geben Material in der Übergabezeit am Handy aus und nehmen es zurück. Das Modul berechnet Gebühr, Kaution und Überziehungsgebühr, zeigt Fälliges und Überfälliges, erinnert per E-Mail und sagt der Geschäftsstelle, was zurückzuzahlen ist.

**Im Scope:** US-MA-24 bis US-MA-36.

**Nicht im Scope:** Gruppen der Sektion als eigene Art der Ausleihe (Product Owner 25.12.2026; R45), Pakete (1c), einzelne Rückgabe (Q-MA47), Homepage (Iteration 2), Online-Zahlung (Iteration 3), Abgleich mit dem Bankkonto oder DATEV, Quittung, Mahnverfahren, Schadenersatz über die Kaution hinaus.

## C2. Datenmodell

### C2.1 Typen (eigene Migration vor der ersten Verwendung)

| Typ | neue Werte (Oberfläche) |
|---|---|
| `ma_loan_status` | `issued` (ausgegeben), `returned` (zurückgegeben) |
| `ma_borrower_kind` | `family` (Familie einer/eines Aktiven); erfasst wie `member` |

### C2.2 Tabellen

**`ma_loans`** – neue Spalten

| Spalte | Typ | Beschreibung |
|---|---|---|
| issued_on, issued_by | date, uuid | tatsächliche Ausgabe; Pflicht ab `issued` |
| returned_on, returned_by | date, uuid | tatsächliche Rücknahme, `>= issued_on`; Pflicht bei `returned` |
| fee_manual, fee_manual_base, fee_reason | numeric(8,2), numeric(8,2), text | Ausleihgebühr von Hand, der dabei berechnete Betrag, Grund (Pflicht, bis 500 Zeichen) |
| deposit_manual, deposit_manual_base, deposit_reason | numeric(8,2), numeric(8,2), text | Kaution von Hand, höchstens der berechnete Betrag (R39) |
| fee, deposit | numeric(8,2) | bei der Ausgabe festgehalten (R36); `fee` wächst mit Verlängerungen; bis zur Ausgabe leer |
| fee_paid, fee_paid_on | numeric(8,2) default 0, date | bestätigter Eingang für Ausleih- und Überziehungsgebühr |
| deposit_paid, deposit_paid_on | numeric(8,2) default 0, date | bestätigter Eingang der Kaution |
| late_fee_calc, late_fee, late_fee_reason | numeric(8,2), numeric(8,2), text | Überziehungsgebühr berechnet und festgesetzt; Grund bei Abweichung |
| retained, retained_reason | numeric(8,2) default 0, text | Einbehalt für Schaden oder Verlust |
| released_at, released_by | timestamptz, uuid | Kaution freigegeben |
| refund_amount, refunded_on, refunded_by | numeric(8,2), date, uuid | Rückzahlung bestätigt |

Personenspalten verweisen auf `auth.users`, `on delete set null`. Alle Beträge ≥ 0. Der Check `ma_loans_borrower` behandelt `family` wie `member`. `ma_loans` ist nur mit MA bearbeiten lesbar; das gilt damit auch für alle Beträge.

**`ma_loan_charges`** – Beträge je Stück, festgehalten bei der Ausgabe

| Spalte | Typ | Beschreibung |
|---|---|---|
| loan_id, piece_id | uuid | PK; FK `ma_loans` und `ma_pieces`, `on delete cascade` |
| unit_fee | numeric(8,2) | Ausleihgebühr des Materials für 3 Wochen zum Zeitpunkt der Ausgabe, Grundlage für Verlängerungen |
| fee_calc | numeric(8,2) | berechnete Ausleihgebühr des Stücks |
| income | numeric(8,2) | Anteil des Stücks an `ma_loans.fee` für die Auswertung (A45) |

Eigene Tabelle, weil `ma_loan_pieces` mit MA lesen lesbar ist, Beträge einer Ausleihe aber nicht.

**`ma_loan_mails`** – versendete Erinnerungen (kein Doppelversand, auch nach der Löschung im Postausgang)

| Spalte | Typ | Beschreibung |
|---|---|---|
| loan_id, reference_on, step | uuid, date, text | PK; Bezugsdatum = Rückgabedatum bzw. Ausgabedatum bei `not_collected`; Schritte siehe C5.4 |
| outbox_id | uuid | Eintrag im Postausgang, ohne FK (dort nach 90 Tagen gelöscht) |
| result | text | `queued`, `no_email`, `rejected` |
| created_at | timestamptz | |

**`ma_settings`** – genau eine Zeile

| Spalte | Typ | Startwert |
|---|---|---|
| late_fee_rate | numeric(8,2) | 5,00 (Überziehungsgebühr pro Teil und Tag) |
| handover_text | text, 1–120 Zeichen | „mittwochs in der Geschäftsstelle“ |
| office_email | text | geschaeftsstelle@dav-leipzig.de |

**`ma_loan_pieces`** bleibt unverändert. Bei der Rücknahme wird `ends_on` auf das frühere der beiden Daten gesetzt (geplante oder tatsächliche Rückgabe). Bei verspäteter Rückgabe bleibt es beim geplanten Datum, damit eine schon bestehende Reservierung die Ausschlussbedingung nicht verletzt. Das tatsächliche Datum steht in `ma_loans.returned_on`.

### C2.3 Funktionen

Alle `security definer`, `set search_path = ''`, `grant execute` nur an `authenticated`, Rechteprüfung mit `ma_require`. Jede schreibende Funktion sperrt zuerst die Ausleihe (`for update`) und prüft dann den Zustand; ein zweiter gleichzeitiger Aufruf bekommt `MA_LOAN_LOCKED`.

| Funktion | Recht | Wirkung |
|---|---|---|
| `ma_loan_quote(p_kind, p_starts date, p_ends date, p_pieces uuid[])` → je Stück `fee`, `deposit`, `fee_missing` | edit | Berechnung nach C5.1 für das Formular, ohne zu speichern |
| `ma_loan_finance(p_loans uuid[])` → `fee_calc`, `fee_due`, `deposit_calc`, `deposit_due`, `fee_missing`, `open_amount`, `refund_amount`, `is_settled` | edit | Beträge je Ausleihe nach C5.1 und C5.2; einzige Stelle, an der gerechnet wird |
| `ma_save_loan(…)` (Signatur wie bisher) | edit | nimmt `family` an; ändert reservierte Ausleihen auch nach dem Rückgabedatum, dann nur mit neuem Zeitraum (`MA_LOAN_EXPIRED`); bestätigte Eingänge bleiben; Beträge von Hand verfallen nach C5.1 |
| `ma_cancel_loan(…)` (wie bisher) | edit | sagt reservierte Ausleihen auch nach dem Rückgabedatum ab; Eingänge werden zur Rückzahlung (C5.2) |
| `ma_set_loan_amounts(p_id, p_fee, p_fee_reason, p_deposit, p_deposit_reason)` | edit | Beträge von Hand; null = wieder berechnet. Ohne Grund `MA_REASON_REQUIRED`; Kaution über dem berechneten Betrag `MA_DEPOSIT_TOO_HIGH`. Nach der Ausgabe nur noch die Gebühr, nach erledigter Rückzahlung nichts mehr |
| `ma_confirm_receipt(p_id, p_kind text, p_on date)` | edit | `fee` oder `deposit`: setzt den Eingang auf den fälligen Betrag, nie niedriger als bisher; ab `reserved` möglich |
| `ma_undo_receipt(p_id, p_kind text)` | edit | nimmt eine Bestätigung zurück; nur im Zustand `reserved` |
| `ma_issue_loan(p_id, p_on date, p_pieces uuid[])` | edit | Ausgabe nach C5.3; `p_pieces` = abgehakte Stücke |
| `ma_extend_loan(p_id, p_ends date)` | edit | verlängert; nur `issued` und `ends_on >= heute` (`MA_LOAN_OVERDUE`), neues Datum später als das alte (`MA_DATE_ORDER`), Stücke frei (`MA_PIECE_TAKEN`) |
| `ma_return_loan(p_id, p_on date, p_pieces jsonb, p_late_fee numeric, p_late_fee_reason text)` | edit | Rücknahme nach C5.3; `p_pieces` = je Stück `piece_id`, `condition`, `note` |
| `ma_release_deposit(p_id, p_retained numeric, p_reason text)` | edit | Kaution freigeben, ganz oder mit Einbehalt |
| `ma_confirm_refund(p_id, p_on date)` | manage | hält Betrag, Datum und Person der Rückzahlung fest |
| `ma_reset_issue(p_id)`, `ma_reset_return(p_id)` | edit | Zurücksetzen nach C4 |
| `ma_occupancy(…)` | read | zusätzlich `is_issued`, `is_overdue` (nur mit MA bearbeiten, sonst null); überfällige Ausleihen reichen bis heute |
| `ma_failed_loans()` | edit | zusätzlich Reservierungen, deren Stück aus einer überfälligen Ausleihe noch nicht zurück ist; Spalte `reason` (`condition`, `not_back`) |
| `ma_loan_todo()` → Anzahl `overdue`, `due_today`, `issue_today`, `not_collected`, `refunds` | edit | Startseite und Kopf der Liste |
| `ma_piece_stats(p_from, p_to)` | read | zählt `issued` und `returned` nach `starts_on`; Tage bis zur tatsächlichen Rückgabe bzw. bis heute; neu `income` (Zeitraum) und `income_total` (gesamt) |
| `ma_save_settings(p_rate, p_handover, p_office_email)` | manage | Einstellungen ändern |
| `ma_reminders()` | – (nur Cron) | Erinnerungen nach C5.4 |

`ma_taken_detail` behandelt Stücke einer überfälligen Ausleihe zusätzlich als belegt bis einschließlich heute.

### C2.4 Fehlercodes

| Code | Text in der Oberfläche |
|---|---|
| `MA_REASON_REQUIRED` | „Bitte gib einen Grund an.“ |
| `MA_DEPOSIT_TOO_HIGH` | „Die Kaution kann nicht höher sein als {Betrag}.“ |
| `MA_FEE_MISSING` | „Beim Material {Name} fehlt die Ausleihgebühr.“ |
| `MA_PIECES_UNCHECKED` | Ausgabe: „Bitte hake alle Stücke ab.“ · Rücknahme: „Bitte prüfe alle Stücke.“ |
| `MA_PAYMENT_MISSING` | „Bitte bestätige zuerst, dass Gebühr und Kaution eingegangen sind.“ |
| `MA_PIECE_NOT_BACK` | „Stück {Nr.} ist noch nicht zurück.“ |
| `MA_DATE_FUTURE` | „Das Datum kann nicht in der Zukunft liegen.“ |
| `MA_LOAN_EXPIRED` | „Der Zeitraum ist vorbei. Bitte wähle einen neuen.“ |
| `MA_LOAN_OVERDUE` | „Diese Ausleihe ist überfällig und lässt sich nicht mehr verlängern.“ |
| `MA_RETAINED_TOO_HIGH` | „Du kannst höchstens {Betrag} einbehalten.“ |
| `MA_NOTHING_TO_REFUND` | „Hier ist nichts zurückzuzahlen.“ |
| `MA_RESET_LOCKED` | „Das lässt sich nicht mehr zurücksetzen.“ |

## C3. Rechte / RLS

| Rechtevorlage | Beträge, Listen, ausgeben, verlängern, zurücknehmen, Kaution freigeben, zurücksetzen | Rückzahlung bestätigen, Einstellungen | Auswertung mit Einnahmen |
|---|---|---|---|
| Materialausleihe (MA bearbeiten) | ja | Rückzahlungen nur sehen | ja |
| Geschäftsstelle (MA verwalten) | ja | ja | ja |
| alle übrigen (MA lesen) | – | – | ja, Summen ohne Namen |

- `ma_loan_charges`, `ma_loan_mails`, `ma_settings`: RLS, Policy `select` mit `ad_has_level('MA','edit')`, keine Schreib-Policies, `grant select` nur an `authenticated`.
- Keine neue Rechtevorlage, keine neuen Startwerte.

## C4. Zustände und Übergänge

| Von | Nach | Bedingung |
|---|---|---|
| reserviert | reserviert (verschoben oder geändert) | auch nach Ausgabe- oder Rückgabedatum, dann mit neuem Zeitraum; Eingänge bleiben |
| reserviert | ausgegeben | C5.3 |
| reserviert | abgesagt | jederzeit; Eingänge werden zurückgezahlt |
| ausgegeben | ausgegeben (verlängert) | Rückgabedatum nicht vorbei |
| ausgegeben | zurückgegeben | alle Stücke geprüft |
| ausgegeben | reserviert (zurückgesetzt) | jederzeit; festgehaltene Beträge werden verworfen, Eingänge bleiben |
| zurückgegeben | ausgegeben (zurückgesetzt) | keine Rückzahlung bestätigt und Stücke bis zum geplanten Rückgabedatum nicht neu vergeben, sonst `MA_RESET_LOCKED`; Überziehungsgebühr, Einbehalt und Freigabe werden geleert, geänderte Zustände der Stücke bleiben |

Hinweise statt Zustände: **nicht abgeholt** = reserviert und Ausgabedatum vor heute; **überfällig** = ausgegeben und Rückgabedatum vor heute.

Stand der Kaution, aus den Feldern abgeleitet: keine → offen → erhalten → freigegeben → zurückgezahlt.

## C5. Geschäftsregeln

### C5.1 Gebühr und Kaution

- Tage = Rückgabedatum − Ausgabedatum (R33). Anzahl Gebühren = Tage / 21, aufgerundet, mindestens 1 (R34).
- Je Stück: Ausleihgebühr des Materials × Anzahl Gebühren; Kaution des Materials, leer = 0.

| Art | Ausleihgebühr | Kaution | Überziehungsgebühr |
|---|---|---|---|
| Mitglied | ja | ja | ja |
| Familie einer/eines Aktiven | ja | nein | ja |
| Aktive:r | nein | nein | ja |

- Bis zur Ausgabe wird immer aktuell gerechnet; ab der Ausgabe gelten `fee`, `deposit` und `unit_fee` (R36).
- Fehlt die Ausleihgebühr eines Materials, gilt „Ausleihgebühr fehlt“. Die Ausgabe ist dann gesperrt (`MA_FEE_MISSING`), außer bei Aktiven oder mit einem Betrag von Hand.
- Ein Betrag von Hand gilt, solange der berechnete Betrag gleich bleibt (`fee_manual_base`, `deposit_manual_base`); sonst wird er geleert und die Oberfläche weist darauf hin (A38, A51).
- Verlängerung: zusätzliche Gebühr = berechnete Gebühr für den neuen Zeitraum minus berechnete Gebühr für den alten. Sie kommt zu `fee` hinzu; ein Betrag von Hand bleibt so erhalten.
- Überziehungsgebühr = Tage nach dem Rückgabedatum × Anzahl Stücke × `late_fee_rate` (R38).

### C5.2 Offener Betrag und Rückzahlung

- Forderung = `fee` + `late_fee` + `retained`; bei „abgesagt“ 0.
- Eingänge = `fee_paid` + `deposit_paid`.
- **Offener Betrag**, mindestens 0: Bis zur Freigabe der Kaution `fee` + `late_fee` − `fee_paid`, damit sich der Eingang noch bestätigen lässt; danach Forderung − Eingänge.
- **Rückzahlung** = Eingänge − Forderung, mindestens 0; sie wird fällig mit „Kaution freigeben“, bei „abgesagt“ und ohne Kaution sofort. Mit der Freigabe wird ein noch offener Betrag so automatisch mit der Kaution verrechnet (A50).
- Einbehalt höchstens Eingänge − `fee` − `late_fee`, mit Grund (R40, R49).
- **Erledigt** = zurückgegeben oder abgesagt, kein offener Betrag und Rückzahlung bestätigt oder 0.

| Beispiel Paula (Gebühr 45 €, Kaution 360 €, beides eingegangen) | Rückzahlung |
|---|---|
| pünktlich, alles in Ordnung | 360,00 € |
| Schaden 20 € | 340,00 € |
| 3 Tage zu spät, 45 € nicht überwiesen | 315,00 € |
| vor der Ausgabe abgesagt | 405,00 € |

### C5.3 Ausgabe und Rücknahme

- **Ausgabe:** Datum höchstens heute und höchstens das Rückgabedatum; `starts_on` wird auf dieses Datum gesetzt, die Stücke müssen im neuen Zeitraum frei sein. Alle Stücke abgehakt, keines defekt, ausgesondert oder in einer anderen noch nicht zurückgegebenen Ausleihe; Gebühr und Kaution vollständig eingegangen. Danach werden `fee`, `deposit` und `ma_loan_charges` geschrieben.
- **Tausch bei der Ausgabe:** über `ma_save_loan`; auch bei einer nicht abgeholten Ausleihe, solange das Rückgabedatum nicht vorbei ist, ohne den Zeitraum zu ändern.
- **Rücknahme:** Datum zwischen Ausgabe und heute; je Stück genau ein Eintrag. Ein geänderter Zustand wird wie in Teil A im Verlauf gespeichert, mit Pflicht-Bemerkung bei defekt und ausgesondert (R12). „Verloren“ ist in der Oberfläche eine eigene Auswahl und wird als ausgesondert mit der Bemerkung „verloren“ gespeichert. Überziehungsgebühr nach C5.1; ein anderer Betrag braucht einen Grund.
- Frühere Rückgabe: keine Erstattung der Ausleihgebühr; die Stücke sind sofort frei.

### C5.4 E-Mails

Cron `ma_reminders` täglich um 07:00 UTC (8 bzw. 9 Uhr). Voraussetzung ist die Erweiterung im Schnittstellen-Connector (spec.md SC Abschnitt 14).

| Schritt | Wann | An wen | Inhalt |
|---|---|---|---|
| `not_collected` | 1 Tag nach dem Ausgabedatum, wenn noch reserviert | ausleihende Person | Material liegt noch bereit; wird es noch gebraucht? Bitte melden, dann wird der Zeitraum verschoben |
| `before_return` | 2 Tage vor Rückgabe | ausleihende Person | Rückgabedatum, Stücke, Übergabezeit |
| `overdue_1` | 1 Tag überfällig | ausleihende Person | Bitte um Rückgabe, Hinweis auf die Überziehungsgebühr |
| `overdue_8`, `overdue_15`, `overdue_22` | 8, 15 und 22 Tage überfällig | ausleihende Person | erneute Erinnerung |
| `office_7` | 7 Tage überfällig | `office_email` | bitte nachfassen, Link zur Ausleihe, ohne Namen |

- Je Ausleihe, Bezugsdatum und Schritt höchstens eine E-Mail (`ma_loan_mails`). Nach Verlängern oder Verschieben gelten die Schritte für das neue Datum.
- Ausgefallener Tag: An die ausleihende Person geht nur der letzte fällige Schritt. `before_return` wird bis zum Rückgabedatum nachgeholt, `not_collected`, solange der Zeitraum nicht vorbei ist.
- `before_return` entfällt, wenn zwischen Ausgabe und Rückgabe weniger als 2 Tage liegen.
- Empfänger: Mitglied und Familie über die Adresse der Ausleihe, Aktive über die Person (R5 SC). Ohne Adresse: `result = 'no_email'` und Hinweis an der Ausleihe.
- Vorlagen: Anlässe `ma_loan_not_collected`, `ma_loan_before_return`, `ma_loan_overdue`, `ma_loan_overdue_office`; änderbar im Schnittstellen-Connector. Platzhalter `rueckgabe`, `ausgabe`, `stuecke`, `uebergabezeit`, `satz`, `kontakt` (= `office_email`); `link` nur bei `ma_loan_overdue_office`. Kein Name in den E-Mails.

### C5.5 Löschung (R24, R42)

`ma_daily` leert die Personendaten 6 Monate nach dem Stichtag, nur wenn die Ausleihe erledigt ist (C5.2):
- zurückgegeben: spätestes Datum aus Rücknahme, letztem Eingang, Freigabe und Rückzahlung;
- abgesagt: geplantes Rückgabedatum oder Rückzahlung, je nachdem, was später ist;
- reserviert und nie abgeholt: geplantes Rückgabedatum, aber nur ohne bestätigten Eingang.

Zusätzlich zu Teil B werden `fee_reason`, `deposit_reason`, `late_fee_reason` und `retained_reason` geleert. Beträge bleiben.

## C6. Screens und Interaktionen

**C6.1 Ausleihen (Liste, Ergänzung B6.2):** Oben Abschnitte „überfällig“, „heute zurück“, „heute auszugeben“, „nicht abgeholt“ mit Anzahl; leere Abschnitte entfallen, ohne Einträge „Heute steht nichts an.“ Darunter die bisherige Liste mit Status und offenem Betrag; Filter zusätzlich „offene Beträge“ und „Kaution zurückzuzahlen“.

**C6.2 Formular (Ergänzung B6.3):** „Für wen?“ mit „Mitglied“, „Aktive:r“, „Familie einer/eines Aktiven“; bei „Aktive:r“ der Hinweis „Nur für die Person selbst. Für andere Aktive lege eine eigene Ausleihe an.“ Neuer Abschnitt „Kosten“: je Stück und als Summe Ausleihgebühr und Kaution, sofort aktualisiert.

**C6.3 Ausleihe ansehen (Ergänzung B6.4):** Abschnitt „Kosten“ mit Beträgen, Eingängen („eingegangen am …“ oder Schaltfläche „Eingang bestätigen“), „Betrag ändern“ mit Grund, offenem Betrag und Stand der Kaution. Hauptaktion je nach Zustand: „Ausgeben“, „Zurücknehmen“, „Kaution freigeben“ oder „Rückzahlung bestätigen“. Weitere Aktionen: „Ändern“, „Verlängern“, „Absagen“, „Zurücksetzen“. Bei „nicht abgeholt“: „Verschieben“ und Datum der Nachfrage per E-Mail. Hinweise zu E-Mails, die nicht zugestellt wurden.

**C6.4 Ausgeben (Seite, mobil zuerst):** Stücke zum Abhaken mit Nummer, je Stück „tauschen“; Eingänge bestätigen; Datum (heute vorbelegt); „Ausgeben“ fest am unteren Rand.

**C6.5 Zurücknehmen (Seite, mobil zuerst):** je Stück der Zustand mit „unverändert“ als erster Wahl, „verloren“, Bemerkung; darunter Datum und, falls verspätet, Überziehungsgebühr mit Rechenweg („3 Tage × 3 Stücke × 5,00 €“) und „ändern“. Danach direkt weiter zu „Kaution freigeben“.

**C6.6 Verlängern und Verschieben (Dialoge):** neues Datum, Vorschau „zusätzlich 45,00 €“ bzw. „keine weiteren Kosten“, Meldung bei belegten Stücken mit Link zum Tauschen. Verschieben schlägt den nächsten Mittwoch und dieselbe Dauer vor.

**C6.7 Kaution zurückzuzahlen (`/materialausleihe/rueckzahlungen`, MA bearbeiten):** Name, Zeitraum, Rückzahlung mit Rechenweg, freigegeben am; „zurückgezahlt“ mit Datum nur für MA verwalten. Text oben: „Die Bankverbindung findest du in der eingegangenen Überweisung.“

**C6.8 Belegungsplan:** ausgegebene Ausleihen als ausgefüllter Balken, reservierte wie bisher; überfällige bis heute mit Zeichen und Text „überfällig“. Ohne MA bearbeiten weiter nur „belegt“.

**C6.9 Auswertung:** Spalten „Einnahmen“ (Zeitraum) und „Überschuss“ (alle Einnahmen minus Anschaffungspreis), ohne Preis „Preis fehlt“.

**C6.10 Startseite (MA bearbeiten):** „n Ausleihen überfällig“; für MA verwalten zusätzlich „n Kautionen zurückzuzahlen“.

**C6.11 Einstellungen (MA verwalten, Dialog auf der Seite Ausleihen):** Überziehungsgebühr pro Teil und Tag, Übergabezeit, Adresse der Geschäftsstelle.

Solange die Migration in TEST fehlt, zeigt die Vorschau `LoadFailed`, ohne Absturz.

## C7. Schnittstellen

- **SC:** neue Funktion `sc_mail_enqueue_address` (spec.md SC Abschnitt 14); das Modul MA muss im Schnittstellen-Connector für die E-Mail-Anbindung freigegeben sein. Ohne Freigabe gehen keine E-Mails raus; `result = 'rejected'` und Hinweis an der Ausleihe.
- **EA, AD:** wie Teil B. **FI:** keine Übergabe von Buchungen (Q-MA40).

## C8. Umstellung vorhandener Ausleihen

- Reservierte Ausleihen aus Iteration 1a mit vergangenem Rückgabedatum werden `returned` mit `issued_on = starts_on`, `returned_on = ends_on`, ohne Beträge.
- Laufende und künftige bleiben reserviert. Laufende erscheinen unter „nicht abgeholt“ und werden mit dem tatsächlichen Datum nachträglich ausgegeben. Damit sie keine Nachfrage per E-Mail auslösen, trägt die Migration für sie `not_collected` in `ma_loan_mails` ein.
- Vor dem Ausrollen muss an jedem Material die Ausleihgebühr eingetragen sein, sonst lässt es sich nicht an Mitglieder ausgeben.

## C9. Nicht-funktionale Anforderungen

- Ausgabe und Rücknahme bei 375 px vollständig bedienbar, Schaltflächen mindestens 44 px hoch; Hinweise nie nur über Farbe.
- Beträge immer aus der Datenbank, nie im Frontend nachgerechnet.
- pgTAP: Gebühr an den Grenzen 0, 21, 22, 42 und 43 Tage; jede Art; Beträge von Hand; alle Übergänge und Fehlercodes; Rückzahlung nach C5.2; Verschieben mit Eingang; überfällige Stücke und Folgereservierung; E-Mails inkl. zweitem Lauf und ausgefallenem Tag; Löschung mit festem Datum; MA lesen sieht keine Beträge; Rückzahlung nur mit MA verwalten.
- Kein Versand an echte Adressen: Seed nur mit example.test.

## C10. Testdaten (Ergänzung B9, relativ zu heute)

| Nr. | Ausleihende:r | Zeitraum | Besonderheit |
|---|---|---|---|
| L9 | Mitglied Paula Probe | heute − 10 bis heute − 3 | ausgegeben, 3 Tage überfällig |
| L10 | Mitglied Paul Muster | heute − 7 bis heute | ausgegeben, heute zurück |
| L11 | Mitglied Petra Probe | heute bis heute + 7 | reserviert, Eingänge bestätigt, heute auszugeben |
| L12 | Mitglied Peter Test | heute − 2 bis heute + 5 | nicht abgeholt, bezahlt |
| L13 | Mitglied Paula Probe | heute − 20 bis heute − 13 | zurückgegeben, Kaution freigegeben, 20 € Einbehalt |
| L14 | Familie, Frieda Familie, frieda.familie@example.test | heute + 7 bis heute + 14 | Gebühr ohne Kaution |

L1 wird als ausgegeben angelegt, L8 als zurückgegeben. Lawinenschaufel Test und Lawinensonde Test bekommen je 60,00 € Kaution (Preisliste), damit die Beispiele der Stories stimmen.

## C11. Umsetzungs-Tasks

Drei Pull Requests, in dieser Reihenfolge (A57):

**PR 1 – Datenbank**
- [ ] C-T1: Migration Typen (`issued`, `returned`, `family`)
- [ ] C-T2: Migration Tabellen, Spalten, Checks, RLS, Grants, Umstellung nach C8 (US-MA-35)
- [ ] C-T3: Migration Beträge: `ma_loan_quote`, `ma_loan_finance`, `ma_set_loan_amounts`, Eingänge (US-MA-24, 25)
- [ ] C-T4: Migration Abläufe: Ausgabe, Verlängern, Verschieben, Rücknahme, Kaution, Rückzahlung, Zurücksetzen (US-MA-26 bis 28, 30, 34, 36)
- [ ] C-T5: Migration Belegung, Aufgaben, Auswertung, Löschung (US-MA-29, 32, 33)
- [ ] C-T6: pgTAP und Seed nach C9 und C10

**PR 2 – Oberfläche**
- [ ] C-T7: Formular, Kosten, Eingänge (C6.2, C6.3)
- [ ] C-T8: Ausgeben, Zurücknehmen, Verlängern, Verschieben, Zurücksetzen (C6.4 bis C6.6)
- [ ] C-T9: Liste, Rückzahlungen, Belegungsplan, Startseite, Einstellungen, Auswertung (C6.1, C6.7 bis C6.11)
- [ ] C-T10: Anleitung mit Bildern und Ablaufbild, Modulversion, `abnahme-test.md`

**PR 3 – E-Mails**
- [ ] C-T11: SC: `sc_mail_enqueue_address`, Postausgang ohne Person (spec.md SC Abschnitt 14)
- [ ] C-T12: MA: Anlässe, `ma_reminders`, Hinweise an der Ausleihe, pgTAP, Anleitung (US-MA-31, 36)

## C12. Annahmen und offene Punkte

Bestätigt vom Product Owner (25.12.2026): A34 bis A47 in der Fassung von 02-stories.md v0.9.

Annahmen dieser Spec (bestätigt 25.12.2026):

| Nr. | Annahme | Abschnitt |
|---|---|---|
| A48 | Bei nicht abgeholtem Material fragt das Vereins OS einmal per E-Mail nach, am Tag nach dem Ausgabedatum. Verschieben oder Absagen machen die Bearbeitenden; Antworten gehen an die Geschäftsstelle. | C5.4 |
| A49 | Wird vor der Ausgabe abgesagt, bekommt das Mitglied Gebühr und Kaution vollständig zurück. | C5.2 |
| A50 | Offene Beträge werden bei der Rückzahlung automatisch mit der Kaution verrechnet. | C5.2 |
| A51 | Ein Betrag von Hand bleibt, solange der berechnete Betrag gleich bleibt, z. B. beim Verschieben mit gleicher Dauer. | C5.1 |
| A52 | Wird das Material später abgeholt und sinkt dadurch die Gebühr, wird der Unterschied zurückgezahlt. | C5.2, C5.3 |
| A53 | Der Überschuss zählt alle Einnahmen seit der Anschaffung, die Spalte „Einnahmen“ nur den gewählten Zeitraum. | C6.9 |
| A54 | Überziehungsgebühr, Übergabezeit und Adresse der Geschäftsstelle sind Einstellungen (MA verwalten). | C2.2 |
| A55 | Als Einnahme zählt die festgesetzte Gebühr, auch wenn der Eingang noch offen ist. | C2.3 |
| A56 | Nach dem Zurücksetzen bleiben bestätigte Eingänge erhalten. | C4 |
| A57 | Umsetzung in drei Pull Requests: Datenbank, Oberfläche, E-Mails. | C11 |

Offen: Q-MA35 Aufbau eines Pakets (vor Iteration 1c); Q-MA15 Homepage (vor Iteration 2).

# Teil D: Iteration 2 – Verfügbarkeit und Reservierung auf der Homepage

Version: 0.9 · Status: Ready (freigegeben 31.12.2026, Annahmen A67–A75 bestätigt) · Stand: 31.12.2026
Stories: 02-stories.md v0.11 (US-MA-37 bis US-MA-44, Regeln R52–R57, Annahmen A58–A66 bestätigt 31.12.2026)
Grundlage: 01-erhebung.md v0.15 Abschnitt I, Teil A bis C dieser Spec (umgesetzt), spec.md SC v0.8 (Abschnitt 15).

Es gelten alle Festlegungen aus Teil A bis C. „Heute“ ist `public.ad_today()`.

## D1. Ziel und Scope

**Ziel:** Mitglieder sehen auf dav-leipzig.de, welches Material wann frei ist und was es kostet, und reservieren es dort ohne Login. Die Bearbeitenden finden die Reservierung im Vereins OS und arbeiten damit weiter wie bisher.

**Im Scope:** US-MA-37 bis US-MA-44.

**Nicht im Scope:** Online-Zahlung (Iteration 3), Pakete (1c), Login, automatische Prüfung der Mitgliedschaft, selbst ändern oder absagen, Reservierung durch Externe, Aktive und Familien (A61), automatische Höhe der Einbettung.

## D2. Aufbau

```
dav-leipzig.de (Pimcore)
  └─ iframe → https://vereins-os-leipzig.de/ausleihe   eigene, schlanke Seite ohne Anmeldung
                 └─ Edge Function ma-public            einziger Zugang von außen
                       └─ Funktionen ma_public_…       nur für service_role
```

- **Eigene Seite:** `ausleihe.html` als zweiter Einstieg im Build, getrennt von der App: kein Code der Anmeldung, keine Navigation in das Vereins OS, keine Cookies, kein Speicher im Browser, nichts von Dritten.
- **Edge Function `ma-public`:** ohne JWT (`verify_jwt = false`), Aufbau nach docs/architektur.md Abschnitt 6 (`handler.ts`, `index.ts`, Zugang aus `_shared/supabase.ts`). CORS wie bisher nur für die Adressen des Vereins OS; das genügt, weil die Seite im iframe von dort kommt.
- **Kein Recht für `anon`** (R57): Die Funktionen der Datenbank haben `grant execute` nur an `service_role`, wie bei `ad-invite`.
- **Abweichung von docs/architektur.md:** Die Seite ruft `ma-public` mit `fetch` statt `callFunction` auf, weil `callFunction` den Anmelde-Client lädt. Im Pull Request nennen.

### D2.1 Einbettung (US-MA-42)

- Security-Header (`scripts/security-headers/headers.ts`): eigene Regel nur für `/ausleihe` und `/ausleihe.html` mit `frame-ancestors 'self' https://www.dav-leipzig.de https://dav-leipzig.de`, ohne `X-Frame-Options`. Die Vorgaben für alle Seiten müssen dort entfernt und nicht ergänzt werden: Cloudflare fügt gleiche Header mehrerer Regeln zusammen, die strengere würde weiter gelten. Alle übrigen Seiten bleiben gesperrt.
- Code für Pimcore:
  ```html
  <iframe src="https://vereins-os-leipzig.de/ausleihe" width="100%" height="900" title="Materialausleihe"></iframe>
  <p><a href="https://vereins-os-leipzig.de/ausleihe" target="_blank">Materialausleihe in eigenem Fenster öffnen</a></p>
  ```
- Der Link steht immer unter dem Fenster (US-MA-42 AK4). Links in der Seite selbst (Ausleihordnung, Datenschutz) öffnen ein neues Fenster.
- Die Vorschau im Redaktionssystem kann leer bleiben, wenn es unter einer anderen Adresse läuft. Maßgeblich ist die Seite auf dav-leipzig.de.

## D3. Datenmodell

**`ma_loan_status`:** neuer Wert `requested` (angefragt), eigene Migration vor der ersten Verwendung.

**`ma_materials`:** neue Spalte `is_public boolean not null default false` („auf der Homepage zeigen“, A63).

**`ma_loans`** – neue Spalten

| Spalte | Typ | Beschreibung |
|---|---|---|
| source | text default `office` | `office` oder `homepage` |
| member_number | text, 3–30 Zeichen | Mitgliedsnummer; nur bei `homepage`, dort Pflicht bis zur Löschung |
| reference | text, eindeutig | Verwendungszweck, z. B. `MA-7K3P9X`: 6 zufällige Zeichen ohne leicht verwechselbare; nur bei `homepage` (A68) |
| confirm_by | timestamptz | Ende der Frist; Pflicht bei `requested` |
| terms_accepted_at | timestamptz | Ausleihordnung bestätigt |

`requested` ist nur bei `source = 'homepage'` und `borrower_kind = 'member'` möglich. Die Stücke sind ab dem Absenden belegt (`is_active`), die Ausschlussbedingung aus Teil B gilt unverändert.

**`ma_loan_requests`** – Link zum Bestätigen, ohne Personendaten

| Spalte | Typ | Beschreibung |
|---|---|---|
| token_hash | bytea | PK; SHA-256 des Schlüssels aus dem Link (32 zufällige Bytes), der Schlüssel selbst wird nicht gespeichert |
| loan_id | uuid | FK `ma_loans`, `on delete set null` |
| state | text | `open`, `confirmed`, `expired`, `cancelled` |
| created_at, state_changed_at | timestamptz | Löschung 30 Tage nach der letzten Änderung |

**`ma_public_hits`** – Schutz vor Missbrauch: `key_hash`, `hit_at`; Löschung nach 24 Stunden.

Beide Tabellen sind intern: RLS an, weder Policy noch Grant (Constitution, interne Tabellen).

**`ma_settings`** – neue Spalten

| Spalte | Typ | Startwert |
|---|---|---|
| public_enabled | boolean | false |
| public_lead_days | int, 0–30 | 3 |
| public_max_weeks | int, 1–12 | 6 |
| public_closed_days | date[] | leer; Mittwoche ohne Übergabe (A69) |
| bank_recipient, bank_iban | text | leer; Prüfung mit `ea_iban_valid` |
| rules_url, privacy_url | text, `https://…` | leer; Links zu Ausleihordnung und Datenschutzhinweis |

Bankverbindung nur in der Einstellung eintragen, nie im Repository.

**`ma_loan_mails`:** neue Schritte `confirm_request`, `confirmed`, `cancelled`.

## D4. Funktionen

### D4.1 Öffentlich (`security definer`, `search_path = ''`, `grant execute` nur an `service_role`)

| Funktion | Wirkung |
|---|---|
| `ma_public_catalog()` | Material mit Kategorie, Größen, Foto, Ausleihgebühr, Kaution; dazu wählbare Mittwoche, längste Dauer, `enabled`, Links, Übergabezeit, Adresse der Geschäftsstelle. Nur `is_public`, mit Ausleihgebühr und mindestens einem nutzbaren Stück |
| `ma_public_availability(p_starts, p_ends)` | je Material und Größe: Anzahl frei, sonst `next_starts_on` (D5.2) |
| `ma_public_quote(p_starts, p_ends, p_items jsonb)` | Ausleihgebühr und Kaution je Zeile und als Summe, gerechnet mit denselben Funktionen wie Teil C |
| `ma_public_reserve(p_name, p_email, p_member_number, p_starts, p_ends, p_items jsonb, p_terms, p_key_hash)` | Reservierung nach D5.3; gibt nur `confirm_by` zurück |
| `ma_public_confirm(p_token, p_confirm boolean)` | `false`: nur Zustand, Zeitraum und Material; `true`: bestätigen. Zustände `open`, `confirmed`, `already`, `expired`, `cancelled`, `invalid` |

`p_items` = Liste aus `material_id`, `size_id` (oder leer) und `count`. Keine Antwort enthält Nummern oder Kennungen von Stücken, Zustand, Bemerkungen, Anschaffungspreis oder Namen (R52).

### D4.2 Intern

| Funktion | Recht | Wirkung |
|---|---|---|
| `ma_set_material_public(p_id, p_public)` | edit | auf der Homepage zeigen; ohne Ausleihgebühr erlaubt, dann noch nicht sichtbar |
| `ma_save_public_settings(…)` | manage | Einstellungen aus D3; Einschalten nur mit Bankverbindung, Ausleihordnung und Datenschutzhinweis (`MA_PUBLIC_SETTINGS`, A72) |
| `ma_cancel_loan(p_id, p_reason, p_notify boolean default false)` | edit | wie bisher; mit `p_notify` E-Mail mit dem Grund, nur bei `homepage` und bestätigter Adresse. Angefragte: D5.4 |
| `ma_occupancy(…)` | read | zusätzlich `is_requested` und `confirm_by`, nur mit MA bearbeiten, sonst null |
| `ma_loan_labels(…)` | edit | „angelegt von“ = „Homepage“ statt „unbekannt“ |
| `ma_expire_requests()` | – (Cron alle 10 Minuten) | D5.4 |

Alle übrigen Funktionen aus Teil C behandeln `requested` als gesperrt (`MA_LOAN_LOCKED`): ausgeben, ändern oder Eingang bestätigen geht erst nach der Bestätigung. Offene Beträge sind bei `requested` 0; Auswertung und Aufgaben zählen sie nicht.

### D4.3 Edge Function `ma-public`

| Aufruf | Inhalt |
|---|---|
| `GET ?aktion=material` | `ma_public_catalog`, Fotos als signierte Adressen (1 Stunde gültig, Bucket bleibt privat); 60 Sekunden zwischengespeichert |
| `GET ?aktion=frei&von=…&bis=…` | `ma_public_availability` |
| `POST kosten`, `reservieren`, `status`, `bestaetigen` | übrige Funktionen; Schlüssel nur im Inhalt der Anfrage, nie in der Adresse |

- Eingaben höchstens 10 KB, Form geprüft; unbekannte Fehler nur als allgemeiner Code.
- Protokoll ohne Name, E-Mail-Adresse, Mitgliedsnummer, Schlüssel und IP-Adresse.
- `p_key_hash`: HMAC der IP-Adresse mit einem Schlüssel, den die Edge-Laufzeit schon hat. Kein neues Secret.

### D4.4 Fehlercodes

| Code | Text auf der Seite |
|---|---|
| `MA_PUBLIC_OFF` | „Online reservieren geht gerade nicht. Bitte schreib an {Geschäftsstelle}.“ |
| `MA_PUBLIC_DATE` | „Ausgabe und Rückgabe sind mittwochs möglich, frühestens in {3} Tagen, höchstens 6 Monate im Voraus und höchstens {6} Wochen lang.“ |
| `MA_PUBLIC_TAKEN` | „{Material} ist in diesem Zeitraum nicht mehr frei.“ |
| `MA_PUBLIC_TOO_MANY` | „Für größere Mengen melde dich bei der Geschäftsstelle.“ |
| `MA_PUBLIC_PENDING` | „Bitte bestätige zuerst deine letzte Anfrage.“ |
| `MA_PUBLIC_BUSY` | „Gerade gehen sehr viele Anfragen ein. Bitte versuche es später noch einmal.“ |
| `MA_NAME_REQUIRED`, `MA_EMAIL_INVALID`, `MA_MEMBER_NUMBER`, `MA_TERMS_REQUIRED` | Meldung am Feld |
| `MA_PUBLIC_SETTINGS` | (Einstellungen) „Bitte trage zuerst Bankverbindung, Ausleihordnung und Datenschutzhinweis ein.“ |

## D5. Geschäftsregeln

### D5.1 Wählbare Tage (A59, A60, A69)

- Ausgabe: Mittwoch, frühestens heute + `public_lead_days`, höchstens heute + 6 Monate. Rückgabe: 1 bis `public_max_weeks` Wochen später.
- Tage aus `public_closed_days` sind für beides nicht wählbar.
- Die Seite bietet nur wählbare Tage an; die Datenbank prüft sie erneut.

### D5.2 Freie Stücke (R21, A64)

- Frei ist ein Stück, wenn es im Zeitraum nach Teil B und C nicht belegt ist (auch nicht durch eine Anfrage oder überfällige Ausleihe) und nicht defekt oder ausgesondert ist.
- Hat das Material einen Prüfabstand, muss die Prüfung am Ausgabetag gültig sein; Stücke ohne eingetragene Prüfung zählen dann nicht.
- `next_starts_on`: erster wählbarer Mittwoch mit derselben Dauer, an dem mindestens ein Stück frei ist. Gibt es keinen: „In den nächsten 6 Monaten nicht frei“.
- Ändert sich nach der Reservierung etwas (Stück defekt, noch nicht zurück), greifen die vorhandenen Hinweise aus Teil B und C.

### D5.3 Reservieren (eine Transaktion)

1. Abgelaufene Anfragen freigeben (D5.4).
2. Prüfen: eingeschaltet, Schutz (D5.5), Angaben, Tage, 1 bis 10 Stücke, Material öffentlich.
3. Stücke der gewählten Materialien in fester Reihenfolge sperren, dann freie zuordnen, kleinste Nummer zuerst (R56). Reicht es nicht: `MA_PUBLIC_TAKEN`. Es gibt keine teilweise Reservierung.
4. Ausleihe mit `requested`, `source = 'homepage'`, `confirm_by` = jetzt + 24 Stunden anlegen.
5. E-Mail mit dem Link einstellen. Geht das nicht, z. B. weil das Modul im Schnittstellen-Connector nicht freigegeben ist, wird alles zurückgenommen (`MA_PUBLIC_OFF`): Ohne E-Mail könnte niemand bestätigen.

**Bestätigen:** Ausleihe sperren, Frist prüfen, Zustand `reserved`, zweite E-Mail einstellen. Beträge gelten nach dem Stand der Bestätigung. Scheitert die zweite E-Mail, bleibt die Reservierung gültig und die Ausleihe zeigt den Hinweis aus Teil C. Danach gelten alle Abläufe aus Teil C.

### D5.4 Ablauf und Löschung (R54, US-MA-44 AK4)

- **Nicht bestätigt nach 24 Stunden:** Die Ausleihe wird vollständig gelöscht, damit auch Name, E-Mail-Adresse und Mitgliedsnummer. Der Eintrag im Postausgang wird mitgelöscht (`sc_mail_forget`, spec.md SC Abschnitt 15); sonst stünde die Adresse dort noch 90 Tage. In `ma_loan_requests` bleibt nur `expired`, damit der Link die richtige Meldung zeigt.
- **Angefragte Ausleihe von Bearbeitenden abgesagt:** ebenso, mit `cancelled` und ohne E-Mail (A73).
- **Bestätigte Ausleihen:** `ma_daily` leert nach C5.5 zusätzlich `member_number`.
- Wöchentliche Abzüge enthalten den Stand ihres Tages und werden nach 8 Wochen gelöscht; das gehört in das Verarbeitungsverzeichnis (Q-MA55).

### D5.5 Schutz vor Missbrauch (US-MA-44, A70)

- Je E-Mail-Adresse höchstens eine offene Anfrage, ohne Groß-/Kleinschreibung.
- Je Internetanschluss höchstens 3 Reservierungen pro Stunde, insgesamt höchstens 20 offene Anfragen; darüber `MA_PUBLIC_BUSY`. Gezählt wird unter einer Sperre, damit gleichzeitige Aufrufe die Grenze nicht umgehen.
- Unsichtbares Feld gegen einfache Programme. Kein Captcha, weil das einen Dritten einbinden würde.

### D5.6 E-Mails

| Schritt | Anlass | Wann | Inhalt |
|---|---|---|---|
| `confirm_request` | `ma_loan_confirm_request` | nach dem Absenden | Zeitraum, Material, Link, Frist |
| `confirmed` | `ma_loan_confirmed` | nach der Bestätigung | Zeitraum, Material, Ausleihgebühr, Kaution, Empfänger, IBAN, Verwendungszweck, Übergabezeit, Absagen über die Geschäftsstelle |
| `cancelled` | `ma_loan_cancelled` | beim Absagen, nur auf Wunsch | Zeitraum, Material, Grund |

- Neue Platzhalter: `frist`, `gebuehr`, `kaution`, `summe`, `empfaenger`, `iban`, `verwendungszweck`, `grund`, `ausleihordnung`; `link` nur bei `ma_loan_confirm_request`. Material ohne Nummern der Stücke. Kein Name.
- Pfad des Links: `/ausleihe#bestaetigen={schluessel}`. Der Teil nach `#` wird beim Aufruf nicht an den Server gesendet und steht deshalb in keinem Zugriffsprotokoll.
- Der Link öffnet die Seite des Vereins OS in einem eigenen Fenster, nicht auf dav-leipzig.de (A71).
- Der Postausgang wird jede Minute verschickt. Die Seite sagt deshalb: „Die E-Mail kommt in den nächsten Minuten. Schau auch im Spam-Ordner nach.“

## D6. Zustände und Übergänge (Ergänzung C4)

| Von | Nach | Bedingung |
|---|---|---|
| – | angefragt | D5.3 |
| angefragt | reserviert | Link innerhalb von 24 Stunden bestätigt |
| angefragt | gelöscht | Frist vorbei oder abgesagt (D5.4) |
| reserviert | … | wie C4 |

## D7. Screens und Interaktionen

### D7.1 Öffentliche Seite `/ausleihe` (375 px zuerst)

Eine Seite in drei Schritten, ohne Kopf und Navigation des Vereins OS; DAV-Farben und Schrift aus DESIGN.md.

1. **Zeitraum und Material:** oben „Ausgabe“ und „Rückgabe“ als Auswahl der wählbaren Mittwoche, vorbelegt mit dem ersten und einer Woche; darunter Suche, Kategorie und Karten mit Foto, Name, „10,00 € für 3 Wochen“, Kaution, je Größe „3 frei“ und Anzahl mit −/+. Unten fest „2 Stücke · weiter“.
2. **Deine Angaben:** Zusammenfassung mit Kosten aus `ma_public_quote`, Name, E-Mail-Adresse, Mitgliedsnummer, Kästchen „Ich habe die Ausleihordnung gelesen und halte sie ein“, Link zum Datenschutzhinweis, Hinweis für Aktive (US-MA-39 AK8), „Kostenpflichtig reservieren“.
3. **Fast geschafft:** Hinweis auf E-Mail, Frist und Spam-Ordner.

- Wechselt der Zeitraum, bleibt die Auswahl; nicht mehr freie Zeilen sind markiert. Bei `MA_PUBLIC_TAKEN` zurück zu Schritt 1 mit Meldung.
- Bei jedem Schritt springt die Seite nach oben, der Fokus geht auf die Überschrift.
- **Bestätigen (`#bestaetigen=…`):** Zeitraum, Material und „Reservierung bestätigen“. Danach „Deine Reservierung gilt. Die Bankverbindung kommt per E-Mail.“ oder die Meldung nach US-MA-40 AK4 bis AK6; bei `cancelled` „Die Anfrage wurde abgesagt.“
- Laden, leer und Fehler nach US-MA-37 AK3 und AK4. Ausgeschaltet: Material sichtbar, statt „weiter“ die Adresse der Geschäftsstelle.

### D7.2 Vereins OS

- **Material:** Schalter „auf der Homepage zeigen“ beim Material, Kennzeichen und Filter „Homepage“ in der Übersicht; ohne Ausleihgebühr der Hinweis aus US-MA-43 AK2.
- **Ausleihen:** Kennzeichen „Homepage“, Filter „von der Homepage“ und „angefragt“. In der Ausleihe Mitgliedsnummer und Verwendungszweck; Suche findet beides.
- **Angefragt:** eigene Kennzeichnung mit „wird bis {Zeitpunkt} bestätigt“, einzige Aktion „Absagen“. Im Belegungsplan gestrichelter Balken mit Text „angefragt“, ohne MA bearbeiten nur „belegt“.
- **Absagen:** bei Reservierungen von der Homepage „Per E-Mail Bescheid geben“, vorausgewählt; der Grund ist dann Pflicht, mit dem Hinweis, dass das Mitglied ihn liest.
- **Einstellungen (MA verwalten):** Abschnitt „Homepage“ mit den Feldern aus D3 und dem Code zum Einbetten zum Kopieren.

## D8. Rechte

| Rechtevorlage | Material für die Homepage wählen, Reservierungen bearbeiten | Einstellungen Homepage |
|---|---|---|
| Materialausleihe (MA bearbeiten) | ja | – |
| Geschäftsstelle (MA verwalten) | ja | ja |
| alle übrigen (MA lesen) | –, sehen nur „belegt“ | – |

Keine neue Rechtevorlage. Neue Tabellen und Funktionen: `revoke all` von `public`, `anon`, `authenticated`, dann ausdrücklich wie oben.

## D9. Nicht-funktionale Anforderungen

- Bedienbar bei 375 px und nur mit Tastatur, Schaltflächen mindestens 44 px, WCAG 2.1 AA, Meldungen auch für Screenreader.
- **pgTAP:** `anon` und `authenticated` können keine `ma_public_…` aufrufen; Antworten enthalten nur die erlaubten Felder; Grenzen der Tage und Sperrtage; fällige und fehlende Prüfung; jede Grenze aus D5.5; Ablauf genau nach 24 Stunden mit Löschung in Ausleihe und Postausgang; doppelte Bestätigung; Absagen; Löschung der Mitgliedsnummer; Auswertung ohne Anfragen.
- **Gleichzeitig:** zwei Reservierungen für das letzte Stück über zwei Verbindungen gegen den lokalen Stack.
- **Edge Function:** Tests mit Attrappen und einmal gegen den lokalen Stack; Protokoll ohne Personendaten.
- **Einbettung:** Test der Header; im Browser mit nachgestellter Seite dav-leipzig.de (erlaubt) und fremder Adresse (gesperrt), auch für die übrigen Seiten. Danach in der Cloudflare-Vorschau die ausgelieferten Header prüfen.
- Keine Echtdaten; E-Mails aus TEST gehen nur an die Umleitungsadresse.

## D10. Testdaten (Ergänzung C10, relativ zu heute)

- LVS-Gerät Test, Lawinenschaufel Test und Lawinensonde Test: `is_public`. Einstellungen eingeschaltet, Empfänger „Sektion Test“, IBAN `DE89370400440532013000` (allgemein bekannte Beispiel-IBAN), Links auf example.org.

| Nr. | Ausleihende:r | Zustand |
|---|---|---|
| L15 | Mitglied Hanna Homepage, hanna.homepage@example.test, 318/00/000015 | angefragt, 20 Stunden Rest |
| L16 | Mitglied Hannes Homepage, hannes.homepage@example.test, 318/00/000016 | reserviert, noch nichts bezahlt |
| L17 | Mitglied Heidi Homepage, heidi.homepage@example.test, 318/00/000017 | abgesagt mit Grund |

Dazu ein Eintrag `expired` in `ma_loan_requests`.

## D11. Umsetzungs-Tasks

Drei Pull Requests, in dieser Reihenfolge (A74):

**PR 1 – Datenbank und Schnittstelle**
- [ ] D-T1: Migration Typ `requested`
- [ ] D-T2: Migration Tabellen, Spalten, Einstellungen, RLS, Grants (US-MA-43, 44)
- [ ] D-T3: Migration öffentliche Funktionen (US-MA-37 bis 40)
- [ ] D-T4: Migration interne Funktionen, Ablauf, Löschung (US-MA-41, 44)
- [ ] D-T5: SC: `sc_mail_forget`, Beispielwerte; MA: drei Anlässe (spec.md SC Abschnitt 15)
- [ ] D-T6: Edge Function `ma-public` mit Tests, `supabase/config.toml`, Workflows prüfen
- [ ] D-T7: pgTAP und Seed nach D9 und D10

**PR 2 – Vereins OS**
- [ ] D-T8: Material, Ausleihen, Belegungsplan, Absagen, Einstellungen (D7.2)
- [ ] D-T9: Anleitung, Modulversion

**PR 3 – Öffentliche Seite**
- [ ] D-T10: zweiter Einstieg, Security-Header, Auslieferung in der Vorschau prüfen (D2, D2.1)
- [ ] D-T11: Seite nach D7.1 mit Browser-Tests
- [ ] D-T12: Anleitung (Einbetten, Teil für Mitglieder), Modulversion 3.0.0, `abnahme-test.md`

**Vor dem Start in Produktiv (Product Owner, Geschäftsstelle):** Q-MA54 und Q-MA55 klären, Ausleihgebühren eintragen, Material auswählen, Einstellungen ausfüllen, Modul im Schnittstellen-Connector für E-Mails freigeben, Seite in Pimcore anlegen, dann einschalten.

## D12. Annahmen und offene Punkte

Bestätigt vom Product Owner (31.12.2026): A58 bis A66 (02-stories.md).

Annahmen dieser Spec (bestätigt 31.12.2026):

| Nr. | Annahme | Abschnitt |
|---|---|---|
| A67 | Bei der Mitgliedsnummer wird nur geprüft, dass sie 3 bis 30 Zeichen aus Ziffern, „/“, „-“, „*“ und Leerzeichen hat, nicht ob es sie gibt. | D3 |
| A68 | Jede Reservierung von der Homepage bekommt einen kurzen Verwendungszweck, z. B. „MA-7K3P9X“, damit die Überweisung zugeordnet werden kann. | D3 |
| A69 | Die Geschäftsstelle trägt Mittwoche ohne Übergabe ein, z. B. Buß- und Bettag oder Weihnachten; sie sind online nicht wählbar. | D5.1 |
| A70 | Höchstens 3 Reservierungen je Internetanschluss und Stunde und 20 unbestätigte Anfragen insgesamt. | D5.5 |
| A71 | Der Link in der E-Mail öffnet die Bestätigung in einem eigenen Fenster unter vereins-os-leipzig.de. | D5.6 |
| A72 | Einschalten geht erst, wenn Bankverbindung, Link zur Ausleihordnung und Link zum Datenschutzhinweis eingetragen sind. | D4.2 |
| A73 | Sagen Bearbeitende eine unbestätigte Anfrage ab, werden die Angaben sofort gelöscht und keine E-Mail verschickt. | D5.4 |
| A74 | Umsetzung in drei Pull Requests; öffentlich wird die Ausleihe erst durch Einschalten in den Einstellungen. | D11 |
| A75 | Die Schaltfläche heißt „Kostenpflichtig reservieren“, weil mit der Bestätigung die Ausleihgebühr fällig wird. | D7.1 |

Offen: **Q-MA54** Probe des iframes im Redaktionssystem (vor PR 3; PR 1 und 2 hängen nicht davon ab). **Q-MA55** Datenschutzhinweis und Verarbeitungsverzeichnis (vor dem Start). Q-MA35 Pakete (vor Iteration 1c).
