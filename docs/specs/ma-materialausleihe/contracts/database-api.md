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
| `ma_save_material` | `p_id`, `p_category`, `p_name`, `p_description`, `p_loan_fee`, `p_deposit`, `p_interval`, `p_sizes` (`[{id?, name \| null, numbers: text[], purchase_price?}]`) | uuid | bearbeiten |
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

## Teil C: Iteration 1b (spec.md Teil C)

Lesen mit MA bearbeiten: `ma_loans` (neue Spalten siehe Migration `20270104000500_ma_issue_tables.sql`), `ma_loan_charges`, `ma_loan_mails`, `ma_settings` (eine Zeile). PostgREST liefert `numeric` als Zahl, Datumswerte als ISO-Text.

### Lesende Funktionen

| Aufruf | Recht | Rückgabe (Zeilen) |
|---|---|---|
| `ma_loan_quote(p_kind, p_starts, p_ends, p_pieces uuid[])` | edit | `piece_id`, `fee` (null = Ausleihgebühr fehlt), `deposit`, `fee_missing bool` |
| `ma_loan_finance(p_loans uuid[])` | edit | je Ausleihe: `loan_id`, `fee_calc` (null = fehlt), `fee_due` (ohne Überziehungsgebühr; null = fehlt), `fee_is_manual bool`, `deposit_calc`, `deposit_due`, `deposit_is_manual bool`, `fee_missing bool`, `open_amount` (offene Gebühren), `open_deposit` (offene Kaution, 0 nach der Rücknahme), `late_fee_preview` (Überziehungsgebühr bei Rücknahme heute; nur `issued`, sonst 0), `retain_max` (höchster Einbehalt), `refund_amount` (bestätigt oder zu zahlen), `refund_ready bool` (jetzt zurückzuzahlen, noch nicht bestätigt), `deposit_state` (`none`, `open`, `received`, `released`, `refunded`), `is_settled bool` |
| `ma_extension_preview(p_id, p_ends)` | edit | ein Betrag (`numeric`): zusätzliche Gebühr |
| `ma_loan_todo()` | edit | eine Zeile: `overdue`, `due_today`, `issue_today`, `not_collected`, `refunds` (int) |
| `ma_failed_loans()` | edit | `loan_id`, `starts_on`, `pieces text`, `reason` (`condition`, `not_back`), `piece_ids uuid[]`; je Ausleihe und Grund eine Zeile |
| `ma_occupancy(p_from, p_to)` | read | wie Teil B, zusätzlich `is_issued`, `is_overdue` (null ohne MA bearbeiten); überfällige reichen bis heute |
| `ma_loan_labels(p_loans)` | edit | wie Teil B, zusätzlich `issued_by_name`, `returned_by_name`, `released_by_name`, `refunded_by_name` (null, wenn nicht geschehen) |
| `ma_piece_stats(p_from, p_to)` | read | wie Teil B, zusätzlich `income` (Zeitraum), `income_total` (gesamt) |

| `ma_loan_mail_state(p_loan uuid)` | edit | je E-Mail-Schritt eine Zeile, ältester zuerst: `step` (`not_collected`, `before_return`, `overdue_1`, `overdue_8`, `overdue_15`, `overdue_22`, `office_7`), `reference_on` (Ausgabe- bzw. Rückgabedatum), `happened_on` (versendet, sonst zuletzt eingestellt oder versucht am), `state` (`queued` wartet, `sent`, `failed` nicht zugestellt oder verworfen, `no_email`, `rejected` abgelehnt, `unknown` nach 90 Tagen im Postausgang gelöscht), `is_current bool` (Schritt gilt noch: Datum und Status passen, kein späterer Schritt). `skipped` fehlt |

Intern, ohne Recht für `authenticated`: `ma_reminders()` (Cron `ma_reminders`, täglich 07:00 UTC, gibt die Anzahl eingestellter E-Mails zurück). Nur ein abgelehnter Schritt (`rejected`) wird am nächsten Tag erneut versucht, solange er der letzte fällige ist; `no_email` nicht.

### Schreibende Funktionen

| Aufruf | Recht | Fehler (zusätzlich `MA_FORBIDDEN`, `MA_NOT_FOUND`, `MA_LOAN_LOCKED`, `MA_VALUE_INVALID`) |
|---|---|---|
| `ma_save_loan(…)` wie Teil B, `p_kind` auch `family` | edit | wie Teil B, `MA_LOAN_EXPIRED` |
| `ma_cancel_loan(p_id, p_reason)` | edit | – |
| `ma_set_loan_amounts(p_id, p_fee, p_fee_reason, p_deposit, p_deposit_reason)`; null = berechneter Betrag; nach der Ausgabe werden die Werte zur Kaution nicht beachtet | edit | `MA_REASON_REQUIRED`, `MA_DEPOSIT_TOO_HIGH` (`detail`: `{"amount": 360}`) |
| `ma_confirm_receipt(p_id, p_kind 'fee'/'deposit', p_on)` | edit | `MA_DATE_FUTURE`, `MA_FEE_MISSING` |
| `ma_undo_receipt(p_id, p_kind)` | edit | – |
| `ma_set_issue_day(p_id, p_on)` | edit | `MA_LOAN_LOCKED`, `MA_DATE_FUTURE`, `MA_VALUE_INVALID`, `MA_LOAN_EXPIRED`, `MA_PIECE_TAKEN` (`detail` wie Teil B) |
| `ma_issue_loan(p_id, p_on, p_pieces uuid[])` | edit | `MA_DATE_FUTURE`, `MA_LOAN_EXPIRED`, `MA_PIECES_UNCHECKED`, `MA_PIECE_UNAVAILABLE`, `MA_PIECE_NOT_BACK`, `MA_PIECE_TAKEN` (`detail` wie Teil B), `MA_FEE_MISSING` (`detail`: `{"material": …}`), `MA_PAYMENT_MISSING` |
| `ma_extend_loan(p_id, p_ends)` | edit | `MA_LOAN_OVERDUE`, `MA_DATE_ORDER`, `MA_PIECE_TAKEN` |
| `ma_return_loan(p_id, p_on, p_pieces jsonb, p_late_fee, p_late_fee_reason)`; `p_pieces` = `[{"piece_id", "condition", "note"}]`, `condition` null = unverändert; `p_late_fee` null = berechneter Betrag | edit | `MA_DATE_FUTURE`, `MA_DATE_ORDER`, `MA_PIECES_UNCHECKED`, `MA_NOTE_REQUIRED`, `MA_REASON_REQUIRED` |
| `ma_release_deposit(p_id, p_retained, p_reason)` | edit | `MA_REASON_REQUIRED`, `MA_RETAINED_TOO_HIGH` (`detail`: `{"amount": 360}`) |
| `ma_confirm_refund(p_id, p_on)` | manage | `MA_DATE_FUTURE`, `MA_NOTHING_TO_REFUND` |
| `ma_reset_issue(p_id)`, `ma_reset_return(p_id)` | edit | `MA_RESET_LOCKED` |
| `ma_save_settings(p_rate, p_handover, p_office_email)` | manage | `MA_EMAIL_INVALID` |

Verschieben ist `ma_save_loan` mit neuem Zeitraum. Meldungen zu den Fehlercodes: spec.md C2.4.

# Teil D: Homepage

**Edge Function `ma-public`** (ohne JWT):

| Aufruf | Antwort |
|---|---|
| `GET ?aktion=material` | `{ enabled, office_email, handover, rules_url, privacy_url, lead_days, max_weeks, starts[], ends[], materials[{ id, name, category, fee, deposit, photo_url, sizes[{ id, name }] }] }` |
| `GET ?aktion=frei&von&bis` | `[{ material_id, size_id, free, next_starts_on }]` |
| `POST { aktion: 'kosten', von, bis, material[{ material_id, size_id, count }] }` | `{ items[{ material_id, size_id, count, fee, deposit }], fee, deposit, total }` |
| `POST { aktion: 'reservieren', name, email, mitgliedsnummer, von, bis, material, ausleihordnung, website }` | `{ confirm_by }`; `website` ist das unsichtbare Feld |
| `POST { aktion: 'status' \| 'bestaetigen', schluessel }` | `{ state, starts_on, ends_on, confirm_by, items[{ name, size, count }] }`; ohne Angaben außer bei `open` und `confirmed` |

Fehler: `{ code, detail }`. `detail` bei `MA_PUBLIC_TAKEN` `{ material, free }`, bei `MA_PUBLIC_DATE` `{ lead_days, max_weeks }`.

**Für `authenticated`:** `ma_set_material_public(p_id, p_public)`, `ma_save_public_settings(p_enabled, p_lead_days, p_max_weeks, p_closed_days, p_bank_recipient, p_bank_iban, p_rules_url, p_privacy_url)`, `ma_cancel_loan(p_id, p_reason, p_notify)`, `ma_occupancy` mit `is_requested` und `confirm_by`, `ma_materials_v` mit `is_public`.
