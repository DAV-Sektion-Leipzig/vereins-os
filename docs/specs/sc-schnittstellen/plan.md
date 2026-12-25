# Plan: Schnittstellen-Connector (SC) – MVP E-Mail über Brevo

Umsetzungsdatei zu [spec.md](spec.md) v0.2 (Ready, 27.10.2026); Tasks in [tasks.md](tasks.md). Hält die technischen Entscheidungen fest; fachlich gilt die Spec.

## Phasen

| Phase | Inhalt | Tasks (spec) | Merge |
|---|---|---|---|
| 1 | Datenbank (Tabellen, RLS, Funktionen, Jobs, Trigger Notfall-Admin), pgTAP, Edge Function `sc-send` mit Deno-Tests, Seed, Fehlercodes, Einrichtungs-Checkliste | T1–T12, T17 | Product Owner (Edge Function) |
| 2 | Oberfläche `/schnittstellen` (vier Reiter), Hinweis auf der Startseite, `ad_modules.is_available` für SC, Anleitung, Abnahmetest | T13–T16, T18, T19 | Product Owner |

## Entscheidungen

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P1 | Migrationen | `20261109000100` Typen, Tabellen, RLS, Spaltenrechte, Startwert Geschäftsstelle, Anlässe SC · `…0200` Pflege, Vorlagen, Postausgang, Hinweise · `…0300` Einstellen, Empfänger, Anlass AD, Trigger · `…0400` Funktionen der Edge Function, Jobs | je Thema eine Datei |
| P2 | Key | Vault-Eintrag `sc_connection_<id>`; Lesen in `sc_set_key` über `vault.decrypted_secrets` (für `postgres` freigegeben), Schreiben über `vault.create_secret`/`update_secret` | R11; keine Spalte für den Key |
| P3 | Zeitvergleich für R3 | `config_changed_at` und `last_test_ok_at` mit `clock_timestamp()`, damit Test und Änderung auch in derselben Transaktion eine Reihenfolge haben | pgTAP läuft in einer Transaktion |
| P4 | Protokoll bei Ablehnung | `sc_mail_enqueue` wirft den Fehler an das Modul (die Transaktion des Moduls entscheidet); `sc_mail_try_enqueue` fängt ihn und schreibt `enqueue_rejected` – für Trigger und Jobs | ein Fehler rollt sonst auch den Protokolleintrag zurück |
| P5 | Link | Spalte `sc_mail_occasions.link_path`; `{link}` = Vault `sc_app_url` (ohne Eintrag `http://localhost:5173`) + Pfad; Module übergeben `{link}` nicht | A6 |
| P6 | Fehlerarten | Edge Function ordnet zu: 400 mit Empfängerbezug → `recipient` (sofort fehlgeschlagen), übrige 400, 401, 403 → `auth`, 429 → `rate`, sonst und Zeitüberschreitung → `server`. Für die Störung zählen `auth` und `server`, nicht `rate` und `recipient` | spec 4, A7 |
| P7 | Grenzen | `sc_claim` zählt versendete E-Mails der Stunde bzw. des Tages (Europe/Berlin) und laufende Sperren; Test-E-Mails zählen nicht | R13; Test-E-Mails sind selten |
| P8 | Gateway | `sc-send` mit `verify_jwt = false` (config.toml, beim Bereitstellen `--no-verify-jwt`); Job über Header `x-sc-dispatch-secret` (Vergleich mit Vault), Test über JWT (`getUser`, `ad_has_level('SC','edit')`) | der Job hat kein JWT |
| P9 | Hinweise | `sc_status()` liefert `(kind, amount, message)` statt `(kind, count, text)` (Spaltennamen ohne Konflikt mit SQL-Namen) | technisch |
| P10 | Modulname | `ad_modules.name` für SC = „Schnittstellen“ (Q-SC1) | Navigation |
| P11 | Tests lokal | ohne Docker: Postgres 16 mit pgTAP und pg_cron, Platzhalter für `auth`, `vault`, `net`; vollständig in CI (`db-tests`) | Docker-Registries in der Cloud-Umgebung nicht erreichbar |

## Bezahldienst Stripe (Auftrag Product Owner 22.12.2026, spec.md Abschnitt 12)

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P12 | Migrationen | `20261224000100` Enum-Werte (eigene Datei, da neue Werte erst nach dem Commit nutzbar sind) · `…0200` Anbindung · `…0300` Zahlungen | je Thema eine Datei |
| P13 | Bezahlseite | Stripe Checkout (gehostet) über die HTTP-API ohne SDK, feste API-Version `2026-09-30.endive`; Zahlarten stellt das Stripe-Konto ein | keine Kartendaten im Vereins OS |
| P14 | Doppelte Zahlung | Idempotency-Key `sc_payment_<id>_<attempt>`; `attempt` steigt nur, wenn der alte Link sicher nicht mehr bezahlbar ist; vor einem neuen Link Abgleich mit Stripe | Zeitüberschreitung darf keinen zweiten Link erzeugen |
| P15 | Webhook | eigene Edge Function mit `verify_jwt = false`, Signatur (HMAC-SHA256, 5 Minuten) je Anbindung; Signaturschlüssel in Vault `sc_webhook_<id>`; ungültige Aufrufe ohne Protokolleintrag | öffentliche Adresse, kein Fluten des Protokolls |
| P16 | Stand | „bezahlt“ nur aus signierter Meldung oder Abgleich; Betrag, Währung und Modus werden verglichen | Rücksprung auf `/zahlung` beweist nichts |
| P17 | Zugriff der Module | Datenbankfunktion `sc_payment_request` (nicht für `authenticated`), Aufruf aus einer Funktion des Moduls: [contracts/zahlungen.md](contracts/zahlungen.md) | Rechte und Betrag prüft das Modul |
| P18 | Erstattung | im Stripe-Konto, gespiegelt über `charge.refunded`; eine später fehlgeschlagene Erstattung wird nicht gespiegelt | kein Recht zum Erstatten im Key nötig |

Constitution VII: Gebühren von Stripe je Zahlung sind zulässig (Product Owner 23.12.2026). Wer sie trägt, ist offen (Q-SC12, vor dem Livebetrieb).

## Wöchentliche Abzüge, Teil 1 (Auftrag Product Owner 25.12.2026, [nachtrag-abzuege.md](nachtrag-abzuege.md))

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P19 | Migrationen | `20270104000100` Enum-Werte (eigene Datei wie P12) · `…0200` Anbindung der Art Speicher, CSV, Läufe, Anlässe, Jobs | je Thema eine Datei |
| P20 | CSV erzeugen | in der Datenbank (`sc_backup_table_csv`, dynamisches SQL über `pg_attribute`, Ausgabe fest über `SET` an der Funktion: Datum ISO, Zeitzone UTC); die Edge Function setzt nur die BOM davor und lädt hoch | keine CSV-Bibliothek, eine Stelle für das Format, kaum Rechenzeit in der Edge Function (Grenze 2 s CPU) |
| P21 | Ablauf | je Tabelle ein Aufruf der Datenbank und ein `PUT`; kein Zwischenspeichern der Inhalte in der Datenbank | Speicherbedarf bleibt bei einer Tabelle; keine zweite Kopie der Echtdaten |
| P22 | Auslösen | Den Lauf legt immer die Datenbank an (`sc_backup_launch`), auch von Hand (`sc_backup_request` prüft SC verwalten); die Edge Function nimmt Abzüge nur mit dem Dispatch-Geheimnis und der id des Laufs an | Rechteprüfung in der Datenbank; ein nicht erreichbarer Aufruf fällt als hängender Lauf auf |
| P23 | Hintergrund | `sc-backup` antwortet sofort mit 202 und arbeitet über `EdgeRuntime.waitUntil` weiter; Zeitbudget 120 s | pg_net wartet nicht auf lange Antworten; Zeitlimit 150 s (kostenfrei) bzw. 400 s (Pro) |
| P24 | Adresse | `sc_backup_url()` leitet die Adresse aus dem Vault-Eintrag `sc_dispatch_url` ab | kein weiterer Handgriff im Vault |
| P25 | Signatur | `aws4fetch` 1.0.20 nur in `deps.ts`; `r2.ts` bekommt die Signatur von außen | die Deno-Tests laufen in CI ohne `node_modules` und dürfen kein npm-Paket laden |
| P26 | Teilergebnis | `inhalt.csv` zuerst leer, zuletzt gefüllt; kein Löschen im Speicher | „Object Read & Write“ genügt; ob es Löschen einschließt, nennt die Dokumentation von Cloudflare nicht |
| P27 | Zugangsdaten | ein Vault-Eintrag `sc_connection_<id>` mit `<Access Key ID>:<Secret Access Key>`; `sc_set_storage_key` prüft die Form und ruft `sc_set_key` | keine vierte Fassung von `sc_set_key`; ein direkt gesetzter, falsch aufgebauter Key scheitert am Test |
| P28 | Oberfläche | Art Speicher im Reiter „Anbindungen“, Läufe als Abschnitt darunter; Speicher und Läufe werden getrennt geladen | kein neuer Reiter; eine Vorschau ohne die Migration bleibt bedienbar |

## Offene Punkte für die Abnahme

- Bereitstellung der Edge Function und der Migrationen nach TEST und PROD folgt O1 (supabase/setup/README.md Abschnitt 2).
- Die Seed-Zeile „Anmeldung des Notfall-Admins“ (seed.sql) löst in TEST beim Seed einen Protokolleintrag `enqueue_rejected` aus, solange keine Anbindung für AD freigegeben ist; das ist gewollt (AK3).
