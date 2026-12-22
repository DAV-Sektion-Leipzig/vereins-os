# Ersteinrichtung PROD: Schritt für Schritt (Product Owner)

> **Nur durch den Product Owner.** Claude Code führt keinen Schritt dieser Anleitung gegen PROD aus.
> Stand: 22.12.2026 · 109 Migrationen (letzte `20261222000300_ad_emergency_rights_protection.sql`).
> Grundlage: [README.md](README.md) (Checkliste Auth, Bootstrap, Brevo), `docs/specs/ad-administration/quickstart.md`,
> `docs/specs/ea-ehrenamt/quickstart.md` Abschnitt E, Sicherheitsprüfung vom 22.12.2026.

Ziel: `vereins-os-prod` ist leer und wird einmalig auf den Stand von `main` gebracht. Danach melden sich Admin,
Notfall-Admin und Geschäftsstelle an; die Aktivenliste ist migriert.

Der Weg der Migrationen nach PROD ist im Regelbetrieb noch offen ([OFFEN] O1, spec.md AD Abschnitt 11). Diese
Anleitung beschreibt nur die **Ersteinrichtung von Hand** mit der Supabase CLI.

Zeitbedarf: ca. 3–4 Stunden ohne Aktivenliste, mit Aktivenliste ca. 1 Stunde mehr.

---

## 0. Übersicht zum Abhaken

| # | Schritt | Erledigt |
|---|---|---|
| 1 | Voraussetzungen: Plan, Region, Auftragsverarbeitungsvertrag, Werkzeuge | ☐ |
| 2 | Auth-Einstellungen PROD im Dashboard | ☐ |
| 3 | CLI mit PROD verknüpfen | ☐ |
| 4 | Migrationen nach PROD | ☐ |
| 5 | Edge Functions und Secret `SITE_URL` | ☐ |
| 6 | Prüfabfragen im SQL-Editor | ☐ |
| 7 | Einrichtungsskript `prod-bootstrap.sql` | ☐ |
| 8 | Cloudflare „Produktion“ auf PROD umstellen | ☐ |
| 9 | Erste Einladung, Anmeldung, Notfall-Admin | ☐ |
| 10 | Prüfung von außen: Registrierung gesperrt, Header | ☐ |
| 11 | CLI wieder mit TEST verknüpfen | ☐ |
| 12 | Aktivenliste migrieren | ☐ |
| 13 | Zugang für die Geschäftsstelle | ☐ |
| 14 | Backup und Abschluss | ☐ |

---

## 1. Voraussetzungen

**Entscheidungen und Verträge**
- [ ] **Plan von `vereins-os-prod`.** Empfehlung Pro: tägliche Backups, keine Pausierung, Voraussetzung für SAML-SSO.
  Im Free-Plan gibt es keine Sicherung; dann zuerst PR 106 (eigenes Backup) einrichten, siehe Schritt 14.
- [ ] **Region:** Dashboard → Project Settings → General → Region = **EU Central (Frankfurt)**. Die Region ist
  nachträglich nicht änderbar. Steht dort etwas anderes, das Projekt neu anlegen, solange es leer ist.
- [ ] **Auftragsverarbeitungsvertrag** mit Supabase (Dashboard → Organization → Legal Documents) und mit Cloudflare.
- [ ] Eintrag im **Verarbeitungsverzeichnis** der Sektion vorbereitet (vor den ersten Echtdaten in Schritt 12).

**Werte, die du brauchst** (nur bereithalten, nicht in Dateien oder Notizen speichern)
- **Project Ref von PROD:** Dashboard → Project Settings → General → Reference ID. Unten `<PROD-REF>`.
- **Datenbank-Passwort von PROD:** Dashboard → Project Settings → Database. Falls unbekannt, dort zurücksetzen.
- **Publishable Key von PROD** (`sb_publishable_…`): Dashboard → Project Settings → API Keys.

**Werkzeuge auf deinem Rechner**
- Node.js (wie für `npm run dev`), Repository auf aktuellem Stand von `main`:
  ```bash
  git checkout main
  ```
  ```bash
  git pull
  ```
- Supabase CLI in derselben Version wie die Datenbanktests (CI):
  ```bash
  npx supabase@2.121.0 --version
  ```
- `psql` (macOS: `brew install libpq`, danach `brew link --force libpq`):
  ```bash
  psql --version
  ```

---

## 2. Auth-Einstellungen PROD im Dashboard

Nach [README.md](README.md) Abschnitt 1, Spalte PROD. Für PROD gilt zusätzlich bzw. abweichend:

| Einstellung | Wert in PROD | Warum |
|---|---|---|
| Authentication → Sign In / Providers → „Allow new users to sign up“ | **aus** | Ein neues Projekt hat die Registrierung an. Sonst kann sich jede Person mit dem öffentlichen Key ein Konto anlegen. |
| Authentication → Sign In / Providers → „Allow anonymous sign-ins“ | **aus** | Wie oben. |
| Authentication → URL Configuration → Site URL | `https://vereins-os.sektion-leipzig.workers.dev` | Ziel der Links in den Mails. |
| Authentication → URL Configuration → Redirect URLs | **nur** `https://vereins-os.sektion-leipzig.workers.dev/**` | **Keine** Vorschau-Adresse (`*-vereins-os…`) und **kein** `localhost`. Sonst lassen sich Anmelde-Links aus PROD auf eine Vorschau umlenken, deren Code jeder Branch bestimmt (Befund M3). Die Liste in `config.toml` gilt nur für den lokalen Stack. |
| Passwort-Mindestlänge, Rate Limits, Mailvorlagen, SMTP | wie README Punkte 3, 4, 7, 8, 9 | Bis zur Umstellung auf SSO. |

Mailvorlagen: „Invite user“ und „Reset password“ mit dem Inhalt aus `supabase/templates/invite.html` bzw.
`recovery.html`. Die übrigen Vorlagen (Magic Link, Change Email) bleiben Standard; ihre Links funktionieren nur
mit Adressen aus der Redirect-Liste, also nur mit PROD.

- [ ] Alle Punkte gesetzt, in README.md Abschnitt 1 die Spalte PROD abgehakt (per Pull Request).

---

## 3. CLI mit PROD verknüpfen

```bash
npx supabase@2.121.0 login
```
```bash
npx supabase@2.121.0 link --project-ref <PROD-REF>
```
Die CLI fragt das Datenbank-Passwort von PROD ab. Danach prüfen, **welches Projekt verknüpft ist**:
```bash
npx supabase@2.121.0 projects list
```
Erwartet: Der Punkt (●) steht bei `vereins-os-prod`.

> Ab hier wirkt jeder Befehl mit `--linked` auf PROD. In diesem Zustand **kein** `seed.sh`, kein
> `db reset` und kein `config push`. Am Ende (Schritt 11) wieder mit TEST verknüpfen.

---

## 4. Migrationen nach PROD

1. Probelauf:
   ```bash
   npx supabase@2.121.0 db push --linked --dry-run
   ```
   Erwartet: Die Liste nennt alle **109** Migrationen von `20261020000100_ad_foundation.sql` bis
   `20261222000300_ad_emergency_rights_protection.sql`. Nennt sie weniger, ist PROD nicht leer: **anhalten** und
   Claude Code den Stand beschreiben, ohne weiterzumachen.
2. Anwenden:
   ```bash
   npx supabase@2.121.0 db push --linked
   ```
   Jede Migration läuft in einer eigenen Transaktion. Bricht eine ab, bleiben die vorherigen angewendet, die
   fehlerhafte nicht. Dann **nichts im Dashboard nachbessern**, sondern die Fehlermeldung (ohne Daten) an Claude
   Code geben; die Korrektur kommt als neue Migration per Pull Request, danach Schritt 4 wiederholen.
3. Ergebnis prüfen:
   ```bash
   npx supabase@2.121.0 migration list --linked
   ```
   Erwartet: 109 Zeilen, in den Spalten Local und Remote jeweils dieselbe Version.

Seed-Dateien (`supabase/seed*.sql`) laufen **nicht** mit `db push` und gehören nie nach PROD.

---

## 5. Edge Functions und Secret `SITE_URL`

```bash
npx supabase@2.121.0 functions deploy ad-invite ad-access --project-ref <PROD-REF>
```
```bash
npx supabase@2.121.0 functions deploy sc-send --no-verify-jwt --project-ref <PROD-REF>
```
```bash
npx supabase@2.121.0 secrets set SITE_URL=https://vereins-os.sektion-leipzig.workers.dev --project-ref <PROD-REF>
```

- `ad-invite` und `ad-access` laufen **mit** JWT-Prüfung (Standard).
- `sc-send` läuft ohne JWT-Prüfung des Gateways, weil der Versand-Job ohne JWT aufruft; die Funktion prüft das
  Geheimnis bzw. das JWT selbst (README Abschnitt 2a).
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` stellt Supabase selbst bereit. Sie werden
  **nicht** gesetzt und nirgends notiert.

Prüfen: Dashboard → Edge Functions → drei Funktionen „Active“; bei `sc-send` ist „Verify JWT“ aus, bei den
anderen beiden an.

Die Brevo-Anbindung (Vault-Einträge, Key, Test-E-Mail; README Abschnitt 2a) ist für den Start mit
Administration und Ehrenamtsmanagement **nicht nötig**. Ohne Vault-Einträge verschickt der Job `sc-dispatch` nichts.

---

## 6. Prüfabfragen im SQL-Editor

Dashboard → SQL Editor → je Abfrage „Run“. Alle Abfragen lesen nur.

**6.1 RLS auf jeder Tabelle** – erwartet: **keine Zeile**
```sql
select c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
```

**6.2 Keine Rechte für `anon`** – erwartet: **keine Zeile**
```sql
select table_name, privilege_type
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee in ('anon', 'PUBLIC');
```
```sql
select p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE');
```

**6.3 Zeitgesteuerte Jobs** – erwartet: genau diese 5 Jobs, alle aktiv
`ad_audit_log_retention`, `fi-budget-purge`, `sc-daily`, `sc-dispatch`, `tk_purge_contacts`
```sql
select jobname, schedule, active from cron.job order by jobname;
```

**6.4 Keine Test-Domains und keine Personen** – erwartet: `0 | 0 | 0`
```sql
select (select count(*) from public.ad_test_login_domains) as testdomains,
       (select count(*) from public.ea_persons) as personen,
       (select count(*) from public.ad_accesses) as zugaenge;
```

**6.5 Stammdaten aus den Migrationen** – erwartet: Qualifikationsarten > 0, Referate > 0, Vorlagen > 0
```sql
select (select count(*) from public.ad_qualification_types) as qualifikationsarten,
       (select count(*) from public.ea_referate) as referate,
       (select count(*) from public.ad_templates) as vorlagen;
```

Weicht ein Ergebnis ab: anhalten und Claude Code das Ergebnis der Abfrage geben (ohne Personendaten).

---

## 7. Einrichtungsskript `prod-bootstrap.sql`

Verbindungszeichenfolge: Dashboard → **Connect** → „Session pooler“ (oder „Direct connection“) → URI kopieren und
`[YOUR-PASSWORD]` erst in der Shell ersetzen. Nicht in eine Datei schreiben.

```bash
psql "<PROD-Verbindung>" -v ON_ERROR_STOP=1 \
  -v admin_first='<Vorname>' -v admin_last='<Nachname>' \
  -v admin_email='<login>@dav-leipzig.de' \
  -f supabase/setup/prod-bootstrap.sql
```

Ergebnis: Person Admin mit Zugang (Vorlagen Admin und Vorstand) und Funktionsperson „Geschäftsstelle /
Notfall-Admin“ mit Zugang `geschaeftsstelle@dav-leipzig.de` (Vorlage Admin), beide im Status „kein Zugang“.
Mehrfaches Ausführen legt nichts doppelt an.

Prüfen – erwartet: 2 Zeilen, Status `none`, genau eine mit `is_emergency = true`:
```sql
select login_email, status, is_emergency from public.ad_accesses order by is_emergency;
```

---

## 8. Cloudflare „Produktion“ auf PROD umstellen

Cloudflare → Workers & Pages → `vereins-os` → Einstellungen → Builds → Variablen und geheime Schlüssel, Konfiguration
**Produktion** (nicht „Vorschau-Basis“; vgl. `docs/setup-anleitung.md` Abschnitt 6.2):

| Variable | Neuer Wert |
|---|---|
| `VITE_SUPABASE_URL` | `https://<PROD-REF>.supabase.co` (ohne Schrägstrich am Ende) |
| `VITE_SUPABASE_ANON_KEY` | Publishable Key von PROD (`sb_publishable_…`) |

Danach den letzten Build von `main` erneut ausführen (Deployments → „Retry build“). Die Vorschauen bleiben auf TEST.

Die Content Security Policy übernimmt die Adresse beim Build automatisch (`connect-src` nur zu PROD). Prüfen:
```bash
curl -sI https://vereins-os.sektion-leipzig.workers.dev/ | grep -i content-security-policy
```
Erwartet: In der Zeile steht `https://<PROD-REF>.supabase.co`, **nicht** die Adresse von TEST.

---

## 9. Erste Einladung, Anmeldung, Notfall-Admin

Wie README Abschnitt 2, Schritte 4–6:

1. Dashboard → Authentication → Users → **„Invite user“** mit deiner Login-Adresse (dieselbe wie `admin_email`).
2. Mail muss im **Posteingang** liegen (nicht Junk, nicht Quarantäne). Passwort über den Link setzen.
3. Unter `https://vereins-os.sektion-leipzig.workers.dev` anmelden. Erwartet: Startseite mit den Modulen,
   im Protokoll (Administration → Protokoll) die Einträge „Vorlage zugewiesen“ und „eingeladen“.
4. Auf der Login-Seite „Passwort vergessen“ auslösen; auch diese Mail muss im Posteingang liegen.
5. Administration → Personen → „Geschäftsstelle / Notfall-Admin“ → **Einladen**. Den Link im Postfach der
   Geschäftsstelle öffnen, Passwort setzen und es an einem sicheren Ort für den Notfall hinterlegen.

---

## 10. Prüfung von außen

**10.1 Registrierung gesperrt** – mit dem Publishable Key von PROD (öffentlich, darf in die Shell):
```bash
curl -s -X POST "https://<PROD-REF>.supabase.co/auth/v1/signup" \
  -H "apikey: <Publishable Key von PROD>" -H "Content-Type: application/json" \
  -d '{"email":"probe@example.org","password":"Probe-12345678"}'
```
Erwartet: Fehlermeldung „Signups not allowed for this instance“ (o. ä.), **kein** Benutzer. Danach in
Authentication → Users prüfen, dass `probe@example.org` nicht angelegt wurde.

**10.2 Security-Header**
```bash
curl -sI https://vereins-os.sektion-leipzig.workers.dev/ad/personen | grep -iE "content-security|x-frame|referrer"
```
Erwartet: drei Zeilen, `X-Frame-Options: DENY`.

**10.3 Keine Testzugänge** (SQL-Editor) – erwartet: **keine Zeile**
```sql
select login_email from public.ad_accesses where login_email ilike 'test.%';
```

---

## 11. CLI wieder mit TEST verknüpfen

Damit spätere Befehle (Seed, Abnahmen) nicht versehentlich PROD treffen:
```bash
npx supabase@2.121.0 link --project-ref <TEST-REF>
```
```bash
npx supabase@2.121.0 projects list
```
Erwartet: Der Punkt (●) steht bei `vereins-os-test`.

---

## 12. Aktivenliste migrieren

Nach `docs/specs/ea-ehrenamt/quickstart.md` Abschnitt E (nur der Admin, Claude Code liest keine Dateien daraus):

1. Probelauf **in TEST** mit der echten Struktur, aber ohne Echtdaten (`beispiel.csv`), damit das Skript läuft.
2. Excel-Liste zum Stichtag einfrieren und nach `vorlage.csv` übertragen. Die Datei liegt **außerhalb** des
   Repositorys.
3. Gegen PROD: Secret Key von PROD erst bei der Abfrage verdeckt einfügen.
   ```bash
   npm run ea:migrate -- --file <Pfad außerhalb des Repositorys>/aktive.csv --dry-run
   ```
   Ohne `--cutoff` gilt der heutige Tag als Stichtag; sonst `--cutoff TT.MM.JJJJ` anhängen. Korrigieren und
   wiederholen, bis der Prüfbericht ohne Fehler ist.
4. Echter Lauf mit `--run`, Rückfrage mit der Ref von PROD bestätigen. Der Lauf ist gegen Wiederholung geschützt.
5. Abschlussbericht prüfen; CSV und Berichte bleiben lokal, die Excel-Liste wird archiviert.

---

## 13. Zugang für die Geschäftsstelle

1. Administration → Personen → Person anlegen (Login-Adresse `…@dav-leipzig.de`), Vorlage **Geschäftsstelle** zuweisen.
2. **Einladen**. Nach der ersten Anmeldung kurz prüfen: Ehrenamtsmanagement sichtbar, Administration nicht.
3. Einweisung mit der Anleitung für Nutzer:innen (`docs/anleitung/`, Teil Geschäftsstelle).

---

## 14. Backup und Abschluss

- [ ] **Pro-Plan:** Dashboard → Database → Backups: Die erste tägliche Sicherung ist am nächsten Tag sichtbar.
- [ ] **Eigenes Backup (PR 106):** Environment `backup`, Secrets und R2 nach `docs/backup-und-wiederherstellung.md`
  Abschnitt 4; ersten Lauf von Hand starten. Vorher die Actions im Workflow auf Commit-SHA pinnen (Claude Code).
- [ ] GitHub: Secret Scanning, Push Protection und Dependabot einschalten
  (Repository → Settings → Advanced Security).
- [ ] In README.md die PROD-Spalte der Checkliste und in `offene-punkte.md` den Stand der Ersteinrichtung
  nachtragen (per Pull Request, `docs/…`-Branch).

## Spätere Migrationen

Bis O1 entschieden ist, gilt nach jedem Merge mit neuen Dateien in `supabase/migrations/` oder
`supabase/functions/`: Schritt 3 (verknüpfen), Schritt 4 (nur `--dry-run` und `db push`; die Liste nennt nur die
neuen Migrationen), bei geänderten Funktionen Schritt 5, dann Schritt 11. Claude Code nennt im Pull Request, ob
PROD danach nachgezogen werden muss.
