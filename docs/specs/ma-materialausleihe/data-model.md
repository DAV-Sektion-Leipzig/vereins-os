# Data Model: Materialausleihe (MA) – MVP Bestand

Umsetzungsdatei zu [plan.md](plan.md). Spalten, Typen und Pflichtangaben stehen in [spec.md](spec.md) Abschnitt 2; hier nur, was die Umsetzung zusätzlich festlegt (Constraints, Indizes, Trigger, View-Definitionen). Begriffe nach glossar.md v1.13.

## Beziehungen

```text
ma_categories 1 ── n ma_materials 1 ── n ma_sizes
                          │  1                │ 1
                          │                   │
                          n                   n (optional)
                       ma_pieces ─────────────┘
                          │ 1          1 │
                          n              n
              ma_piece_conditions    ma_field_values n ── 1 ma_fields n ── 1 ma_materials
```

## Constraints und Indizes

| Tabelle | Constraint / Index |
|---|---|
| `ma_categories` | `check (char_length(btrim(name)) between 1 and 60)`; `unique index on (lower(btrim(name)))` |
| `ma_materials` | `check (char_length(btrim(name)) between 1 and 80)`; `check (description is null or char_length(description) <= 1000)`; `check (loan_fee is null or loan_fee >= 0)` (leer nur bei Material von vor der Umstellung am 25.12.2026; `fee_day`, `fee_week` ungenutzt), `check (deposit is null or deposit >= 0)`; `check (inspection_interval_months is null or inspection_interval_months between 1 and 120)`; `unique index on (category_id, lower(btrim(name)))`; `index on (category_id)` |
| `ma_sizes` | `check (char_length(btrim(name)) between 1 and 20)`; `unique index on (material_id, lower(btrim(name)))`; `sort_order = -1` = ausgeblendet (A12) |
| `ma_pieces` | `number text`: `check (char_length(number) between 1 and 20 and number = btrim(number))`, `unique index on (material_id, lower(number))`, `index on (lower(number))`, im ganzen Bestand eindeutig über `ma_check_numbers` (Migration `20261229000100`; vorher `int` aus `ma_materials.next_piece_number`, entfallen); `check ((condition = 'retired') = (retired_at is not null))`; `check (purchased_on is null or purchased_on <= current_date + 1)` [Grobprüfung; genaue Prüfung mit `ma_today()` in den Funktionen]; `index on (material_id, condition)`; `index on (retired_at) where retired_at is not null` |
| `ma_piece_conditions` | `check (note is null or char_length(note) <= 500)`; `index on (piece_id, recorded_at desc)` |
| `ma_fields` | `check (char_length(btrim(name)) between 1 and 40)`; `unique index on (material_id, lower(btrim(name)))` |
| `ma_field_values` | `primary key (piece_id, field_id)`; `check (num_nonnulls(value_text, value_date, value_number) = 1)`; `check (value_text is null or char_length(value_text) <= 200)`; `index on (field_id)` |

## Trigger

| Trigger | Tabelle | Wirkung |
|---|---|---|
| `ma_pieces_guard` (before insert/update) | `ma_pieces` | `size_id` gehört zum selben Material; hat das Material sichtbare Größen (`sort_order >= 0`), ist `size_id` bei nicht ausgesonderten Stücken Pflicht (`MA_SIZE_REQUIRED`), ohne Größen muss sie null sein (R9) |
| `ma_field_values_guard` (before insert/update) | `ma_field_values` | Feld und Stück im selben Material; gesetzte Spalte passt zu `field_type` (`MA_VALUE_INVALID`) |
| `ma_fields_type_guard` (before update) | `ma_fields` | `field_type` unveränderlich, wenn Werte existieren (`MA_FIELD_TYPE_LOCKED`, A7) |
| `ma_stamp` (before update) | alle mit `updated_at` | `updated_at = now()`, `updated_by = auth.uid()` (Muster `ad_stamp_update`) |

## Hilfsfunktion

- `ma_today() returns date` – `(now() at time zone 'Europe/Berlin')::date`; `stable`, `grant execute … to authenticated`.

## Views

**`ma_pieces_v`** (`security_invoker = true`)

```text
select p.*, s.name as size_name, s.sort_order as size_sort,
       case when m.inspection_interval_months is not null and p.last_inspection_on is not null
            then (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date end
         as next_inspection_on,
       <inspection_hint nach spec.md 2.2 / R13, Grenze 30 Tage (A5)> as inspection_hint,
       p.condition in ('new','good','used') as is_available
  from ma_pieces p join ma_materials m on m.id = p.material_id
  left join ma_sizes s on s.id = p.size_id
```

**`ma_materials_v`** (`security_invoker = true`)

- je Material: `category_name`; Zählungen aus `ma_pieces_v` (`count(*) filter (where condition <> 'retired')` = `pieces_in_stock`, `… filter (where is_available)` = `pieces_available`, `… filter (where inspection_hint = 'due_soon' | 'overdue' | 'not_inspected')`); `sizes` = `jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'in_stock', …, 'available', …) order by s.sort_order)` nur sichtbare Größen; `all_retired = count(*) > 0 and count(*) filter (where condition <> 'retired') = 0`.

## Zustandsübergänge

Wie spec.md Abschnitt 4; durchgesetzt in `ma_set_condition` (Recht, Bemerkung, `retired_at`) und `ma_daily` (Löschung).

## Rechte (technisch)

- Jede Tabelle: `alter table … enable row level security`; `revoke all … from public, anon, authenticated`; `grant select … to authenticated`; Policy `<tabelle>_select for select to authenticated using (public.ad_has_level('MA', 'read'))`.
- Views: `grant select … to authenticated`; `revoke all … from public, anon`.
- Funktionen: `revoke all … from public, anon, authenticated`; `grant execute … to authenticated` (außer `ma_daily`: nur `postgres`).
- Storage: vier Policies auf `storage.objects` (select/insert/update/delete) nach spec.md 2.4.

---

# Teil B: Iteration 1a

Spalten, Checks und Funktionen stehen in spec.md B2; hier nur die technischen Ergänzungen (plan.md Teil B).

- **`ma_loans`** 1 – n **`ma_loan_pieces`** n – 1 `ma_pieces`; `ma_loans.person_id` → `ea_persons` (`on delete set null`).
- **Ausschlussbedingung** `ma_loan_pieces_no_overlap` (P16): halboffener Zeitraum `[Ausgabe, Rückgabe)`, mindestens ein Tag, nur `is_active`.

| Bestehende Ausleihe | Neue Ausleihe | Ergebnis |
|---|---|---|
| 13.–20. | 20.–27. | erlaubt (Rückgabetag = Ausgabetag) |
| 13.–20. | 18.–25. | abgelehnt |
| 13.–20. | 20.–20. | erlaubt |
| 20.–20. | 20.–27. | abgelehnt (eintägige Ausleihe belegt ihren Tag, spec.md B2.2) |
| 13.–20., abgesagt | 13.–20. | erlaubt |

- **Trigger `ma_loans_person_removed`** (vor Änderung): `person_id` wird leer und `anonymized_at` ist leer → Ausleihe unkenntlich (P18).
- **Datum:** überall `ma_today()`, in pgTAP mit festem Wert.
- **Kopierte Daten:** `ma_loan_pieces.starts_on/ends_on/is_active` schreibt nur `ma_save_loan` und `ma_cancel_loan`.

# Teil C: Iteration 1b

Tabellen, Spalten und Funktionen: spec.md MA C2 und [contracts/database-api.md](contracts/database-api.md) Teil C.

| Zustand | Bedeutung | Übergänge |
|---|---|---|
| `reserved` | reserviert (auch „nicht abgeholt“, wenn `starts_on` vorbei ist) | `ma_issue_loan` → `issued`; `ma_cancel_loan` → `cancelled` |
| `issued` | ausgegeben (überfällig, wenn `ends_on` vorbei ist) | `ma_return_loan` → `returned`; `ma_reset_issue` → `reserved` |
| `returned` | zurückgegeben | `ma_reset_return` → `issued`, solange keine Rückzahlung bestätigt ist |
| `cancelled` | abgesagt | – |

- „Erledigt“ ist kein eigener Zustand, sondern wird berechnet (`ma_loan_money.is_settled`): nichts offen, Kaution freigegeben, Rückzahlung bestätigt.
- `ma_loan_charges`: je Ausleihe und Stück Gebühr und Einnahme, ab der Ausgabe. `ma_loan_mails`: verschickte Erinnerungen (Pull Request 3). `ma_settings`: genau eine Zeile.
