# Tech-Stack: Vereins OS

Stand: 25.12.2026 · Version 0.18 · Vorbild: Architektur eines vergleichbaren Projekts (Development Layer, Skills & Frameworks, GitHub, statisches Frontend-Hosting, zwei Supabase-Instanzen); Hosting abweichend vom Vorbild bei Cloudflare statt GitHub Pages
Änderungen v0.18: Wöchentliche Abzüge als CSV nach Cloudflare R2 (Product Owner 25.12.2026); Abschnitte Backups und Hosting angepasst.
Änderungen v0.17: Cloudflare-Konfiguration in `cloudflare.config.ts` statt `wrangler.jsonc`, Ausrollen mit `cf` statt `wrangler` (Product Owner 25.12.2026).
Änderungen v0.16: Ausnahme für Betriebs-E-Mails: direkt aus GitHub über Brevo, nicht über den Schnittstellen-Connector (Product Owner 25.12.2026).
Änderungen v0.15: Absender der E-Mails über Brevo jetzt `noreply@vereins-os-leipzig.de` (Product Owner 25.12.2026).
Änderungen v0.14: Supabase im Pro-Plan mit täglicher Sicherung durch Supabase; ersetzt „kein Backup von PROD“ (Product Owner 23.12.2026).
Änderungen v0.13: Bezahldienst Stripe über SC (Auftrag Product Owner 22.12.2026).
Änderungen v0.12: Modulversionen und Gesamtversion, Anzeige der Umgebung (Product Owner 22.12.2026); Gesamtversion, Tag und Release vergibt der Workflow „Produktiv ausrollen“; Benennung Testsystem statt Test/Abnahme (glossar.md) (Product Owner 23.12.2026).
Änderungen v0.11: Eigene Domain `vereins-os-leipzig.de` für Produktiv; workers.dev-Adresse dauerhaft Test/Abnahme; Weg nach PROD über Branch `produktiv` und Workflow „Produktiv ausrollen“ (O1, Product Owner 22.12.2026; Abschnitt 3).
Änderungen v0.10: Brevo-Absender, Tarif und Login-Mails entschieden (Product Owner 27.10.2026).
Änderungen v0.9: E-Mails aus Abläufen über Brevo (SC) statt Google-Konto (Product Owner 27.10.2026); Login-Mails offen.
Änderungen v0.8: Metadaten der API-Keys im Modul SC statt AD (Q-SC9, Product Owner 27.10.2026).
Änderungen v0.7 (23.10.2026, Entscheidung Product Owner): Claude Code legt Pull Requests an; Auto-Merge für Datenbank, Tests und Umsetzungsdateien nach grünen Pflicht-Checks; Oberfläche und fachliche Dokumente gibt weiterhin der Product Owner frei (Abschnitt 3).

## Überblick

```
Entwicklung (lokal)                     Versionsverwaltung            Betrieb
VS Code + Claude Code  ── push/pull ──▶ GitHub (Sektions-Repo) ──▶ Cloudflare (Frontend, statisch)
   │  lokales Frontend ──▶ Supabase TEST     │                       ├─ Vorschau je Branch ──▶ Supabase TEST
   │                                         │                       ├─ Testsystem (main)   ──▶ Supabase TEST
   │                                         │                       └─ Produktiv (produktiv) ──▶ Supabase PROD
   └─ Skills: shadcn/ui, Impeccable,         │
      Spec Kit, Supabase CLI,                └──▶ Supabase CLI: Migrationen, Edge Functions
      Excalidraw, Claude Design
```

## 1. Datenbank & Auth

- **Supabase, Pro-Plan** (Product Owner 23.12.2026, vorher Free-Plan), zwei Projekte:

| Projekt | Zweck | Daten |
|---|---|---|
| vereins-os-test | Entwicklung, Tests, Abnahme, Testzugänge | nur fiktive Daten (Seed) |
| vereins-os-prod | Produktivbetrieb Geschäftsstelle | Echtdaten |

- **Pausierung:** Das Pausieren nach 7 Tagen geringer Aktivität betrifft nur Free-Projekte. Ein Keep-alive-Job ist nicht nötig.
- **Backups:** Supabase sichert die Datenbank im Pro-Plan täglich; die letzten 7 Tage sind abrufbar (Dashboard → Database → Backups). Wiederherstellen in PROD nur durch den Product Owner (Product Owner 23.12.2026, ersetzt die Entscheidung vom 19.10.2026). Von der täglichen Sicherung nicht abgedeckt:
  - Änderungen seit der letzten Sicherung (bis zu einem Tag)
  - Dateien im Storage (Fotos der Materialausleihe); gesichert sind nur die Angaben dazu
  - Fehler, die erst nach mehr als 7 Tagen auffallen
  - Löschen des ganzen Projekts; dabei gehen auch die Sicherungen verloren
- **Wöchentliche Abzüge** (Product Owner 25.12.2026): Jede Nacht auf Montag schreibt die Edge Function `sc-backup` alle Fachtabellen als CSV in den Speicher Cloudflare R2, außerhalb von Supabase; Löschung nach 8 Wochen. Für den Notfall, wenn die tägliche Sicherung nicht reicht (z. B. Projekt gelöscht). Fotos sind nicht enthalten; das Skript zum Wiedereinspielen folgt. Einzelheiten: `docs/specs/sc-schnittstellen/nachtrag-abzuege.md`, Betriebskonzept 5.3.
- **Region:** EU (Frankfurt). [ANNAHME]
- **Auth:** E-Mail und Passwort. Benutzername ist immer die DAV-E-Mail-Adresse der Person (gepflegt über das Portal „DAV 360 Mitarbeiter“). SSO später prüfen.
- **Selbstregistrierung aus.** Nutzer legt nur der Admin an (Einladung). [ANNAHME]
- **Secrets / API-Keys:** Supabase Vault; Zugriff nur serverseitig (Edge Functions, Datenbankfunktionen). Metadaten (Dienst, zuletzt gewechselt, Ablaufdatum) in Tabellen des Moduls SC (Präfix `sc_`, Product Owner 27.10.2026).
- **Serverlogik:** Supabase Edge Functions für externe Dienste und E-Mail-Versand; zeitgesteuerte Jobs (Erinnerungen, Buchungslauf, Löschung nach 5 Jahren) per Datenbank-Scheduler (pg_cron). [ANNAHME]
- **Datenschutz:** Auftragsverarbeitungsvertrag (DPA) mit Supabase abschließen; Eintrag im Verarbeitungsverzeichnis der Sektion.

## 2. Frontend

- **React + TypeScript + Vite**, als statische Single-Page-App gebaut. [ANNAHME: Vite statt Next.js; die gesamte Serverlogik liegt in Supabase, das Frontend braucht keinen eigenen Server]
- **UI-Bibliothek:** shadcn/ui mit Tailwind CSS; Komponenten-Setup und Design-Muster als Code im Repo.
- **Design-Regeln:** Impeccable-Skill mit `PRODUCT.md` und `DESIGN.md` im Wurzelverzeichnis (Impeccable-Konvention), Einstellungen in `.impeccable/`; Markenvorgaben des DAV in `docs/marke.md`. Ziel: kein generischer „KI-Look“.
- **Schrift:** Fira Sans (DAV-Vorgabe für den Online-Bereich), selbst gehostet, nicht von Google- oder Adobe-Servern geladen. Ersetzt die bisherige Geist; eingebunden über `@fontsource/fira-sans` (siehe DESIGN.md).
- **Routing:** SPA-Routing mit Rückfall auf `index.html` (von Cloudflare unterstützt).
- **Mobil nutzbar:** alle Screens ab 375 px Breite. [ANNAHME]
- **Supabase-Zugriff:** direkt aus dem Frontend mit dem öffentlichen Anon-Key; Schutz ausschließlich über RLS.

## 3. Hosting

| Umgebung | Frontend | Backend |
|---|---|---|
| Lokal | `npm run dev` auf dem Entwicklungsrechner | Supabase TEST |
| Vorschau | Cloudflare-Vorschau-Deployment je Branch bzw. Pull Request, `https://<branch>-vereins-os.sektion-leipzig.workers.dev` | Supabase TEST |
| Testsystem | Worker `vereins-os`, automatisches Deployment (Workers Builds) bei Merge auf `main`, `https://vereins-os.sektion-leipzig.workers.dev` | Supabase TEST |
| Produktiv | Worker `vereins-os-produktiv`, Deployment per GitHub Action „Produktiv ausrollen“ bei Merge `main → produktiv`, `https://vereins-os-leipzig.de` | Supabase PROD |

- **Gestaffelter Go-live (O1, Product Owner 22.12.2026):** Entwicklung auf Branch → Vorschau → Merge auf `main` → Testsystem → Freigabe durch den Product Owner per Pull Request `main → produktiv` → Produktiv. Die Action läuft in der GitHub-Umgebung „produktiv“ (Bestätigung durch den Product Owner, Schlüssel nur dort) und spielt zuerst Migrationen und Edge Functions in PROD ein, danach das Frontend. Nach erfolgreichem Ausrollen legt sie Tag und Release `vereins-os-<Version>` mit den geänderten Modulen an. Migrationen laufen nur vorwärts; das Frontend lässt sich in Cloudflare zurückrollen. Einrichtung und Ablauf: `supabase/setup/README.md` Abschnitt 4.
- **Versionen** (Product Owner 22.12.2026): Jedes Modul hat eine Version Haupt.Unter.Korrektur in `versionen.json` (Hauptversion = Ausbaustufe, MVP = 1, Iteration 1 = 2; Unterversion = neue Story oder Funktion; Korrektur = Fehlerbehebung; Startwert 1.0.0). Der Pull Request, der ein Modul ändert, erhöht dessen Version; der Check `versionen-pruefen` prüft das. Das Vereins OS als Ganzes hat eine Kalenderversion Jahr.Monat.Lauf (z. B. 2026.12.1), die mit jeder Übergabe nach Produktiv steigt.
- **Anzeige der Umgebung:** Das Frontend erkennt Produktiv an der Supabase-Adresse (Project Ref von PROD). Testsystem, Vorschau und lokale Entwicklung zeigen oben ein Band „Testsystem: nur erfundene Testdaten“ mit Stand (Commit, Datum) und „[TEST]“ im Browser-Tab; Produktiv zeigt nur das Kennzeichen „Produktiv“ im Header. Widersprüche (Produktiv-Datenbank ohne Produktiv-Build, Produktiv-Build mit Test-Datenbank, Produktiv ohne Gesamtversion) zeigen ein rotes Band. Die Version des Moduls steht neben dem Modulnamen, alle Versionen auf der Seite „Über Vereins OS“ (`/ueber`).

- **Anbieter:** Cloudflare, kostenfrei. Free-Plan: 500 Builds pro Monat, ein Build gleichzeitig, unbegrenzt viele Vorschau-Deployments. Für ein Projekt dieser Größe ausreichend.
- **Pages oder Workers:** Cloudflare empfiehlt für neue Projekte Workers mit Static Assets; Pages wird weiter unterstützt, bekommt aber keine neuen Funktionen mehr. Für eine reine statische App sind beide gleichwertig. Entscheidung: Workers mit Static Assets. [ANNAHME]
- **Keine Serverlogik bei Cloudflare.** Cloudflare liefert das Frontend aus und bewahrt die wöchentlichen Abzüge auf (R2, nur Ablage); Logik, Daten und Jobs liegen ausschließlich in Supabase. So gibt es nur ein Backend.
- **Speicher für Abzüge:** Cloudflare R2 (Product Owner 25.12.2026); je Umgebung ein eigener, nicht öffentlicher Bucket im Rechtsraum EU mit Löschregel nach 56 Tagen und eigenem Token nur für diesen Bucket. Zugangsdaten im Supabase Vault. Zugriff auf die Dateien nur nach Anmeldung im Cloudflare-Konto. Kostenfrei bis 10 GB.
- **Repository:** öffentliches Repository der Sektion auf GitHub (Organisationskonto). Unkritisch, solange keine Daten, Keys oder Passwörter im Repo liegen.
- **Änderungen nur per Pull Request:** Arbeit auf eigenem Branch je Story bzw. Aufgabe; Claude Code legt den Pull Request an. Oberfläche, Edge Functions und fachliche Dokumente gibt der Product Owner per Merge nach Prüfung der Cloudflare-Vorschau frei. Pull Requests mit ausschließlich Migrationen, Tests, Seed oder Umsetzungsdateien werden automatisch gemergt, sobald die Pflicht-Checks (Datenbanktests, Cloudflare-Build) grün sind. `main` ist per Ruleset geschützt (Pull Request erforderlich, Pflicht-Checks, kein Force-Push, kein Löschen).
- **Domain:** Produktiv unter `vereins-os-leipzig.de` (registriert bei INWX auf die Sektion, DNS bei Cloudflare, Product Owner 22.12.2026). Die Domain dav-leipzig.de bleibt nicht nutzbar (kein DNS-Zugriff). Testsystem und Vorschauen behalten die Adressen unter `*.workers.dev`.
- **Datenschutz:** Cloudflare verarbeitet beim Ausliefern IP-Adressen der Nutzer. Mit den Abzügen aus PROD speichert Cloudflare auch Echtdaten, einschließlich Gesundheitsdaten und Bankverbindungen; der Auftragsverarbeitungsvertrag muss R2 abdecken, bevor die Abzüge in PROD eingeschaltet werden. Den Vertrag schließt der Product Owner ab.

## 4. E-Mail und externe Dienste

| Zweck | Dienst | Stand |
|---|---|---|
| Login-Mails (Einladung, Passwort zurücksetzen) | Google-Konto der Sektion als SMTP in Supabase Auth; keine Umstellung auf Brevo, entfällt mit SSO (Product Owner 27.10.2026) | MVP |
| Erinnerungen, Mails aus Abläufen | Brevo über SC (Edge Function, API-Key in Vault) (Product Owner 27.10.2026) | ab SC |
| Versand über Vereinsdomain / Microsoft-Tenant | Microsoft Graph | später; nur nach Abstimmung mit dem Bundesverband |
| Online-Zahlungen | Stripe über SC: Bezahlseite von Stripe, Edge Functions, Key und Signaturschlüssel in Vault; eigenes Konto der Sektion, Karte und PayPal (Q-MA16, Product Owner 22.12.2026) | Entwurf; Gebühren je Zahlung [OFFEN] Q-SC12 |
| Instagram, Umfrage-Dienst | über SC | ab OA |
| DATEV / Sparkasse | Datei-Export oder Schnittstelle | [OFFEN], Klärung in FI |

- Eigener SMTP ist im Free-Plan möglich; Supabase begrenzt Auth-Mails dann standardmäßig auf 30 pro Stunde. Für ca. 4 Nutzer ausreichend.
- Login-Mails gehen an DAV-Adressen (Microsoft-Tenant des Bundesverbands). Zustellung aus einem Google-Konto vor Go-live testen (Spam-Filter). [ANNAHME]
- Das Google-Konto ist ein normales Gmail-Konto. Versand per SMTP mit App-Passwort; das App-Passwort liegt nur in den Supabase-Einstellungen bzw. in Vault.
- **Brevo** (transaktionale E-Mails aus dem Vereins OS, Product Owner 27.10.2026): Versand nur über den Schnittstellen-Connector (Ausnahme: Betriebs-E-Mails, siehe unten); Absender `noreply@vereins-os-leipzig.de` (Domain in Brevo verifiziert); kostenloser Tarif, höchstens 300 E-Mails am Tag für TEST und PROD zusammen; Auftragsverarbeitungsvertrag mit Brevo.
  - **Ausnahme Betriebs-E-Mails** (Product Owner 25.12.2026): Der Alarm der Erreichbarkeitsprüfung und das Protokoll des Betriebs-Checks gehen direkt aus GitHub Actions über Brevo. Der Alarm muss auch bei einem Ausfall von Supabase ankommen; beide Workflows greifen nicht auf die Datenbank zu. Die E-Mails zählen auf das Tageslimit und erscheinen nicht im Postausgang. Eigener API-Key und Absender in GitHub-Secrets.
- **Datenschutz:** Für ein normales Gmail-Konto gibt es keinen Auftragsverarbeitungsvertrag. Regel: Mails enthalten keine Personendaten außer der Empfängeradresse und einem kurzen Hinweistext mit Link ins Vereins OS (z. B. „Du hast eine neue Aufgabe“ statt Aufgabeninhalt).
- Wechsel auf Microsoft Graph (Vereinsdomain) bleibt Ziel, sobald der Bundesverband zustimmt.

## 5. Werkzeuge (Skills & Frameworks)

| Werkzeug | Einsatz im Vereins OS |
|---|---|
| VS Code + Claude Code | Entwicklung |
| Spec Kit | Spec- und testgetriebene Umsetzung: constitution, specify, clarify, plan, tasks, implement |
| Supabase CLI | Schema, Migrationen, Edge Functions, Konfiguration als Code; Agent steuert Backend darüber |
| shadcn/ui | Komponenten, globales Designmuster |
| Impeccable | Design-Qualität, `PRODUCT.md`, `DESIGN.md` |
| Excalidraw | Diagramme (Datenmodell, Abläufe) als Austausch zwischen Mensch und Agent |
| Claude Design | Prototypen, Hilfsmittel in der Anforderungserhebung |

## 6. Konventionen

- **Datenbank:** Namen englisch, snake_case (`ea_persons`, `ea_property_types`, `valid_from`).
- **UI-Texte:** deutsch, Begriffe nach glossar.md.
- **RLS auf jeder Tabelle**, ohne Ausnahme. Keine Tabelle ohne Policy.
- **Schemaänderungen nur per Migration** (`supabase/migrations/`), nie direkt im Dashboard.
- **Keine Echtdaten in Tests** und nie im Projekt TEST. Testdaten nur per `supabase/seed.sh` (Daten in `seed.sql`, Passwort aus `SEED_TEST_PASSWORD`), inkl. Testzugängen je Rechtevorlage; bricht bei PROD ab.
- **Tests:** Datenbanktests (pgTAP) in einer GitHub Action mit lokalem Supabase-Stack; fachliche Abnahme in TEST mit den Testzugängen.
- **Keine Secrets im Repo.** Keys nur in Vault bzw. GitHub-Secrets.
- **Personenmodell:** Eigenschaften als eigene Zeilen (Person – Eigenschaftsart – Wert – gültig von/bis), nicht als Spalten. Grund: Rechte je Eigenschaftsart per RLS, frei definierbare Felder, Historie (siehe rollen.md).
- **Historie und Löschung:** Einträge mit `valid_from`/`valid_to`; automatische Löschung 5 Jahre nach Ende der Gültigkeit.
- **Rechte:** Rechteprüfung in der Datenbank (RLS über Rechte-Tabellen), nie nur im Frontend.
- **Supabase MCP:** vorerst nicht im Einsatz (OAuth scheitert mit projektgebundener URL; Basis-URL hätte Zugriff auf PROD). Datenbankarbeit über die Supabase CLI. Wenn später: nur gegen TEST und nur lesend (`read_only=true`).
- **Tabellen je Modul:** Präfix nach Modulkürzel in Kleinbuchstaben (z. B. `ad_api_keys`, `ea_persons`, `ea_assignments`, `gr_groups`). Alle Tabellen im Schema `public`, kein eigenes Schema je Modul.

## 7. Repo-Struktur

```
/
├── CLAUDE.md                       Arbeitsanweisungen für Claude Code
├── PRODUCT.md                      Impeccable (Produktkontext)
├── DESIGN.md                       Impeccable (Designsystem)
├── .impeccable/                    Impeccable-Einstellungen
├── .specify/                       Spec Kit (constitution, Vorlagen, Skripte)
├── docs/
│   ├── vision.md
│   ├── modul-landkarte.md
│   ├── rollen.md
│   ├── glossar.md
│   ├── tech-stack.md
│   ├── vorlagen.md
│   ├── marke.md                    DAV-Corporate-Design (Auszug)
│   ├── diagrams/                   Excalidraw-Dateien
│   └── specs/
│       └── <modul>/                z. B. ad-administration, ea-ehrenamt
│           ├── 00-steckbrief.md
│           ├── 01-erhebung.md
│           ├── 02-stories.md
│           └── spec.md
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   ├── functions/                  Edge Functions
│   ├── templates/                  Mailvorlagen (Einladung, Passwort zurücksetzen)
│   ├── tests/                      pgTAP-Tests
│   ├── setup/                      Einrichtungsskript PROD
│   ├── seed.sh                     Seed-Skript, bricht bei PROD ab
│   └── seed.sql                    nur fiktive Daten
├── .github/workflows/              GitHub Actions (Datenbanktests)
├── src/                            Frontend
│   └── assets/brand/               DAV-Logos (unverändert)
└── cloudflare.config.ts            Cloudflare-Konfiguration
```

## Spec Kit und Dokumentstruktur (bestätigt 19.10.2026)

- `docs/specs/<modul>/` ist die fachliche Quelle (Steckbrief, Erhebung, Stories, Spec nach vorlagen.md).
- Spec Kit liest die spec.md eines Moduls und erzeugt daraus plan.md und tasks.md; die eigene spec.md von Spec Kit wird nicht separat gepflegt.
- Die constitution von Spec Kit wird aus den Prinzipien in vision.md und den Konventionen dieser Datei abgeleitet.

## Entscheidungen vom 19.10.2026

- Spec Kit wie oben beschrieben.
- Tabellen-Präfix nach Modulkürzel, kein eigenes Schema.
- ~~Kein eigenes Backup von PROD (Risiko akzeptiert).~~ Ersetzt am 23.12.2026: tägliche Sicherung durch Supabase im Pro-Plan (Abschnitt 1).
- Auftragsverarbeitungsvertrag mit Cloudflare: schließt der Product Owner ab.
- Seed über `seed.sh`, pgTAP in GitHub Action mit lokalem Stack, Abnahme in TEST.
- Änderungen nur per Pull Request, Branch-Schutz für `main` (Product Owner, 19.10.2026); Auto-Merge für Datenbank, Tests und Umsetzungsdateien (Product Owner, 23.10.2026); Branch `produktiv` ebenso geschützt, nie Auto-Merge (Product Owner, 22.12.2026).
- Supabase MCP vorerst nicht nutzen; Datenbankarbeit über die Supabase CLI (Merkposten: erneut prüfen).

Keine offenen Punkte in dieser Datei.
