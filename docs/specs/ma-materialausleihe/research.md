# Research: Materialausleihe (MA) – MVP Bestand

Umsetzungsdatei zu [plan.md](plan.md). Technische Entscheidungen, die die Spec offenlässt. Fachlich gilt [spec.md](spec.md) v0.2.

## R1 Schreiben nur über Funktionen

- **Decision:** Alle Änderungen über `security definer`-Funktionen mit `set search_path = ''` und Prüfung `public.ad_has_level('MA', …)` im Rumpf; Tabellen nur mit `select`-Policy.
- **Rationale:** A8 (bestätigt); mehrere Regeln brauchen Zeilensperren und Folgeschreibungen in einer Transaktion (Nummern, Verlauf, Größen). Muster SC.
- **Alternatives considered:** Schreib-Policies mit Triggern (verteilt die Regeln auf Policies und Trigger, schwer testbar).

## R2 Fortlaufende Nummern je Material

- **Decision:** Zähler `ma_materials.next_piece_number`; `ma_add_pieces` sperrt die Materialzeile (`for update`), vergibt `next_piece_number … + p_count - 1` und erhöht den Zähler.
- **Rationale:** lückenlos, nie wiederverwendet (R10), sicher bei gleichzeitiger Pflege.
- **Alternatives considered:** `max(number) + 1` (würde Nummern ausgesonderter und gelöschter Stücke wiederverwenden); Sequenz je Material (zu viele Objekte).

## R3 Berechnete Werte in Views

- **Decision:** `ma_pieces_v` (nächste Prüfung, Hinweis, verfügbar) und `ma_materials_v` (Summen je Material und Größe) mit `security_invoker = true`; „heute“ über `public.ma_today()` (Europe/Berlin).
- **Rationale:** Werte sind immer aktuell (Prüfabstand-Änderung wirkt sofort, US-MA-08 AK3); RLS der Tabellen gilt in der View.
- **Alternatives considered:** gespeicherte Spalte `next_inspection_on` per Trigger (muss bei Änderung des Prüfabstands alle Stücke nachziehen); materialisierte View (Auffrischung nötig).

## R4 Nächste Prüfung über Monatsenden

- **Decision:** `last_inspection_on + make_interval(months => inspection_interval_months)`, Ergebnis `::date`.
- **Rationale:** Postgres kappt auf das Monatsende (31.01. + 1 Monat = 28./29.02.), wie in spec.md Abschnitt 5 R6/R13 beschrieben.

## R5 Zusatzfeld-Werte typisiert

- **Decision:** drei Spalten `value_text`, `value_date`, `value_number` mit Check „genau eine gesetzt“; Trigger prüft Passung zur Art und gleiches Material; die Funktion nimmt Text entgegen und wandelt um.
- **Rationale:** Filter und Sortierung nach Datum und Zahl korrekt; Muster EA (typisierte Felder).
- **Alternatives considered:** `jsonb` (keine Typprüfung in der Datenbank); nur Text (Sortierung falsch).

## R6 Fotos in Supabase Storage

- **Decision:** privater Bucket `ma-photos` per Migration (`insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) … on conflict (id) do nothing`); Policies auf `storage.objects` mit `bucket_id = 'ma-photos'` und `ad_has_level('MA', …)`; lokaler Stack zusätzlich `[storage.buckets.ma-photos]` in `config.toml`.
- **Rationale:** A10; Rechte wie das Material; keine öffentlichen URLs.
- **Alternatives considered:** öffentlicher Bucket (Fotos ohne Login abrufbar – widerspricht „nie an anon“); Foto als `bytea` in der Tabelle (Datenbankgröße im Free-Plan, langsame Übersicht).

## R7 Verkleinern im Browser

- **Decision:** `createImageBitmap` (mit `imageOrientation: 'from-image'`) → Canvas, längste Kante ≤ 1600 px → `canvas.toBlob('image/webp', 0.8)`; ist das Ergebnis > 1 MB, erneut mit 0,6; > 2 MB → Fehlermeldung. Eingang JPG, PNG, WebP bis 10 MB (R15).
- **Rationale:** keine neue Bibliothek, kostenfrei, Handyfotos (3–8 MB) werden ~200–500 KB.
- **Alternatives considered:** Verkleinern in einer Edge Function (Rechenzeit im Free-Plan, mehr Aufwand); Supabase Image Transformations (kostenpflichtig).

## R8 Löschen von Dateien

- **Decision:** Die Oberfläche löscht alte Fotos über `supabase.storage.from('ma-photos').remove([...])`, nachdem `ma_set_photo` bzw. `ma_delete_material` den alten Pfad zurückgegeben hat; Fehler beim Entfernen werden ignoriert (verwaiste Datei, A10).
- **Rationale:** Supabase blockiert `delete from storage.objects` per SQL (Datei bliebe im Objektspeicher).

## R9 Löschjob nach 5 Jahren

- **Decision:** `ma_daily()` per `cron.schedule('ma_daily', '10 3 * * *', …)`; löscht `ma_pieces` mit `retired_at < now() - interval '5 years'` (Verlauf und Werte per `on delete cascade`).
- **Rationale:** A9; Muster der übrigen Löschjobs.

## R10 Rechte-Startwerte

- **Decision:** Migration `ma_module` nach Muster `ad_tk_module`: Modul einfügen (hinter TK, `sort_order` verschieben), je Vorlage eine Zeile MA, dann `update` nur für Zeilen mit `level = 'none'`, `scope = 'all'`, `not can_approve`: Geschäftsstelle `manage`, alle übrigen `read`; neue Vorlage „Materialausleihe“ mit MA `edit`.
- **Rationale:** idempotent, überschreibt keine Änderungen des Admins; A1, A2.

## R11 Testdaten

- **Decision:** `supabase/seed-ma.sql`, aufgerufen von `seed.sh` mit `SEED_WITH_MA=1` (mit `test_password` für Mia Ausleihe); feste UUIDs mit Präfix `9…` für Materialien und Stücke; Datumswerte relativ zu `public.ma_today()`.
- **Rationale:** Muster SC/TK/DS (nicht in CI; pgTAP legt eigene Daten an).
