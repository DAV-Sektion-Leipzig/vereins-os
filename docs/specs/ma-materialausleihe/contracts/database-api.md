# Contract: Datenbank-Schnittstelle Materialausleihe (MA)

Umsetzungsdatei zu [plan.md](../plan.md). Was das Frontend von der Datenbank liest und aufruft. Wirkung und Regeln der Funktionen: [spec.md](../spec.md) Abschnitt 2.3; Tabellen und Views: [data-model.md](../data-model.md).

## Lesen (PostgREST, RLS mit MA lesen)

| Quelle | Verwendet in | Filter / Sortierung |
|---|---|---|
| `ma_materials_v` | Übersicht, Kopf des Details, Startseiten-Kachel | alle Zeilen; Sortierung `category_name, name` im Browser |
| `ma_categories` | Filter, Auswahl, Kategorien-Dialog | `order=name` |
| `ma_pieces_v` | Detail | `material_id=eq.<id>`, `order=number` |
| `ma_fields` | Detail, Bearbeiten | `material_id=eq.<id>`, `order=sort_order,name` |
| `ma_field_values` | Detail | `piece_id=in.(…)` bzw. über `field_id=in.(…)` |
| `ma_sizes` | Bearbeiten | `material_id=eq.<id>`, `sort_order=gte.0`, `order=sort_order` |
| Storage `ma-photos` | Übersicht, Detail | `createSignedUrls(paths, 3600)` |

## Funktionen (RPC über `callFunction`)

| Funktion | Parameter (JSON) | Rückgabe | Stufe |
|---|---|---|---|
| `ma_save_category` | `p_id` (uuid \| null), `p_name` | uuid | bearbeiten |
| `ma_delete_category` | `p_id` | – | bearbeiten |
| `ma_save_material` | `p_id`, `p_category`, `p_name`, `p_description`, `p_fee_day`, `p_fee_week`, `p_deposit`, `p_interval`, `p_sizes` (`[{id?, name \| null, numbers: text[], purchase_price?}]`) | uuid | bearbeiten |
| `ma_add_pieces` | `p_material`, `p_size` (uuid \| null), `p_numbers` (text[], 1–200), `p_purchase_price` (numeric \| null) | text[] (neue Nummern, getrimmt) | bearbeiten |
| `ma_set_piece_number` | `p_piece`, `p_number` (text, 1–20 Zeichen) | text (neue Nummer) | bearbeiten |
| `ma_set_photo` | `p_material`, `p_path` (text \| null) | text \| null (alter Pfad) | bearbeiten |
| `ma_set_condition` | `p_pieces` (uuid[]), `p_condition`, `p_note` | – | bearbeiten (zurückholen: verwalten) |
| `ma_set_dates` | `p_pieces`, `p_purchased_on`, `p_last_inspection_on`, `p_set_purchase`, `p_set_inspection` | – | bearbeiten |
| `ma_save_field` | `p_id`, `p_material`, `p_name`, `p_type`, `p_sort` | uuid | bearbeiten |
| `ma_delete_field` | `p_id` | – | bearbeiten |
| `ma_set_field_value` | `p_piece`, `p_field`, `p_value` (text \| null) | – | bearbeiten |
| `ma_delete_material` | `p_id` | text \| null (Foto-Pfad) | verwalten |
| `ma_piece_history` | `p_piece` | `[{condition, note, recorded_at, recorded_by_name}]` | lesen |

`ma_save_material` legt beim Anlegen die Stücke der `numbers`-Angaben selbst an (ruft intern `ma_add_pieces`); beim Bearbeiten ebenso für nicht leere `numbers`. So genügt ein Aufruf je Speichern. `add_count` (bis Migration `20261229000100`) wird mit `MA_VALUE_INVALID` abgelehnt.

Nummern (Product Owner 23.12.2026, Migration `20261229000100`): frei wählbarer Text, 1–20 Zeichen, getrimmt, im ganzen Bestand eindeutig ohne Groß-/Kleinschreibung. Geprüft in der internen Funktion `ma_check_numbers` unter `pg_advisory_xact_lock` (`MA_NUMBER_TAKEN`, `detail` = `{"number", "material"}`, `material` null bei doppelter Eingabe). Die Tabelle sichert hart nur `unique (material_id, lower(number))`, weil Stücke von vorher materialübergreifend dieselben Zahlen haben dürfen, bis sie umbenannt werden.

## Fehlercodes

`errcode = 'P0001'`, `message` = Code; Zuordnung zu Texten in `src/features/ma/errors.ts` nach spec.md Abschnitt 2.3. Zusätzlich aus Triggern: `MA_SIZE_REQUIRED` („Bitte wähle eine Größe.“). Unbekannte Fehler: „Das hat nicht geklappt. Bitte versuch es noch einmal.“ (Muster `src/lib/errors.ts`).

## Storage

| Aktion | Aufruf | Stufe |
|---|---|---|
| hochladen | `storage.from('ma-photos').upload('<material_id>/<uuid>.webp', blob, { contentType: 'image/webp', upsert: false })` | bearbeiten |
| entfernen | `storage.from('ma-photos').remove([pfad])` | bearbeiten |
| anzeigen | `storage.from('ma-photos').createSignedUrls(pfade, 3600)` | lesen |

## Teil B: Iteration 1a

Funktionen und Fehlercodes nach [spec.md](../spec.md) B2.3. Abweichend bzw. ergänzend:

| Aufruf | Recht | Rückgabe |
|---|---|---|
| `ma_loan_labels(p_loans uuid[])` | bearbeiten | je Ausleihe `loan_id`, `borrower_label` („unkenntlich“ nach der Löschung), `created_by_name`, `updated_by_name` (plan.md P19) |
| `ma_save_material(…, p_sizes)` | bearbeiten | je Eintrag zusätzlich optional `purchase_price` für die neuen Stücke (P20) |
| `ma_loans`, `ma_loan_pieces` | bearbeiten bzw. lesen | `select` über RLS |

`MA_PIECE_TAKEN` und `MA_PIECE_UNAVAILABLE` liefern in `details` JSON: `material`, `number`, bei `MA_PIECE_TAKEN` zusätzlich `starts_on`, `ends_on` der anderen Ausleihe (ohne Namen).
