# Betriebskonzept: Vereins OS

Stand: 02.01.2027 · Version 0.13 · Status: Entwurf · Product Owner: Toni Werner
Änderungen v0.13: Versand des Postausgangs jede Minute, Laufprotokoll dazu wird nach 7 Tagen gelöscht (Product Owner 02.01.2027).
Änderungen v0.12: BK-R9 ergänzt: vorläufige Kennung für neue Einträge, auf die andere Zeilen verweisen (Product Owner 31.12.2026).
Änderungen v0.11: Listen für den Notbetrieb neu gefasst (Abschnitt 5.3a): Aktive, Gruppen, Teilnehmer:innen und Anwesenheiten als bearbeitbare Excel-Dateien, die sich wieder einspielen lassen; der Rückimport ist damit vorgesehen (bisher ausgeschlossen); Aufträge B13 und B14; Q-BK15 bis Q-BK18 entschieden: Verträge mit IBAN in den Listen, Anwesenheiten des laufenden und vorigen Halbjahres, Rückimport durch den Admin per Skript, Materialausleihe nur zum Lesen; B7 umgesetzt (Product Owner 31.12.2026).
Änderungen v0.10: Q-BK12 ergänzt: Ein Cronjob im Webhosting der Sektion bei Hetzner stößt die Prüfung der Erreichbarkeit an, GitHub prüft und meldet weiter; Hetzner in Bausteinen, Zugängen und Betriebs-Check ergänzt; Stand der wöchentlichen Abzüge berichtigt (Speicher eingerichtet, Tabellen umgesetzt, Listen offen) (Product Owner 31.12.2026).
Änderungen v0.9: Q-BK6 und Q-BK14 abgeschlossen: Verarbeitungsverzeichnis und Auftragsverarbeitungsverträge sind vollständig; Trainer:innen und Referent:innen werden per E-Mail informiert, keine Telefonlisten (Product Owner 25.12.2026).
Änderungen v0.8: Q-BK12 entschieden: GitHub meldet, Claude-Agent unterstützt; Meldeweg bei Verdacht auf unbefugten Zugriff: Anruf der Geschäftsstelle beim Product Owner, sonst Messenger; Anzeichen für einen Verdacht ergänzt (Product Owner 25.12.2026).
Änderungen v0.7: Q-BK13 (Reaktionszeit 4 Stunden werktags) und Q-BK14 (Meldeweg E-Mail) entschieden; Vergleich GitHub und Claude-Agent für die Überwachung mit Vorschlag zu Q-BK12 (Product Owner 25.12.2026).
Änderungen v0.6: neuer Abschnitt 8 „Überwachung und Meldeschema“ (Entwurf mit Annahmen), bisherige Abschnitte 8 bis 12 sind jetzt 9 bis 13; Q-BK6 teilweise, Q-BK7 und Q-BK8 entschieden: Ansprechperson für Datenpannen ist der Product Owner, Stripe-Konto vorhanden, Anbindung fehlt, Protokoll des Betriebs-Checks per E-Mail an die Geschäftsstelle; neue Fragen Q-BK12 bis Q-BK14 (Product Owner 25.12.2026).
Änderungen v0.5: Anwesenheitserfassung auf 3 Werktage umgestuft; Q-BK10 entschieden: kein eigener Zugriffsschutz, Zugriff auf die Abzüge über das Cloudflare-Konto mit Zugangsdaten aus Bitwarden; Q-BK11 und Q-BK5 entschieden: Tabellen vollständig, auch Bankverbindungen und Hinweise zu Unverträglichkeiten, für Product Owner und Geschäftsstelle (Product Owner 24.12.2026).
Änderungen v0.4: Q-BK1 geändert: Abzüge als CSV in einen Speicher außerhalb von Supabase (Wunsch: Cloudflare R2), E-Mail über Brevo enthält nur den Link; zwei Sätze je Abzug (Tabellen für die Wiederherstellung, Listen für den Notbetrieb); Q-BK9 entfällt, Q-BK2 weitgehend abgedeckt, neue Fragen Q-BK10 und Q-BK11; Prüfung des Wegs (Product Owner 24.12.2026).
Änderungen v0.3: Q-BK1 entschieden: Abzüge entstehen automatisch im Vereins OS und gehen wöchentlich per E-Mail an die Geschäftsstelle, SharePoint nur noch optional, Microsoft Graph entfällt; Q-BK4 entschieden: Zugangsdaten in Bitwarden, Vertretung durch die Geschäftsstelle; neue Frage Q-BK9 (Echtdaten im E-Mail-Anhang); Prüfung der Machbarkeit und der Anleitung (Product Owner 24.12.2026).
Änderungen v0.2: Q-BK3 entschieden: wöchentlicher Abzug reicht auch für Materialausleihe und Anwesenheitserfassung; Notbetrieb der Anwesenheitserfassung über Notiz und Nacherfassung (Product Owner 24.12.2026).
Änderungen v0.1: Ersterstellung (Auftrag Product Owner 24.12.2026); Kritikalität je Modul, vertretbarer Datenverlust, Rhythmus und Ablage der Abzüge vom Product Owner am 24.12.2026 entschieden.

Grundlage: `docs/tech-stack.md` v0.14, `supabase/setup/README.md`, `.github/workflows/`, `supabase/migrations/`, `wrangler.jsonc` (Stand `main` @ 19c2d89, Produktiv: Gesamtversion 2026.12.6).
Das Repository ist öffentlich: Dieses Dokument enthält keine Zugangsdaten und keine Personendaten. Wo Zugangsdaten liegen, steht in Abschnitt 3.2, nie ihr Wert.

## 1. Zweck

Das Betriebskonzept legt fest,

- was für Produktiv wo läuft und was wo gespeichert wird (Abschnitte 2 und 3),
- wie kritisch ein Ausfall je Modul ist (Abschnitt 4),
- wie gesichert wird und wie die Geschäftsstelle notfalls ohne Vereins OS weiterarbeitet (Abschnitte 5 und 10),
- welche Prüfungen regelmäßig laufen, vor allem der monatliche Betriebs-Check (Abschnitte 6 und 7),
- wer das Vereins OS überwacht und wie Störungen gemeldet werden (Abschnitt 8),
- was bei einem Ausfall oder Vorfall zu tun ist (Abschnitt 9).

Was davon noch gebaut oder eingerichtet werden muss, steht in Abschnitt 12. Offene Entscheidungen stehen in Abschnitt 13.

## 2. Technische Übersicht

### 2.1 Bausteine

| Baustein | Anbieter | Aufgabe | Produktiv |
|---|---|---|---|
| Frontend | Cloudflare Workers (Static Assets), kostenfrei | Liefert die Oberfläche aus; keine Serverlogik | Worker `vereins-os-produktiv`, `https://vereins-os-leipzig.de` |
| Speicher für Abzüge | Cloudflare R2, je Umgebung ein eigener Bucket im Rechtsraum EU | Wöchentliche Abzüge außerhalb von Supabase (Abschnitt 5.3) | Bucket `abzuege-vereins-os`; eingerichtet, erster Abzug von Hand am 25.12.2026 |
| Datenbank, Anmeldung, Dateien, Serverlogik | Supabase, Pro-Plan, Region EU (Frankfurt) [ANNAHME aus tech-stack.md] | Postgres 17 mit RLS, Auth, Storage, Edge Functions, pg_cron, Vault | Projekt `vereins-os-prod` |
| Code, Prüfungen, Ausrollen | GitHub, Organisation `DAV-Sektion-Leipzig`, öffentliches Repository | Quelle für Code, Migrationen, Dokumente; Workflows | Branch `produktiv`, Workflow „Produktiv ausrollen“ |
| Anstoß der Überwachung | Hetzner, Webhosting S der Sektion (auch Infoseite des Vereinszentrums) | Cronjob startet alle 10 Minuten den Workflow „Erreichbarkeit“ in GitHub (Abschnitt 8.1); sieht keine Daten des Vereins OS | eingerichtet am 31.12.2026 |
| Domain | INWX (Registrierung, Inhaberin: Sektion), DNS bei Cloudflare | Adresse von Produktiv | `vereins-os-leipzig.de` |
| Login-Mails | Google-Konto der Sektion (SMTP in Supabase Auth) | Einladung, Passwort zurücksetzen | 30 E-Mails je Stunde |
| E-Mails aus Abläufen | Brevo, kostenfreier Tarif, über den Schnittstellen-Connector (SC) | Erinnerungen, Benachrichtigungen | höchstens 300 E-Mails je Tag für TEST und PROD zusammen |
| Online-Zahlungen | Stripe, über den Schnittstellen-Connector (SC) | Gebühr und Kaution der Materialausleihe (MA) | Konto der Sektion bei Stripe eingerichtet; Code vorhanden (Edge Functions `sc-pay`, `sc-stripe-webhook`); Anbindung in Produktiv (Schlüssel, Webhook) noch nicht eingerichtet (Product Owner 25.12.2026) |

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
| Zeitgesteuert (pg_cron) | `sc-dispatch` (jede Minute) | Postausgang abarbeiten |
| Zeitgesteuert (pg_cron), nachts | `sc-daily`, `sc-dispatch-log`, `sc-payments-cleanup`, `ma_daily`, `fi-budget-purge`, `tk_purge_contacts`, Hinweis zum Notfall-Admin (AD) | Tagesläufe, Erinnerungen, automatische Löschungen |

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
| Wöchentliche Abzüge (Abschnitt 5.3) | Cloudflare R2, eigener Bucket (EU), Zugriff nur nach Anmeldung | ja | Tabellen umgesetzt seit 25.12.2026; Listen für den Notbetrieb (`listen/`) fehlen noch |

Besonders schutzwürdig: Gesundheitshinweise und Notfallkontakte von Teilnehmer:innen, darunter Minderjährige (`gr_health_notes`, `gr_emergency_contacts`, `gr_guardians`), Bankverbindungen (EA, GR), Vergütungen und Abrechnungen (FI). Die Mitgliederverwaltung liegt nicht im Vereins OS.

### 3.2 Zugangsdaten und Schlüssel

| Was | Liegt in | Wer hat Zugriff |
|---|---|---|
| Schlüssel für Brevo und Stripe, Signaturschlüssel, Dispatch-Geheimnis | Supabase Vault (PROD) | nur Serverlogik |
| Zugang für das Ausrollen (Supabase Access Token, Datenbank-Passwort, Cloudflare API-Token) | GitHub-Umgebung „produktiv“ | Workflow nach Bestätigung des Product Owners |
| GitHub-Token für den Anstoß der Überwachung (nur Repository `vereins-os`, nur „Actions: Read and write“) | Webhosting bei Hetzner, außerhalb des öffentlichen Ordners; Bitwarden | Product Owner |
| App-Passwort des Google-Kontos | Supabase-Einstellungen (Auth, SMTP) | Product Owner |
| Konten bei Supabase, Cloudflare, GitHub (Organisation), Hetzner, INWX, Brevo, Stripe, Google | beim jeweiligen Anbieter | Product Owner; Zugangsdaten künftig in Bitwarden, Vertretung durch die Geschäftsstelle (Q-BK4, Auftrag B10) |

Im Repository, in `.env`-Dateien und im Frontend liegen keine geheimen Schlüssel. Das Frontend nutzt nur den öffentlichen Publishable Key; der Schutz liegt in RLS.

## 4. Kritikalität und Verfügbarkeit

### 4.1 Einstufung (Product Owner 24.12.2026)

| Stufe | Höchste Ausfallzeit | Module |
|---|---|---|
| hoch | 1 Werktag | Materialausleihe (MA) |
| mittel | 3 Werktage | Anwesenheitserfassung (EZ), Finanzen (FI), Ehrenamtsmanagement (EA), Gruppen (GR) |
| niedrig | 1 Woche und länger | Planungshilfe Touren und Kurse (TK), Dashboard (DS), Administration (AD), Schnittstellen-Connector (SC) |

Vertretbarer Datenverlust nach einer Wiederherstellung: 1 Tag (Product Owner 24.12.2026). Das deckt die tägliche Sicherung durch Supabase ab; minutengenaue Wiederherstellung (Point-in-Time Recovery) wird nicht gebucht.

### 4.2 Folgerungen

- **Alle Module hängen an denselben zwei Bausteinen** (Frontend bei Cloudflare, Supabase PROD). Ein Modul lässt sich nicht einzeln wiederherstellen; fällt Supabase aus, fallen alle Module aus. Die Stufen legen deshalb fest, **wann der Notbetrieb je Modul beginnt** (Abschnitt 10), nicht wann welches Modul technisch zurück ist.
- Auch ein Modul der Stufe „niedrig“ kann alles blockieren: Ohne Anmeldung (Administration, Supabase Auth) ist kein Modul nutzbar.
- Ziel für die Wiederherstellung des ganzen Systems: 3 Werktage. [ANNAHME]
- Verfügbarkeit der Anbieter: Im Pro-Plan von Supabase und im kostenfreien Plan von Cloudflare gibt es keine vertraglich zugesicherte Verfügbarkeit. [ANNAHME, im ersten Betriebs-Check an den aktuellen Bedingungen prüfen] Ausfälle des Anbieters lassen sich nur abwarten; der Notbetrieb überbrückt sie.
- **Fristen in Finanzen** (Auszahlungsrunde, SEPA-Einzug): Ein Ausfall kurz vor einer Frist wirkt wie Stufe „hoch“. Regel: Exportdateien eines Laufs nach dem Erzeugen in der gemeinsamen Ablage der Geschäftsstelle speichern, nicht nur im Download-Ordner. [ANNAHME]
- **Alter der Abzüge:** Für die Materialausleihe beginnt der Notbetrieb nach 1 Werktag, der Abzug ist bis zu 7 Tage alt. Das ist akzeptiert (Q-BK3, Product Owner 24.12.2026): Ausleihen der laufenden Woche werden aus den Übergabezetteln nachgetragen. Die Anwesenheitserfassung ist Stufe „mittel“, weil Trainer:innen ein Training notieren und später nacherfassen können.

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
| Projekt oder Konto gelöscht oder gesperrt | Datenbank und alle Sicherungen weg | wöchentliche Abzüge bei Cloudflare, Satz `tabellen/` (5.3) |
| Einzelner Datensatz versehentlich geändert | Wiederherstellung nur als Ganzes | Wert aus dem Abzug ablesen und von Hand korrigieren |

### 5.3 Wöchentliche Abzüge (Tabellen umgesetzt seit 25.12.2026, Listen offen)

Entschieden (Product Owner 24.12.2026): Die Abzüge entstehen automatisch im Vereins OS, einmal in der Woche, als CSV. Sie liegen in einem Speicher außerhalb von Supabase, am liebsten bei Cloudflare. Die E-Mail über Brevo enthält nur den Link, keine Daten. Zweck in dieser Reihenfolge: (1) Wiederherstellung ins Vereins OS, (2) notfalls Weiterarbeit mit den Listen als Tabelle. Microsoft Graph und SharePoint entfallen. Geändert (Product Owner 31.12.2026): Neben den CSV-Tabellen gibt es lesbare Listen als Excel-Dateien, mindestens als CSV (Abschnitt 5.3a).

**Prüfung des Wegs (Stand `main`, Angaben von Cloudflare vom 24.12.2026)**

| Frage | Ergebnis |
|---|---|
| Speicher bei Cloudflare | Cloudflare R2. Kostenfrei bis 10 GB Speicher, 1 Million Schreib- und 10 Millionen Lesezugriffe im Monat, Abruf ohne Gebühr. Die Abzüge liegen weit darunter [ANNAHME: wenige MB je Abzug]. Ob das Konto für R2 ein Zahlungsmittel braucht: beim Einrichten prüfen |
| Speicherort | Beim Anlegen des Buckets lässt sich „EU“ als Rechtsraum festlegen |
| Hochladen aus dem Vereins OS | R2 hat eine S3-kompatible Schnittstelle. Eine Edge Function lädt die Dateien hoch; der Schlüssel (nur dieser Bucket, nur Schreiben) liegt im Vault. Bibliothek: `aws4fetch` (MIT-Lizenz, klein, läuft in Edge Functions) |
| Zeitsteuerung | vorhanden: pg_cron ruft über pg_net eine Edge Function auf (Muster `sc_dispatch`) |
| CSV erzeugen | keine Bibliothek nötig: Die Datenbank schreibt CSV selbst (eine Funktion je Tabelle bzw. Liste). Trennzeichen Semikolon, UTF-8 mit Kennung für Excel [ANNAHME], damit Excel die Datei direkt öffnet |
| Zugriff der Geschäftsstelle | Der Bucket bleibt privat, ohne öffentliche Adresse. Product Owner und Geschäftsstelle melden sich im Cloudflare-Dashboard an (Zugangsdaten in Bitwarden) und laden die Dateien dort herunter. Kein eigener Zugriffsschutz, kein Code bei Cloudflare (Q-BK10, Product Owner 24.12.2026) |
| Alte Abzüge löschen | Regel am Bucket löscht Dateien nach einer festen Zahl von Tagen automatisch |
| E-Mail | neuer Anlass im Schnittstellen-Connector mit Link, ohne Anhang und ohne Personendaten; passt zur Regel R8. Q-BK9 entfällt |
| Kosten | keine laufenden Mehrkosten, kein neuer Anbieter |
| Nextcloud oder anderer Speicher | möglich (Hochladen per WebDAV), braucht aber einen weiteren Anbieter mit Auftragsverarbeitungsvertrag oder eigenes Hosting. Kein Vorteil gegenüber R2 |

Zu beachten:

- **Datenschutz:** Cloudflare speichert damit erstmals Echtdaten, bisher nur das Frontend. Der Auftragsverarbeitungsvertrag mit Cloudflare muss R2 abdecken; Verarbeitungsverzeichnis ergänzen (Q-BK6).
- **`docs/tech-stack.md` anpassen** nach Freigabe: Abschnitt 3 sagt „Cloudflare liefert nur das Frontend aus“. „Keine Serverlogik bei Cloudflare“ bleibt gültig.
- **Gemeinsamer Zugang zum Cloudflare-Konto:** Wer sich mit den Zugangsdaten aus Bitwarden anmeldet, kann im Konto alles, auch die Domain und das Frontend ändern oder löschen. Die zweite Anmeldestufe muss mit in Bitwarden liegen. Risiko vom Product Owner akzeptiert. Möglichkeit ohne Mehraufwand im Betrieb: je Mitarbeiter:in ein eigenes Mitglied im Cloudflare-Konto mit Leserecht nur für R2 [ANNAHME, beim Einrichten prüfen].
- **Grenze der Unabhängigkeit:** Fällt Cloudflare aus, sind Oberfläche und Abzüge gleichzeitig nicht erreichbar; die Daten in Supabase sind dann aber unberührt. Gegen den Verlust des Cloudflare-Kontos hilft der Abzug nicht.
- **Wiederherstellung aus CSV ist kein Ersatz für die Sicherung von Supabase.** Erste Wahl bleibt die tägliche Sicherung (Abschnitt 5.1). Die CSV-Tabellen greifen, wenn die Sicherung fehlt (älter als 7 Tage, Projekt verloren). Das Einspielen braucht ein eigenes Skript (Reihenfolge der Tabellen, Auslöser in der Datenbank) und muss geprobt werden (Auftrag B6). Das vorhandene Skript `scripts/ea-migrate` liest nur die Aktivenliste.

**Anforderungen**

- BK-R1: Einmal in der Woche (Nacht auf Montag [ANNAHME]) erzeugt das Vereins OS in Produktiv einen Abzug und legt ihn im Speicher unter `JJJJ-MM-TT/` ab. Alle Module wöchentlich, ohne Prüfung, ob sich etwas geändert hat. [ANNAHME]
- BK-R2: Jeder Abzug hat zwei Sätze Dateien:
  - `tabellen/<tabelle>.csv`: je Tabelle der Fachmodule eine Datei mit allen Spalten und Kennungen, unverändert. Zweck: Wiederherstellung ins Vereins OS. Umfang: alle Fachtabellen vollständig, auch Bankverbindungen und Hinweise zu Unverträglichkeiten (Q-BK11, Product Owner 24.12.2026). Nicht enthalten: Zugänge mit Passwort-Hash (Schema `auth`; Nutzer werden neu eingeladen), Schlüssel aus dem Vault, Postausgang und Protokolle des Schnittstellen-Connectors, Fotos (B5). [ANNAHME: Ausnahmen]
  - `listen/`: lesbare Listen mit Klartext und deutschen Spaltenköpfen nach `docs/glossar.md`. Zweck: Notbetrieb; in Excel direkt zu öffnen, zu bearbeiten und wieder einzuspielen (Abschnitt 5.3a, Product Owner 31.12.2026).
- BK-R3: Die E-Mail an die Geschäftsstelle und den Product Owner enthält nur den Hinweis „Abzug vom … liegt bereit“ und den Link zum Bucket im Cloudflare-Dashboard. Die Dateien sind nur nach Anmeldung im Cloudflare-Konto abrufbar; Product Owner und Geschäftsstelle sehen beide Sätze.
- BK-R4: Abzüge werden nach 8 Wochen automatisch gelöscht (Regel am Bucket), damit sie die Löschfristen im Vereins OS nicht unterlaufen. [ANNAHME: 8 Wochen]
- BK-R5: Schlägt ein Abzug fehl oder ist der letzte Abzug älter als 8 Tage, zeigt das Vereins OS dem Product Owner und der Geschäftsstelle einen Hinweis auf der Startseite; der Product Owner bekommt eine E-Mail. [ANNAHME]
- BK-R6: Die Listen enthalten, was für den Notbetrieb nötig ist, auch die Hinweise zu Unverträglichkeiten in der Liste der Teilnehmer:innen (Q-BK5) [ANNAHME: gilt wie für die Tabellen auch für die Listen]. Bankverbindungen stehen in den Tabellen und bei den Verträgen der Teilnehmer:innen (Q-BK15, Product Owner 31.12.2026); die Bankverbindungen der Aktiven stehen nur in den Tabellen. [ANNAHME]
- BK-R7: Der Admin kann einen Abzug zusätzlich von Hand auslösen (z. B. vor einer Übergabe nach Produktiv mit größeren Migrationen). [ANNAHME]
- BK-R8: Jeder Abzug enthält eine Datei `inhalt.csv` mit Gesamtversion, Zeitpunkt und Zahl der Zeilen je Datei, damit sich Vollständigkeit prüfen lässt. [ANNAHME]

**Listen je Modul** [ANNAHME; mit der Geschäftsstelle bestätigen]. Für Ehrenamtsmanagement, Gruppen und Anwesenheitserfassung gilt Abschnitt 5.3a; für die Materialausleihe kommen Ausleihen und Bestand nur zum Lesen dazu (Q-BK18); für die übrigen Module ist diese Tabelle der Stand der Überlegung.

| Modul | Listen | Ersetzt im Notbetrieb |
|---|---|---|
| Materialausleihe (MA) | Bestand (Material, Stück mit Nummer, Größe, Zustand, Prüfdatum); Ausleihen (offen und geplant, mit Zeitraum, ausleihender Person, Stücken, Gebühr, Kaution); Belegungsplan der nächsten 8 Wochen | Excel-Liste der Geschäftsstelle |
| Anwesenheitserfassung (EZ) | Einsätze des laufenden Halbjahres mit Anwesenheit; Anwesenheitsliste je Gruppe (leer, zum Ausfüllen) | Forms-Formular bzw. Papierliste |
| Ehrenamtsmanagement (EA) | Aktive mit Funktionen, Qualifikationen und Ablaufdaten, Kontakt; Gremien und Referate | Aktivenliste |
| Gruppen (GR) | Gruppen mit Trainingszeiten und Leitung; Teilnehmer:innen je Gruppe mit Erziehungsberechtigten und Notfallkontakten; Verträge und Einwilligungen | Gruppenlisten |
| Finanzen (FI) | Abrechnungen des laufenden Halbjahres mit Positionen und Zustand; Auszahlungsrunden und Einzugsläufe mit Beträgen; Budget (Plan, Ist) | Abrechnungstabellen |
| Planungshilfe Touren und Kurse (TK) | Planungen mit Zustand, Leitung, Kalkulation | – |
| Administration (AD) | Nutzer mit Rechtevorlagen; Stammdaten (Sätze, Qualifikationsarten, Orte) | – |

Heute gibt es nur einzelne Exporte (Ablaufliste im Ehrenamtsmanagement als CSV, SEPA-Dateien und Listen in Finanzen, Auswertung der Planungshilfe Touren und Kurse als CSV). Lesbare Listen je Modul fehlen: Auftrag B13.

### 5.3a Listen für den Notbetrieb mit Rückweg (noch nicht umgesetzt)

**Vorgabe (Product Owner 31.12.2026):** Neben den Tabellen liegen im Speicher Listen als Excel, mindestens als CSV. Die Geschäftsstelle hat damit für **Aktive, Gruppen, Teilnehmer:innen und Anwesenheiten** immer einen Stand, den sie sofort lesen und bearbeiten kann. Die Listen sind so aufgebaut, dass sich die bearbeiteten Daten wieder ins Vereins OS importieren lassen.

Entschieden (Product Owner 31.12.2026, Q-BK15 bis Q-BK18): Verträge mit IBAN stehen in den Listen; die Anwesenheiten umfassen das laufende und das vorige Halbjahr; den Rückimport führt zuerst der Admin per Skript aus; die Materialausleihe bekommt Listen nur zum Lesen.

Alles Weitere in diesem Abschnitt ist ein Vorschlag zur Umsetzung [ANNAHME]; er wird mit den Stories zu B13 und B14 bestätigt.

**Warum Excel statt CSV:** Öffnet und speichert Excel eine CSV-Datei, gehen führende Nullen verloren (Mitgliedsnummer, Postleitzahl, Telefon), und Datumsangaben können sich verändern. Der Rückimport würde dann falsche Werte lesen. In einer Excel-Datei lassen sich die Spalten fest als Text oder Datum anlegen, dazu Auswahllisten. Ob die Serverlogik in Supabase Excel-Dateien erzeugen kann, wird zuerst geprüft (B13); sonst CSV mit festen Regeln für das Öffnen.

**Dateien und Blätter**

| Datei | Blätter | Inhalt |
|---|---|---|
| `listen/aktive.xlsx` | Aktive; Qualifikationen | Name, Ehrenamtsstatus, Geburtsdatum, Mitgliedsnummer, Kontakt, Funktionen mit Referat; je Qualifikation oder Lizenz eine Zeile mit Nummer und „gültig bis“ |
| `listen/gruppen.xlsx` | Gruppen; Trainingszeiten; Trainer:innen und Helfer:innen | Gruppennummer, Name, Referat; je Trainingszeit eine Zeile; je Person und Gruppe eine Zeile mit Funktion |
| `listen/teilnehmer.xlsx` | Teilnehmer:innen; Kontakte; Verträge | Name, Geburtsdatum, Gruppe, Eintritt, Austritt, Fotoerlaubnis, Unverträglichkeiten; je Kontakt eine Zeile (erziehungsberechtigt oder Notfallkontakt); auf eigenem Blatt der Vertrag je Teilnahme, mit Kontoinhaber:in und IBAN (Q-BK15) |
| `listen/anwesenheiten.xlsx` | Einsätze; Anwesenheiten; Vorlage je Gruppe | Einsatzart, Datum, Gruppe, Ort, Titel, Dauer; je Einsatz und Person eine Zeile mit Rolle und Stand; leere Anwesenheitsliste zum Ausfüllen. Zeitraum: laufendes und voriges Halbjahr (Q-BK16) |
| `listen/materialausleihe.xlsx` | Ausleihen; Bestand | offene und geplante Ausleihen; Material und Stücke. Nur zum Lesen, kein Rückimport (Q-BK18) |

Der genaue Aufbau der Spalten entsteht mit der Story und wird mit der Geschäftsstelle geprüft.

**Bearbeiten**

- BK-R9: Jede Zeile hat eine Spalte „Kennung“, die niemand ändert. Neue Zeilen lassen sie leer. Verweist eine andere Zeile auf den neuen Eintrag, steht in beiden dieselbe vorläufige Kennung, z. B. `NEU-1` (Product Owner 31.12.2026).
- BK-R10: Die Geschäftsstelle arbeitet nur in einer Arbeitskopie. Die unveränderte Datei aus dem Abzug bleibt daneben liegen, weil der Rückimport beide vergleicht. Sie muss vor der Löschung nach 8 Wochen gesichert sein.
- BK-R11: Zeilen werden nie gelöscht. Wer aufhört, bekommt ein Datum in „Austritt“ bzw. „gültig bis“.

**Rückimport**

- BK-R12: Übertragen wird nur, was sich zwischen Datei aus dem Abzug und Arbeitskopie unterscheidet. Eine fehlende Zeile löscht nichts, sie steht als Hinweis im Bericht.
- BK-R13: Hat sich derselbe Wert seit dem Abzug auch im Vereins OS geändert, wird er nicht überschrieben. Der Bericht nennt die Stelle; die Geschäftsstelle entscheidet.
- BK-R14: Vor jedem Lauf gibt es einen Probelauf mit Prüfbericht, wie bei den Importen der Altdaten. Beides führt der Admin per Skript aus (Q-BK17). Bei Fehlern wird nichts geschrieben. Ein zweiter Lauf mit derselben Datei legt nichts doppelt an.
- BK-R15: Es gelten die Regeln des Vereins OS. Abgerechnete Einsätze bleiben gesperrt; Abweichungen stehen im Bericht.
- BK-R16: Reihenfolge: Aktive → Gruppen → Teilnehmer:innen → Anwesenheiten, weil jede Liste auf die vorigen verweist.

**Zwei Fälle**

| Fall | Weg |
|---|---|
| Das Vereins OS läuft wieder, die Daten sind da (Regelfall) | nur die Änderungen aus der Arbeitskopie einspielen |
| Das Projekt ist verloren | zuerst Neuaufbau aus `tabellen/` (Abschnitt 5.4), danach die Änderungen aus der Arbeitskopie |

Die Listen ersetzen die Tabellen nicht: Historien, Abrechnungen und Protokolle stehen nur in `tabellen/`.

**Was die vorhandenen Importe leisten:** Probelauf, Prüfbericht und Schreiben in einem Schritt lassen sich als Muster übernehmen, die Importe selbst nicht. Sie sind für die einmalige Übernahme gebaut:

| Import | Warum er für den Rückweg nicht reicht |
|---|---|
| Aktivenliste (`scripts/ea-migrate`) | läuft nur einmal; ein zweiter Lauf wird gesperrt |
| Teilnehmer:innen (`scripts/gr-import`) | legt nur neue an; wer schon in der Gruppe ist, wird übersprungen, Änderungen gehen verloren |
| Anwesenheiten (`scripts/ez-import`) | nur für den Aufbau der Forms-Excel und nur für 2025 und 2026; ordnet über Namen zu |
| Gruppen | es gibt keinen Import aus einer Datei |

**Abnahme:** Der ganze Weg (Abzug, bearbeiten, zurückspielen) wird im Testsystem mit erfundenen Daten geprobt, bevor er in Produktiv gilt. Danach gehört er zur jährlichen Probe.

### 5.4 Wiederherstellung

| Fall | Weg | Wer |
|---|---|---|
| Datenbank beschädigt oder falsch überschrieben, innerhalb von 7 Tagen bemerkt | Supabase-Dashboard → Database → Backups → Stand wählen → wiederherstellen; danach Eingaben seit der Sicherung nacherfassen | Product Owner |
| Einzelne Werte falsch | aus dem letzten Abzug ablesen, in der Oberfläche korrigieren | Geschäftsstelle |
| Projekt verloren | neues Supabase-Projekt, Migrationen über „Produktiv ausrollen“, Einrichtung nach `supabase/setup/README.md`, Daten aus dem Satz `tabellen/` des letzten Abzugs mit dem Skript aus B6; Zugänge neu einladen | Product Owner |
| Frontend fehlerhaft | Cloudflare → Worker `vereins-os-produktiv` → Bereitstellungen → Rollback | Product Owner |

Eine Wiederherstellung wurde noch nie geprobt. Probe einmal im Jahr und vor dem ersten Ernstfall: Auftrag B6. Echtdaten nie in Supabase TEST einspielen.

## 6. Regelbetrieb: Prüfungen

### 6.1 Wöchentlich (Geschäftsstelle, 2 Minuten)

- Ist die E-Mail „Abzug liegt bereit“ angekommen und lässt sich eine Liste öffnen? (Listen ab Umsetzung von B13)

### 6.2 Monatlicher Betriebs-Check (Product Owner, erster Werktag des Monats, etwa 30 Minuten)

Ergebnis je Punkt: „in Ordnung“ oder „zu tun“ mit Frist nach Abschnitt 7.2. Das Protokoll geht per E-Mail an die Geschäftsstelle (Q-BK8, Product Owner 25.12.2026), ohne Personendaten und ohne Einzelheiten zu einer noch offenen Sicherheitslücke.

| # | Prüfung | Wo | Zu tun, wenn |
|---|---|---|---|
| 1 | Sicherheitslücken in Abhängigkeiten | `npm audit`; GitHub → Security → Dependabot | ein Befund vorliegt |
| 2 | Veraltete Abhängigkeiten (React, Vite, supabase-js, wrangler, Supabase CLI, Deno, Node, GitHub Actions) | `npm outdated`; Versionen in `.github/workflows/` | eine Hauptversion ohne Unterstützung ist oder ein Sicherheitsupdate fehlt |
| 3 | Supabase PROD: anstehende Upgrades (Postgres, Plattform), Wartungsfenster | Supabase-Dashboard → Settings → Infrastructure; E-Mails von Supabase | ein Upgrade ansteht oder angekündigt ist |
| 4 | Supabase PROD: Sicherheits- und Leistungshinweise | Dashboard → Advisors | ein Hinweis der Stufe „Error“ oder „Warn“ vorliegt |
| 5 | Sicherung: tägliche Sicherungen der letzten 7 Tage vorhanden | Dashboard → Database → Backups | eine fehlt |
| 6 | Zeitgesteuerte Läufe ohne Fehler (Abschnitt 2.5) | Dashboard → Integrations → Cron; Postausgang im Schnittstellen-Connector | ein Lauf fehlgeschlagen oder ausgeblieben ist |
| 7 | Auslastung: Datenbankgröße, Storage, Edge Functions, Kosten des Monats | Dashboard → Usage, Billing | über 70 % einer Grenze oder Kosten über Plan |
| 8 | Wöchentliche Abzüge vollständig (4 bis 5 Stände), ältere als 8 Wochen gelöscht; Zeilenzahlen in `inhalt.csv` plausibel | Cloudflare R2 | einer fehlt |
| 9 | Ablaufende Schlüssel und Zugänge (Brevo, Stripe, Tokens in GitHub, Token für den Anstoß bei Hetzner, App-Passwort) | Schnittstellen-Connector → Anbindungen; GitHub-Umgebungen und persönliche Tokens | Ablauf in weniger als 60 Tagen |
| 10 | Nutzer und Rechte: Zugänge ausgeschiedener Personen gesperrt; Anmeldungen des Notfall-Admins plausibel | Administration → Personen, Protokoll | ein Zugang zu viel oder eine unerklärte Anmeldung |
| 11 | Workflows grün (Produktiv ausrollen, TEST aktualisieren, Prüfungen); offene Pull Requests | GitHub → Actions, Pull requests | ein Lauf rot ist |
| 12 | Unterschied Testsystem zu Produktiv: was wartet auf Übergabe? | GitHub: Vergleich `produktiv...main` | Sicherheitskorrekturen warten |
| 13 | Mitteilungen der Anbieter (Preis, Bedingungen, Abkündigungen): Supabase, Cloudflare, GitHub, Hetzner, Brevo, Stripe, INWX | Postfach der Konten | eine Änderung das Vereins OS betrifft |
| 14 | E-Mail-Zustellung: Fehler und Abweisungen | Brevo; Postausgang | Quote auffällig |
| 15 | Offene Punkte aus dem letzten Betriebs-Check | Protokoll des Vormonats | noch offen |
| 16 | Überwachung selbst: Prüfung der Erreichbarkeit läuft alle 10 Minuten, Test-Alarm kommt an (Abschnitt 8.1) | GitHub → Actions → „Erreichbarkeit“; bei Lücken: konsoleH → Cronjobs → Logdatei | Läufe fehlen oder kein Alarm ankommt |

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
| kritisch | Lücke erlaubt Zugriff auf Daten ohne Anmeldung oder über Rechte hinaus; wird aktiv ausgenutzt | sofort, höchstens 2 Werktage; bis dahin Abschnitt 9, N5 prüfen |
| hoch | Lücke in einer Abhängigkeit, die im ausgelieferten Code steckt | 7 Tage |
| mittel und niedrig; Lücke nur in Entwicklungswerkzeugen | – | mit dem nächsten monatlichen Betriebs-Check |
| Update ohne Sicherheitsbezug | neue Unterversion | gesammelt, einmal im Monat |
| neue Hauptversion | React, Vite, Postgres | eigene Aufgabe, erst Testsystem, Abnahme durch den Product Owner |

Jedes Update geht den Weg aus Abschnitt 2.3. Nichts wird direkt in Produktiv geändert.

## 8. Überwachung und Meldeschema

Entwurf mit Vorschlägen (Auftrag Product Owner 25.12.2026). Heute überwacht niemand das Vereins OS; ein Ausfall fällt erst auf, wenn jemand ihn meldet.

### 8.1 Laufende Prüfung der Erreichbarkeit (Maschine)

Vorgabe des Product Owners: Ist das Vereins OS länger als 30 Minuten nicht erreichbar, muss etwas passieren.

| Prüfung | Wie | In Ordnung, wenn |
|---|---|---|
| Oberfläche | Abruf von `https://vereins-os-leipzig.de` | Antwort 200 |
| Supabase PROD | Abruf der Auth-Einstellungen mit dem öffentlichen Publishable Key (dieselbe Prüfung wie im Workflow „Produktiv ausrollen“) | Antwort 200 |

- Rhythmus: alle 5 bis 15 Minuten, rund um die Uhr. [ANNAHME]
- Alarm: nach 30 Minuten ohne Erfolg per E-Mail an den Product Owner und an das Postfach der Geschäftsstelle; Entwarnung, sobald die Prüfung wieder gelingt. [ANNAHME: Empfänger]
- Die Prüfung muss außerhalb von Supabase und Cloudflare laufen, sonst fällt sie mit aus. Der Alarm darf nicht über das Vereins OS verschickt werden (Brevo wird aus Supabase angesprochen).
- Die Prüfung braucht keine Anmeldung und sieht keine Daten.
- Werkzeug: Workflow „Erreichbarkeit“ in GitHub (Q-BK12, Vergleich in 8.2a).
- Anstoß (Product Owner 31.12.2026): Ein Cronjob im Webhosting der Sektion bei Hetzner startet den Workflow alle 10 Minuten. Grund: GitHub startet zeitgesteuerte Läufe nur alle paar Stunden (26. bis 31.12.2026), der Alarm nach 30 Minuten wäre so nicht gewährleistet. Der Zeitplan in GitHub bleibt als Reserve. Der Alarm kommt 30 bis etwa 45 Minuten nach Beginn eines Ausfalls. Einrichtung: `scripts/betrieb/erreichbarkeit/README.md`.
- Grenze: Läuft der Token ab oder fällt das Webhosting aus, hört der Anstoß auf, ohne dass jemand eine Meldung bekommt. Dann greift nur die Reserve. Deshalb prüft der monatliche Betriebs-Check die Läufe und das Ablaufdatum (Abschnitt 6.2, Punkte 9 und 16).

Nicht von außen prüfbar: ob zeitgesteuerte Läufe, E-Mail-Versand und Abzüge funktionieren, wenn das System erreichbar ist. Dafür: Hinweise in der Oberfläche (Auftrag B12) und der monatliche Betriebs-Check (Abschnitt 6.2, Punkt 6).

### 8.2 Täglicher Betriebs-Agent (Vorschlag)

Ein Agent (geplante Aufgabe in Claude, werktags morgens [ANNAHME]) prüft wie ein Administrator, was sich ohne Zugang zu Echtdaten prüfen lässt:

- Oberfläche und Supabase PROD erreichbar (wie 8.1),
- Statusseiten von Supabase, Cloudflare, GitHub, Brevo und Stripe: laufende Störung oder angekündigte Wartung,
- GitHub: letzte Läufe von „Produktiv ausrollen“ und „TEST aktualisieren“ erfolgreich, neue Sicherheitswarnungen,
- läuft die Version in Produktiv, die als letzte ausgerollt wurde (Seite „Über Vereins OS“ gegen das letzte Release).

Regeln: Der Agent liest nur. Er hat keinen Zugang zu Supabase PROD, zum Cloudflare-Konto oder zu Bitwarden und ändert nichts. Er meldet sich nur, wenn etwas auffällt [ANNAHME]; einmal in der Woche kommt eine Kurzmeldung „alles in Ordnung“, damit ein stiller Ausfall des Agenten auffällt. Er ersetzt die Prüfung aus 8.1 nicht: Ein täglicher Lauf erkennt keinen Ausfall binnen 30 Minuten.

### 8.2a Vergleich: GitHub oder Claude-Agent als Melder (zu Q-BK12)

| | Zeitgesteuerter Workflow in GitHub | Geplante Aufgabe in Claude (Agent) |
|---|---|---|
| Kürzester Rhythmus | 5 Minuten; Starts können sich bei hoher Last verzögern (erlebt: nur alle paar Stunden, deshalb Anstoß über Hetzner, Abschnitt 8.1) | in der Regel stündlich; Starts können sich verzögern |
| Ausfall von 30 Minuten erkennen | ja: ein Lauf prüft mehrfach über 30 Minuten und schlägt erst dann fehl | nein: im ungünstigen Fall erst nach über einer Stunde |
| Meldung | E-Mail von GitHub bei fehlgeschlagenem Lauf, zunächst nur an eine Person; für die Geschäftsstelle braucht es einen eigenen Versandschritt | Mitteilung in der Claude-App bzw. E-Mail, nur an das Konto des Product Owners |
| Hängt an | Organisation der Sektion in GitHub | persönlichem Claude-Konto des Product Owners |
| Aufwand je Prüfung | ein Abruf, kostenfrei im öffentlichen Repository | eine ganze Sitzung je Lauf; zählt auf das Nutzungskontingent |
| Kann einordnen und Vorschläge machen | nein, nur prüfen und melden | ja: Statusseiten lesen, Fall nach Abschnitt 9 einordnen, ersten Schritt und Text für die Geschäftsstelle vorschlagen, Rückfragen im Chat |
| Sieht in Supabase und Cloudflare hinein | nein | nein (und soll es nicht: keine Zugangsdaten für Produktiv beim Agenten) |

Entschieden (Q-BK12, Product Owner 25.12.2026): beides, mit getrennten Aufgaben. GitHub ist der Melder (Prüfung der Erreichbarkeit, Alarm nach 30 Minuten per E-Mail an Product Owner und Geschäftsstelle). Der Claude-Agent ist der Unterstützer: täglicher Lauf nach 8.2 und nach einem Alarm ein Chat, in dem er den Fall einordnet, den ersten Schritt vorschlägt und die Meldung an die Geschäftsstelle entwirft. Der Agent allein als Melder erfüllt die Vorgabe „30 Minuten“ nicht und informiert nur eine Person. Ob ein Alarm aus GitHub den Agenten selbst starten kann, ist nicht geprüft. [OFFEN]

### 8.3 Meldewege

| Wer bemerkt | Meldet an | Wie |
|---|---|---|
| Überwachung (8.1), Agent (8.2) | Product Owner, Geschäftsstelle | E-Mail |
| Nutzer:in (Trainer:in, Referent:in, Materialausleihe) | Geschäftsstelle | wie im Alltag üblich |
| Geschäftsstelle | Product Owner | E-Mail (Q-BK14, Product Owner 25.12.2026) |
| Product Owner | Geschäftsstelle, bei Bedarf Vorstand | E-Mail |
| Geschäftsstelle | betroffene Nutzer:innen (Trainer:innen, Referent:innen) | E-Mail aus dem eigenen Postfach; keine Telefonlisten (Product Owner 25.12.2026). Nicht aus dem Vereins OS, weil dessen Versand bei einem Ausfall mit ausfällt; Adressen aus dem Outlook-Verteiler oder aus der Liste „Aktive“ des letzten Abzugs [ANNAHME] |

Eine Meldung enthält: Was geht nicht (Seite, Aktion)? Seit wann? Bei wem (eine Person, alle)? Fehlermeldung im Wortlaut oder Bildschirmfoto ohne Personendaten.

**Verdacht auf unbefugten Zugriff (Stufe S4)** (Product Owner 25.12.2026): Wer den Verdacht hat, schreibt eine E-Mail an die Geschäftsstelle. Die Geschäftsstelle ruft den Product Owner sofort an; erreicht sie ihn nicht, schreibt sie ihm im Messenger. Ein Anruf aus der Geschäftsstelle heißt: dringend. Meldet die Überwachung oder ein Anbieter den Verdacht direkt an den Product Owner, informiert er die Geschäftsstelle.

Anzeichen für einen Verdacht:

- Im Protokoll steht eine Anmeldung des Notfall-Admins, die in der Geschäftsstelle niemand gemacht hat.
- Eine Person bekommt eine E-Mail „Passwort zurücksetzen“ oder eine Einladung, die sie nicht angefordert hat, oder kann sich plötzlich nicht mehr anmelden.
- Daten sind geändert oder gelöscht, und niemand weiß, von wem; im Protokoll stehen Rechtevergaben oder neue Zugänge, die niemand veranlasst hat.
- Jemand sieht Daten, die er nach seinen Rechten nicht sehen dürfte (z. B. eine Trainer:in sieht Abrechnungen anderer).
- Ein Anbieter warnt: GitHub meldet einen Schlüssel im Repository, Supabase, Cloudflare, Brevo oder Stripe melden eine Anmeldung von einem unbekannten Gerät.
- Ein Gerät mit angemeldetem Vereins OS oder mit Zugang zu Bitwarden ist verloren oder gestohlen; ein Passwort wurde auf einer gefälschten Seite eingegeben.
- Abzüge oder Exportdateien mit Echtdaten sind an falsche Empfänger gegangen.

Im Zweifel melden. Bis der Product Owner sich meldet: nichts löschen, nichts „aufräumen“, betroffenes Passwort ändern.

### 8.4 Stufen und Zeiten

| Stufe | Beispiel | Erste Reaktion des Product Owners | Meldung an die Geschäftsstelle |
|---|---|---|---|
| S1 Ausfall | Oberfläche oder Anmeldung für alle nicht nutzbar | werktags binnen 4 Stunden (Q-BK13, Product Owner 25.12.2026) | sofort nach der ersten Einschätzung, danach täglich bis zur Entwarnung |
| S2 Teilausfall | ein Modul oder eine wichtige Funktion geht nicht (z. B. Ausleihe anlegen, Abrechnung abgeben) | 1 Werktag [ANNAHME] | am selben Tag |
| S3 Störung ohne Ausfall | E-Mails bleiben liegen, nächtlicher Lauf fehlgeschlagen, Abzug fehlt | 3 Werktage [ANNAHME] | im Protokoll des Betriebs-Checks |
| S4 Sicherheitsvorfall | Verdacht auf unbefugten Zugriff, Datenpanne | sofort | sofort; Ablauf nach Abschnitt 9, N5 |

Der Product Owner betreibt das Vereins OS im Ehrenamt. Eine Bereitschaft nachts und am Wochenende gibt es nicht. [ANNAHME, siehe Q-BK13]

### 8.5 Ablauf bei einem Ausfall (S1)

| Ab Erkennung | Was | Wer |
|---|---|---|
| 30 Minuten | Alarm per E-Mail | Überwachung |
| bis 4 Stunden (werktags) | Statusseiten prüfen, Fall nach Abschnitt 9 einordnen (N1 bis N8), erste Meldung an die Geschäftsstelle: was ist betroffen, was ist bekannt, wann kommt die nächste Meldung | Product Owner |
| Product Owner binnen 4 Stunden nicht erreichbar | Statusseiten prüfen; liegt es am Anbieter: abwarten und Nutzer:innen informieren. Sonst nach der Anleitung „Betrieb und Notfall“ handeln (Auftrag B6) | Geschäftsstelle |
| 1 Werktag | Notbetrieb Materialausleihe (Abschnitt 10); Trainer:innen informieren, dass sie Trainings notieren | Geschäftsstelle |
| 3 Werktage | Notbetrieb der übrigen Module der Stufe „mittel“; Entscheidung über Wiederherstellung oder Neuaufbau | Geschäftsstelle; Product Owner |
| Ende | Entwarnung mit Datenstand, Nacherfassung, Nachbetrachtung | Product Owner; Geschäftsstelle |

## 9. Notfallpläne

Meldewege, Stufen und Zeiten stehen in Abschnitt 8. Erste Schritte immer: (1) Was geht nicht, seit wann, bei wem? (2) Statusseiten prüfen: `https://status.supabase.com`, `https://www.cloudflarestatus.com`, `https://www.githubstatus.com`, `https://status.brevo.com`, `https://status.stripe.com`. (3) Geschäftsstelle informieren: was betroffen ist, bis wann die nächste Meldung kommt. (4) Zeitpunkt notieren; ab dann laufen die Fristen aus Abschnitt 4.1.

| # | Fall | Erkennen | Maßnahmen |
|---|---|---|---|
| N1 | Oberfläche nicht erreichbar, Supabase läuft | Seite lädt nicht oder zeigt Fehler von Cloudflare | Statusseite Cloudflare; DNS und Worker im Cloudflare-Dashboard prüfen; nach einer Übergabe: Rollback der Bereitstellung. Notbehelf bei längerem Ausfall von Cloudflare: Frontend bei einem anderen Anbieter ausliefern (eigene Aufgabe, Adresse in den Auth-Einstellungen von Supabase ergänzen) |
| N2 | Supabase PROD nicht erreichbar | Anmeldung schlägt fehl, Seiten laden ohne Daten | Statusseite Supabase; Dashboard: Projekt pausiert, Zahlung fehlgeschlagen, Grenze erreicht? Liegt es am Anbieter: abwarten, Notbetrieb nach Abschnitt 10. Nichts wiederherstellen, solange die Ursache unklar ist |
| N3 | Daten falsch oder gelöscht (Fehlbedienung, fehlerhafte Migration) | Meldung der Geschäftsstelle, auffällige Listen | Umfang klären. Wenige Werte: aus dem Abzug korrigieren. Großer Schaden und innerhalb von 7 Tagen: Schreibzugriffe stoppen (Geschäftsstelle informieren), Sicherung wiederherstellen, Eingaben seit der Sicherung nacherfassen |
| N4 | Fehler nach einer Übergabe nach Produktiv | Fehler direkt nach „Produktiv ausrollen“ | Frontend: Rollback in Cloudflare. Datenbank: neue Migration über Testsystem und Übergabe; nie von Hand in PROD ändern. Bricht der Workflow vor dem Frontend ab, bleibt das alte Frontend aktiv; Datenbankstand prüfen |
| N5 | Verdacht auf unbefugten Zugriff oder Datenpanne (Zugang übernommen, Schlüssel im Repository, falsche Rechte, Abzug in falschen Händen) | unerklärte Anmeldung im Protokoll, Hinweis von außen, Warnung von GitHub | Zugang sperren bzw. Schlüssel sofort wechseln; Umfang über Protokoll und Logs sichern; Ansprechperson für Datenpannen ist der Product Owner (Product Owner 25.12.2026); Meldung an die Aufsichtsbehörde binnen 72 Stunden, wenn ein Risiko für Betroffene besteht (Art. 33 DSGVO), bei hohem Risiko auch an die Betroffenen (Art. 34 DSGVO); Vorfall schriftlich festhalten |
| N6 | Product Owner fällt aus oder ist ausgesperrt | – | Notfall-Admin über das Postfach der Geschäftsstelle sichert den Zugang zur Oberfläche. Für die Konten der Anbieter vertritt die Geschäftsstelle den Product Owner mit den Zugangsdaten aus Bitwarden und der Anleitung „Betrieb und Notfall“ (Q-BK4; beides noch einzurichten, Aufträge B6, B9, B10). Bis dahin gibt es keine Vertretung |
| N7 | Externer Dienst gestört (Brevo, Stripe, Google-Konto) | E-Mails bleiben im Postausgang; Zahlung schlägt fehl; keine Einladung kommt an | Vereins OS bleibt nutzbar. E-Mails: Postausgang sendet erneut, wichtige Hinweise von Hand. Zahlungen: Gebühr und Kaution bar oder per Überweisung wie vor dem Vereins OS. Login-Mails: Einladung später erneut senden |
| N8 | Konto oder Projekt verloren (gesperrt, gelöscht, Anbieter stellt ein), Domain abgelaufen | Anmeldung beim Anbieter scheitert; Domain löst nicht auf | Anbieter kontaktieren; Notbetrieb nach Abschnitt 10; Neuaufbau nach Abschnitt 5.4. Domain: bei INWX verlängern, DNS bei Cloudflare prüfen |

Nach jedem Vorfall: kurze Nachbetrachtung (was ist passiert, Dauer, Ursache, was wird geändert) per E-Mail an die Geschäftsstelle, ohne Personendaten.

## 10. Notbetrieb ohne Vereins OS

**Auslöser:** Das Vereins OS ist länger nicht nutzbar als in Abschnitt 4.1 je Modul festgelegt, oder der Product Owner erklärt den Notbetrieb früher (z. B. vor einer Frist).

**Grundlage:** die Listen (`listen/`) des letzten wöchentlichen Abzugs. Die Geschäftsstelle meldet sich mit den Zugangsdaten aus Bitwarden im Cloudflare-Dashboard an, lädt sie herunter und öffnet sie in Excel. Die Geschäftsstelle legt eine Arbeitskopie an (Ordner `Notbetrieb JJJJ-MM-TT`) und arbeitet nur in dieser Kopie. Der Abzug selbst bleibt unverändert.

| Modul | Ab | Arbeiten im Notbetrieb |
|---|---|---|
| Materialausleihe (MA) | 1 Werktag | Ausleihen, Rückgaben und Zustand in der Liste „Ausleihen“ eintragen; Belegungsplan als Tabelle weiterführen; Ausleihen seit dem Abzug aus den Übergabezetteln nachtragen; Gebühr und Kaution bar oder per Überweisung. Einträge in der Arbeitskopie werden von Hand nacherfasst, es gibt keinen Rückimport (Q-BK18) |
| Anwesenheitserfassung (EZ) | 3 Werktage | Bis dahin und danach: Trainer:innen notieren Training und Anwesenheit selbst (z. B. Notiz oder Nachricht an sich selbst) und erfassen den Einsatz nach, sobald das Vereins OS wieder läuft (Product Owner 24.12.2026). Die Geschäftsstelle informiert die Trainer:innen über den Ausfall. Bei längerem Ausfall: Anwesenheitsliste je Gruppe aus dem Abzug. Nacherfassung muss vor dem Abschluss der Abrechnung des Halbjahres möglich bleiben [ANNAHME] |
| Finanzen (FI) | 3 Werktage | keine neuen Läufe; bereits erzeugte SEPA-Dateien wie gewohnt bei der Bank einreichen; Auszahlungen verschieben oder auf Grundlage der Liste „Abrechnungen“ von Hand |
| Ehrenamtsmanagement (EA), Gruppen (GR) | 3 Werktage | Auskünfte aus den Listen; Änderungen (neue Teilnehmer:innen, Austritte, Qualifikationen) direkt in der Arbeitskopie eintragen (Abschnitt 5.3a) |
| Planungshilfe Touren und Kurse (TK), Dashboard (DS), Administration (AD), Schnittstellen-Connector (SC) | 1 Woche | warten; dringende Planungen in der bisherigen Form |

**Rückkehr in den Regelbetrieb**

1. Product Owner gibt das Vereins OS wieder frei und nennt den Datenstand (z. B. „Stand Sicherung vom …“).
2. Die Geschäftsstelle erfasst alles nach, was seit diesem Stand im Notbetrieb entstanden ist (Arbeitskopie und Liste „Änderungen“). Eine Liste der nachzuerfassenden Vorgänge wird abgehakt.
3. Die Arbeitskopie wird nach der Nacherfassung gelöscht (Datenschutz), spätestens nach 4 Wochen. [ANNAHME]
4. Änderungen in den Listen Aktive, Gruppen, Teilnehmer:innen und Anwesenheiten werden wieder importiert (Product Owner 31.12.2026, Abschnitt 5.3a). Bis der Rückimport umgesetzt ist (B14) und für alle übrigen Module: von Hand nacherfassen.

## 11. Rollen im Betrieb

| Rolle | Aufgaben |
|---|---|
| Product Owner (zugleich Admin) | Betrieb gesamt: monatlicher Betriebs-Check, Übergabe nach Produktiv, Updates freigeben, Wiederherstellung, Notfallpläne, Konten der Anbieter |
| Geschäftsstelle | wöchentliche Prüfung der Abzüge, Meldung von Störungen, Notbetrieb und Nacherfassung |
| Notfall-Admin (Postfach der Geschäftsstelle) | nur Schutz vor dem Aussperren in der Oberfläche |
| Claude Code | Updates und Korrekturen als Pull Request auf Auftrag; arbeitet nie gegen PROD |
| Vertretung des Product Owners im Betrieb | Mitarbeitende der Geschäftsstelle, mit Zugangsdaten aus Bitwarden und der Anleitung „Betrieb und Notfall“ (Product Owner 24.12.2026); wirksam erst nach B6, B9 und B10 |
| Ansprechperson für Datenpannen | Product Owner (Product Owner 25.12.2026): Bewertung, Meldung an die Aufsichtsbehörde |

## 12. Umsetzungsaufträge

Noch nicht umgesetzt. Jeder Auftrag wird vor der Umsetzung als Story mit Akzeptanzkriterien ausgearbeitet.

| # | Auftrag | Zweck | Vorrang |
|---|---|---|---|
| B1 | Workflow „Betriebs-Check“: läuft am Monatsersten, führt `npm audit` und `npm outdated` aus, vergleicht `produktiv` mit `main`, bereitet das Protokoll mit der Liste aus Abschnitt 6.2 vor; Versand per E-Mail an die Geschäftsstelle nach Prüfung durch den Product Owner | Product Owner sieht monatlich, ob etwas zu tun ist | 1 |
| B2 | Dependabot einschalten: Warnungen, Sicherheitsupdates, monatlich gesammelte Updates für npm und GitHub Actions | Sicherheitslücken zwischen den Betriebs-Checks erkennen | 1 |
| B3 | Teil 1 (Bucket, Lauf, CSV-Tabellen, E-Mail) umgesetzt am 25.12.2026; offen: Listen, jetzt B13. Wöchentliche Abzüge: privaten R2-Bucket (EU) mit Löschregel einrichten (Product Owner), zeitgesteuerter Lauf, CSV-Tabellen und CSV-Listen, Hochladen, E-Mail mit Link (Abschnitt 5.3, BK-R1 bis BK-R8); Übergabe an den Schnittstellen-Connector (neuer Anlass) | Wiederherstellung und Notbetrieb | 1 |
| B13 | Listen für den Notbetrieb erzeugen: Aktive, Gruppen, Teilnehmer:innen, Anwesenheiten, dazu Materialausleihe nur zum Lesen (Abschnitt 5.3a); vorher prüfen, ob Excel-Dateien in der Serverlogik möglich sind | Geschäftsstelle kann sofort weiterarbeiten | 1 |
| B14 | Rückimport der bearbeiteten Listen (Skript für den Admin, ohne Materialausleihe) mit Vergleich, Probelauf und Bericht (BK-R12 bis BK-R16); Probe im Testsystem | Änderungen aus dem Notbetrieb gehen nicht verloren | 1 |
| B4 | Anzeige „letzter Abzug“ und Warnung bei Ausfall (BK-R5) | fehlende Abzüge fallen auf | 2 |
| B5 | Sicherung der Fotos der Materialausleihe (Storage) | Lücke aus Abschnitt 5.2 | 3 |
| B6 | Neuer Teil der Anleitung „Betrieb und Notfall“ in `docs/anleitung/` für Admin und Vertretung: Wiederherstellung aus der Sicherung von Supabase, Wiederherstellung aus den CSV-Tabellen (Skript, erst mit B3), Rollback des Frontends, Übergabe nach Produktiv, monatlicher Betriebs-Check. Diese Abläufe gibt es schon; der Teil kann sofort geschrieben werden. Dazu eine Probe der Wiederherstellung | Vertretung kann handeln; Wiederherstellung ist geübt | 1 |
| B7 | Umgesetzt (25.12.2026, Anstoß über Hetzner seit 31.12.2026). Überwachung der Erreichbarkeit nach Abschnitt 8.1 (Prüfung alle 5 bis 15 Minuten, Alarm nach 30 Minuten) einrichten; vorher Q-BK12 entscheiden | Ausfall wird bemerkt, bevor die Geschäftsstelle ihn meldet | 1 |
| B11 | Täglicher Betriebs-Agent nach Abschnitt 8.2 als geplante Aufgabe einrichten | tägliche Sichtprüfung ohne Handarbeit | 2 |
| B12 | Betriebsstatus in der Oberfläche für den Admin: letzter Lauf je zeitgesteuerter Aufgabe, Stau im Postausgang, letzter Abzug | Störungen ohne Ausfall fallen auf | 2 |
| B8 | GitHub Actions auf Commit festlegen (Befund I-06) | Schutz der Lieferkette | 3 |
| B9 | Notbetrieb in der Anleitung für die Geschäftsstelle (einfache Sprache: wo liegen die Abzüge, was tun je Modul, Nacherfassung); erst mit B13, weil die Anleitung nur beschreibt, was umgesetzt ist | Geschäftsstelle kann ohne Product Owner in den Notbetrieb | 2 |
| B10 | Zugangsdaten aller Konten aus Abschnitt 3.2 in Bitwarden ablegen, Zugriff für die Geschäftsstelle einrichten, Wiederherstellungscodes der zweiten Anmeldestufe mit ablegen (Product Owner, außerhalb des Repositorys) | Vertretung | 1 |

## 13. Annahmen und offene Punkte

**Entschieden (Product Owner 24.12.2026)**

- Kritikalität je Modul nach Abschnitt 4.1; Anwesenheitserfassung von 1 Werktag auf 3 Werktage umgestuft.
- Vertretbarer Datenverlust: 1 Tag.
- Abzüge wöchentlich. Q-BK1 (Fassung v0.4): automatisch im Vereins OS erzeugt, als CSV, abgelegt außerhalb von Supabase (Wunsch: Cloudflare), E-Mail über Brevo nur mit Link. Ersetzt Excel, E-Mail-Anhang, SharePoint und Microsoft Graph aus v0.1 bis v0.3.
- Q-BK4: Zugangsdaten in Bitwarden; die Geschäftsstelle vertritt den Product Owner; Wiederherstellung und Co. kommen in die Anleitung.
- Q-BK3: Der wöchentliche Abzug reicht auch für Materialausleihe und Anwesenheitserfassung; kein täglicher Abzug.

**Offen**

- Q-BK2 (vollständiger Abzug außerhalb von Supabase): mit dem Satz `tabellen/` weitgehend abgedeckt; Rest in Q-BK11.
- Q-BK6 entschieden (Product Owner 25.12.2026): Ansprechperson für Datenpannen ist der Product Owner; Verarbeitungsverzeichnis und Auftragsverarbeitungsverträge sind vollständig. Mit Auftrag B3 kommt der Speicher der Abzüge (Cloudflare R2) im Verarbeitungsverzeichnis dazu.
- Q-BK7 entschieden (Product Owner 25.12.2026): Konto bei Stripe eingerichtet, Anbindung in Produktiv noch nicht.
- Q-BK8 entschieden (Product Owner 25.12.2026): Protokoll des Betriebs-Checks per E-Mail an die Geschäftsstelle.
- Q-BK12 entschieden (Product Owner 25.12.2026): GitHub meldet (Prüfung der Erreichbarkeit, Alarm nach 30 Minuten), der Claude-Agent unterstützt (Abschnitt 8.2a). Kein externer Überwachungsdienst. Ergänzt (Product Owner 31.12.2026): Den Anstoß gibt ein Cronjob bei Hetzner, weil GitHub zeitgesteuerte Läufe zu selten startet; Prüfung und Meldung bleiben in GitHub (Abschnitt 8.1).
- Q-BK13 entschieden (Product Owner 25.12.2026): erste Reaktion bei einem Ausfall werktags binnen 4 Stunden. Zeiten für Teilausfall und Störung sowie „keine Bereitschaft nachts und am Wochenende“ bleiben [ANNAHME].
- Q-BK14 entschieden (Product Owner 25.12.2026): Meldeweg zwischen Geschäftsstelle und Product Owner ist E-Mail. Bei Verdacht auf unbefugten Zugriff ruft die Geschäftsstelle an, sonst Messenger (Abschnitt 8.3). Die Geschäftsstelle informiert Trainer:innen und Referent:innen per E-Mail; keine Telefonlisten.
- Q-BK15 entschieden (Product Owner 31.12.2026): Die Verträge der Teilnehmer:innen stehen mit IBAN in den Listen, auf einem eigenen Blatt. Grund: Sonst lassen sich neue Teilnehmer:innen im Notbetrieb nicht vollständig aufnehmen; die IBAN liegt schon in `tabellen/` im selben Speicher mit denselben Zugängen.
- Q-BK16 entschieden (Product Owner 31.12.2026): Die Liste der Anwesenheiten enthält das laufende und das vorige Halbjahr, damit sie Anfang Januar und Anfang Juli nicht fast leer ist.
- Q-BK17 entschieden (Product Owner 31.12.2026): Den Rückimport führt zuerst der Admin per Skript aus, wie bei den Altdaten; eine Oberfläche für die Geschäftsstelle nur bei Bedarf.
- Q-BK18 entschieden (Product Owner 31.12.2026): Die Materialausleihe (höchste Ausfallzeit 1 Werktag) bekommt mit B13 Listen für Ausleihen und Bestand, nur zum Lesen, ohne Rückimport. Weitere Module bekommen vorerst keine Listen.
- Q-BK9 entfällt: Die E-Mail enthält nur noch den Link.
- Q-BK10 entschieden (Product Owner 24.12.2026): kein eigener Zugriffsschutz und kein Worker; Zugriff über das Cloudflare-Konto mit Zugangsdaten aus Bitwarden.
- Q-BK11 und Q-BK5 entschieden (Product Owner 24.12.2026): Die Tabellen enthalten alle Daten, auch Bankverbindungen und Hinweise zu Unverträglichkeiten, für Product Owner und Geschäftsstelle. Begründung: Der Verlust der Angaben wiegt schwerer; erfasst sind Unverträglichkeiten, keine Krankheiten. Hinweis: Auch Unverträglichkeiten sind Gesundheitsdaten nach Art. 9 DSGVO; die Ablage bei Cloudflare gehört ins Verarbeitungsverzeichnis (Q-BK6).
- Hinweis zu Q-BK4: Eine Wiederherstellung aus der Sicherung sind wenige Schritte im Dashboard von Supabase und mit Anleitung für die Geschäftsstelle machbar. Ein Neuaufbau nach Verlust des Projekts (Abschnitt 5.4) ist es nicht; dafür braucht die Vertretung technische Hilfe. [ANNAHME]
- Prüfung der Anleitung (v5.10, 24.12.2026): Sie enthält nichts zu Wiederherstellung, Abzügen, Störungen oder Notbetrieb; nur den Notfall-Admin als Schutz vor dem Aussperren.

**Annahmen** (im Text mit [ANNAHME] markiert): Ziel Wiederherstellung 3 Werktage; keine zugesicherte Verfügbarkeit der Anbieter; Aufbewahrung 8 Abzüge; Inhalt der Listen je Modul; Schlüsselwechsel halbjährlich; Fristen für Updates; Löschung der Arbeitskopie nach 4 Wochen; Umsetzung der Listen und des Rückimports nach Abschnitt 5.3a; Ablage der Exportdateien von Finanzen im SharePoint.
