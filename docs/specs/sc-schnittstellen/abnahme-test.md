# Abnahme-Test: Schnittstellen-Connector (SC) – MVP E-Mail über Brevo

Umsetzungsdatei zu Spec T19 ([tasks.md](tasks.md), ST19). Grundlage: spec.md v0.2 Abschnitte 6 und 9, [plan.md](plan.md). Stand: 27.10.2026.

Legende: **erledigt** = von Claude Code geprüft · **offen (PO)** = mit Testzugang in der Vorschau gegen TEST, führt der Product Owner aus · **wartet** = Voraussetzung fehlt.

## 1. Voraussetzungen

| Punkt | Stand |
|---|---|
| Migrationen `20261109000100`–`…0400` und `20261110000100` in TEST | offen (PO, Weg nach O1) |
| Edge Function `sc-send` in TEST ohne JWT-Prüfung des Gateways bereitgestellt | offen (PO, supabase/setup/README.md Abschnitt 2a) |
| Vault in TEST: `sc_dispatch_url`, `sc_dispatch_secret`, `sc_app_url` (Vorschau-Adresse) | offen (PO) |
| Brevo: eigener API-Key für TEST, IP-Beschränkung für API-Keys aus | offen (PO) |
| Seed `SEED_WITH_SC=1 supabase/seed.sh` in TEST (nach `seed.sql`) | offen (PO) |
| Testzugänge: Admin (`test.admin@`), Geschäftsstelle (`test.geschaeftsstelle@`), Notfall-Admin (`test.notfall@`), Referent:in (`test.referent@`) | vorhanden (seed.sql) |

## 2. Automatische Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `db-tests`: pgTAP `900_sc` (Rechte, Key, Freigaben, Vorlagen, Postausgang, Versand, Grenzen, Notfall-Admin, Jobs, Namen) | erledigt (grün, PR #104; Erweiterung ST13 in diesem PR) |
| Deno-Tests `sc-send` (14, Brevo simuliert) | erledigt (PR #104) |
| `tsc -b`, `oxlint`, `vite build` | erledigt |
| Oberfläche lokal im Browser (Playwright, simulierte Antworten) als Admin und Geschäftsstelle, 1280 px und 375 px | erledigt |

## 3. Fachliche Abnahme (Vorschau gegen TEST)

| # | Testzugang | Schritt | Erwartet | Ergebnis |
|---|---|---|---|---|
| 1 | Referent:in | `/schnittstellen` | „Kein Zugriff“; Startseite ohne Kachel „Schnittstellen“ | offen (PO) |
| 2 | Geschäftsstelle | `/schnittstellen` | Anbindung „E-Mail Test“ (abgeschaltet), keine Schaltflächen; Vorlagen ohne Text; Postausgang ohne „Inhalt“ | offen (PO) |
| 3 | Admin | Anbindung „E-Mail Test“ → „Key hinterlegen“ mit dem TEST-Key von Brevo | „hinterlegt: …“ mit 4 Zeichen; Key nicht mehr sichtbar | offen (PO) |
| 4 | Admin | „aktivieren“ vor dem Test | „Bitte zuerst einen erfolgreichen Test durchführen.“ (R3) | offen (PO) |
| 5 | Admin | „Test-E-Mail senden“ | „Test erfolgreich“; E-Mail im Posteingang von `test.admin@` (nicht Junk); Absender `noreply@vereins-os-leipzig.de` | offen (PO) |
| 6 | Admin | „aktivieren“ | Zustand „aktiv“ | offen (PO) |
| 7 | Admin | Vorlage „Anmeldung des Notfall-Admins“: `{vorname}` einfügen, speichern | „Der Platzhalter {vorname} ist für diesen Anlass nicht erlaubt.“ (R8) | offen (PO) |
| 8 | Notfall-Admin | anmelden | nach höchstens 10 Minuten E-Mail „Anmeldung des Notfall-Admins“ bei `test.admin@` (ohne Namen); Postausgang „versendet“ | offen (PO) |
| 9 | Admin | Postausgang: fehlgeschlagene Seed-E-Mail „erneut senden“ | Zustand „wartet“, danach „versendet“ | offen (PO) |
| 10 | Admin | „Key wechseln“ mit ungültigem Key, „Test-E-Mail senden“ | „gestört“, Fehler „401 …“; Hinweis auf der Startseite (auch Geschäftsstelle) | offen (PO) |
| 11 | Admin | gültigen Key wieder hinterlegen, Test | wieder „aktiv“ | offen (PO) |
| 12 | Admin | Protokoll | Einträge zu Key, Test, Versand, Vorlage; Key und Inhalt nie sichtbar | offen (PO) |
| 13 | alle | 375 px | Seiten ohne waagerechtes Scrollen bedienbar | offen (PO) |

## 4. Bezahldienst Stripe (Testmodus)

Automatisch geprüft: pgTAP `930_sc_payments` (65), Deno-Tests `sc-pay` (11) und `sc-stripe-webhook` (6), Ablauf im Browser gegen den lokalen Stack mit simuliertem Stripe. **Nicht geprüft:** ein Aufruf gegen das echte Stripe (Konto fehlt noch).

Voraussetzungen: `supabase/setup/README.md` Abschnitt 2b, Stripe-Konto im Testmodus.

| # | Testzugang | Schritt | Erwartet | Ergebnis |
|---|---|---|---|---|
| 14 | Admin | Anbindung „Bezahldienst (Stripe)“, Key `rk_test_…`, Meldungen einrichten, „Verbindung testen“ | „Test erfolgreich“, Testmodus | offen (PO) |
| 15 | Admin | „aktivieren“, Modul Schnittstellen freigeben, „Testzahlung anlegen“ | Zahlungslink führt zu Stripe, 1,00 € | offen (PO) |
| 16 | Admin | mit Testkarte bezahlen | Seite „Danke!“; Zahlung wird ohne Zutun „bezahlt“ | offen (PO) |
| 17 | Admin | Testzahlung in Stripe teilweise, dann ganz erstatten | „teilweise erstattet“, dann „erstattet“ | offen (PO) |
| 18 | Admin | weitere Testzahlung „stornieren“, alten Link öffnen | Link ungültig | offen (PO) |
| 19 | Geschäftsstelle | `/schnittstellen/zahlungen` | Liste ohne Schaltflächen | offen (PO) |

## 5. Wöchentliche Abzüge (Cloudflare R2)

Grundlage: [nachtrag-abzuege.md](nachtrag-abzuege.md) (US-SC-21 bis US-SC-25). Einrichtung: `supabase/setup/README.md` Abschnitt 2c. Probe mit dem echten Cloudflare R2 am 25.12.2026; „erledigt (PO)“ = vom Product Owner ausgeführt und gemeldet. Claude Code sieht Produktiv nicht ein.

| # | Umgebung | Schritt | Erwartet | Ergebnis |
|---|---|---|---|---|
| 20 | Testsystem | Anbindung „Speicher (Cloudflare R2)“ mit eigenem Bucket anlegen, Zugangsdaten hinterlegen, „Verbindung testen“, „aktivieren“ | „Test erfolgreich“, Zustand „aktiv“ | erledigt (PO, 25.12.2026) |
| 21 | Testsystem | „Abzug jetzt erstellen“ | unter „Abzüge“: von Hand, „erfolgreich“, alle Tabellen außer der Ausschlussliste | erledigt (PO, 25.12.2026, 21:47 Uhr): 92 Tabellen, 1.364 Zeilen; 95 Tabellen laut Migrationen, 3 ausgeschlossen |
| 22 | Produktiv | Vault-Einträge nach Abschnitt 2a, Anbindung mit eigenem Bucket, „Abzug jetzt erstellen“ | „erfolgreich“ | erledigt (PO, 25.12.2026). Erster Versuch ohne Vault-Einträge: verständliche Meldung, kein Lauf |
| 23 | beide | Bucket öffnen: Ordner mit Datum | `tabellen/` mit einer Datei je Tabelle, `inhalt.csv` gefüllt, Zeilen passen zur Anzeige | offen (PO) |
| 24 | beide | E-Mail nach dem Abzug | „Abzug liegt bereit“ mit Link, ohne Daten | offen (PO); im Testsystem war die E-Mail-Anbindung beim Abzug abgeschaltet |
| 25 | beide | Löschregel am Bucket | 56 Tage | offen (PO) |
| 26 | beide | erster zeitgesteuerter Lauf in der Nacht auf Montag, 28.12.2026 | Auslöser „zeitgesteuert“, „erfolgreich“ | offen (PO) |
| 27 | Testsystem | falsche Zugangsdaten hinterlegen, „Verbindung testen“; danach die richtigen | „Test fehlgeschlagen“ mit Grund, ohne Zugangsdaten; danach „Test erfolgreich“ | offen (PO) |

Zeitlimit je Tabelle (Nachtrag A28): Mit den heutigen Daten lief der Abzug in beiden Umgebungen ohne Zeitüberschreitung durch.

## 6. Listen für den Notbetrieb (nachtrag-listen.md Teil A)

| Nr. | Umgebung | Schritt | Erwartet | Ergebnis |
|---|---|---|---|---|
| 28 | Testsystem | „Abzug jetzt erstellen“ | „erfolgreich“, im Ordner `listen/` liegen fünf Excel-Dateien | erledigt (PO, 31.12.2026) |
| 29 | Testsystem | Dateien in Microsoft Excel öffnen | alle fünf öffnen sich ohne Fehlermeldung | erledigt (PO, 31.12.2026) |
| 30 | Testsystem | Auswahllisten in Excel, z. B. „Referat“ und „Vergütung“ | Liste klappt auf, andere Werte werden abgewiesen | erledigt (PO, 31.12.2026): Liste „Referat“ klappt auf und zeigt alle neun Referate; Abweisen anderer Werte nicht gesondert geprüft |
| 31 | Produktiv | Abzug nach dem Ausrollen | wie im Testsystem; Stichprobe: Namen, führende Nullen, Verträge | offen (PO) |

Zeitlimit je Datei: Mit den Testdaten lief jede Liste bei Supabase ohne Überschreitung durch. Mit den Daten in Produktiv zeigt es der erste Abzug dort; lokal brauchten 30.000 Zeilen 0,3 Sekunden (Grenze 2 Sekunden).

## 7. Listen zurückspielen (nachtrag-listen.md Teil B)

Anleitung: [04-admin.md](../../anleitung/04-admin.md#änderungen-aus-den-listen-zurückspielen). Lokal mit erfundenen Daten geprobt (Claude Code, 31.12.2026): 12 Blätter mit neuen und geänderten Zeilen, zweiter Lauf, Konflikt, Fehler ohne Schreiben, gesperrter Einsatz.

| Nr. | Umgebung | Schritt | Erwartet | Ergebnis |
|---|---|---|---|---|
| 32 | Testsystem | Abzug erstellen, Dateien kopieren, Kopien in Excel ändern, Probelauf | Bericht nennt je Blatt neue und geänderte Zeilen, im Vereins OS ist nichts geändert | offen (PO) |
| 33 | Testsystem | einen der geänderten Werte auch im Vereins OS ändern, Probelauf | Stelle steht unter „Nicht übernommen“ | offen (PO) |
| 34 | Testsystem | Lauf mit `--run` | Änderungen im Vereins OS, Abschlussbericht liegt bei den Kopien | offen (PO) |
| 35 | Testsystem | Lauf wiederholen | alles unter „schon im Vereins OS“, nichts doppelt | offen (PO) |
| 36 | Testsystem | nach Neuaufbau aus `tabellen/` einspielen (US-SC-30 AK5) | Kennungen passen, Änderungen kommen an | offen, braucht das Skript zum Wiedereinspielen der Tabellen (B6) |
