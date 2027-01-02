# Tasks: Schnittstellen-Connector (SC)

Stand: 27.10.2026 · Grundlage: spec.md v0.2 (Ready), 02-stories.md v0.2 · Umsetzungsdatei (pflegt Claude Code)

Die Tasks folgen spec.md Abschnitt 10 (T1–T19); Entscheidungen in [plan.md](plan.md).

## Regeln für alle Tasks

- Keine Echtdaten, kein echter Key in Repository, Seed oder Tests (R14).
- Nie gegen PROD; Ausrollen nach TEST nur nach Freigabe des Product Owners (supabase/setup/README.md Abschnitt 2a).

## Phase 1: Datenbank und Edge Function

- [x] ST01 (spec T1) `supabase/migrations/20261109000100_sc_tables.sql`: Typen, Tabellen, Indizes, RLS, Spaltenrechte; pg_net
- [x] ST02 (spec T2) Startwert Geschäftsstelle SC lesen, Modulname „Schnittstellen“, Anlässe `sc_test`, `sc_key_expiry` (im selben File); `is_available` → ST13
- [x] ST03 (spec T3) `…0200_sc_admin.sql`: `sc_save_connection`, `sc_set_key` (Vault), `sc_set_state`, `sc_set_modules`
- [x] ST04 (spec T4) `sc_save_occasion`, `sc_preview_occasion`, `sc_occasion_texts`
- [x] ST05 (spec T5) `…0300_sc_enqueue.sql`: `sc_mail_enqueue`, `sc_mail_try_enqueue`, `sc_recipient_email`, `sc_persons_with_level`
- [x] ST06 (spec T6) `…0400_sc_dispatch.sql`: `sc_check_dispatch_secret`, `sc_claim`, `sc_connection_key`, `sc_report`, `sc_test_prepare`, `sc_test_report`
- [x] ST07 (spec T7) `sc_outbox_retry`, `sc_outbox_discard`, `sc_outbox_content`, `sc_status`
- [x] ST08 (spec T8) Jobs `sc-dispatch` (5 Minuten) und `sc-daily` (02:40)
- [x] ST09 (spec T9) Anlass `ad_emergency_login`, Trigger `sc_ad_emergency_login_mail` auf `ad_audit_log`
- [x] ST10 (spec T10) pgTAP `supabase/tests/database/900_sc.test.sql` (113 Prüfungen); `020_persons_rights` um Geschäftsstelle SC lesen ergänzt
- [x] ST11 (spec T11) Edge Function `supabase/functions/sc-send/` (handler, brevo, deps), Deno-Tests `index.test.ts`; `config.toml` `verify_jwt = false`
- [x] ST12 (spec T12) Seed `supabase/seed-sc.sql` über `SEED_WITH_SC=1 supabase/seed.sh`
- [x] ST17 (spec T17) Checkliste `supabase/setup/README.md` Abschnitt 2a; Fehlercodes `SC_*` in `docs/specs/ad-administration/contracts/error-codes.md`

## Phase 2: Oberfläche (Merge durch den Product Owner)

- [x] ST13 (spec T13) `/schnittstellen` (`src/features/sc/`), Kachel auf der Startseite, Reiter „Anbindungen“ mit Dialogen; Migration `20261110000100_sc_available.sql` (`is_available`, `sc_actor_names`)
- [x] ST14 (spec T14) Reiter „Vorlagen“ (Platzhalter zum Einfügen, Zähler, Vorschau)
- [x] ST15 (spec T15) Reiter „Postausgang“ und „Protokoll“ (Filter über die Adresse, 50 je Seite)
- [x] ST16 (spec T16) Hinweiskarte auf der Startseite (nur mit SC lesen)
- [x] ST18 (spec T18) Anleitung v4.0: Admin, Geschäftsstelle, Wörterliste, Ablaufbild `postausgang`; Bilder `sc-*` vorläufig aus der Oberfläche mit simulierten Antworten, neu erzeugen mit dem Workflow „Anleitung: Bilder erzeugen“ (Filter `sc-`), sobald TEST Migrationen und Seed hat
- [ ] ST19 (spec T19) [abnahme-test.md](abnahme-test.md) angelegt; Abnahme in TEST durch den Product Owner

## Phase 3: Bezahldienst Stripe (Merge durch den Product Owner)

- [x] ST20 Anbindungsart `payment_stripe`: Key, Modus, Signaturschlüssel, Aktivierung (`20261224000100`, `…0200`)
- [x] ST21 Zahlungen: Tabelle `sc_payments`, Funktionen, Löschlauf (`20261224000300`); pgTAP `930_sc_payments.test.sql`
- [x] ST22 Edge Functions `sc-pay` und `sc-stripe-webhook` mit Deno-Tests (Stripe simuliert)
- [x] ST23 Oberfläche: Anbindung Stripe, Reiter „Zahlungen“, Seite `/zahlung`, `src/lib/payments.ts`
- [x] ST24 Vertrag für Fachmodule [contracts/zahlungen.md](contracts/zahlungen.md), Einrichtung in `supabase/setup/README.md` 2b, Seed, Anleitung v5.2
- [ ] ST25 Abnahme mit dem echten Stripe-Konto im Testmodus ([abnahme-test.md](abnahme-test.md) Abschnitt 4)
- [ ] ST26 Materialausleihe: Zahlung je Ausleihe anlegen (braucht die Ausleihen aus MA Iteration 1; Zahlung bisher für Iteration 2 vorgesehen, Zeitpunkt [OFFEN] Q-MA16; nicht Teil dieses Pull Requests)

## Phase 4: Wöchentliche Abzüge, Teil 1 (Merge durch den Product Owner; [nachtrag-abzuege.md](nachtrag-abzuege.md))

- [x] ST27 (T20–T25) Datenbank: Art `storage_r2`, `sc_backup_runs`, CSV, `inhalt.csv`, Läufe, Anlässe, pg_cron (`20270104000100`, `…0200`)
- [x] ST28 (T26) Edge Function `sc-backup` mit Deno-Tests (R2 und Datenbank simuliert)
- [x] ST29 (T27) pgTAP `950_sc_backup.test.sql`; `900_sc.test.sql` kennt die zwei neuen Anlässe
- [x] ST30 (T28) Oberfläche: Speicher anbinden, „Abzug jetzt erstellen“, Abschnitt „Abzüge“
- [x] ST31 (T29) Seed, `supabase/setup/README.md` 2c, Fehlercodes, Anleitung v5.11 (Bilder fehlen: `sc-anbindungen` neu erzeugen, sobald TEST die Migration hat)
- [x] ST32 (T30) Einrichtung bei Cloudflare und erster echter Abzug in Produktiv durch den Product Owner (erfolgreich 25.12.2026)
- [x] ST33 (T31–T33) Listen für den Notbetrieb ([nachtrag-listen.md](nachtrag-listen.md) Teil A): `20270107000100_sc_lists.sql`, pgTAP `961_sc_lists.test.sql`, `sc-backup` mit `listen.ts` und `xlsx.ts`, Deno-Tests
- [ ] ST34 (T34) Anleitung v6.13 und Einrichtung ergänzt, Abnahme im Testsystem erfolgreich (31.12.2026); offen: Produktiv ([abnahme-test.md](abnahme-test.md) Abschnitt 6)
- [x] ST35 (T35, T36) Rückimport der Listen (Teil B, US-SC-29 und US-SC-30): `20270107000200_sc_list_import.sql`, pgTAP `962_sc_list_import.test.sql`, Skript `scripts/sc-listen/` (`npm run sc:listen`) mit Tests, Anleitung v6.17
- [ ] ST37 (T37) Probe im Testsystem ([abnahme-test.md](abnahme-test.md) Abschnitt 7); nach einem Neuaufbau aus `tabellen/` erst mit dem Skript aus ST36 möglich
- [ ] ST36 Hinweis auf der Startseite (BK-R5), Skript zum Wiedereinspielen der Tabellen (B6), Fotos (B5)

## Abweichungen und Präzisierungen gegenüber spec.md (zur Kenntnis des Product Owners)

- `sc_status()` liefert die Spalten `kind, amount, message` (plan.md P9).
- Neue Spalte `sc_mail_occasions.link_path` für den Platzhalter `{link}` (P5).
- Zusätzliche Funktion `sc_mail_try_enqueue`; nur sie schreibt `enqueue_rejected` ins Protokoll (P4).
- `sc_report` erhält die Fehlerart; 429 zählt nicht für die Störung, übrige 400 zählen als Konfigurationsfehler (P6).
- Test-E-Mails zählen nicht für das Tageslimit (P7).
- `ad_modules.is_available` für SC kommt mit der Oberfläche (ST13), nicht mit T2, damit die Navigation nicht auf eine leere Seite zeigt.
- Zusätzliche Lesefunktion `sc_actor_names(uuid[])` für die Spalte „Von“ im Protokoll (nur mit SC lesen, nur Namen).
- Route `/schnittstellen` statt Modulkürzel (wie `/dashboard`).

### Rückimport der Listen (nachtrag-listen.md Teil B)

- Ein Lauf umfasst alle geänderten Dateien in einer Transaktion, nicht jede Datei für sich (T36): Vorläufige Kennungen gelten über alle Dateien (R52), und bei Fehlern ist nichts geschrieben.
- [ANNAHME] Der Lauf handelt im Namen eines Zugangs, der die betroffenen Module verwalten darf (Rechte der Geschäftsstelle); das Skript fragt nach der Login-Adresse. Die Vorlage „Admin“ reicht nicht, weil sie Gruppen und Anwesenheiten nur liest. So gelten alle Prüfungen der Speicherfunktionen (R55), und der Verlauf nennt eine Person.
- [ANNAHME] `sc_list_imports` merkt sich eingespielte neue Zeilen (Datei und Stand, vorläufige Kennung oder Prüfsumme, angelegter Eintrag), ohne Inhalte, höchstens ein Jahr (US-SC-30 AK2).
- [ANNAHME] Ein Konflikt gilt je Angabe: Die übrigen Angaben der Zeile werden übernommen. Ein gesperrter Einsatz bleibt als Ganzes unverändert.
- [ANNAHME] Mit vorhandenen Zeilen von „Trainingszeiten“ und „Trainer und Helfer“ lässt sich nur das Ende ändern, wie in der Oberfläche. Pflichtangaben und Enddaten lassen sich nicht leeren.
- [OFFEN] `nachtrag-listen.md` Abschnitt 4 nennt im Blatt „Trainer und Helfer“ die Spalte „Trainingseinheiten pro Woche“ als bearbeitbar. Das Vereins OS kennt diese Angabe bei Funktionen in einer Gruppe nicht. Der Rückimport übernimmt sie nicht und nennt sie als Hinweis. Vorschlag: Spalte in diesem Blatt entfernen.

### Versand jede Minute (Auftrag Product Owner 02.01.2027)

- [x] Job `sc-dispatch` läuft jede Minute statt alle 5 Minuten (Migration `20270108000100`); ersetzt den Takt aus ST08.
- [x] Job `sc-dispatch-log` löscht täglich um 03:05 UTC die Läufe von `sc-dispatch` aus `cron.job_run_details`, die älter als 7 Tage sind; pg_cron räumt das Protokoll nicht selbst auf.
- [x] Hinweis auf der Seite zum Reservieren: „in den nächsten Minuten“ statt „in den nächsten 10 Minuten“.
