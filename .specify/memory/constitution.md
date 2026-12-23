<!--
Sync Impact Report
- Version: 1.0.2 → 1.1.0 → 1.1.1 (20.10.2026) → 1.2.0 (23.10.2026) → 1.3.0 (23.12.2026) → 1.4.0 (23.12.2026)
  → 2.0.0 (23.12.2026)
  - 2.0.0 (MAJOR): Prinzip VII umgedeutet – kostensparsam statt kostenfrei (Entscheidung Product Owner
    23.12.2026); Prinzip V (Begründung) und Stack – Supabase im Pro-Plan mit täglicher Sicherung
  - 1.4.0 (MINOR): Arbeitsablauf Nr. 6 und Governance – Modulversion in `versionen.json` steigt mit
    jeder Änderung am Modul (Check `versionen-pruefen`); Gesamtversion nur über „Produktiv ausrollen“
  - 1.3.0 (MINOR): Prinzip V und Arbeitsablauf Nr. 5 – `main` ist das Testsystem, PROD nur über den
    Workflow „Produktiv ausrollen“ (Merge `main → produktiv`, Bestätigung durch den Product Owner; O1)
  - 1.2.0 (MINOR): Governance – Claude Code legt Pull Requests an; Auto-Merge nur für Datenbank,
    Tests und Umsetzungsdateien nach grünen Pflicht-Checks; Oberfläche und fachliche Dokumente
    gibt weiterhin der Product Owner frei
  - 1.1.0 (MINOR): Prinzip V – eng gefasste Ausnahme für eigene Adressen des Product Owners in
    TEST (Abnahme der Mail-Abläufe, ad_test_login_domains nur per SQL-Editor, Aufräumen im
    Dashboard)
  - 1.1.1 (PATCH): Prinzip III – Klarstellung für Tabellen ohne Nutzerzugriff (RLS + revoke,
    keine Policy, kein Grant); Prinzip V – Aufräumen umfasst die Protokolleinträge der Testpersonen
- Geänderte Prinzipien: III, V, VII
- Frühere Änderungen: 1.0.2 (19.10.2026) – Arbeitsablauf Nr. 4: pgTAP in GitHub Action mit
  lokalem Stack und Seed, fachliche Abnahme in TEST; Prinzip V: Seed über seed.sh
- Hinzugefügte/entfernte Abschnitte: keine
- Vorlagen: .specify/templates/plan-template.md ✅ (Constitution Check generisch, keine Änderung nötig);
  spec-template.md ✅ (nicht genutzt, Prinzip I); tasks-template.md ✅ (keine Änderung nötig)
- Abgeglichene Dokumente: docs/specs/ad-administration/spec.md v0.5 ✅, plan.md ✅, quickstart.md ✅
- Offene TODOs: keine
-->
# Vereins OS Constitution

## Core Principles

### I. Fachliche Quelle: docs/specs/<modul>/spec.md

- `docs/specs/<modul>/spec.md` ist die führende fachliche Quelle eines Moduls. Umgesetzt wird,
  was dort steht – nicht mehr und nicht weniger. Ergänzend gelten `00-steckbrief.md`,
  `01-erhebung.md` und `02-stories.md` desselben Ordners.
- Eine eigene Spec-Kit-`spec.md` wird nicht gepflegt; `/speckit-specify` wird nicht genutzt.
- `plan.md` und `tasks.md` werden aus der `spec.md` erzeugt und in `docs/specs/<modul>/`
  abgelegt.
- Begriffe MÜSSEN [docs/glossar.md](../../docs/glossar.md) folgen: ein Begriff pro Sache,
  keine Synonyme; im Code (Datenbank) englisch, in der Oberfläche deutsch.

Begründung: Eine einzige fachliche Quelle verhindert, dass Spec-Kit-Artefakte und
Fachdokumente auseinanderlaufen.

### II. Offene Punkte werden gemeldet, nicht entschieden

- Fehlt eine fachliche Entscheidung oder widersprechen sich Dokumente, DARF der Agent sie
  NICHT selbst treffen bzw. auflösen.
- Der Punkt MUSS als `[OFFEN]` gekennzeichnet und mit Quelle (Datei) gemeldet werden, im
  Format von [docs/offene-punkte.md](../../docs/offene-punkte.md).
- Annahmen bleiben als `[ANNAHME]` sichtbar, bis der Product Owner sie bestätigt.

Begründung: Fachliche Entscheidungen liegen beim Product Owner; stille Annahmen im Code
sind später kaum auffindbar.

### III. Sicherheit in der Datenbank (NICHT VERHANDELBAR)

- **RLS auf jeder Tabelle**, ohne Ausnahme. Keine Tabelle ohne Policy.
- Ausnahme für Tabellen ohne jeden Nutzerzugriff (z. B. `ad_test_login_domains`): RLS an,
  ausdrückliches `revoke all … from anon, authenticated, public`, weder Policy noch Grant;
  Zugriff nur über `security definer`-Funktionen bzw. den SQL-Editor des Dashboards.
- Rechteprüfung erfolgt in der Datenbank (RLS über Rechte-Tabellen), nie nur im Frontend.
- GRANTs nur an `authenticated`, nie an `anon`. Jede Migration, die eine Tabelle, View oder
  Funktion anlegt, vergibt Rechte ausdrücklich per `grant … to authenticated`.
- Das Frontend nutzt ausschließlich den Publishable Key (`sb_publishable_…`, Variable
  `VITE_SUPABASE_ANON_KEY`); Schutz entsteht allein über RLS.
- Secret Key / `service_role` nie im Frontend, nie in `.env`-Dateien, nie im Repo.

Begründung: Das Frontend greift direkt auf Supabase zu und das Repository ist öffentlich;
die Datenbank ist die einzige verlässliche Schutzschicht.

### IV. Personenmodell, Historie und Datensparsamkeit

- Eigenschaften einer Person werden als eigene Zeilen geführt (Person – Eigenschaftsart –
  Wert – gültig von/bis), nicht als Spalten (siehe [docs/rollen.md](../../docs/rollen.md)).
- Neue Eigenschaftsarten MÜSSEN ohne Änderung der Datenstruktur möglich sein.
- Einträge tragen `valid_from`/`valid_to`; automatische Löschung 5 Jahre nach Ende der
  Gültigkeit.
- Gespeichert werden nur Daten, die ein konkreter Ablauf braucht.

Begründung: Rechte je Eigenschaftsart per RLS, frei definierbare Felder und Historie;
Grundlage für DSGVO-konforme Löschung.

### V. Daten, Secrets und Umgebungen (NICHT VERHANDELBAR)

- Keine Echtdaten, weder in Tests noch im Projekt TEST. Testdaten nur fiktiv über
  `supabase/seed.sh` (Daten in `supabase/seed.sql`), inkl. Testzugängen je Rechtevorlage;
  der Seed bricht bei PROD ab.
- **Ausnahme (eng gefasst):** In TEST sind eigene Adressen des Product Owners erlaubt, und
  zwar ausschließlich für die Abnahme der Mail-Abläufe (Einladung, Passwort setzen,
  Passwort vergessen). Die Domain wird nur per SQL-Editor im Supabase-Dashboard von TEST in
  `ad_test_login_domains` eingetragen. Domain und Adressen stehen nie im Repo, im Seed, in
  `.env.local` oder in einer Migration. Alle übrigen Daten bleiben fiktiv. Nach der Abnahme
  räumt der Product Owner im TEST-Dashboard auf (Auth-Nutzer, Testpersonen inkl. ihrer
  Protokolleinträge, Domain). Für Nutzer bleibt das Protokoll unveränderbar.
- Keine Secrets im Repo. Keys nur in Supabase Vault bzw. GitHub-Secrets.
- Lokale Werte stehen in `.env.local` (nicht versioniert, Vorlage `.env.example`);
  `.env.local` wird vom Agenten nie gelesen, angezeigt oder geändert.
- Nie gegen PROD arbeiten: Lokale Entwicklung, Vorschau-Deployments und das Testsystem (`main`)
  nutzen ausschließlich `vereins-os-test`. Keine Migrationen, Seeds, Abfragen oder CLI-Befehle gegen
  `vereins-os-prod`; PROD wird nur über den Workflow „Produktiv ausrollen“ angesprochen,
  ausgelöst durch den Merge eines Pull Requests `main → produktiv` und bestätigt vom Product
  Owner. Der Agent mergt diesen Pull Request nie und bestätigt keinen Lauf.

Begründung: PROD enthält Echtdaten. Die tägliche Sicherung durch Supabase reicht nur 7 Tage zurück
und enthält keine Dateien (tech-stack.md); ein Fehler dort ist nur teilweise wiederherstellbar.

### VI. Automatisieren, einmal pflegen, verknüpfen

- Wiederkehrende Abläufe laufen per Knopfdruck oder zeitgesteuert (pg_cron), statt manuell
  erfasst zu werden.
- Daten werden einmal gepflegt und modulübergreifend genutzt (Verknüpfung statt
  Einzellisten); Module DÜRFEN keine eigenen Kopien von Personendaten anlegen.
- Nicht-Ziele aus vision.md sind bindend: keine Finanzbuchhaltung (nur Übergabe), keine
  Mitgliederverwaltung („Mitglied ja/nein“ ist eine Eigenschaft), im MVP keine Anmeldung von
  Aktiven.

Begründung: Das Vereins OS ersetzt unverknüpfte Excel-Listen und manuelle Läufe.

### VII. Kostensparsam, einfach, mobil

- So kostensparsam wie möglich. Kostenpflichtige Dienste (z. B. Supabase Pro-Plan, Stripe) sind
  erlaubt, wenn sie das Vereins OS besser nutzbar oder sicherer machen und die Kosten
  wirtschaftlich vertretbar sind.
- Bedienbar ohne Schulung durch die Geschäftsstelle.
- Alle Screens mobil nutzbar ab 375 px Breite.
- UI-Texte deutsch, Ansprache mit „du“.

Begründung: Geld, das sonst in andere Tools fließt, ist im Vereins OS besser eingesetzt; kleine
Nutzergruppe ohne Schulungsaufwand.

## Technische Konventionen

- **Stack:** Supabase (Pro-Plan, EU) für Datenbank, Auth, Edge Functions und Jobs;
  React + TypeScript + Vite mit shadcn/ui als statische SPA; Hosting auf Cloudflare Workers
  mit Static Assets. Keine Serverlogik bei Cloudflare – es gibt nur ein Backend.
- **Datenbanknamen:** englisch, snake_case (`ea_persons`, `ea_property_types`, `valid_from`).
- **Tabellen je Modul:** Präfix nach Modulkürzel in Kleinbuchstaben (`ad_api_keys`,
  `ea_persons`, `ea_assignments`, `gr_groups`). Alle Tabellen im Schema `public`, kein eigenes
  Schema je Modul.
- **Schemaänderungen nur per Migration** in `supabase/migrations/`, nie direkt im Dashboard.
- **Mails** enthalten keine Personendaten außer der Empfängeradresse und einem kurzen
  Hinweistext mit Link ins Vereins OS.
- **Repo-Struktur** nach [docs/tech-stack.md](../../docs/tech-stack.md) Abschnitt 7.

## Arbeitsablauf mit Spec Kit

1. Fachliche Grundlage ist `docs/specs/<modul>/spec.md` (Prinzip I). `/speckit-specify`
   entfällt; `/speckit-clarify` DARF Unklarheiten nur als `[OFFEN]` melden, nicht entscheiden.
2. Vor `/speckit-plan` wird das Feature-Verzeichnis auf `docs/specs/<modul>/` gesetzt
   (`SPECIFY_FEATURE_DIRECTORY` bzw. `.specify/feature.json`), damit `plan.md`, `tasks.md`
   und weitere Plan-Artefakte dort entstehen.
3. Der „Constitution Check“ in `plan.md` prüft jedes Prinzip I–VII. Verstöße MÜSSEN begründet
   oder behoben werden, bevor `/speckit-tasks` läuft.
4. Umsetzung test- und spec-getrieben (`/speckit-implement`): Datenbanktests (pgTAP) laufen in
   einer GitHub Action mit lokalem Supabase-Stack und Seed; RLS-Policies werden dort je
   Rechtevorlage mit den Testzugängen geprüft. Die fachliche Abnahme läuft in Supabase TEST.
5. Arbeit auf eigenem Branch je Story bzw. Aufgabe (z. B. `us-ad-01-ersteinrichtung`);
   Abnahme im Cloudflare-Vorschau-Deployment (gegen TEST), nach dem Merge auf `main` im Testsystem;
   Produktiv nur über Merge `main → produktiv` (Prinzip V), nie per Auto-Merge.
   Pull Requests mit ausschließlich Migrationen, Tests, Seed oder Umsetzungsdateien werden nach
   grünen Pflicht-Checks (`db-tests`, Cloudflare-Build) automatisch gemergt; Details in CLAUDE.md.
6. Jede Änderung an einem Modul (`src/features/<modul>/`, Migrationen `*_<modul>_*.sql`, Edge Functions
   `<modul>-*`; Anmeldung und Startseite zählen zu AD) MUSS im selben Pull Request die Version des Moduls
   in `versionen.json` erhöhen und oben in „aenderungen“ eine Zeile ergänzen (Haupt.Unter.Korrektur:
   Hauptversion = Ausbaustufe, MVP = 1, Iteration 1 = 2; Unterversion = neue Story oder Funktion;
   Korrektur = Fehlerbehebung; höchstens eine Erhöhung je Modul und Pull Request). Der Pflicht-Check
   `versionen-pruefen` setzt das durch; jede `tasks.md` endet deshalb mit dieser Aufgabe. Die
   Gesamtversion (Jahr.Monat.Lauf) mit Tag und Release vergibt nur der Workflow „Produktiv ausrollen“.

## Governance

- Diese Constitution hat Vorrang vor anderen Arbeitsweisen. Sie wird aus docs/vision.md,
  docs/tech-stack.md und CLAUDE.md abgeleitet; ändert sich eine dieser Quellen, wird die
  Constitution nachgezogen. Widersprechen sich Quelle und Constitution, gilt Prinzip II.
- Änderungen nur per Pull Request: Arbeit auf eigenem Branch je Story bzw. Aufgabe
  (z. B. `us-ad-01-ersteinrichtung`). Oberfläche, Edge Functions und fachliche Dokumente gibt
  der Product Owner (Toni Werner) nach Prüfung der Cloudflare-Vorschau frei; Datenbank, Tests
  und Umsetzungsdateien per Auto-Merge nach grünen Pflicht-Checks (CLAUDE.md, Git-Workflow).
  Nie direkt auf `main` committen oder pushen.
- Modulversionen und Gesamtversion zeigt die Oberfläche (Header, Seite „Über Vereins OS“); die
  Historie je Modul steht in `versionen.json`, die Historie der Übergaben in den Releases
  `vereins-os-<Version>` (Arbeitsablauf Nr. 6).
- Versionierung nach SemVer: MAJOR bei Entfernen oder Umdeuten eines Prinzips, MINOR bei
  neuem Prinzip oder Abschnitt bzw. wesentlicher Erweiterung, PATCH bei Klarstellungen.
- Jeder Plan (Constitution Check) und jeder Pull Request MUSS die Einhaltung prüfen.
- Laufende Arbeitsanweisungen für den Agenten stehen in [CLAUDE.md](../../CLAUDE.md).

**Version**: 2.0.0 | **Ratified**: 2026-10-19 | **Last Amended**: 2026-12-23
