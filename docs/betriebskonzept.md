# Betriebskonzept: Vereins OS

Stand: 24.12.2026 · Version 0.3 · Status: Entwurf · Product Owner: Toni Werner
Änderungen v0.3: Q-BK1 entschieden: Abzüge entstehen automatisch im Vereins OS und gehen wöchentlich per E-Mail an die Geschäftsstelle, SharePoint nur noch optional, Microsoft Graph entfällt; Q-BK4 entschieden: Zugangsdaten in Bitwarden, Vertretung durch die Geschäftsstelle; neue Frage Q-BK9 (Echtdaten im E-Mail-Anhang); Prüfung der Machbarkeit und der Anleitung (Product Owner 24.12.2026).
Änderungen v0.2: Q-BK3 entschieden: wöchentlicher Abzug reicht auch für Materialausleihe und Anwesenheitserfassung; Notbetrieb der Anwesenheitserfassung über Notiz und Nacherfassung (Product Owner 24.12.2026).
Änderungen v0.1: Ersterstellung (Auftrag Product Owner 24.12.2026); Kritikalität je Modul, vertretbarer Datenverlust, Rhythmus und Ablage der Abzüge vom Product Owner am 24.12.2026 entschieden.

Grundlage: `docs/tech-stack.md` v0.14, `supabase/setup/README.md`, `.github/workflows/`, `supabase/migrations/`, `wrangler.jsonc` (Stand `main` @ 19c2d89, Produktiv: Gesamtversion 2026.12.6).
Das Repository ist öffentlich: Dieses Dokument enthält keine Zugangsdaten und keine Personendaten. Wo Zugangsdaten liegen, steht in Abschnitt 3.2, nie ihr Wert.

## 1. Zweck

Das Betriebskonzept legt fest,

- was für Produktiv wo läuft und was wo gespeichert wird (Abschnitte 2 und 3),
- wie kritisch ein Ausfall je Modul ist (Abschnitt 4),
- wie gesichert wird und wie die Geschäftsstelle notfalls ohne Vereins OS weiterarbeitet (Abschnitte 5 und 9),
- welche Prüfungen regelmäßig laufen, vor allem der monatliche Betriebs-Check (Abschnitte 6 und 7),
- was bei einem Ausfall oder Vorfall zu tun ist (Abschnitt 8).

Was davon noch gebaut oder eingerichtet werden muss, steht in Abschnitt 11. Offene Entscheidungen stehen in Abschnitt 12.

## 2. Technische Übersicht

### 2.1 Bausteine

| Baustein | Anbieter | Aufgabe | Produktiv |
|---|---|---|---|
| Frontend | Cloudflare Workers (Static Assets), kostenfrei | Liefert die Oberfläche aus; keine Serverlogik | Worker `vereins-os-produktiv`, `https://vereins-os-leipzig.de` |
| Datenbank, Anmeldung, Dateien, Serverlogik | Supabase, Pro-Plan, Region EU (Frankfurt) [ANNAHME aus tech-stack.md] | Postgres 17 mit RLS, Auth, Storage, Edge Functions, pg_cron, Vault | Projekt `vereins-os-prod` |
| Code, Prüfungen, Ausrollen | GitHub, Organisation `DAV-Sektion-Leipzig`, öffentliches Repository | Quelle für Code, Migrationen, Dokumente; Workflows | Branch `produktiv`, Workflow „Produktiv ausrollen“ |
| Domain | INWX (Registrierung, Inhaberin: Sektion), DNS bei Cloudflare | Adresse von Produktiv | `vereins-os-leipzig.de` |
| Login-Mails | Google-Konto der Sektion (SMTP in Supabase Auth) | Einladung, Passwort zurücksetzen | 30 E-Mails je Stunde |
| E-Mails aus Abläufen | Brevo, kostenfreier Tarif, über den Schnittstellen-Connector (SC) | Erinnerungen, Benachrichtigungen | höchstens 300 E-Mails je Tag für TEST und PROD zusammen |
| Online-Zahlungen | Stripe, über den Schnittstellen-Connector (SC) | Gebühr und Kaution der Materialausleihe (MA) | Code vorhanden (Edge Functions `sc-pay`, `sc-stripe-webhook`); in Produktiv eingerichtet: [OFFEN] Q-BK7 |

### 2.2 Umgebungen

| Umgebung | Adresse | Datenbank | Daten |
|---|---|---|---|
| Vorschau je Branch | `https://<branch>-vereins-os.sektion-leipzig.workers.dev` | Supabase TEST | nur erfundene Testdaten |
| Testsystem | `https://vereins-os.sektion-leipzig.workers.dev` | Supabase TEST | nur erfundene Testdaten |
| Produktiv | `https://vereins-os-leipzig.de` | Supabase PROD | Echtdaten |

Dieses Betriebskonzept gilt für Produktiv. Das Testsystem wird nicht gesichert und hat keine Verfügbarkeitsziele.

### 2.3 Weg einer Änderung nach Produktiv

Branch → Vorschau → Pull Request → Merge auf `main` → Testsystem (Workflow „TEST aktualisieren“) → Pull Request `main → produktiv` → Bestätigung durch den Product Owner in der GitHub-Umgebung „produktiv“ → Workflow „Produktiv ausrollen“: Migrationen, Edge Functions, Frontend, danach Tag und Release `vereins-os-<Gesamtversion>`.

- Migrationen laufen nur vorwärts. Ein Fehler wird mit einer neuen Migration behoben.
- Das Frontend lässt sich in Cloudflare auf eine frühere Bereitstellung zurückrollen.

### 2.4 Module in Produktiv

Administration (AD), Ehrenamtsmanagement (EA), Gruppen (GR), Anwesenheitserfassung (EZ), Finanzen (FI), Planungshilfe Touren und Kurse (TK), Dashboard (DS), Schnittstellen-Connector (SC), Materialausleihe (MA). Die Modulversionen stehen in Produktiv auf der Seite „Über Vereins OS“ (`https://vereins-os-leipzig.de/ueber`) und in `versionen.json`.

### 2.5 Serverlogik in Supabase

| Art | Name | Aufgabe |
|---|---|---|
| Edge Function | `ad-invite`, `ad-access` | Einladung und Zugänge |
| Edge Function | `sc-send` | E-Mail-Versand über Brevo |
| Edge Function | `sc-pay`, `sc-stripe-webhook` | Zahlung über Stripe |
| Zeitgesteuert (pg_cron) | `sc-dispatch` (alle 5 Minuten) | Postausgang abarbeiten |
| Zeitgesteuert (pg_cron), nachts | `sc-daily`, `sc-payments-cleanup`, `ma_daily`, `fi-budget-purge`, `tk_purge_contacts`, Hinweis zum Notfall-Admin (AD) | Tagesläufe, Erinnerungen, automatische Löschungen |

Fällt ein nächtlicher Lauf aus, bleiben Löschfristen unerfüllt (Datenschutz). Deshalb prüft der monatliche Betriebs-Check die Läufe (Abschnitt 6.2, Punkt 6).

## 3. Was wird wo gespeichert

### 3.1 Daten

| Daten | Ort | Echtdaten | Sicherung heute |
|---|---|---|---|
| Fachdaten aller Module (Tabellen `ad_`, `ea_`, `gr_`, `ez_`, `fi_`, `tk_`, `ma_`, `sc_`) | Supabase PROD, Postgres | ja | täglich durch Supabase, 7 Tage abrufbar |
| Zugänge (Login-Adresse, Passwort-Hash) | Supabase PROD, Schema `auth` | ja | wie Datenbank |
| Protokoll (Einladungen, Rechtevergaben, Sperren, Anmeldungen des Notfall-Admins) | Supabase PROD, `ad_audit_log` | ja | wie Datenbank |
| Fotos der Materialausleihe (MA) | Supabase PROD, Storage, Bucket `ma-photos` (nicht öffentlich) | nein (Materialfotos) | **keine**; gesichert sind nur die Angaben zum Foto |
| Code, Migrationen, Edge Functions, Dokumente, Anleitung | GitHub; Kopie in jedem lokalen Checkout | nein | Git |
| Ausgerolltes Frontend | Cloudflare; aus dem Repository jederzeit neu baubar | nein | nicht nötig |
| DNS-Einträge | Cloudflare; legt der Worker beim Ausrollen selbst an | nein | nicht nötig |
| Versandprotokolle | Brevo (Empfängeradresse, Zeitpunkt) | ja, wenige | beim Anbieter |
| Zahlungen | Stripe; im Vereins OS nur Verweis und Zustand (`sc_payments`) | ja | beim Anbieter |
| Exporte (SEPA-Dateien, Listen, PDF) | entstehen im Browser, liegen danach auf dem Rechner der Nutzer:in | ja | außerhalb des Vereins OS |
| Wöchentliche Abzüge (Abschnitt 5.3) | Postfach der Geschäftsstelle (Microsoft-Tenant des Bundesverbands), Ordner „Vereins OS Abzüge“; optional Kopie im SharePoint | ja | noch nicht umgesetzt |

Besonders schutzwürdig: Gesundheitshinweise und Notfallkontakte von Teilnehmer:innen, darunter Minderjährige (`gr_health_notes`, `gr_emergency_contacts`, `gr_guardians`), Bankverbindungen (EA, GR), Vergütungen und Abrechnungen (FI). Die Mitgliederverwaltung liegt nicht im Vereins OS.

### 3.2 Zugangsdaten und Schlüssel

| Was | Liegt in | Wer hat Zugriff |
|---|---|---|
| Schlüssel für Brevo und Stripe, Signaturschlüssel, Dispatch-Geheimnis | Supabase Vault (PROD) | nur Serverlogik |
| Zugang für das Ausrollen (Supabase Access Token, Datenbank-Passwort, Cloudflare API-Token) | GitHub-Umgebung „produktiv“ | Workflow nach Bestätigung des Product Owners |
| App-Passwort des Google-Kontos | Supabase-Einstellungen (Auth, SMTP) | Product Owner |
| Konten bei Supabase, Cloudflare, GitHub (Organisation), INWX, Brevo, Stripe, Google | beim jeweiligen Anbieter | Product Owner; Zugangsdaten künftig in Bitwarden, Vertretung durch die Geschäftsstelle (Q-BK4, Auftrag B10) |

Im Repository, in `.env`-Dateien und im Frontend liegen keine geheimen Schlüssel. Das Frontend nutzt nur den öffentlichen Publishable Key; der Schutz liegt in RLS.

## 4. Kritikalität und Verfügbarkeit

### 4.1 Einstufung (Product Owner 24.12.2026)

| Stufe | Höchste Ausfallzeit | Module |
|---|---|---|
| hoch | 1 Werktag | Materialausleihe (MA), Anwesenheitserfassung (EZ) |
| mittel | 3 Werktage | Finanzen (FI), Ehrenamtsmanagement (EA), Gruppen (GR) |
| niedrig | 1 Woche und länger | Planungshilfe Touren und Kurse (TK), Dashboard (DS), Administration (AD), Schnittstellen-Connector (SC) |

Vertretbarer Datenverlust nach einer Wiederherstellung: 1 Tag (Product Owner 24.12.2026). Das deckt die tägliche Sicherung durch Supabase ab; minutengenaue Wiederherstellung (Point-in-Time Recovery) wird nicht gebucht.

### 4.2 Folgerungen

- **Alle Module hängen an denselben zwei Bausteinen** (Frontend bei Cloudflare, Supabase PROD). Ein Modul lässt sich nicht einzeln wiederherstellen; fällt Supabase aus, fallen alle Module aus. Die Stufen legen deshalb fest, **wann der Notbetrieb je Modul beginnt** (Abschnitt 9), nicht wann welches Modul technisch zurück ist.
- Auch ein Modul der Stufe „niedrig“ kann alles blockieren: Ohne Anmeldung (Administration, Supabase Auth) ist kein Modul nutzbar.
- Ziel für die Wiederherstellung des ganzen Systems: 3 Werktage. [ANNAHME]
- Verfügbarkeit der Anbieter: Im Pro-Plan von Supabase und im kostenfreien Plan von Cloudflare gibt es keine vertraglich zugesicherte Verfügbarkeit. [ANNAHME, im ersten Betriebs-Check an den aktuellen Bedingungen prüfen] Ausfälle des Anbieters lassen sich nur abwarten; der Notbetrieb überbrückt sie.
- **Fristen in Finanzen** (Auszahlungsrunde, SEPA-Einzug): Ein Ausfall kurz vor einer Frist wirkt wie Stufe „hoch“. Regel: Exportdateien eines Laufs nach dem Erzeugen in der gemeinsamen Ablage der Geschäftsstelle speichern, nicht nur im Download-Ordner. [ANNAHME]
- **Alter der Abzüge:** Für Materialausleihe und Anwesenheitserfassung beginnt der Notbetrieb nach 1 Werktag, der Abzug ist bis zu 7 Tage alt. Das ist akzeptiert (Q-BK3, Product Owner 24.12.2026): Ausleihen der laufenden Woche werden aus den Übergabezetteln nachgetragen; Trainings werden notiert und nacherfasst (Abschnitt 9).

## 5. Sicherung und Abzüge

### 5.1 Sicherung durch Supabase (läuft)

- Täglich, automatisch, die letzten 7 Tage abrufbar (Dashboard → Database → Backups).
- Wiederherstellen in PROD nur durch den Product Owner. Eine Wiederherstellung setzt die ganze Datenbank auf den Stand der Sicherung zurück; Eingaben danach sind verloren.

### 5.2 Was die Sicherung nicht abdeckt

| Lücke | Folge | Maßnahme |
|---|---|---|
| Eingaben seit der letzten Sicherung | bis zu 1 Tag Verlust | akzeptiert (Abschnitt 4.1) |
| Fotos im Storage | Fotos der Materialausleihe weg | Auftrag B5 |
| Fehler, der erst nach mehr als 7 Tagen auffällt | nicht wiederherstellbar | wöchentliche Abzüge (5.3), 8 Stände |
| Projekt oder Konto gelöscht oder gesperrt | Datenbank und alle Sicherungen weg | wöchentliche Abzüge im Postfach der Geschäftsstelle (5.3); vollständiger Abzug außerhalb von Supabase: [OFFEN] Q-BK2 |
| Einzelner Datensatz versehentlich geändert | Wiederherstellung nur als Ganzes | Wert aus dem Abzug ablesen und von Hand korrigieren |

### 5.3 Wöchentliche Abzüge als Excel-Listen (noch nicht umgesetzt)

Entschieden (Product Owner 24.12.2026): Die Abzüge entstehen automatisch im Vereins OS, einmal in der Woche, für alle Module, und gehen per E-Mail an die Geschäftsstelle. SharePoint ist nicht nötig; wer will, lässt die Anhänge per Power Automate oder Outlook-Regel dorthin kopieren. Microsoft Graph entfällt.

**Machbarkeit (geprüft am Stand `main`, 24.12.2026)**

- Zeitsteuerung und Aufruf gibt es schon: pg_cron ruft über pg_net eine Edge Function mit einem Geheimnis aus dem Vault auf (Muster `sc_dispatch` im Schnittstellen-Connector). Ein wöchentlicher Lauf lässt sich genauso bauen.
- Excel-Dateien erzeugt bisher nichts auf dem Server; das Frontend kann Excel nur lesen. Nötig ist eine neue Edge Function mit einer Bibliothek zum Schreiben von Excel-Dateien (neue Abhängigkeit).
- Der Versand über Brevo kann technisch Anhänge, die Edge Function `sc-send` und der Postausgang können es heute nicht. Das ist eine Erweiterung des Schnittstellen-Connectors (SC).
- **Widerspruch:** Die Spec des Schnittstellen-Connectors verbietet Personendaten in E-Mails (`docs/specs/sc-schnittstellen/spec.md`, R8 und Abschnitt Datenschutz; ebenso `docs/tech-stack.md` Abschnitt 4). Ein Abzug im Anhang enthält Echtdaten, darunter Daten Minderjähriger. Das braucht eine ausdrückliche Ausnahme: [OFFEN] Q-BK9.
- Ergebnis: machbar, geschätzt eine eigene Story-Gruppe (Lauf, Excel je Modul, Versand mit Anhang, Anzeige „letzter Abzug“). Keine neuen Dienste, keine laufenden Mehrkosten (eine E-Mail je Woche im kostenfreien Tarif von Brevo).

**Anforderungen**

- BK-R1: Einmal in der Woche (Nacht auf Montag [ANNAHME]) erzeugt das Vereins OS in Produktiv einen Abzug mit einer Excel-Datei je Modul (Tabelle unten). Dateiname `JJJJ-MM-TT_<modul>.xlsx`. Alle Module wöchentlich, ohne Prüfung, ob sich etwas geändert hat. [ANNAHME: einfacher und im Notfall eindeutig; die meisten Änderungen fallen in der Anwesenheitserfassung an]
- BK-R2: Die Listen sind ohne Vereins OS lesbar und nutzbar: Klartext statt Kennungen (Name statt Personen-ID, Gruppenname statt Gruppen-ID), deutsche Spaltenköpfe nach `docs/glossar.md`, ein Tabellenblatt je Liste.
- BK-R3: Der Abzug geht als Anhang einer E-Mail an das Postfach der Geschäftsstelle, über den Schnittstellen-Connector. Die Anhänge sind mit einem Passwort verschlüsselt; das Passwort liegt in Bitwarden. [ANNAHME, Vorschlag zu Q-BK9] Der Postausgang speichert den Anhang nicht.
- BK-R4: Aufbewahrt werden die letzten 8 Abzüge; ältere E-Mails und Kopien löscht die Geschäftsstelle bzw. eine Regel im Postfach, damit die Abzüge die Löschfristen im Vereins OS nicht unterlaufen. [ANNAHME: 8 Wochen]
- BK-R5: Schlägt ein Abzug fehl oder ist der letzte Abzug älter als 8 Tage, zeigt das Vereins OS dem Product Owner und der Geschäftsstelle einen Hinweis auf der Startseite. [ANNAHME]
- BK-R6: Ein Abzug enthält nur, was für den Notbetrieb nötig ist: keine Bankverbindungen [ANNAHME]; Gesundheitshinweise: [OFFEN] Q-BK5.
- BK-R7: Der Admin kann einen Abzug zusätzlich von Hand auslösen (z. B. vor einer Übergabe nach Produktiv mit größeren Migrationen). [ANNAHME]

**Inhalt je Modul** [ANNAHME: Listen; mit der Geschäftsstelle bestätigen]

| Datei | Listen (Tabellenblätter) | Ersetzt im Notbetrieb |
|---|---|---|
| Materialausleihe (MA) | Bestand (Material, Stück mit Nummer, Größe, Zustand, Prüfdatum); Ausleihen (offen und geplant, mit Zeitraum, ausleihender Person, Stücken, Gebühr, Kaution); Belegungsplan der nächsten 8 Wochen | Excel-Liste der Geschäftsstelle |
| Anwesenheitserfassung (EZ) | Einsätze des laufenden Halbjahres mit Anwesenheit; Anwesenheitsliste je Gruppe (leer, zum Ausfüllen) | Forms-Formular bzw. Papierliste |
| Ehrenamtsmanagement (EA) | Aktive mit Funktionen, Qualifikationen und Ablaufdaten, Kontakt; Gremien und Referate | Aktivenliste |
| Gruppen (GR) | Gruppen mit Trainingszeiten und Leitung; Teilnehmer:innen je Gruppe mit Erziehungsberechtigten und Notfallkontakten; Verträge und Einwilligungen | Gruppenlisten |
| Finanzen (FI) | Abrechnungen des laufenden Halbjahres mit Positionen und Zustand; Auszahlungsrunden und Einzugsläufe mit Beträgen; Budget (Plan, Ist) | Abrechnungstabellen |
| Planungshilfe Touren und Kurse (TK) | Planungen mit Zustand, Leitung, Kalkulation | – |
| Administration (AD) | Nutzer mit Rechtevorlagen; Stammdaten (Sätze, Qualifikationsarten, Orte) | – |

Heute gibt es nur einzelne Exporte (Ablaufliste im Ehrenamtsmanagement als CSV, SEPA-Dateien und Listen in Finanzen, Auswertung der Planungshilfe Touren und Kurse als CSV). Ein vollständiger Abzug je Modul fehlt: Auftrag B3.

### 5.4 Wiederherstellung

| Fall | Weg | Wer |
|---|---|---|
| Datenbank beschädigt oder falsch überschrieben, innerhalb von 7 Tagen bemerkt | Supabase-Dashboard → Database → Backups → Stand wählen → wiederherstellen; danach Eingaben seit der Sicherung nacherfassen | Product Owner |
| Einzelne Werte falsch | aus dem letzten Abzug ablesen, in der Oberfläche korrigieren | Geschäftsstelle |
| Projekt verloren | neues Supabase-Projekt, Migrationen über „Produktiv ausrollen“, Einrichtung nach `supabase/setup/README.md`, Daten aus dem vollständigen Abzug (Q-BK2); ohne diesen nur Neuerfassung aus den Excel-Listen | Product Owner |
| Frontend fehlerhaft | Cloudflare → Worker `vereins-os-produktiv` → Bereitstellungen → Rollback | Product Owner |

Eine Wiederherstellung wurde noch nie geprobt. Probe einmal im Jahr und vor dem ersten Ernstfall: Auftrag B6. Echtdaten nie in Supabase TEST einspielen.

## 6. Regelbetrieb: Prüfungen

### 6.1 Wöchentlich (Geschäftsstelle, 2 Minuten)

- Ist die E-Mail mit dem Abzug der Woche angekommen? (ab Umsetzung von B3)

### 6.2 Monatlicher Betriebs-Check (Product Owner, erster Werktag des Monats, etwa 30 Minuten)

Ergebnis je Punkt: „in Ordnung“ oder „zu tun“ mit Frist nach Abschnitt 7.2. Protokoll als GitHub-Issue „Betriebs-Check JJJJ-MM“ (Label `betrieb`). Das Repository ist öffentlich: Einzelheiten zu einer noch offenen Sicherheitslücke stehen nicht im Issue, nur „Sicherheitsupdate offen“.

| # | Prüfung | Wo | Zu tun, wenn |
|---|---|---|---|
| 1 | Sicherheitslücken in Abhängigkeiten | `npm audit`; GitHub → Security → Dependabot | ein Befund vorliegt |
| 2 | Veraltete Abhängigkeiten (React, Vite, supabase-js, wrangler, Supabase CLI, Deno, Node, GitHub Actions) | `npm outdated`; Versionen in `.github/workflows/` | eine Hauptversion ohne Unterstützung ist oder ein Sicherheitsupdate fehlt |
| 3 | Supabase PROD: anstehende Upgrades (Postgres, Plattform), Wartungsfenster | Supabase-Dashboard → Settings → Infrastructure; E-Mails von Supabase | ein Upgrade ansteht oder angekündigt ist |
| 4 | Supabase PROD: Sicherheits- und Leistungshinweise | Dashboard → Advisors | ein Hinweis der Stufe „Error“ oder „Warn“ vorliegt |
| 5 | Sicherung: tägliche Sicherungen der letzten 7 Tage vorhanden | Dashboard → Database → Backups | eine fehlt |
| 6 | Zeitgesteuerte Läufe ohne Fehler (Abschnitt 2.5) | Dashboard → Integrations → Cron; Postausgang im Schnittstellen-Connector | ein Lauf fehlgeschlagen oder ausgeblieben ist |
| 7 | Auslastung: Datenbankgröße, Storage, Edge Functions, Kosten des Monats | Dashboard → Usage, Billing | über 70 % einer Grenze oder Kosten über Plan |
| 8 | Wöchentliche Abzüge vollständig (4 bis 5 Stände), ältere als 8 Wochen gelöscht | Postfach der Geschäftsstelle | einer fehlt |
| 9 | Ablaufende Schlüssel und Zugänge (Brevo, Stripe, Tokens in GitHub, App-Passwort) | Schnittstellen-Connector → Anbindungen; GitHub-Umgebungen | Ablauf in weniger als 60 Tagen |
| 10 | Nutzer und Rechte: Zugänge ausgeschiedener Personen gesperrt; Anmeldungen des Notfall-Admins plausibel | Administration → Personen, Protokoll | ein Zugang zu viel oder eine unerklärte Anmeldung |
| 11 | Workflows grün (Produktiv ausrollen, TEST aktualisieren, Prüfungen); offene Pull Requests | GitHub → Actions, Pull requests | ein Lauf rot ist |
| 12 | Unterschied Testsystem zu Produktiv: was wartet auf Übergabe? | GitHub: Vergleich `produktiv...main` | Sicherheitskorrekturen warten |
| 13 | Mitteilungen der Anbieter (Preis, Bedingungen, Abkündigungen): Supabase, Cloudflare, GitHub, Brevo, Stripe, INWX | Postfach der Konten | eine Änderung das Vereins OS betrifft |
| 14 | E-Mail-Zustellung: Fehler und Abweisungen | Brevo; Postausgang | Quote auffällig |
| 15 | Offene Punkte aus dem letzten Betriebs-Check | Issue des Vormonats | noch offen |

Die Punkte 1, 2, 11 und 12 lassen sich automatisch vorbereiten: Auftrag B1.

Erster Befund (24.12.2026, Stand `main`): `npm audit` meldet 0 Sicherheitslücken. Im Repository gibt es keine Dependabot-Konfiguration. Die GitHub Actions sind per Tag eingebunden, nicht per Commit (Befund I-06 in `.github/workflows/frontend-checks.yml`).

### 6.3 Halbjährlich

- Schlüssel wechseln: Supabase Access Tokens, Cloudflare API-Token, Brevo, Stripe, App-Passwort des Google-Kontos. [ANNAHME: halbjährlich]
- Zugänge zu den Konten der Anbieter prüfen: zweite Anmeldestufe aktiv, Einträge in Bitwarden vollständig und aktuell (Auftrag B10).
- Liste der Auftragsverarbeitungsverträge und Verarbeitungsverzeichnis mit Abschnitt 2.1 abgleichen.

### 6.4 Jährlich

- Wiederherstellung proben (Abschnitt 5.4, Auftrag B6).
- Notbetrieb proben: Die Geschäftsstelle arbeitet einen halben Tag nur mit dem letzten Abzug und meldet, was fehlt.
- Domain `vereins-os-leipzig.de`: Verlängerung und Zahlungsweg bei INWX prüfen.
- Dieses Betriebskonzept und die Einstufung in Abschnitt 4 prüfen.

## 7. Updates und Sicherheitslücken

### 7.1 Wer aktualisiert was

| Baustein | Aktualisierung | Verantwortlich |
|---|---|---|
| Supabase-Plattform (Auth, Storage, Gateway) | durch Supabase, ohne Zutun | Supabase |
| Postgres in PROD (Hauptversion, Sicherheitskorrekturen mit Neustart) | wird im Dashboard angeboten, Auslösen von Hand; kurze Unterbrechung | Product Owner, außerhalb der Arbeitszeit der Geschäftsstelle |
| Cloudflare, GitHub, Brevo, Stripe | durch den Anbieter | Anbieter |
| Abhängigkeiten des Frontends und der Werkzeuge (`package.json`) | Pull Request, Prüfungen, Testsystem, Übergabe nach Produktiv | Claude Code auf Auftrag; Freigabe Product Owner |
| Edge Functions (Deno, eingebundene Pakete) | wie Abhängigkeiten | wie oben |
| Supabase CLI und GitHub Actions in den Workflows | Pull Request an `.github/` | wie oben; Merge nur Product Owner |
| Browser und Rechner der Nutzer:innen | außerhalb des Vereins OS | Nutzer:in bzw. Bundesverband (Geräteverwaltung) [ANNAHME] |

### 7.2 Fristen [ANNAHME: Fristen]

| Schwere | Beispiel | Frist bis Produktiv |
|---|---|---|
| kritisch | Lücke erlaubt Zugriff auf Daten ohne Anmeldung oder über Rechte hinaus; wird aktiv ausgenutzt | sofort, höchstens 2 Werktage; bis dahin Abschnitt 8, N5 prüfen |
| hoch | Lücke in einer Abhängigkeit, die im ausgelieferten Code steckt | 7 Tage |
| mittel und niedrig; Lücke nur in Entwicklungswerkzeugen | – | mit dem nächsten monatlichen Betriebs-Check |
| Update ohne Sicherheitsbezug | neue Unterversion | gesammelt, einmal im Monat |
| neue Hauptversion | React, Vite, Postgres | eigene Aufgabe, erst Testsystem, Abnahme durch den Product Owner |

Jedes Update geht den Weg aus Abschnitt 2.3. Nichts wird direkt in Produktiv geändert.

## 8. Notfallpläne

Erste Schritte immer: (1) Was geht nicht, seit wann, bei wem? (2) Statusseiten prüfen: `https://status.supabase.com`, `https://www.cloudflarestatus.com`, `https://www.githubstatus.com`, `https://status.brevo.com`, `https://status.stripe.com`. (3) Geschäftsstelle informieren: was betroffen ist, bis wann die nächste Meldung kommt. (4) Zeitpunkt notieren; ab dann laufen die Fristen aus Abschnitt 4.1.

| # | Fall | Erkennen | Maßnahmen |
|---|---|---|---|
| N1 | Oberfläche nicht erreichbar, Supabase läuft | Seite lädt nicht oder zeigt Fehler von Cloudflare | Statusseite Cloudflare; DNS und Worker im Cloudflare-Dashboard prüfen; nach einer Übergabe: Rollback der Bereitstellung. Notbehelf bei längerem Ausfall von Cloudflare: Frontend bei einem anderen Anbieter ausliefern (eigene Aufgabe, Adresse in den Auth-Einstellungen von Supabase ergänzen) |
| N2 | Supabase PROD nicht erreichbar | Anmeldung schlägt fehl, Seiten laden ohne Daten | Statusseite Supabase; Dashboard: Projekt pausiert, Zahlung fehlgeschlagen, Grenze erreicht? Liegt es am Anbieter: abwarten, Notbetrieb nach Abschnitt 9. Nichts wiederherstellen, solange die Ursache unklar ist |
| N3 | Daten falsch oder gelöscht (Fehlbedienung, fehlerhafte Migration) | Meldung der Geschäftsstelle, auffällige Listen | Umfang klären. Wenige Werte: aus dem Abzug korrigieren. Großer Schaden und innerhalb von 7 Tagen: Schreibzugriffe stoppen (Geschäftsstelle informieren), Sicherung wiederherstellen, Eingaben seit der Sicherung nacherfassen |
| N4 | Fehler nach einer Übergabe nach Produktiv | Fehler direkt nach „Produktiv ausrollen“ | Frontend: Rollback in Cloudflare. Datenbank: neue Migration über Testsystem und Übergabe; nie von Hand in PROD ändern. Bricht der Workflow vor dem Frontend ab, bleibt das alte Frontend aktiv; Datenbankstand prüfen |
| N5 | Verdacht auf unbefugten Zugriff oder Datenpanne (Zugang übernommen, Schlüssel im Repository, falsche Rechte, Abzug in falschen Händen) | unerklärte Anmeldung im Protokoll, Hinweis von außen, Warnung von GitHub | Zugang sperren bzw. Schlüssel sofort wechseln; Umfang über Protokoll und Logs sichern; Datenschutzbeauftragte:n der Sektion einbinden [OFFEN] Q-BK6; Meldung an die Aufsichtsbehörde binnen 72 Stunden, wenn ein Risiko für Betroffene besteht (Art. 33 DSGVO), bei hohem Risiko auch an die Betroffenen (Art. 34 DSGVO); Vorfall schriftlich festhalten |
| N6 | Product Owner fällt aus oder ist ausgesperrt | – | Notfall-Admin über das Postfach der Geschäftsstelle sichert den Zugang zur Oberfläche. Für die Konten der Anbieter vertritt die Geschäftsstelle den Product Owner mit den Zugangsdaten aus Bitwarden und der Anleitung „Betrieb und Notfall“ (Q-BK4; beides noch einzurichten, Aufträge B6, B9, B10). Bis dahin gibt es keine Vertretung |
| N7 | Externer Dienst gestört (Brevo, Stripe, Google-Konto) | E-Mails bleiben im Postausgang; Zahlung schlägt fehl; keine Einladung kommt an | Vereins OS bleibt nutzbar. E-Mails: Postausgang sendet erneut, wichtige Hinweise von Hand. Zahlungen: Gebühr und Kaution bar oder per Überweisung wie vor dem Vereins OS. Login-Mails: Einladung später erneut senden |
| N8 | Konto oder Projekt verloren (gesperrt, gelöscht, Anbieter stellt ein), Domain abgelaufen | Anmeldung beim Anbieter scheitert; Domain löst nicht auf | Anbieter kontaktieren; Notbetrieb nach Abschnitt 9; Neuaufbau nach Abschnitt 5.4. Domain: bei INWX verlängern, DNS bei Cloudflare prüfen |

Nach jedem Vorfall: kurze Nachbetrachtung (was ist passiert, Dauer, Ursache, was wird geändert) als Issue mit Label `betrieb`, ohne Personendaten.

## 9. Notbetrieb ohne Vereins OS

**Auslöser:** Das Vereins OS ist länger nicht nutzbar als in Abschnitt 4.1 je Modul festgelegt, oder der Product Owner erklärt den Notbetrieb früher (z. B. vor einer Frist).

**Grundlage:** der letzte wöchentliche Abzug aus dem Postfach der Geschäftsstelle. Die Geschäftsstelle legt eine Arbeitskopie an (Ordner `Notbetrieb JJJJ-MM-TT`) und arbeitet nur in dieser Kopie. Der Abzug selbst bleibt unverändert.

| Modul | Ab | Arbeiten im Notbetrieb |
|---|---|---|
| Materialausleihe (MA) | 1 Werktag | Ausleihen, Rückgaben und Zustand in der Liste „Ausleihen“ eintragen; Belegungsplan als Tabelle weiterführen; Ausleihen seit dem Abzug aus den Übergabezetteln nachtragen; Gebühr und Kaution bar oder per Überweisung |
| Anwesenheitserfassung (EZ) | 1 Werktag | Trainer:innen notieren Training und Anwesenheit selbst (z. B. Notiz oder Nachricht an sich selbst) und erfassen den Einsatz nach, sobald das Vereins OS wieder läuft (Product Owner 24.12.2026). Die Geschäftsstelle informiert die Trainer:innen über den Ausfall. Bei längerem Ausfall: Anwesenheitsliste je Gruppe aus dem Abzug. Nacherfassung muss vor dem Abschluss der Abrechnung des Halbjahres möglich bleiben [ANNAHME] |
| Finanzen (FI) | 3 Werktage | keine neuen Läufe; bereits erzeugte SEPA-Dateien wie gewohnt bei der Bank einreichen; Auszahlungen verschieben oder auf Grundlage der Liste „Abrechnungen“ von Hand |
| Ehrenamtsmanagement (EA), Gruppen (GR) | 3 Werktage | Auskünfte aus den Listen; Änderungen (neue Teilnehmer:innen, Austritte, Qualifikationen) in einer Liste „Änderungen“ sammeln |
| Planungshilfe Touren und Kurse (TK), Dashboard (DS), Administration (AD), Schnittstellen-Connector (SC) | 1 Woche | warten; dringende Planungen in der bisherigen Form |

**Rückkehr in den Regelbetrieb**

1. Product Owner gibt das Vereins OS wieder frei und nennt den Datenstand (z. B. „Stand Sicherung vom …“).
2. Die Geschäftsstelle erfasst alles nach, was seit diesem Stand im Notbetrieb entstanden ist (Arbeitskopie und Liste „Änderungen“). Eine Liste der nachzuerfassenden Vorgänge wird abgehakt.
3. Die Arbeitskopie wird nach der Nacherfassung gelöscht (Datenschutz), spätestens nach 4 Wochen. [ANNAHME]
4. Ein automatischer Rückimport aus den Excel-Listen ist nicht vorgesehen. [ANNAHME]

## 10. Rollen im Betrieb

| Rolle | Aufgaben |
|---|---|
| Product Owner (zugleich Admin) | Betrieb gesamt: monatlicher Betriebs-Check, Übergabe nach Produktiv, Updates freigeben, Wiederherstellung, Notfallpläne, Konten der Anbieter |
| Geschäftsstelle | wöchentliche Prüfung der Abzüge, Meldung von Störungen, Notbetrieb und Nacherfassung |
| Notfall-Admin (Postfach der Geschäftsstelle) | nur Schutz vor dem Aussperren in der Oberfläche |
| Claude Code | Updates und Korrekturen als Pull Request auf Auftrag; arbeitet nie gegen PROD |
| Vertretung des Product Owners im Betrieb | Mitarbeitende der Geschäftsstelle, mit Zugangsdaten aus Bitwarden und der Anleitung „Betrieb und Notfall“ (Product Owner 24.12.2026); wirksam erst nach B6, B9 und B10 |
| Datenschutzbeauftragte:r der Sektion | Bewertung von Datenpannen: [OFFEN] Q-BK6 |

## 11. Umsetzungsaufträge

Noch nicht umgesetzt. Jeder Auftrag wird vor der Umsetzung als Story mit Akzeptanzkriterien ausgearbeitet.

| # | Auftrag | Zweck | Vorrang |
|---|---|---|---|
| B1 | Workflow „Betriebs-Check“: läuft am Monatsersten, führt `npm audit` und `npm outdated` aus, vergleicht `produktiv` mit `main`, legt das Issue „Betriebs-Check JJJJ-MM“ mit der Liste aus Abschnitt 6.2 an | Product Owner sieht monatlich, ob etwas zu tun ist | 1 |
| B2 | Dependabot einschalten: Warnungen, Sicherheitsupdates, monatlich gesammelte Updates für npm und GitHub Actions | Sicherheitslücken zwischen den Betriebs-Checks erkennen | 1 |
| B3 | Wöchentliche Abzüge: zeitgesteuerter Lauf, Excel je Modul, Versand als verschlüsselter Anhang über den Schnittstellen-Connector (Abschnitt 5.3, BK-R1 bis BK-R7); vorher Q-BK9 und Q-BK5 entscheiden, Übergabe an den Schnittstellen-Connector (Anhänge) | Notbetrieb | 1 |
| B4 | Anzeige „letzter Abzug“ und Warnung bei Ausfall (BK-R5) | fehlende Abzüge fallen auf | 2 |
| B5 | Sicherung der Fotos der Materialausleihe (Storage) | Lücke aus Abschnitt 5.2 | 3 |
| B6 | Neuer Teil der Anleitung „Betrieb und Notfall“ in `docs/anleitung/` für Admin und Vertretung: Wiederherstellung aus der Sicherung von Supabase, Rollback des Frontends, Übergabe nach Produktiv, monatlicher Betriebs-Check. Diese Abläufe gibt es schon; der Teil kann sofort geschrieben werden. Dazu eine Probe der Wiederherstellung | Vertretung kann handeln; Wiederherstellung ist geübt | 1 |
| B7 | Überwachung der Erreichbarkeit von Produktiv mit Benachrichtigung an den Product Owner | Ausfall wird bemerkt, bevor die Geschäftsstelle ihn meldet | 3 |
| B8 | GitHub Actions auf Commit festlegen (Befund I-06) | Schutz der Lieferkette | 3 |
| B9 | Notbetrieb in der Anleitung für die Geschäftsstelle (einfache Sprache: wo liegen die Abzüge, was tun je Modul, Nacherfassung); erst mit B3, weil die Anleitung nur beschreibt, was umgesetzt ist | Geschäftsstelle kann ohne Product Owner in den Notbetrieb | 2 |
| B10 | Zugangsdaten aller Konten aus Abschnitt 3.2 in Bitwarden ablegen, Zugriff für die Geschäftsstelle einrichten, Wiederherstellungscodes der zweiten Anmeldestufe mit ablegen (Product Owner, außerhalb des Repositorys) | Vertretung | 1 |

## 12. Annahmen und offene Punkte

**Entschieden (Product Owner 24.12.2026)**

- Kritikalität je Modul nach Abschnitt 4.1.
- Vertretbarer Datenverlust: 1 Tag.
- Abzüge wöchentlich. Q-BK1: automatisch im Vereins OS erzeugt, Versand per E-Mail an die Geschäftsstelle; SharePoint optional (Power Automate), Microsoft Graph entfällt. Ersetzt „Ablage im SharePoint“ aus v0.1.
- Q-BK4: Zugangsdaten in Bitwarden; die Geschäftsstelle vertritt den Product Owner; Wiederherstellung und Co. kommen in die Anleitung.
- Q-BK3: Der wöchentliche Abzug reicht auch für Materialausleihe und Anwesenheitserfassung; kein täglicher Abzug.

**Offen**

- [OFFEN] Q-BK2 Vollständiger Abzug der Datenbank außerhalb von Supabase (verschlüsselt), z. B. monatlich? Ohne ihn ist nach dem Verlust des Projekts nur Neuerfassung aus den Excel-Listen möglich. Vorarbeit: `docs/prompts/prod-backup.md` (Stand vor dem Pro-Plan).
- [OFFEN] Q-BK5 Gehören Gesundheitshinweise von Teilnehmer:innen in den Abzug Gruppen? Dafür: im Notbetrieb für die Gruppenleitung wichtig. Dagegen: besondere Kategorie nach Art. 9 DSGVO in einer Excel-Datei.
- [OFFEN] Q-BK6 Wer ist Datenschutzbeauftragte:r bzw. Ansprechperson für Datenpannen? Sind der SharePoint-Ordner der Abzüge und die Anbieter aus Abschnitt 2.1 im Verarbeitungsverzeichnis eingetragen, und liegen die Auftragsverarbeitungsverträge (Supabase, Cloudflare, Brevo, Stripe) vor?
- [OFFEN] Q-BK7 Stripe: in Produktiv eingerichtet und in Nutzung?
- [OFFEN] Q-BK8 Protokoll des Betriebs-Checks als öffentliches GitHub-Issue (ohne Einzelheiten zu offenen Lücken) oder im SharePoint?

- [OFFEN] Q-BK9 Echtdaten im E-Mail-Anhang: Die Abzüge widersprechen der Regel „keine Personendaten in E-Mails“ (Schnittstellen-Connector, Spec R8 und Abschnitt Datenschutz; tech-stack.md Abschnitt 4). Vorschlag: Ausnahme nur für den Anlass „Abzug“, Empfänger nur das Postfach der Geschäftsstelle, Anhänge mit Passwort verschlüsselt, ohne Bankverbindungen, Anhang nicht im Postausgang gespeichert. Zu klären: Reicht das der Ansprechperson für Datenschutz (Q-BK6)? Das Postfach der Geschäftsstelle ist ein gemeinsames Postfach und zugleich Login des Notfall-Admins.
- Hinweis zu Q-BK4: Eine Wiederherstellung aus der Sicherung sind wenige Schritte im Dashboard von Supabase und mit Anleitung für die Geschäftsstelle machbar. Ein Neuaufbau nach Verlust des Projekts (Abschnitt 5.4) ist es nicht; dafür braucht die Vertretung technische Hilfe. [ANNAHME]
- Prüfung der Anleitung (v5.10, 24.12.2026): Sie enthält nichts zu Wiederherstellung, Abzügen, Störungen oder Notbetrieb; nur den Notfall-Admin als Schutz vor dem Aussperren.

**Annahmen** (im Text mit [ANNAHME] markiert): Ziel Wiederherstellung 3 Werktage; keine zugesicherte Verfügbarkeit der Anbieter; Aufbewahrung 8 Abzüge; Inhalt der Listen je Modul; Schlüsselwechsel halbjährlich; Fristen für Updates; Löschung der Arbeitskopie nach 4 Wochen; kein Rückimport; Ablage der Exportdateien von Finanzen im SharePoint.
