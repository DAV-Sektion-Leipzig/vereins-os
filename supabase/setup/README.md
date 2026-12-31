# Ersteinrichtung und Auth-Einstellungen (Product Owner)

> **Nur durch den Product Owner. Claude Code führt nichts gegen PROD aus.**
> Grundlage: `docs/specs/ad-administration/spec.md` (US-AD-01, spec T11, T24) und `quickstart.md` Abschnitt D.

`supabase/config.toml` gilt nur für den lokalen Stack (GitHub Action). Es gibt **kein** `supabase config push` und **kein** `supabase config diff` gegen TEST oder PROD. Die Auth-Einstellungen in TEST und PROD setzt der Product Owner im Dashboard, und zwar nach der Checkliste unten.

## 1. Checkliste „Auth-Einstellungen im Dashboard“

Für **TEST** und für **PROD** je einmal abhaken. TEST: Punkte 1–9 erledigt (Product Owner, 20.10.2026; Punkt 8 am 21.10.2026).

| # | Einstellung (Dashboard) | Wert | TEST | PROD |
|---|---|---|---|---|
| 1 | Authentication → Sign In / Providers → „Allow new users to sign up“ | aus (`enable_signup = false`) | ☑ | ☐ |
| 2 | Authentication → Sign In / Providers → Email | an; „Confirm email“ wie in `config.toml` | ☑ | ☐ |
| 3 | Passwort-Mindestlänge | 8 (`minimum_password_length = 8`), keine weiteren Zeichenregeln | ☑ | ☐ |
| 4 | Authentication → Rate Limits → E-Mails je Stunde | 30 (`email_sent = 30`) | ☑ | ☐ |
| 5 | Authentication → URL Configuration → Site URL | PROD: `https://vereins-os-leipzig.de`; TEST: `https://vereins-os.sektion-leipzig.workers.dev` (Testsystem) | ☑ | ☐ |
| 6 | Authentication → URL Configuration → Redirect URLs | PROD: nur `https://vereins-os-leipzig.de/**`. TEST: `https://vereins-os.sektion-leipzig.workers.dev/**`, Vorschau (`https://*-vereins-os.sektion-leipzig.workers.dev/**`) und lokal (`http://localhost:5173/**`) | ☑ | ☐ |
| 7 | Authentication → Emails → „Invite user“ | Betreff „Einladung ins Vereins OS“, Inhalt aus `supabase/templates/invite.html` | ☑ | ☐ |
| 8 | Authentication → Emails → „Reset password“ | Betreff „Passwort zurücksetzen“, Inhalt aus `supabase/templates/recovery.html` | ☑ | ☐ |
| 9 | Authentication → Emails → SMTP Settings | Google-Konto der Sektion; App-Passwort nur hier eintragen; Absendername „Vereins OS“ | ☑ | ☐ |

Die Mailvorlagen enthalten nur einen kurzen Hinweistext und den Link, keine Personendaten.

### SMTP (TEST und PROD)

- Versand der Login-Mails über das Google-Konto der Sektion (Gmail-SMTP: `smtp.gmail.com`, Port 465 oder 587).
- Benutzer ist die Adresse des Google-Kontos; als Passwort dient ein **App-Passwort** des Google-Kontos. Es wird nur im Dashboard (Authentication → Emails → SMTP Settings) eingetragen, nie im Repo, in `config.toml` oder in `.env.local`.
- Absendername „Vereins OS“, Absenderadresse die Adresse des Google-Kontos.
- Supabase begrenzt Auth-Mails mit eigenem SMTP; eingestellt sind 30 je Stunde (Checkliste Punkt 4).

## 2. Ersteinrichtung PROD (US-AD-01)

1. **Migrationen und Edge Functions nach PROD bringen.** Weg nach O1 (entschieden, Product Owner 22.12.2026): Workflow „Produktiv ausrollen“ beim Merge eines Pull Requests `main → produktiv`. Vorher die einmalige Einrichtung in Abschnitt 4 erledigen. Der erste Lauf spielt alle Migrationen ein und rollt das Frontend auf `https://vereins-os-leipzig.de` aus.
2. **Auth-Einstellungen** nach der Checkliste in Abschnitt 1 für PROD setzen.
3. **Einrichtungsskript ausführen** (psql, z. B. über `brew install libpq`):

   ```sh
   psql "<PROD-Verbindung>" -v ON_ERROR_STOP=1 \
     -v admin_first='<Vorname>' -v admin_last='<Nachname>' \
     -v admin_email='<login>@dav-leipzig.de' \
     -f supabase/setup/prod-bootstrap.sql
   ```

   Ergebnis: Person Admin mit Zugang (Vorlagen Admin und Vorstand) und Funktionsperson „Geschäftsstelle / Notfall-Admin“ mit Zugang `geschaeftsstelle@dav-leipzig.de` (Vorlage Admin), beide im Status „kein Zugang“. Mehrfaches Ausführen legt nichts doppelt an. Das Skript bricht ab, wenn `ad_test_login_domains` Einträge hat.
4. **Erste Einladung über das Dashboard:** Authentication → Users → „Invite user“ mit der Login-Adresse des Admins. In `ad_accesses` wechselt der Status auf „eingeladen“.
5. **Zustellungstest (US-AD-01 AK5):** Die Einladung muss im Posteingang liegen, nicht im Junk-Ordner und nicht in der Quarantäne. Passwort über den Link setzen; der Status wechselt auf „aktiv“. Danach auf der Login-Seite „Passwort vergessen“ auslösen; auch diese Mail muss im Posteingang liegen.
6. **Notfall-Admin einladen:** in AD über „Einladen“ bei der Funktionsperson (US-AD-08).

## 2a. Schnittstellen: E-Mail über Brevo (spec.md SC, je Umgebung TEST und PROD)

Einmal je Umgebung, nachdem die Migrationen `20261109000100`–`…0400` angekommen sind. Werte nie ins Repository.

1. **Edge Function `sc-send` bereitstellen** ohne JWT-Prüfung des Gateways (der Versand-Job ruft ohne JWT auf; die Funktion prüft das Geheimnis bzw. das JWT selbst), in PROD über den Workflow „Produktiv ausrollen“ (`verify_jwt = false` aus `config.toml`), in TEST z. B. `supabase functions deploy sc-send --no-verify-jwt --remote=<ref>`.
2. **Drei Einträge im Vault** (SQL-Editor des Dashboards; je Umgebung eigene Werte):

   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/sc-send', 'sc_dispatch_url');
   select vault.create_secret('<langes Zufallsgeheimnis, z. B. 48 Zeichen>', 'sc_dispatch_secret');
   select vault.create_secret('<Adresse des Vereins OS, PROD: https://vereins-os-leipzig.de, TEST: https://vereins-os.sektion-leipzig.workers.dev>', 'sc_app_url');
   ```

   Ohne diese Einträge ruft der Job `sc-dispatch` die Edge Function nicht auf (es geht nichts verloren; E-Mails warten).
3. **Brevo:** je Umgebung ein eigener API-Key im Brevo-Konto der Sektion (Erhebung E9); IP-Beschränkung für API-Keys in Brevo ausschalten (die Edge Functions haben wechselnde Adressen). Absender `noreply@vereins-os-leipzig.de` (E8).
4. **In der Oberfläche „Schnittstellen“** (als Admin): Anbindung „E-Mail Sektion“ anlegen (Absender wie oben, Absendername „Vereins OS“, in TEST höchstens 50 E-Mails am Tag), Key hinterlegen, Module AD und SC freigeben, Test-E-Mail senden, aktivieren.
   In TEST: eigener Absender (z. B. `test@vereins-os-leipzig.de`, in Brevo angelegt) und Absendername „Vereins OS (TEST)“.
5. **Nur TEST – Umleitung:** Supabase-Dashboard von `vereins-os-test` → Edge Functions → Secrets → `MAIL_REDIRECT_TO` mit **einer**
   echten Adresse anlegen. Alle E-Mails über `sc-send` gehen dorthin; der eigentliche Empfänger steht in der ersten Zeile. Ohne
   das Secret versendet TEST nichts („Umleitungsadresse fehlt“). In PROD nicht anlegen; dort hätte es keine Wirkung.
   Nicht umgeleitet: Einladung und „Passwort vergessen“ (Supabase Auth). Zum Testen einen Zugang mit einer Adresse anlegen, die
   in einem echten Postfach ankommt.
6. **Zustellungstest:** Test-E-Mail an eine DAV-Adresse muss im Posteingang liegen (nicht Junk, nicht Quarantäne).

## 2b. Schnittstellen: Bezahldienst Stripe (spec.md SC Abschnitt 12, je Umgebung TEST und PROD)

Nach den Migrationen `20261224000100`–`…0300`. TEST nur mit dem Testmodus von Stripe. Werte nie ins Repository.

1. **Edge Functions bereitstellen** (Weg nach O1): `sc-pay` **mit** JWT-Prüfung des Gateways, `sc-stripe-webhook` **ohne** (`--no-verify-jwt`; Stripe hat kein JWT, die Funktion prüft die Signatur).
2. **Vault:** `sc_app_url` muss gesetzt sein (Abschnitt 2a); darauf zeigt der Rücksprung nach der Zahlung.
3. **Stripe-Konto:** Zahlarten im Dashboard wählen; eingeschränkten Key nur mit „Checkout Sessions: Write“ erzeugen.
4. **In der Oberfläche „Schnittstellen“** (als Admin): Anbindung anlegen, Key hinterlegen, „Meldungen einrichten“ (Adresse und Ereignisse in Stripe als Webhook eintragen, Signaturschlüssel zurück ins Vereins OS), „Verbindung testen“, aktivieren, Module freigeben.
5. **Testzahlung** nach `docs/specs/sc-schnittstellen/abnahme-test.md` Abschnitt 4.

## 2c. Schnittstellen: Speicher für die wöchentlichen Abzüge (Cloudflare R2; nachtrag-abzuege.md, Betriebskonzept 5.3)

Einmal je Umgebung, nachdem die Migrationen `20270104000100` und `…0200` und die Edge Function `sc-backup` angekommen sind.
Zuerst in TEST proben, mit eigenem Bucket und eigenem Token (Product Owner 25.12.2026); TEST enthält nur erfundene Daten. Nie
derselbe Bucket für TEST und PROD: Die Ordner heißen nur nach dem Tag, die Abzüge würden sich überschreiben.
Werte nie ins Repository.

1. **Voraussetzung:** Abschnitt 2a ist erledigt (Vault-Einträge `sc_dispatch_url`, `sc_dispatch_secret`, `sc_app_url`; aktive
   E-Mail-Anbindung, für „Schnittstellen“ freigegeben). Die Adresse von `sc-backup` leitet die Datenbank aus `sc_dispatch_url` ab
   (`…/functions/v1/sc-send` → `…/functions/v1/sc-backup`); ein neuer Vault-Eintrag ist nicht nötig.
2. **Cloudflare, R2 → Bucket anlegen:** Name z. B. `vereins-os-abzuege`, unter „Location“ **„Specify jurisdiction“ → „European
   Union (EU)“** wählen (lässt sich später nicht ändern; ein Bucket ohne Rechtsraum EU wird vom Vereins OS nicht gefunden).
   Kein öffentlicher Zugriff, keine eigene Domain, `r2.dev`-Adresse aus.
3. **Löschregel am Bucket:** Bucket → Settings → Object Lifecycle Rules → Add rule: alle Objekte (kein Präfix), löschen nach
   **56 Tagen** (8 Wochen, BK-R4).
4. **API-Token für R2:** R2 → „Manage API Tokens“ → Token anlegen mit **„Object Read & Write“, nur für diesen Bucket**.
   „Access Key ID“ und „Secret Access Key“ werden nur einmal angezeigt: gleich in Bitwarden ablegen. Die Account-ID steht auf
   der Übersichtsseite von R2.
5. **In der Oberfläche „Schnittstellen“** (als Admin): „Anbindung anlegen“ → Art „Speicher (Cloudflare R2)“, Account-ID und
   Bucket eintragen → „Key hinterlegen“ (Access Key ID und Secret Access Key) → „Verbindung testen“ (legt die Datei
   `verbindungstest.txt` ohne Daten in den Bucket) → „aktivieren“ → „Abzug jetzt erstellen“.
6. **Prüfen:** Im Bucket liegt der Ordner `JJJJ-MM-TT/` mit `inhalt.csv` und `tabellen/` und `listen/` (fünf Excel-Dateien); die E-Mail „Abzug liegt bereit“ kommt an.
   Danach läuft der Abzug jede Nacht auf Montag von selbst.

## 3. GitHub-Secret für die Datenbanktests

Die Action `.github/workflows/db-tests.yml` braucht das Repository-Secret `SEED_TEST_PASSWORD` (Passwort der fiktiven Testzugänge im lokalen Stack). Anlegen: GitHub → Repository → Settings → Secrets and variables → Actions → „New repository secret“, Name `SEED_TEST_PASSWORD`.

## 4. Produktiv ausrollen: einmalige Einrichtung (Product Owner)

Stufen (O1, Product Owner 22.12.2026):

| Stufe | Adresse | Supabase | Ausgerollt |
|---|---|---|---|
| Vorschau je Branch | `https://<branch>-vereins-os.sektion-leipzig.workers.dev` | TEST | Workers Builds bei jedem Push |
| Testsystem | `https://vereins-os.sektion-leipzig.workers.dev` | TEST | Workers Builds bei Merge auf `main` |
| Produktiv | `https://vereins-os-leipzig.de` | PROD | Workflow „Produktiv ausrollen“ bei Merge `main → produktiv` |

Die Domain `vereins-os-leipzig.de` ist bei INWX registriert (Inhaberin: die Sektion); die Nameserver zeigen auf Cloudflare (Zone aktiv seit 22.12.2026). DNS-Einträge legt Cloudflare beim ersten Ausrollen selbst an.

### 4.1 Cloudflare

1. **Worker `vereins-os` (Test) bleibt, wie er ist:** Build-Variablen unter **Produktion** und **Vorschau-Basis** dauerhaft TEST (`docs/setup-anleitung.md` 6.2). Bei „Go-live“ wird hier nichts mehr umgestellt.
2. **API-Token anlegen:** Mein Profil → API-Token → „Token erstellen“ → Vorlage **„Cloudflare Workers bearbeiten“**, zusätzlich die Berechtigung **Zone → DNS → Bearbeiten** (für die eigene Domain des Workers). Konto: das Konto der Sektion; Zone: nur `vereins-os-leipzig.de`. Den Token nur in GitHub eintragen (4.2).
3. **Konto-ID** kopieren: Workers & Pages → rechte Spalte „Konto-ID“.

### 4.2 GitHub-Umgebung „produktiv“

GitHub → Repository → Settings → Environments → „New environment“, Name `produktiv`:

1. **Required reviewers:** dich selbst eintragen. Jeder Lauf wartet dann auf deinen Klick „Approve and deploy“.
2. **Deployment branches and tags:** „Selected branches“, nur `produktiv`.
3. **Environment secrets:**

   | Name | Wert |
   |---|---|
   | `SUPABASE_ACCESS_TOKEN` | Supabase → Account → Access Tokens → neuer Token „GitHub produktiv“ |
   | `SUPABASE_DB_PASSWORD` | Datenbank-Passwort von `vereins-os-prod` |
   | `CLOUDFLARE_API_TOKEN` | Token aus 4.1 |

4. **Environment variables** (öffentlich, landen teils im Frontend):

   | Name | Wert |
   |---|---|
   | `SUPABASE_PROJECT_REF` | Project Ref von `vereins-os-prod` |
   | `VITE_SUPABASE_URL` | `https://<Project Ref von PROD>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | Publishable Key von PROD (`sb_publishable_…`) |
   | `CLOUDFLARE_ACCOUNT_ID` | Konto-ID aus 4.1 |

   Der Workflow bricht ab, wenn ein Wert fehlt, auf TEST zeigt, Leer- oder unsichtbare Zeichen enthält oder der Publishable Key nicht zu PROD gehört.

### 4.3 Branch `produktiv`

1. Nach dem Merge des Pull Requests mit dem Workflow: GitHub → Code → Branches → „New branch“: Name `produktiv`, Quelle `main`. Das Anlegen löst den Workflow aus; der Lauf wartet auf deine Bestätigung. Ist die Ersteinrichtung (Abschnitt 2) noch nicht so weit, den Lauf mit „Reject“ ablehnen.
2. Settings → Rules → Rulesets: den Schutz von `main` auf `produktiv` ausweiten (Pull Request erforderlich, kein Force-Push, kein Löschen). Für `produktiv` kein Auto-Merge. Den Check `versionen-pruefen` als Pflicht-Check aufnehmen.

### 4.4 TEST: Adresse für Einladungslinks

Ohne Secret `SITE_URL` verschickt die Edge Function `ad-invite` keine Einladung (Fehler `AD_UNEXPECTED`). In TEST setzt es der Workflow „TEST aktualisieren“; von Hand nur, falls es fehlt:

```sh
npx supabase secrets set --remote=<Project Ref von TEST> SITE_URL=https://vereins-os.sektion-leipzig.workers.dev
```

### 4.5 Freigabe (jedes Mal)

1. Änderungen im Testsystem prüfen (`https://vereins-os.sektion-leipzig.workers.dev`).
2. Pull Request `main → produktiv` anlegen (GitHub → Pull requests → New, base `produktiv`, compare `main`). Die Liste der Commits zeigt, was live geht.
3. Mergen (Merge-Commit, kein Squash, damit `produktiv` und `main` gleich bleiben).
4. Im Reiter Actions den Lauf „Produktiv ausrollen“ mit **„Approve and deploy“** bestätigen.
5. Reihenfolge im Lauf: Prüfung der Werte → Migrationen → Edge Functions → `SITE_URL` → Gesamtversion → Frontend → Tag und Release. Bricht ein Schritt vor dem Frontend ab, geht kein neues Frontend live.
6. Die Gesamtversion (Jahr.Monat.Lauf, z. B. 2026.12.1) steht danach in Produktiv auf der Seite „Über Vereins OS“ und unter GitHub → Releases mit den geänderten Modulen. Ein erneuter Lauf desselben Stands behält seine Version.

**Zurückrollen:** Frontend in Cloudflare → Worker `vereins-os-produktiv` → Bereitstellungen → frühere Version → „Rollback“. Migrationen laufen nur vorwärts; einen Fehler behebt eine neue Migration über denselben Weg.

## 5. TEST aktualisieren: einmalige Einrichtung (Product Owner)

Der Workflow `.github/workflows/test-aktualisieren.yml` spielt nach jedem Merge auf `main` neue Migrationen und Edge Functions in Supabase TEST (`vereins-os-test`) ein, sobald sich unter `supabase/migrations/`, `supabase/functions/` oder `supabase/config.toml` etwas ändert. Ohne Bestätigung; der Project Ref von TEST steht fest im Workflow, PROD lehnt er ab. Manuell: Actions → „TEST aktualisieren“ → „Run workflow“ (Branch `main`).

GitHub → Repository → Settings → Environments → „New environment“, Name `test`:

1. **Required reviewers:** keine.
2. **Deployment branches and tags:** „Selected branches“, nur `main`.
3. **Environment secrets:**

   | Name | Wert |
   |---|---|
   | `SUPABASE_ACCESS_TOKEN` | Supabase → Account → Access Tokens → neuer Token „GitHub test“ (nicht den Token von „produktiv“ wiederverwenden) |
   | `SUPABASE_DB_PASSWORD` | Datenbank-Passwort von `vereins-os-test` |

Nach der Einrichtung einmal von Hand starten; der Lauf zeigt unter „Ausstehende Migrationen anzeigen“, was fehlt (sonst „Remote database is up to date“). Das Einspielen von Hand (`supabase db push`) gegen TEST entfällt damit.

Hinweis: Die Vorschau eines Branches läuft weiter gegen TEST ohne die Migrationen dieses Branches; sie kommen erst mit dem Merge auf `main` in TEST.
