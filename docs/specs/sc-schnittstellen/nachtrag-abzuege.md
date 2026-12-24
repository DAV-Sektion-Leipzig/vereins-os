# Nachtrag zur Spec: Schnittstellen-Connector (SC) – Wöchentliche Abzüge, Teil 1

Version: 0.1 · Status: Entwurf, Umsetzung auf Auftrag des Product Owners 25.12.2026 · Stand: 25.12.2026 · Product Owner: Toni Werner
Änderungen v0.1: Erster Entwurf mit der Umsetzung von Teil 1 (Tabellen als CSV nach Cloudflare R2, E-Mail mit Link).

Grundlage: Betriebskonzept v0.9 (`docs/betriebskonzept.md`, Pull Request https://github.com/DAV-Sektion-Leipzig/vereins-os/pull/176), Abschnitte 3, 5.2 bis 5.4 (BK-R1 bis BK-R8), 12 (Auftrag B3) und 13 (Q-BK1, Q-BK5, Q-BK10, Q-BK11); spec.md Schnittstellen-Connector (SC) v0.3 (Regeln R1 bis R27, Annahmen A1 bis A19); rollen.md; glossar.md; tech-stack.md.

Dieser Nachtrag ergänzt spec.md, er ändert sie nicht. Regeln zählen weiter (R28 bis R41), Stories ebenso (US-SC-21 bis US-SC-25), Annahmen ebenso (A20 bis A33). „BK-R…“ verweist auf das Betriebskonzept.

Entscheidungen des Product Owners (24./25.12.2026), nicht mehr offen: Abzüge automatisch, wöchentlich, als CSV, in Cloudflare R2 (privater Bucket, Rechtsraum EU); E-Mail über Brevo nur mit Hinweis und Link; Zugriff auf die Dateien nur über das Cloudflare-Konto; Tabellen vollständig, auch Bankverbindungen und Hinweise zu Unverträglichkeiten; Aufbewahrung 8 Wochen über eine Löschregel am Bucket.

## 1. Ziel und Scope

**Ziel:** Einmal in der Woche liegt ein vollständiger Abzug aller Fachtabellen außerhalb von Supabase. Zweck zuerst die Wiederherstellung ins Vereins OS, notfalls die Weiterarbeit mit den Daten als Tabelle. Product Owner und Geschäftsstelle erfahren per E-Mail, dass der Abzug bereitliegt oder fehlgeschlagen ist.

**Zuordnung zum Schnittstellen-Connector (SC):** Der Speicher ist ein externer Dienst mit Zugangsdaten. Anbindung, Schlüssel im Vault, Test, Aktivieren, Zustand und Protokoll gibt es im Schnittstellen-Connector schon (spec.md R1, R3, R4, R11, R15). Deshalb neue Art der Anbindung „Speicher (Cloudflare R2)“ statt eines eigenen Moduls. Dagegen spricht nichts in spec.md und `docs/architektur.md`; der Abzug liest Tabellen aller Module, aber nur in der Datenbank und nur über eine Funktion des Schnittstellen-Connectors. [ANNAHME A20]

**Im Scope (Teil 1):**
- Anbindung der Art „Speicher (Cloudflare R2)“ einrichten, testen, aktivieren (US-SC-21).
- Wöchentlicher Lauf und Abzug von Hand (US-SC-22, US-SC-23).
- Je Tabelle eine CSV-Datei unter `JJJJ-MM-TT/tabellen/<tabelle>.csv`, dazu `JJJJ-MM-TT/inhalt.csv` (BK-R2 erster Satz, BK-R8).
- Läufe mit Ergebnis ansehen (US-SC-24).
- E-Mails „Abzug liegt bereit“ und „Abzug fehlgeschlagen“ (US-SC-25, BK-R3).

**Nicht im Scope (folgt):**
- Lesbare Listen je Modul unter `listen/` (BK-R2 zweiter Satz, BK-R6).
- Hinweis auf der Startseite bei fehlgeschlagenem oder fehlendem Abzug (BK-R5, Auftrag B4).
- Skript zum Wiedereinspielen der CSV-Tabellen und Probe der Wiederherstellung (Auftrag B6).
- Sicherung der Fotos der Materialausleihe (Auftrag B5).
- Einrichten des Buckets, der Löschregel und des API-Tokens bei Cloudflare: Handgriff des Product Owners (Abschnitt 7, `supabase/setup/README.md` Abschnitt 2c).

## 2. Stories

### US-SC-21: Speicher für die Abzüge anbinden
**Als** Admin
**möchte ich** den Speicher bei Cloudflare als Anbindung einrichten, testen und aktivieren,
**damit** das Vereins OS die Abzüge dort ablegen kann, ohne dass Zugangsdaten im Code stehen.
**Priorität:** Must · **Regeln:** R28, R29, R3, R4, R11, R15, R17 · **Abhängig von:** US-SC-02 bis US-SC-05
**Akzeptanzkriterien**
- AK1: Gegeben ein Admin, wenn er eine Anbindung der Art „Speicher (Cloudflare R2)“ mit Name, Account-ID und Bucket anlegt, dann ist sie „abgeschaltet“ und ohne Zugangsdaten.
- AK2: Gegeben eine Anbindung der Art Speicher, wenn der Admin Access Key ID und Secret Access Key hinterlegt, dann liegen beide nur im Vault und die Oberfläche zeigt nur die letzten 4 Zeichen.
- AK3: Gegeben hinterlegte Zugangsdaten, wenn der Admin „Verbindung testen“ wählt, dann schreibt das Vereins OS die Datei `verbindungstest.txt` ohne Daten in den Bucket und meldet Erfolg oder den Fehler von Cloudflare (Status und Fehlercode).
- AK4 (Fehlerfall): Gegeben eine Account-ID, die nicht aus 32 Zeichen (0–9, a–f) besteht, oder ein ungültiger Name des Buckets, wenn der Admin speichert, dann erscheint `SC_STORAGE_INVALID` und nichts wird gespeichert.
- AK5 (Fehlerfall): Gegeben eine Anbindung ohne erfolgreichen Test nach der letzten Änderung, wenn der Admin aktiviert, dann erscheint `SC_TEST_REQUIRED` (R3).
- AK6 (Rechte-Fall): Gegeben ein Nutzer ohne „Schnittstellen verwalten“ (z. B. Geschäftsstelle), wenn er eine Anbindung anlegt oder Zugangsdaten hinterlegt, dann lehnt die Datenbank mit `SC_FORBIDDEN` ab.
**Nicht Teil dieser Story:** Anlegen von Bucket, Löschregel und API-Token bei Cloudflare; Löschen einer Anbindung (A9).

### US-SC-22: Wöchentlicher Abzug
**Als** Product Owner
**möchte ich**, dass das Vereins OS jede Woche von selbst einen Abzug aller Fachtabellen im Speicher ablegt,
**damit** die Daten auch dann vorhanden sind, wenn die Sicherung von Supabase nicht reicht (Betriebskonzept 5.2).
**Priorität:** Must · **Regeln:** R30 bis R36, R39 bis R41 · **Abhängig von:** US-SC-21
**Akzeptanzkriterien**
- AK1: Gegeben eine aktive Anbindung der Art Speicher, wenn die Nacht auf Montag erreicht ist, dann liegen im Bucket unter `JJJJ-MM-TT/tabellen/` je Tabelle eine CSV-Datei nach R32 und unter `JJJJ-MM-TT/` die Datei `inhalt.csv` nach R33.
- AK2: Gegeben eine neue Tabelle mit Modulkürzel, die nicht auf der Ausschlussliste steht, wenn der nächste Abzug läuft, dann ist sie ohne weitere Änderung enthalten.
- AK3: Gegeben ein Wert mit Semikolon, Anführungszeichen, Zeilenumbruch oder Umlaut, ein leerer Text und ein fehlender Wert (NULL), wenn der Abzug die Tabelle schreibt, dann lässt sich jeder Wert unverändert zurücklesen und NULL ist von leerem Text unterscheidbar.
- AK4 (Fehlerfall): Gegeben das Hochladen einer Datei schlägt fehl (auch nach 3 Versuchen), wenn der Lauf endet, dann gilt der Abzug als fehlgeschlagen, `inhalt.csv` des Tages ist leer (nur Kopfzeile) und der Lauf nennt den Grund ohne Personendaten und ohne Zugangsdaten.
- AK5 (Fehlerfall): Gegeben es gibt eine Anbindung der Art Speicher, aber keine aktive, wenn der wöchentliche Lauf startet, dann entsteht ein fehlgeschlagener Lauf mit dem Grund „Keine aktive Anbindung für den Speicher“.
- AK6 (Rechte-Fall): Gegeben ein Aufruf der Edge Function `sc-backup` ohne das Geheimnis aus dem Vault, wenn er einen Abzug auslösen will, dann antwortet sie mit 403 bzw. 400 und schreibt nichts.
**Nicht Teil dieser Story:** Listen je Modul (`listen/`); Löschen alter Abzüge im Code (R40); Prüfung, ob sich Daten geändert haben (BK-R1: immer alles).

### US-SC-23: Abzug von Hand erstellen
**Als** Admin
**möchte ich** einen Abzug zusätzlich von Hand auslösen,
**damit** vor einer größeren Übergabe nach Produktiv ein frischer Stand im Speicher liegt (BK-R7).
**Priorität:** Should · **Regeln:** R36, R39 · **Abhängig von:** US-SC-22
**Akzeptanzkriterien**
- AK1: Gegeben eine aktive Anbindung der Art Speicher, wenn der Admin „Abzug jetzt erstellen“ wählt, dann beginnt ein Lauf mit Auslöser „von Hand“ und das Ergebnis steht nach wenigen Minuten unter „Abzüge“.
- AK2: Gegeben am selben Tag gibt es schon einen Abzug, wenn der Admin erneut auslöst, dann überschreibt der neue Lauf die Dateien im selben Ordner `JJJJ-MM-TT/`; `inhalt.csv` gehört danach zum neuen Lauf.
- AK3 (Fehlerfall): Gegeben ein Abzug läuft gerade, wenn der Admin erneut auslöst, dann erscheint `SC_BACKUP_RUNNING` und es entsteht kein zweiter Lauf.
- AK4 (Fehlerfall): Gegeben keine aktive Anbindung der Art Speicher, wenn der Admin auslöst, dann erscheint `SC_BACKUP_NO_STORAGE`.
- AK5 (Rechte-Fall): Gegeben ein Nutzer ohne „Schnittstellen verwalten“, wenn er `sc_backup_request` aufruft, dann lehnt die Datenbank mit `SC_FORBIDDEN` ab; in der Oberfläche fehlt der Knopf.
**Nicht Teil dieser Story:** Auswahl einzelner Tabellen oder Module.

### US-SC-24: Abzüge mit Ergebnis ansehen
**Als** Admin oder Mitarbeiter:in der Geschäftsstelle
**möchte ich** die letzten Abzüge mit Zeitpunkt und Ergebnis sehen,
**damit** ich weiß, ob der letzte Abzug vollständig ist.
**Priorität:** Must · **Regeln:** R35, R17 · **Abhängig von:** US-SC-22
**Akzeptanzkriterien**
- AK1: Gegeben ein Nutzer mit „Schnittstellen lesen“, wenn er den Reiter „Anbindungen“ öffnet und es eine Anbindung der Art Speicher oder Läufe gibt, dann sieht er die letzten 8 Läufe mit Zeitpunkt, Ordner, Auslöser, Ergebnis, Zahl der Tabellen und Zeilen.
- AK2: Gegeben ein fehlgeschlagener Lauf, wenn die Liste erscheint, dann steht der Grund darunter.
- AK3 (Fehlerfall): Gegeben die Läufe lassen sich nicht laden, wenn die Seite erscheint, dann steht dort eine Fehlermeldung und nicht „Es gibt noch keinen Abzug“.
- AK4 (Rechte-Fall): Gegeben ein Nutzer ohne „Schnittstellen lesen“, wenn er `sc_backup_runs` liest, dann bekommt er keine Zeile.
**Nicht Teil dieser Story:** Inhalt der Dateien ansehen oder herunterladen (nur im Cloudflare-Konto, Q-BK10); Hinweis auf der Startseite (BK-R5).

### US-SC-25: E-Mail zum Abzug
**Als** Mitarbeiter:in der Geschäftsstelle oder Product Owner
**möchte ich** nach jedem Abzug eine E-Mail bekommen,
**damit** ich ohne Nachsehen weiß, dass der Abzug bereitliegt oder fehlgeschlagen ist (Betriebskonzept 6.1).
**Priorität:** Must · **Regeln:** R37, R38, R5, R8, R10 · **Abhängig von:** US-SC-08, US-SC-22
**Akzeptanzkriterien**
- AK1: Gegeben ein erfolgreicher Abzug, wenn der Lauf endet, dann liegt für jede Person mit „Schnittstellen lesen“ und aktivem Zugang (ohne den Notfall-Admin) eine E-Mail des Anlasses „Abzug liegt bereit“ im Postausgang.
- AK2: Gegeben die E-Mail „Abzug liegt bereit“, wenn ich sie lese, dann enthält sie Tag, Zahl der Tabellen und Zeilen, Bucket, Ordner, den Link zum Cloudflare-Dashboard und den Link zum Vereins OS, aber keine Personendaten, keinen Anhang und keine Anrede mit Namen (R8).
- AK3: Gegeben ein fehlgeschlagener Abzug, wenn der Lauf endet, dann liegt für jede Person mit „Schnittstellen verwalten“ (ohne den Notfall-Admin) eine E-Mail des Anlasses „Abzug fehlgeschlagen“ mit dem Grund im Postausgang.
- AK4 (Fehlerfall): Gegeben die E-Mail-Anbindung ist für das Modul Schnittstellen nicht freigegeben, wenn der Lauf endet, dann steht `enqueue_rejected` im Protokoll und der Abzug selbst bleibt gültig.
- AK5 (Rechte-Fall): Gegeben eine Person ohne Recht auf Schnittstellen, wenn ein Abzug endet, dann bekommt sie keine E-Mail.
**Nicht Teil dieser Story:** E-Mail bei ausgebliebenem Abzug, wenn die Datenbank selbst nicht läuft (Überwachung, Betriebskonzept Abschnitt 8).

## 3. Datenmodell

Migrationen `20270104000100_sc_backup_types.sql` und `20270104000200_sc_backup.sql`.

**Neue Werte:** `sc_connection_kind`: `storage_r2`; `sc_log_kind`: `backup`. Neuer Typ `sc_backup_state`: `running` (läuft), `ok` (erfolgreich), `failed` (fehlgeschlagen).

**`sc_connections`** – neue Spalten (nur Art Speicher, sonst leer)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| storage_account_id | text | bei `storage_r2` | – | Account-ID bei Cloudflare, 32 Zeichen (0–9, a–f); kein Geheimnis |
| storage_bucket | text | bei `storage_r2` | – | Name des Buckets, 3–63 Zeichen (Kleinbuchstaben, Ziffern, Bindestrich) |

Zugangsdaten: Vault-Eintrag `sc_connection_<id>` mit `<Access Key ID>:<Secret Access Key>`; in der Tabelle nur `key_last4` (R11). Absender, Grenzen und freigegebene Module haben für die Art Speicher keine Bedeutung.

**`sc_backup_runs`** – Lauf eines Abzugs

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| connection_id | uuid | nein | – | FK `sc_connections`; leer, wenn es beim Start keine aktive Anbindung gab |
| backup_date | date | ja | – | Tag des Abzugs (Europe/Berlin) = Ordner `JJJJ-MM-TT` |
| trigger | text | ja | – | `schedule` (zeitgesteuert) oder `manual` (von Hand) |
| state | sc_backup_state | ja | `running` | Zustand (Abschnitt 5) |
| started_at | timestamptz | ja | now() | Beginn |
| started_by | uuid | nein | – | Nutzer bei „von Hand“; leer = zeitgesteuert |
| finished_at | timestamptz | nein | – | Ende; leer, solange der Lauf läuft |
| file_count | int | nein | – | Dateien unter `tabellen/` (nur bei Erfolg) |
| row_count | bigint | nein | – | Zeilen aller Tabellen (nur bei Erfolg) |
| byte_count | bigint | nein | – | Größe aller Tabellendateien in Byte (nur bei Erfolg) |
| schema_version | text | nein | – | Stand der Migrationen beim Start (letzte Version) |
| error | text | nein | – | Grund bei Fehlschlag, höchstens 300 Zeichen, ohne Personendaten und ohne Zugangsdaten |

Indizes: höchstens ein Lauf mit `state = 'running'` (partieller Unique-Index, R36); `(started_at desc)`. Läufe werden 90 Tage nach dem Start gelöscht (wie R12). Keine Tabelle für die Inhalte: Die CSV entstehen bei jedem Aufruf neu und werden nicht in der Datenbank abgelegt.

**Funktionen** (alle `security definer`, `set search_path = ''`, Rechte nur gezielt):

| Funktion | Für | Wirkung |
|---|---|---|
| `sc_save_storage(p_id, p_name, p_account_id, p_bucket, p_key_expires_on) returns uuid` | Oberfläche, SC verwalten | Anbindung der Art Speicher anlegen oder ändern; Änderung an Konto oder Bucket verlangt einen neuen Test (R3) |
| `sc_set_storage_key(p_id, p_access_key_id, p_secret_access_key, p_expires_on)` | Oberfläche, SC verwalten | prüft die Form und speichert über `sc_set_key` im Vault |
| `sc_backup_request() returns uuid` | Oberfläche, SC verwalten | Abzug von Hand: legt den Lauf an und stößt die Edge Function an |
| `sc_backup_excluded()`, `sc_backup_tables()` | intern | Ausschlussliste mit Grund; Tabellen des Abzugs (R30, R31) |
| `sc_csv_field(text)`, `sc_backup_table_csv(p_run, p_table)` | Edge Function (`service_role`) | eine Tabelle als CSV mit Zahl der Zeilen, nur für einen laufenden Abzug (R32) |
| `sc_backup_manifest(p_run, p_files)` | Edge Function | Inhalt von `inhalt.csv` (R33) |
| `sc_backup_start(p_run)`, `sc_backup_finish(p_run, p_ok, …)` | Edge Function | Angaben zum Lauf; Abschluss mit Zahlen oder Grund |
| `sc_backup_test_prepare(p_connection, p_user)` | Edge Function | „Verbindung testen“: prüft SC bearbeiten, liefert Konto und Bucket; Ergebnis über das vorhandene `sc_test_report` |
| `sc_backup_dispatch()`, `sc_backup_watch()` | pg_cron | wöchentlicher Lauf; täglich hängende Läufe schließen und alte Läufe löschen |
| `sc_backup_launch`, `sc_backup_close`, `sc_backup_expire`, `sc_backup_running`, `sc_backup_url`, `sc_backup_schema_version` | intern | Lauf anlegen, abschließen (Protokoll, E-Mails), Hilfen |

## 4. Rechte / RLS

| Rechtevorlage | Anbindung der Art Speicher | Zugangsdaten | Abzug von Hand | `sc_backup_runs` | Dateien im Speicher |
|---|---|---|---|---|---|
| Admin (SC verwalten) | lesen; anlegen und ändern über Funktionen | hinterlegen (nicht lesbar) | ja | lesen | nur über das Cloudflare-Konto |
| Geschäftsstelle (SC lesen) | lesen | – | nein | lesen | nur über das Cloudflare-Konto |
| alle anderen | – | – | nein | – | – |
| `service_role` (Edge Function `sc-backup`) | nur über Funktionen | lesen über `sc_connection_key` | – | nur über Funktionen | schreiben |

- RLS auf `sc_backup_runs`: `select` für `authenticated` mit `ad_has_level('SC', 'read')`; kein Insert, Update, Delete für Nutzer. Grants nur an `authenticated` (Lesen) bzw. `service_role` (Funktionen der Edge Function), nie an `anon`.
- „Verbindung testen“ verlangt SC bearbeiten (wie die Test-E-Mail, A2); alles andere SC verwalten. Die Prüfung liegt in der Datenbank (R17).
- `sc_backup_table_csv` liefert den vollständigen Inhalt einer Tabelle und ist deshalb nur für `service_role` ausführbar und nur für einen laufenden Abzug.

## 5. Zustände und Übergänge

**Anbindung der Art Speicher:** wie spec.md Abschnitt 4 (abgeschaltet, aktiv, gestört, abgelaufen). Ein fehlgeschlagener Abzug setzt „letzter Fehler“, aber nicht „gestört“. [ANNAHME A26]

**Lauf**

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | `running` | Job (Montag) oder Admin | aktive Anbindung der Art Speicher, kein anderer Lauf läuft, Vault-Einträge vorhanden |
| – | `failed` | Job (Montag) | es gibt eine Anbindung der Art Speicher, aber keine aktive |
| `running` | `ok` | Edge Function | alle Tabellen und `inhalt.csv` hochgeladen |
| `running` | `failed` | Edge Function | Fehler beim Lesen oder Hochladen, Zeitlimit, ungültige Zugangsdaten |
| `running` | `failed` | Datenbank (`sc_backup_watch`, täglich; auch beim nächsten Auslösen) | 15 Minuten ohne Abschluss |
| `ok`, `failed` | gelöscht | Datenbank (`sc_backup_watch`) | 90 Tage nach dem Start |

## 6. Geschäftsregeln

- R28: Wenn der Admin eine Anbindung der Art „Speicher (Cloudflare R2)“ speichert, dann mit Account-ID (32 Zeichen, 0–9 und a–f) und Bucket (3–63 Zeichen: Kleinbuchstaben, Ziffern, Bindestrich), sonst Fehlermeldung `SC_STORAGE_INVALID` „Bitte prüfe die Angaben: Die Account-ID hat 32 Zeichen (Ziffern und a bis f). Der Name des Buckets hat 3 bis 63 Zeichen: Kleinbuchstaben, Ziffern und Bindestriche.“ Aktivieren verlangt Zugangsdaten und einen erfolgreichen Test (R3); höchstens eine Anbindung der Art Speicher ist aktiv (R4).
- R29: Wenn der Admin Zugangsdaten hinterlegt, dann als Access Key ID und Secret Access Key (nur Buchstaben und Ziffern), sonst `SC_STORAGE_KEY_INVALID` „Bitte prüfe die Zugangsdaten: Access Key ID und Secret Access Key bestehen nur aus Buchstaben und Ziffern, ohne Leerzeichen.“ Beide liegen nur im Vault und sind danach nicht mehr lesbar (R11).
- R30: Zum Abzug gehören alle Tabellen im Schema `public` mit Modulkürzel (`<kürzel>_…`), vollständig und mit allen Spalten, auch Bankverbindungen und Hinweise zu Unverträglichkeiten (Q-BK11). Neue Tabellen sind von selbst dabei. Sichten, das Schema `auth`, der Vault und Dateien im Storage gehören nicht dazu.
- R31: Eine Tabelle fehlt im Abzug nur, wenn sie mit Grund auf der Ausschlussliste steht (Abschnitt 6a). Ein Datenbanktest schlägt fehl, wenn eine Tabelle in `public` weder im Abzug noch auf der Ausschlussliste ist, wenn ein Eintrag der Liste keinen Grund hat oder die Tabelle nicht mehr existiert, und wenn sich die Liste ändert, ohne dass der Test angepasst wird.
- R32: CSV je Tabelle: UTF-8 mit BOM; Trennzeichen Semikolon; Zeilenende LF; erste Zeile Spaltennamen der Datenbank; jeder vorhandene Wert in Anführungszeichen, Anführungszeichen im Wert verdoppelt; **NULL = leeres Feld ohne Anführungszeichen, leerer Text = `""`**; Werte unverändert als Text der Datenbank (Datum `JJJJ-MM-TT`, Zeitpunkt in UTC wie `2026-12-24 22:30:00+00`, Wahrheitswert `true`/`false`, Dezimalpunkt, Listen und JSON in der Schreibweise von Postgres); Zeilen sortiert nach dem Primärschlüssel, ohne Primärschlüssel nach allen Spalten. Die Datei lässt sich mit `COPY <tabelle> FROM … WITH (FORMAT csv, DELIMITER ';', HEADER, NULL '')` wieder einlesen.
- R33: `inhalt.csv` (gleiche Schreibweise wie R32) hat je Datei eine Zeile mit `datei`, `zeilen`, `abzug_vom` (Tag), `gestartet_am` (Zeitpunkt in UTC) und `stand_migrationen` (letzte Migration). Sie wird als letzte Datei geschrieben.
- R34: Kein stilles Teilergebnis: Vor der ersten Tabelle wird `inhalt.csv` des Tages mit nur der Kopfzeile überschrieben. Wenn das Lesen oder Hochladen einer Datei fehlschlägt, dann endet der Lauf als fehlgeschlagen und `inhalt.csv` bleibt leer. Ein Ordner ist nur vollständig, wenn `inhalt.csv` Dateien nennt.
- R35: Jeder Lauf wird in `sc_backup_runs` und im Protokoll (`sc_log`, Art „Abzug“) festgehalten: Zeitpunkt, Auslöser, Ergebnis, Zahl der Tabellen und Zeilen bzw. Grund. Der Grund besteht nur aus eigenen Texten, Dateinamen, HTTP-Status und Fehlercode des Speichers; nie aus Inhalten, Fehlertexten der Datenbank oder Zugangsdaten.
- R36: Wenn ein Abzug läuft, dann beginnt kein zweiter: von Hand Fehlermeldung `SC_BACKUP_RUNNING` „Es läuft schon ein Abzug. Bitte warte, bis er fertig ist.“, zeitgesteuert wird übersprungen. Ein Lauf ohne Abschluss nach 15 Minuten gilt als fehlgeschlagen. Mehrere Abzüge am selben Tag schreiben in denselben Ordner; der spätere überschreibt.
- R37: Nach einem erfolgreichen Abzug geht „Abzug liegt bereit“ an alle Personen mit aktivem Zugang und „Schnittstellen lesen“ (Startwerte: Admin und Geschäftsstelle), ohne den Notfall-Admin; Adresse nach R5, je Lauf und Person höchstens eine E-Mail (R10). Die E-Mail enthält nur Hinweis und Link (R8, BK-R3).
- R38: Nach einem fehlgeschlagenen Abzug geht „Abzug fehlgeschlagen“ mit dem Grund an alle Personen mit „Schnittstellen verwalten“, ohne den Notfall-Admin.
- R39: Der Abzug läuft jede Woche in der Nacht auf Montag (01:30 UTC = 02:30 Uhr, im Sommer 03:30 Uhr). Von Hand löst ihn nur aus, wer „Schnittstellen verwalten“ hat, sonst `SC_FORBIDDEN`; ohne aktive Anbindung `SC_BACKUP_NO_STORAGE` „Für den Abzug ist kein Speicher aktiv. Bitte aktiviere zuerst die Anbindung des Speichers.“; ohne Vault-Einträge `SC_BACKUP_UNAVAILABLE` „Abzüge sind in dieser Umgebung nicht eingerichtet. Es fehlen die Einträge für den Aufruf der Edge Function.“
- R40: Alte Abzüge löscht nicht das Vereins OS, sondern eine Löschregel am Bucket nach 56 Tagen (BK-R4). Das Vereins OS braucht dafür kein Recht zum Löschen.
- R41: Die Edge Function `sc-backup` läuft nur mit dem Geheimnis aus dem Vault (Abzug) oder mit dem JWT eines Nutzers mit SC bearbeiten (Test). Inhalte der Tabellen und Zugangsdaten stehen nie in Logs, Antworten, Fehlertexten, im Protokoll oder in E-Mails.

### 6a. Ausschlussliste (R31)

| Tabelle | Grund |
|---|---|
| `sc_outbox` | Postausgang: E-Mails in Arbeit, nach 90 Tagen gelöscht; für eine Wiederherstellung ohne Wert (BK-R2) |
| `sc_log` | Protokoll des Schnittstellen-Connectors: nach 90 Tagen gelöscht; für eine Wiederherstellung ohne Wert (BK-R2) |
| `sc_backup_runs` | Protokoll der Abzüge selbst: gehört zum Protokoll des Schnittstellen-Connectors |

Geprüft und **nicht** ausgeschlossen [ANNAHME A24]: `ad_audit_log`, `fi_settlement_log`, `fi_budget_log`, `ea_property_history`, `gr_health_note_history`, `tk_plan_history` (fachliche Protokolle und Historien, Betriebskonzept 3.1); Zähler (`fi_run_counters`, `fi_collection_counters`), sonst vergibt eine wiederhergestellte Datenbank Nummern doppelt; `sc_connections`, `sc_connection_modules`, `sc_mail_occasions`, `sc_payments` (Einrichtung, Texte des Admins, Stand der Zahlungen; ohne Schlüssel); `ad_test_login_domains` (in Produktiv leer).

## 7. Schnittstellen

| Schnittstelle | Aufruf | Inhalt |
|---|---|---|
| Cloudflare R2 (S3-kompatibel) | `PUT https://<Account-ID>.eu.r2.cloudflarestorage.com/<Bucket>/<Pfad>`, AWS Signature V4 (Bibliothek `aws4fetch` 1.0.20, MIT), Prüfsumme des Inhalts in der Signatur | je Datei ein Aufruf; Zeitlimit 30 s; bis zu 3 Versuche bei 429, 5xx, Zeitüberschreitung, Netzfehler; Fehler als Status und Fehlercode (z. B. `HTTP 403 AccessDenied`) |
| Edge Function `sc-backup` (Abzug) | POST `{ run_id }`, Header `x-sc-dispatch-secret` | prüft das Geheimnis (`sc_check_dispatch_secret`), antwortet sofort mit 202 und arbeitet im Hintergrund: `sc_backup_start`, je Tabelle `sc_backup_table_csv` und Hochladen, `sc_backup_manifest`, `sc_backup_finish` |
| Edge Function `sc-backup` (Test) | POST `{ action: 'test', connection_id }`, Bearer-JWT | `sc_backup_test_prepare` (prüft SC bearbeiten), schreibt `verbindungstest.txt`, `sc_test_report`; Antwort `{ ok, message }` |
| pg_cron | `sc-backup` (`30 1 * * 1`), `sc-backup-watch` (`20 2 * * *`) | wöchentlicher Lauf; Überwachung und Löschlauf |
| pg_net | `net.http_post` aus `sc_backup_launch` | Adresse aus dem Vault-Eintrag `sc_dispatch_url` (`…/sc-send` → `…/sc-backup`), Geheimnis `sc_dispatch_secret`; kein neuer Vault-Eintrag |
| Brevo | über den Postausgang (`sc_mail_try_enqueue`) | Anlässe `sc_backup_ready`, `sc_backup_failed` |
| Cloudflare-Dashboard | Link in der E-Mail: `https://dash.cloudflare.com/?to=/:account/r2/overview` | Anmeldung mit dem Konto der Sektion (Zugangsdaten in Bitwarden, Q-BK10) |

**Einmalig von Hand (Product Owner, außerhalb des Repositorys):** privater R2-Bucket mit Rechtsraum EU („Specify jurisdiction“), Löschregel 56 Tage, API-Token „Object Read & Write“ nur für diesen Bucket; danach Anbindung in der Oberfläche. Schritte: `supabase/setup/README.md` Abschnitt 2c.

**Aufbau im Speicher**

```
2027-01-04/
  inhalt.csv
  tabellen/
    ad_accesses.csv
    …
verbindungstest.txt
```

## 8. Nicht-funktionale Anforderungen

- **Laufzeit:** je Tabelle ein Aufruf der Datenbank und ein Hochladen, nacheinander. Zeitbudget der Edge Function 120 Sekunden (unter dem Zeitlimit von 150 s im kostenfreien und 400 s im Pro-Plan); danach endet der Lauf als fehlgeschlagen mit „Zeitlimit erreicht nach n von m Tabellen“.
- **Größe:** Eine Tabelle wird als Ganzes gelesen und hochgeladen. Über 50 Millionen Zeichen je Tabelle bricht der Lauf mit „Tabelle … ist zu groß“ ab; dann braucht es einen Weg in Teilen. Heute liegen alle Tabellen weit darunter. [ANNAHME A28]
- **Gleicher Stand:** Jede Tabelle wird für sich gelesen. Ändert jemand während des Laufs Daten, können zwei Tabellen wenige Sekunden auseinanderliegen. Der Lauf liegt deshalb in der Nacht. [ANNAHME A27]
- **Sicherheit:** R41. Kein offener Endpunkt; das Gateway prüft kein JWT (`verify_jwt = false`), weil der Job keines hat, die Funktion prüft selbst. Schlüssel nur im Vault und während eines Aufrufs im Speicher der Edge Function.
- **Datenschutz:** Die Abzüge enthalten Echtdaten einschließlich Gesundheitsdaten (Art. 9 DSGVO) und Bankverbindungen. Cloudflare R2 kommt ins Verarbeitungsverzeichnis (Q-BK6). Die Löschregel am Bucket (R40) verhindert, dass Abzüge die Löschfristen im Vereins OS dauerhaft unterlaufen. Die E-Mail enthält keine Personendaten (R8).
- **Umgebungen:** Der Lauf arbeitet nur, wenn die Vault-Einträge gesetzt sind und es eine Anbindung der Art Speicher gibt. Im lokalen Stack und in CI passiert nichts. Echtdaten nie nach TEST.

## 9. Testdaten

Alle Daten erfunden; kein echter Schlüssel (R14).

| Nr | Datensatz | Werte |
|---|---|---|
| 1 | Anbindung „Abzüge Test“ (`supabase/seed-sc.sql`) | `storage_r2`, abgeschaltet, Account-ID `00000000000000000000000000000abc`, Bucket `vereins-os-abzuege-test`, ohne Zugangsdaten |
| 2 | Lauf vor 15 Tagen | zeitgesteuert, erfolgreich, 94 Tabellen, 18.250 Zeilen |
| 3 | Lauf vor 8 Tagen | zeitgesteuert, fehlgeschlagen, „Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403 AccessDenied)“ |
| 4 | Lauf vor 7 Tagen | von Hand (Testzugang Admin), erfolgreich |
| 5 | Lauf gestern | zeitgesteuert, erfolgreich |
| 6 | Tabelle für den CSV-Test (pgTAP, nur im Test) | Werte `Müller; "Gäste" & Söhne`, zweizeiliger Text, leerer Text, NULL, Betrag `1250.50`, Zeitpunkt mit Zeitzone, Liste, JSON |
| 7 | Tabelle ohne Primärschlüssel (pgTAP) | Sortierung nach allen Spalten, NULL zuerst |
| 8 | Edge Function (Deno) | zwei Tabellen mit Sonderzeichen; R2 antwortet 200, 403 `AccessDenied`, 404 `NoSuchBucket`, 429, 503, Zeitüberschreitung |

Testzugänge: Admin (SC verwalten), Geschäftsstelle (SC lesen), Referent:in (kein Recht), Notfall-Admin (bekommt keine E-Mail).

## 10. Umsetzungs-Tasks

- [x] T20: Migration Typen (`storage_r2`, `backup`) (US-SC-21, US-SC-22)
- [x] T21: Anbindung der Art Speicher: Spalten, `sc_save_storage`, `sc_set_storage_key`, `sc_backup_test_prepare` (US-SC-21)
- [x] T22: Tabellenliste mit Ausschlussliste, CSV je Tabelle, `inhalt.csv` (US-SC-22)
- [x] T23: Läufe: `sc_backup_runs` mit RLS, Start, Abschluss, hängende Läufe, Löschlauf, pg_cron (US-SC-22, US-SC-24)
- [x] T24: Abzug von Hand `sc_backup_request` (US-SC-23)
- [x] T25: Anlässe `sc_backup_ready`, `sc_backup_failed` mit Empfängern (US-SC-25)
- [x] T26: Edge Function `sc-backup` mit Deno-Tests (R2 und Datenbank simuliert) (US-SC-21, US-SC-22)
- [x] T27: pgTAP `950_sc_backup.test.sql`: Rechte, Vollständigkeit der Tabellen, CSV, Läufe, E-Mails (alle)
- [x] T28: Oberfläche: Art Speicher im Reiter „Anbindungen“, Zugangsdaten, Test, „Abzug jetzt erstellen“, Abschnitt „Abzüge“ (US-SC-21, US-SC-23, US-SC-24)
- [x] T29: Testdaten, Einrichtung in `supabase/setup/README.md` 2c, Anleitung (ohne Bilder)
- [ ] T30: Einrichtung bei Cloudflare und in Produktiv durch den Product Owner; erster echter Abzug als Abnahme (US-SC-21, US-SC-22)

## 11. Annahmen und offene Punkte

**Annahmen (vom Product Owner zu bestätigen)**

- A20 [ANNAHME] Die Abzüge gehören zum Schnittstellen-Connector (neue Art der Anbindung), nicht in ein eigenes Modul.
- A21 [ANNAHME] Der Endpunkt ist fest der Rechtsraum EU (`<Account-ID>.eu.r2.cloudflarestorage.com`). Ein Bucket ohne „Specify jurisdiction: EU“ wird nicht gefunden; der Test schlägt dann fehl. Nur ein Ortshinweis („location hint“) genügt nicht.
- A22 [ANNAHME] Zeitpunkt: Montag 01:30 UTC (02:30 Uhr, im Sommer 03:30 Uhr), vor den nächtlichen Löschläufen (BK-R1 nennt nur „Nacht auf Montag“).
- A23 [ANNAHME] CSV nach R32: NULL als leeres Feld ohne Anführungszeichen, leerer Text als `""`, Zeilenende LF, Zeitpunkte in UTC, Kopfzeile mit den Spaltennamen der Datenbank. Excel öffnet die Datei direkt, zeigt aber NULL und leeren Text gleich und lange Zahlen (IBAN ohne Buchstaben gibt es nicht, aber z. B. Telefonnummern) als Zahl. Für die Weiterarbeit als Tabelle sind die Listen aus Teil 2 gedacht.
- A24 [ANNAHME] Ausschlussliste nach Abschnitt 6a; alle übrigen Tabellen bleiben im Abzug.
- A25 [ANNAHME] „Geschäftsstelle und Product Owner“ = alle Personen mit aktivem Zugang und „Schnittstellen lesen“ (Startwerte: Rechtevorlagen Admin und Geschäftsstelle), ohne den Notfall-Admin. „Abzug fehlgeschlagen“ geht nur an „Schnittstellen verwalten“ (BK-R5: der Product Owner). Wer die E-Mail bekommen soll, steuert der Admin über die Rechtevorlagen.
- A26 [ANNAHME] Ein fehlgeschlagener Abzug macht die Anbindung nicht „gestört“; der nächste Lauf versucht es wieder. Es gibt keinen automatischen zweiten Versuch in derselben Woche; der Admin löst von Hand aus.
- A27 [ANNAHME] Die Tabellen werden nacheinander gelesen, nicht in einem gemeinsamen Stand (Abschnitt 8). Für die Wiederherstellung kann das Skript aus Teil 2 Verweise prüfen.
- A28 [ANNAHME] Eine Tabelle je Aufruf und je Datei, Grenzen nach Abschnitt 8. Die Datenbankfunktion läuft mit dem Zeitlimit für Abfragen der Schnittstelle von Supabase (Standard 8 Sekunden je Aufruf [ANNAHME, in der Abnahme prüfen]); das reicht für die heutigen Tabellen.
- A29 [ANNAHME] Der Link in der E-Mail führt zur Übersicht von R2 im Cloudflare-Dashboard (`https://dash.cloudflare.com/?to=/:account/r2/overview`), nicht direkt zum Bucket; Bucket und Ordner stehen im Text. So steht die Account-ID nicht in der E-Mail.
- A30 [ANNAHME] `inhalt.csv` nennt den Stand der Migrationen statt der Gesamtversion (BK-R8): Die Gesamtversion kennt nur das Frontend, nicht die Datenbank. Über das Release `vereins-os-<Gesamtversion>` lässt sich der Stand zuordnen.
- A31 [ANNAHME] Die Läufe werden nach 90 Tagen gelöscht (wie Protokoll und Postausgang, R12).
- A32 [ANNAHME] Die Datei `verbindungstest.txt` bleibt im Bucket, bis die Löschregel sie entfernt; sie enthält keine Daten.
- A33 [ANNAHME] Die Zugangsdaten des Speichers brauchen nur Schreiben. Cloudflare bietet für einzelne Buckets „Object Read & Write“ an; ein Recht nur zum Schreiben gibt es dort nicht.

**Offene Punkte**

- [OFFEN] Begriffe **Abzug** und **Speicher** stehen nicht in `docs/glossar.md` (Definition of Ready). Vorschlag: „Abzug: wöchentliche Kopie aller Fachtabellen als CSV außerhalb von Supabase; Abgrenzung: Sicherung (tägliche Sicherung durch Supabase)“. Klärt: Product Owner, mit der Freigabe des Betriebskonzepts.
- [OFFEN] `docs/tech-stack.md` Abschnitt 3 („Cloudflare liefert nur das Frontend aus“) und `docs/specs/sc-schnittstellen/spec.md` (Scope, Arten der Anbindung) nennen den Speicher noch nicht. Klärt: Product Owner; Einarbeitung nach Freigabe dieses Nachtrags.
- [OFFEN] TEST: Soll der Weg in TEST mit eigenem Bucket laufen (nur erfundene Daten) oder nur in Produktiv? Ohne Anbindung passiert in TEST nichts. Klärt: Product Owner.
- [OFFEN] Braucht das Cloudflare-Konto für R2 ein Zahlungsmittel (Betriebskonzept 5.3)? Klärt: Product Owner beim Einrichten.
