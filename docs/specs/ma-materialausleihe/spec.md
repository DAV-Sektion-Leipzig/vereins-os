# Spec: Materialausleihe (MA) – MVP Bestand

Version: 0.2 · Status: Ready (freigegeben 22.12.2026) · Stand: 22.12.2026 · Product Owner: Toni Werner
Stories: docs/specs/ma-materialausleihe/02-stories.md (US-MA-01 bis US-MA-13, v0.2)
Grundlage: 00-steckbrief.md v1.0, 01-erhebung.md v0.5 (Regeln R1–R7), 02-stories.md v0.2 (R8–R18, Annahmen A1–A7 bestätigt am 22.12.2026), rollen.md v1.5, glossar.md v1.13 (Abschnitt „Materialausleihe“), tech-stack.md, spec.md AD (Module, Rechtevorlagen, `ad_has_level`, Muster der Modul-Migrationen wie `ad_tk_module`), spec.md SC (Muster „Schreiben nur über Funktionen“).
Änderungen v0.2: Status Ready (Product Owner 22.12.2026); Annahmen A8 bis A14 in Abschnitt 11 bestätigt.
Änderungen v0.1: Erster Entwurf (Auftrag Product Owner 22.12.2026).

Regelverweise: „R…“ = 01-erhebung.md MA (R1–R7) bzw. 02-stories.md MA (R8–R18).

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
| next_piece_number | int | ja | 1 | nächste Nummer eines Stücks (R10) |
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
| number | int | ja | – | fortlaufend je Material, eindeutig `(material_id, number)` (R10) |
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
| `ma_save_material(p_id uuid, p_category uuid, p_name text, p_description text, p_fee_day numeric, p_fee_week numeric, p_deposit numeric, p_interval int, p_sizes jsonb) returns uuid` | edit | anlegen oder ändern. `p_sizes` = Liste `{id?, name, add_count}`; ohne Größen ein Eintrag mit `name = null`. Beim Anlegen muss jede Größe `add_count ≥ 1` haben (`MA_COUNT_REQUIRED`). Neue Stücke über `ma_add_pieces`. Größe entfernen nur ohne Stücke im Bestand (`MA_SIZE_IN_USE`); ausgesonderte Stücke einer entfernten Größe behalten die Größe [ANNAHME: Größe wird nur ausgeblendet, `sort_order = -1`]. Wechsel von „ohne Größen“ zu „mit Größen“ nur, solange alle Stücke ausgesondert sind (`MA_SIZES_LOCKED`) [ANNAHME]. `MA_NAME_TAKEN`, `MA_VALUE_INVALID` |
| `ma_add_pieces(p_material uuid, p_size uuid, p_count int) returns int[]` | edit | legt `p_count` (1–200) Stücke mit Zustand `new` und Verlaufseintrag an; Nummern aus `next_piece_number` (Zeilensperre) (R10) |
| `ma_set_photo(p_material uuid, p_path text) returns text` | edit | setzt den Pfad (Präfix `<material_id>/` Pflicht) oder null; gibt den alten Pfad zurück, damit die Oberfläche die alte Datei löscht (R15) |
| `ma_set_condition(p_pieces uuid[], p_condition ma_condition, p_note text)` | edit | Zustand für ein oder mehrere Stücke desselben Materials; `retired` setzt `retired_at`; Bemerkung nach R12 (`MA_NOTE_REQUIRED`); ein `retired` Stück ändern nur mit manage (`MA_RETIRED_LOCKED`, A3) – das ist das Zurückholen, Bemerkung Pflicht, `retired_at` wird geleert; je Stück ein Verlaufseintrag |
| `ma_set_dates(p_pieces uuid[], p_purchased_on date, p_last_inspection_on date, p_set_purchase boolean, p_set_inspection boolean)` | edit | setzt Anschaffung und/oder letzte Prüfung für mehrere Stücke; `retired` werden übersprungen; Datum in der Zukunft → `MA_DATE_FUTURE` (R13) |
| `ma_save_field(p_id uuid, p_material uuid, p_name text, p_type ma_field_type, p_sort int) returns uuid` | edit | anlegen, umbenennen, sortieren; Art ändern mit Werten → `MA_FIELD_TYPE_LOCKED`; `MA_NAME_TAKEN` |
| `ma_delete_field(p_id uuid)` | edit | löscht Feld und alle Werte |
| `ma_set_field_value(p_piece uuid, p_field uuid, p_value text)` | edit | wandelt `p_value` nach der Art um (Datum ISO `YYYY-MM-DD`, Zahl mit Punkt); ungültig → `MA_VALUE_INVALID`; leer → Wert löschen |
| `ma_delete_material(p_id uuid) returns text` | manage | löscht Material mit Größen, Stücken, Verlauf, Feldern, Werten; gibt `photo_path` zurück, damit die Oberfläche das Foto löscht (R18, A1) |
| `ma_piece_history(p_piece uuid) returns table(condition, note, recorded_at, recorded_by_name)` | read | Verlauf mit Anzeigename der erfassenden Person (Rufname, sonst Vorname, und Nachname aus dem Personenmodell; „unbekannt“, wenn gelöscht) – nur dieser Name, keine weiteren Personendaten |

Fehlercodes in der Oberfläche (deutsch, „du“): `MA_FORBIDDEN` „Dafür fehlt dir das Recht.“ · `MA_NAME_TAKEN` „Dieses Material gibt es in der Kategorie schon.“ bzw. „Diese Kategorie gibt es schon.“ bzw. „Dieses Zusatzfeld gibt es schon.“ (je nach Funktion) · `MA_CATEGORY_IN_USE` „Der Kategorie ist noch Material zugeordnet.“ · `MA_COUNT_REQUIRED` „Bitte gib eine Anzahl von mindestens 1 an.“ · `MA_SIZE_IN_USE` „Zu dieser Größe gibt es noch Stücke.“ · `MA_SIZES_LOCKED` „Größen kannst du nur ergänzen, wenn das Material schon Größen hat.“ · `MA_NOTE_REQUIRED` „Bitte beschreibe kurz, was los ist.“ · `MA_RETIRED_LOCKED` „Ausgesonderte Stücke kann nur die Geschäftsstelle zurückholen.“ · `MA_DATE_FUTURE` „Die letzte Prüfung kann nicht in der Zukunft liegen.“ bzw. „Das Anschaffungsdatum kann nicht in der Zukunft liegen.“ · `MA_FIELD_TYPE_LOCKED` „Die Art kannst du nicht mehr ändern, weil schon Werte eingetragen sind.“ · `MA_VALUE_INVALID` „Bitte gib ein Datum ein.“ / „Bitte gib eine Zahl ein.“ / „Bitte gib einen gültigen Betrag ein.“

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
| – | neu | MA bearbeiten | Anlegen bzw. Anzahl erhöhen (R10) |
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
- R10: Wenn die Anzahl steigt, dann entstehen Stücke mit den nächsten Nummern; Nummern werden nie wieder vergeben; die Anzahl sinkt nur durch Aussondern („Weniger Stücke? Sondere das Stück aus.“).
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
- Felder: Name, Kategorie (Auswahl, mit „neue Kategorie“), Beschreibung, Gebühr je Tag, Gebühr je Woche, Kaution (optional), Prüfabstand in Monaten (optional, Hinweis „leer = keine Prüfung“), Schalter „hat Größen“; ohne Größen: Anzahl; mit Größen: Liste Größe + Anzahl, „Größe hinzufügen“, Reihenfolge per Pfeilen.
- Beim Bearbeiten: je Größe „im Bestand x“ und Feld „Anzahl erhöhen um“; Hinweis „Weniger Stücke? Sondere das Stück aus.“; Größe entfernen nur ohne Stücke im Bestand.
- Foto: hochladen (Datei oder Kamera, `accept="image/*" capture="environment"`), ersetzen, entfernen.
- Zusatzfelder: Liste Name + Art, hinzufügen, umbenennen, sortieren, löschen (Bestätigung „Feld und alle Werte löschen?“).
- Speichern zeigt Fehler am Feld.

**6.4 Detail (`/materialausleihe/:id`)**
- Kopf: Foto, Name, Kategorie, Beschreibung, Gebühren, Kaution, Prüfabstand, Kennzahlen (im Bestand, verfügbar, Hinweise zur Prüfung). Aktionen „bearbeiten“ (MA bearbeiten), „löschen“ (MA verwalten, Bestätigung „Material und alle Stücke endgültig löschen?“).
- Stücke: Tabelle mit Auswahlkästchen, Nummer, Größe, Zustand, Anschaffung, letzte Prüfung, nächste Prüfung (mit Hinweis), Spalten der Zusatzfelder. Filter nach Größe; „ausgesonderte Stücke anzeigen“. Mobil: Liste mit Nummer, Größe, Zustand; Rest im aufgeklappten Stück.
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

| Nr. | Material | Kategorie | Größen / Anzahl | Gebühr Tag / Woche, Kaution | Prüfabstand | Besonderheit |
|---|---|---|---|---|---|---|
| 1 | Kindergurt | Klettergurt | S: 3, L: 5 | 2,00 / 8,00 €, 30,00 € | 12 | Stück 2 defekt („Schnalle klemmt“); Stück 4 letzte Prüfung heute − 11,5 Monate (bald fällig) |
| 2 | Erwachsenengurt | Klettergurt | S: 2, M: 4, L: 4 | 2,00 / 8,00 €, 30,00 € | 12 | Stück 1 letzte Prüfung heute − 13 Monate (überfällig); übrige geprüft heute − 2 Monate |
| 3 | Helm Test | Helm | ohne Größen: 5 | 1,00 / 4,00 €, 20,00 € | 12 | Stück 3 ausgesondert („Riss in der Schale“); Stück 5 ohne Prüfung (nicht geprüft) |
| 4 | LVS-Gerät Test | LVS-Gerät | ohne Größen: 4 | 5,00 / 20,00 €, 100,00 € | 12 | Zusatzfeld „Seriennummer“ (Text) mit SN-TEST-0001 bis -0004; Zusatzfeld „Batterie gewechselt“ (Datum) bei Stück 1 |
| 5 | Lawinenschaufel Test | Lawinenschaufel | ohne Größen: 4 | 1,00 / 4,00 €, keine | – | keine Prüfung |
| 6 | Lawinensonde Test | Lawinensonde | ohne Größen: 4 | 1,00 / 4,00 €, keine | – | |
| 7 | Steigeisen Test | Steigeisen | ohne Größen: 3 | 3,00 / 12,00 €, 50,00 € | 24 | Zusatzfeld „Bindung“ (Text) |
| 8 | Klettersteigset Test | Klettersteigset | ohne Größen: 4 | 3,00 / 12,00 €, 50,00 € | 12 | Anschaffung heute − 3 Jahre |

Kategorien zusätzlich: „Bibliothek (Test)“ ohne Material (zum Löschen in US-MA-02). Datumsangaben relativ zu `current_date` des Seed-Laufs. Testzugang „Mia Ausleihe“ (Vorlage Materialausleihe, Testadresse `@dav-leipzig.de` nach dem Muster der übrigen Testzugänge); „Gerd Geschäftsstelle“ und „Rita Referentin“ bestehen. Seed bricht bei PROD ab (seed.sh).

## 10. Umsetzungs-Tasks

- [ ] T1: Migration `ma_module` – Modul MA in `ad_modules` (hinter TK), Zeilen je Vorlage, Startwerte (A2), Vorlage „Materialausleihe“ (A1) (US-MA-12)
- [ ] T2: Migration `ma_tables` – Typen, Tabellen, Indizes, Trigger (Größe Pflicht, Wert passt zur Art, Feld und Stück im selben Material, Stempel), RLS, Grants, Views `ma_pieces_v`, `ma_materials_v` (US-MA-01, 03, 06, 07, 09)
- [ ] T3: Migration `ma_functions` – Funktionen aus 2.3 mit Fehlercodes (US-MA-02 bis 08, 10, 11)
- [ ] T4: Migration `ma_storage` – Bucket `ma-photos`, Policies auf `storage.objects`; lokaler Stack: Bucket auch in `supabase/config.toml` (US-MA-05)
- [ ] T5: Migration `ma_daily` – pg_cron-Job Löschung ausgesonderter Stücke nach 5 Jahren; `is_available = true` für MA (US-MA-10, 12)
- [ ] T6: pgTAP `supabase/tests/database/9xx_ma_*.test.sql` – RLS je Vorlage (lesen, bearbeiten, verwalten, ohne Recht, anon), alle Fehlercodes, Nummernvergabe, Prüfhinweise mit festem Datum, Zusatzfeld-Typen, Zurückholen nur manage, Storage-Policies (US-MA-01 bis 12)
- [ ] T7: Seed nach Abschnitt 9 inkl. Testzugang Mia Ausleihe (US-MA-13)
- [ ] T8: Frontend Übersicht mit Suche, Filtern, Karten mobil, leere Zustände (US-MA-01, 09)
- [ ] T9: Frontend Kategorien-Dialog (US-MA-02)
- [ ] T10: Frontend Material anlegen/bearbeiten mit Größen, Anzahl erhöhen, Zusatzfeld-Definitionen (US-MA-03, 04, 06)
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
