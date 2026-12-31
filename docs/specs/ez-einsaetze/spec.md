# Spec: Anwesenheitserfassung (EZ)

Version: 0.10 · Status: v0.5 Ready (freigegeben am 24.10.2026) · Nachtrag v0.6 (Finanzen) Ready (freigegeben am 26.10.2026; Annahmen werden bei der Abnahme bestätigt) · Nachtrag v0.7 (Planungshilfe, Abrechnungsart) Ready (26.10.2026) · Nachtrag v0.8 (Import der Anwesenheiten 2026) Ready (26.12.2026) · Nachtrag v0.9 (Import auch für 2025) Ready (31.12.2026) · Nachtrag v0.10 (Rolle beim Import) Ready (31.12.2026) · Stand: 31.12.2026 · Product Owner: Toni Werner
Stories: docs/specs/ez-einsaetze/02-stories.md (US-EZ-01 bis US-EZ-23, v0.6)
Grundlage: 00-steckbrief.md v0.8, 01-erhebung.md v0.4 (R1–R12), 02-stories.md v0.4 (R13–R18, R22–R27), glossar.md v1.6, rollen.md v1.0, tech-stack.md v0.6, spec.md Administration v0.9.5 mit Nachtrag v0.8.2 (R30, R43–R45, R45a, `ea_person_names`, `ea_search_active_persons`, `ez_person_visible`, `ea_create_volunteer`, `ad_locations`), Gruppen spec.md v0.3.1 (R19, `GR_TRAINING_TIME_WEEKDAY_EXISTS`) und 02-stories.md v0.7 (US-GR-19 `gr_group_roster`, US-GR-20 `gr_my_groups`, US-GR-19 AK8 `gr_groups_for_attendance`), Übergaben an Finanzen v1.6, Ehrenamtsmanagement v1.2 und Gruppen v1.0, Übergabe aus dem Ehrenamtsmanagement v1.0 (`ea-ehrenamt/uebergabe-anwesenheitserfassung.md`), Übergabe aus der Planungshilfe Touren und Kurse v1.2 (`tk-touren-kurse/uebergabe-anwesenheitserfassung.md`; Gegenstück spec.md TK v0.2 R9, R15, T13)
Änderungen v0.10 (31.12.2026, Entscheidung des Product Owners): Die Funktionen in Gruppen sind in PROD erst ab dem 23.12.2026 eingetragen. Beim Import zählt deshalb ohne am Datum gültige Funktion die zeitlich nächste Funktion der Person in dieser Gruppe; Vertretung ist nur, wer dort nie eine Funktion hatte. Der Prüfbericht nennt jede Vertretung einmal je Gruppe und Person (Abschnitt 7a, T36).
Änderungen v0.9 (31.12.2026, Entscheidungen des Product Owners nach dem ersten Probelauf): Der Import übernimmt auch die Anwesenheiten **2025** (Vorjahresvergleich im Dashboard). Gruppe **„Ohne feste Gruppe“** für Fahrten mit Kindern aus mehreren Gruppen; dort und beim Kader werden die Kinder in allen Gruppen gesucht. Schreibweisen „Ausbildungsfahrt (mehrtägig)“ und „vor 16:00 Uhr“; doppelte ID in der Datei = Fehler; echte Datei nur gegen PROD (Abschnitt 7a).
Änderungen v0.8 (26.12.2026, **Nachtrag Import der Anwesenheiten 2026**; Entscheidungen des Product Owners vom 25./26.12.2026 im Entwurf `entwurf-iteration-1.md` Teil C, C-1 bis C-8, Q3, Q4a–Q4f): Die Anwesenheiten 2026 aus der Forms-Excel werden per Skript übernommen (bisher „keine Übernahme“). Neu: Spalten `ez_events.forms_id` und `settled_outside` (Kennzeichen „außerhalb abgerechnet“, Stichtag 30.11.2026), Sperre R35, `ez_settlement_basis` ohne diese Einsätze (R33), ehemalige Teilnehmer:innen nur mit Vorname und Platzhalter „(ehemalig)“ (Tabelle `ez_import_former_persons`), Importfunktion `ez_import_events` und Skript `scripts/ez-import/` (Abschnitt 7a); Tasks T29–T34.
Änderungen v0.7 (26.10.2026, **Nachtrag Planungshilfe**, Übergabe specs/tk-touren-kurse/uebergabe-anwesenheitserfassung.md v1.3 Punkt 10; Entscheidung Product Owner 26.10.2026): `ez_upsert_planned_event` erhält `p_remuneration_kind_code`; die Planungshilfe übergibt bei Gemeinschaftstouren die Abrechnungsart „Gemeinschaftstour“, weil die Vorbelegung der Einsatzart Tour („Mehrtageskurse, Führungstouren, Trainingslager“) dafür nicht passt (R26a).
Änderungen v0.6 (26.10.2026, **Nachtrag Finanzen**, Übergabe specs/fi-finanzen/uebergabe-anwesenheitserfassung.md v1.3, Z1–Z5; auf Auftrag des Product Owners im Chat Finanzen eingearbeitet): **Abrechnungsart am Einsatz** (`ez_events.remuneration_kind_id`, vorbelegt aus der Einsatzart über `ad_remuneration_default_at`, wählbar von allen, die den Einsatz anlegen bzw. ändern dürfen, „keine Vergütung“ möglich; R32); **Lesefunktion für Finanzen** `ez_settlement_basis` und `ez_climbing_points_report` auch mit FI-Rechten (R33); **Sperre abgerechneter Einsätze** über die Platzhalter `fi_attendance_locked` und `fi_event_locked` (R34, `EZ_SETTLED`); entschieden: Löschfrist 5 Jahre auch für abgerechnete Einsätze (Q4), Beginn und Ende mehrtägiger Einsätze bleiben optional, Lehreinheiten erfasst Finanzen (Iteration 1); Stories US-EZ-24, US-EZ-25; Tasks T22–T28. Voraussetzung: Administration Nachtrag v0.10 (T68–T72).
Änderungen v0.5: Status Ready (Product Owner 24.10.2026). Voraussetzungen erfüllt: Administration Nachtrag v0.8.2 umgesetzt (Migrationen `…26000100` bis `…26000400`, A9 als R45a), Gruppen v0.3.1 umgesetzt (höchstens eine Trainingszeit je Gruppe und Wochentag, Migration `…27000100`). Angeglichen an die Administration: Reaktivieren auch für Personen ohne Ehrenamtsstatus (R31, R45a AD); `created_in = 'EA'` statt `'EZ'`, wenn der Nutzer passende Rechte im Ehrenamtsmanagement hat (AD v0.8.2); fremdes Referat meldet `EA_RELATION_FOREIGN_REFERAT`. Übergaben an Administration und Gruppen erledigt.
Änderungen v0.4: Neue Annahmen der v0.3 bestätigt (Gruppen einer Wettkampfbetreuung im selben Referat, Referat bei Kurs und Tour änderbar, kein Häkchen beim Reaktivieren); Reaktivieren auch referatsübergreifend (Product Owner 24.10.2026).
Änderungen v0.3: Annahmen mit dem Product Owner durchgegangen (24.10.2026): bestätigt außer Nr. 1, 2, 7, 9 der Liste. Geändert: Wettkampfbetreuung mit einer oder mehreren Gruppen (Tabelle `ez_event_groups`, R30); Referat bei Einsätzen ohne Gruppe nach dem Speichern änderbar (R19); ruhende und ausgeschiedene Personen beim Arbeitseinsatz direkt wieder aktiv eintragen (`ez_reactivate_helper`, R31, Übergabe an die Administration v1.4 A9); bei mehreren eigenen Gruppen keine Vorauswahl (R18). Q1 (eigene Aktion „freigeben“) und Q2 (je Modul erweitern) aus dem Querschnitts-Check der Administration entschieden; Q1 betrifft die Anwesenheitserfassung nicht.
Änderungen v0.2: Übergabe aus dem Ehrenamtsmanagement v1.0 eingearbeitet (Product Owner 24.10.2026): Pflicht-Häkchen „Person informiert“ nach Art. 13 DSGVO beim Anlegen neuer Personen im Arbeitseinsatz, Bestätigung wird gespeichert (Tabelle `ez_privacy_confirmations`, R29, `EZ_PRIVACY_NOT_CONFIRMED`); Text und Link [OFFEN]. Abgleich mit dem Forms-Formular (Product Owner 24.10.2026): Training ohne Uhrzeit (R28, Dauer aus der Trainingszeit der Gruppe); Beginn und Ende mehrtägiger Einsätze optional (R4); mindestens eine Teilnehmer:in auch bei Fahrten, Trainingslager und Wettkampfbetreuung (R5); Einsatzart heißt Wettkampfbetreuung (glossar.md v1.6); `EZ_END_TIME` entfällt. Übergabe der Planungshilfe Touren und Kurse v1.2 eingearbeitet, Entscheidungen des Product Owners vom 24.10.2026: Kurs, Tour und Trainingslager im MVP freigeschaltet und auch von Hand anlegbar; Kurs und Tour ohne Gruppe, nur mit Trainer:innen und Helfer:innen (keine Teilnehmenden); Trainingslager wie Mehrtagesfahrt; Titel 1–90 Zeichen für alle Einsatzarten; Stand „abgesagt“ für alle Einsatzarten mit Grund, durch Nutzer mit Schreibrecht, zurücknehmbar, nur ohne anwesende Personen; Einsätze aus der Planungshilfe: Kopf, Absage und Löschen nur über die Planungshilfe, in der Anwesenheitserfassung nur die Anwesenheit. Neu: Spalten `tk_plan_id`, `cancelled_*`, `ez_attendances.from_plan`; Funktionen `ez_cancel_event`, `ez_restore_event`, `ez_upsert_planned_event`, `ez_cancel_planned_event`, `ez_planned_event_state`; Regeln R22–R27; Tasks T18–T21.
Änderungen v0.1: Erster Entwurf.

**Voraussetzungen für die Umsetzung (erfüllt am 24.10.2026):** Administration Nachtrag v0.8.2 (Datenbank: AD tasks.md T111–T119) und Gruppen bis US-GR-20 einschließlich v0.3.1 (eine Trainingszeit je Wochentag) sind auf `main`. Noch offen in der Administration, aber kein Hindernis für Plan und Datenbank: Oberfläche für EZ-Rechte und Reichweite „Referat“ (AD T120) und das Ausrollen nach TEST (AD T121) – beides vor der Abnahme der Anwesenheitserfassung in TEST (T17) nötig. Die Anwesenheitserfassung legt keine Tabellen oder Funktionen anderer Module an; sie ersetzt nur den Platzhalter `ez_person_visible` (gleiche Signatur). Die Anbindung der Planungshilfe Touren und Kurse (T19–T21) wird erst zusammen mit TK T13 umgesetzt, weil sie `tk_can_write` der Planungshilfe nutzt; bis dahin bleibt `tk_plan_id` leer.

## 1. Ziel und Scope

**Ziel:** Trainings, Fahrten, Wettkampfbetreuungen, Arbeitseinsätze, Kurse, Touren und Trainingslager mit Anwesenheit zentral und mobil erfassen; Ablösung der Forms-Erfassung durch Geschäftsstelle und Referent:innen. Erfolg: Geschäftsstelle und Referent:innen erfassen in PROD ein Training mit Anwesenheit auf dem Telefon in unter 1 Minute; Finanzen kann später alle Daten für die Trainerabrechnung lesen (Übergabe F1), ohne dass etwas nacherfasst werden muss.

**Im Scope (MVP):**
- Einsatzarten Training, Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt (ein- oder mehrtägig), Wettkampfbetreuung (ein- oder mehrtägig), Arbeitseinsatz, Kurs (ein- oder mehrtägig), Tour (ein- oder mehrtägig), Trainingslager (mehrtägig).
- Anwesenheit je Einsatz mit Rolle (Trainer:in, Helfer:in, Teilnehmer:in) und Stand (eingetragen, anwesend, nicht erschienen); Vorbelegung aus der Gruppe zum Stichtag; Vertretungen; Probetrainings (nur Vorname); Bemerkung. Bei Kurs und Tour nur Trainer:innen und Helfer:innen.
- Organisierende Person bei Fahrten, Trainingslager, Kurs und Tour aus allen Aktiven per Suche.
- Neue Personen beim Arbeitseinsatz anlegen (Aktive, Funktion Helfer:in).
- Korrigieren; Absagen mit Grund und Absage zurücknehmen (alle Einsatzarten); Löschen nur durch die Geschäftsstelle.
- Übernahme von Kursen und Touren aus der Planungshilfe Touren und Kurse: Anlegen, Aktualisieren und Absagen des Einsatzes durch die Planungshilfe; Lesefunktion für den Stand „durchgeführt“ (umgesetzt mit TK T13).
- Liste mit Filtern; Lesen für Admin (und Vorstand, wenn der Admin „lesen“ vergibt).
- Kontrollliste Punktekonto Kletterhalle.
- Warnung bei doppelter Erfassung; Eingaben bleiben bei fehlgeschlagenem Speichern erhalten.
- Vorschlag der eigenen Gruppe (R18).

**Nicht im Scope:**
- Teilnehmende bei Kurs und Tour (Anmeldung und Teilnehmerliste in Yolawo; Product Owner 24.10.2026).
- Lehreinheiten bei Kursen (Erfassung offen, Übergabe an Finanzen).
- Erfassung durch Gruppenleitungen und Trainer:innen mit eigenem Zugang und Reichweite „Gruppe“ (Iteration 1); Ablösung des Forms-Formulars für sie.
- Berechnung von Vergütung, Abrechnungsdokumente, Sperre nach Abgabe des Halbjahres (Finanzen).
- Planung und Kalkulation von Kursen und Touren (Planungshilfe Touren und Kurse); Anmeldung von Fahrten (eigene Spezifikation, Product Owner 24.10.2026).
- Auswertungen auf Gruppenebene, Betreuungsschlüssel (Iteration 2); Einsatzhistorie je Person (Ehrenamtsmanagement, Iteration 2).
- Erwachsenenfahrten; Ausfallzeiten (Ferien); Abschalttermin des Forms-Formulars. (v0.8, v0.9: Die Anwesenheiten 2025 und 2026 aus der Forms-Excel werden übernommen, Abschnitt 7a.)
- QR-Code-Check-in; Offline-Erfassung; Export; Löschlauf nach Frist.

## 2. Datenmodell

Konventionen nach tech-stack.md: Schema `public`, Präfix `ez_`, snake_case, RLS auf jeder Tabelle. Datum und Uhrzeit sind lokale Werte (Europe/Berlin) ohne Zeitzone (`date`, `time`). Audit-Spalten `*_by` = `auth.uid()`, per Default bzw. Trigger, nie vom Frontend.

Typen:
- `ez_event_kind`: `training` (Training), `day_trip` (Tagesausflug), `multi_day_trip` (Mehrtagesfahrt), `training_trip` (Ausbildungsfahrt), `competition` (Wettkampfbetreuung), `work_assignment` (Arbeitseinsatz), `course` (Kurs), `tour` (Tour), `training_camp` (Trainingslager). Alle im MVP anlegbar (Product Owner 24.10.2026); der Check `ez_events_kind_mvp` entfällt.
- `ez_span`: `single` (eintägig), `multi` (mehrtägig).
- `ez_day_category`: `under_8h` (unter 8 Stunden), `at_least_8h` (mindestens 8 Stunden).
- `ez_role`: `trainer` (Trainer:in), `helper` (Helfer:in), `participant` (Teilnehmer:in).
- `ez_attendance_status`: `registered` (eingetragen), `present` (anwesend), `absent` (nicht erschienen).

### ez_events (Einsatz)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| kind | ez_event_kind | ja | – | Einsatzart; nach Anlage nicht änderbar (R19) |
| span | ez_span | ja | – | Training, Tagesausflug: immer `single`; Mehrtagesfahrt, Trainingslager: immer `multi`; Ausbildungsfahrt, Wettkampfbetreuung, Arbeitseinsatz, Kurs, Tour: wählbar (Check) |
| referat_id | uuid | ja | – | FK ea_referate(id). Bei Einsätzen mit Gruppe vom Trigger aus der Gruppe gesetzt (Stand bei Anlage); bei Arbeitseinsatz, Kurs und Tour gewählt (aus der Planungshilfe: Referat der Planung). Nach Anlage nicht änderbar (R19) |
| group_id | uuid | nein | null | FK gr_groups(id) on delete restrict. Pflicht bei allen Einsatzarten außer Arbeitseinsatz, Kurs und Tour; dort null (Check). Nach Anlage nicht änderbar (R19) |
| title | text | nein | null | getrimmt, 1–90 Zeichen (Product Owner 24.10.2026); Pflicht außer bei Training; bei Training null (Check) |
| organizer_person_id | uuid | nein | null | FK ea_persons(id) on delete restrict. Pflicht bei Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Trainingslager, Kurs, Tour; sonst null (Check). Beim Setzen Ehrenamtsstatus „aktiv“ (R11) |
| start_date | date | ja | – | Datum (Training, eintägig) bzw. Startdatum (mehrtägig); Stichtag für die Anwesenheitsliste (R16) |
| start_time | time | nein | null | mehrtägig: Abfahrt am Startort, optional; Training und eintägig: null (R3, R28) |
| end_date | date | nein | null | nur mehrtägig, Pflicht, > start_date (R2) |
| end_time | time | nein | null | mehrtägig: Rückkehr am Startort, optional; Training und eintägig: null |
| day_category | ez_day_category | nein | null | Pflicht bei eintägigen Einsätzen außer Training; sonst null |
| location_id | uuid | nein | null | FK ad_locations(id) on delete restrict. Pflicht bei Training; sonst null |
| remark | text | nein | null | Bemerkung, getrimmt, leer → null, max. 500 Zeichen |
| client_request_id | uuid | ja | – | vom Frontend je Formular erzeugt (bei Einsätzen aus der Planungshilfe von `ez_upsert_planned_event`); unique; Schutz gegen doppeltes Speichern (US-EZ-18) |
| tk_plan_id | uuid | nein | null | Planung der Planungshilfe Touren und Kurse, aus der der Einsatz erzeugt wurde; unique, wenn gesetzt; nur bei Kurs und Tour (Check); nur von `ez_upsert_planned_event` gesetzt, nie änderbar. Kein FK auf `tk_plans`, damit die Migration nicht von der Planungshilfe abhängt (wie `tk_plans.ez_event_id`) |
| remuneration_kind_id | uuid | nein | null | **neu v0.6 (Z1):** Abrechnungsart, FK ad_remuneration_kinds(id) on delete restrict; null = „keine Vergütung“. Beim Anlegen vorbelegt mit `ad_remuneration_default_at(kind, span, start_date)`, wählbar; nur aktive Abrechnungsarten neu wählbar (R32). Bestehende Einsätze erhalten per Migration die Vorbelegung ihrer Einsatzart (T22) |
| cancelled_at / cancelled_by / cancelled_by_person_id | timestamptz / uuid / uuid | nein | null | abgesagt am / von; gesetzt von `ez_cancel_event` bzw. `ez_cancel_planned_event`, geleert von `ez_restore_event` (R22) |
| cancel_reason | text | nein | null | Grund der Absage, getrimmt, 1–500 Zeichen; Pflicht genau dann, wenn `cancelled_at` gesetzt ist (Check) |
| forms_id | text | nein | null | **neu v0.8:** Zeilen-ID aus der Forms-Excel bei importierten Einsätzen (Abschnitt 7a); unique, wenn gesetzt; 1–50 Zeichen; nur `ez_import_events` setzt sie |
| settled_outside | boolean | ja | false | **neu v0.8:** „außerhalb abgerechnet“ (Import, Datum ≤ Stichtag); Sperre R35; nicht in `ez_settlement_basis` (R33) |
| created_at / created_by | timestamptz / uuid | ja / ja | now() / auth.uid() | erfasst am / von (R9); beim Import `00000000-0000-0000-0000-000000000000` (kein Nutzer) |
| created_by_person_id | uuid | nein | – | FK ea_persons(id); vom Trigger über `ad_accesses.auth_user_id` gesetzt; für die Anzeige „erfasst von“ |
| updated_at / updated_by / updated_by_person_id | timestamptz / uuid / uuid | nein | – | geändert am / von; vom Trigger gesetzt |

Check `ez_events_shape` (R1–R3, je Einsatzart; „leer“ = null):

| Einsatzart | span | group_id | title | organizer | start_time / end_time | end_date | day_category | location_id |
|---|---|---|---|---|---|---|---|---|
| training | single | Pflicht | leer | leer | leer (R28) | leer | leer | Pflicht |
| day_trip | single | Pflicht | Pflicht | Pflicht | leer | leer | Pflicht | leer |
| multi_day_trip | multi | Pflicht | Pflicht | Pflicht | optional | Pflicht, > start_date | leer | leer |
| training_trip | single oder multi | Pflicht | Pflicht | Pflicht | wie day_trip bzw. multi_day_trip | | | leer |
| competition | single oder multi | Pflicht (erste Gruppe); weitere Gruppen in `ez_event_groups` (R30) | Pflicht | leer | wie day_trip bzw. multi_day_trip | | | leer |
| work_assignment | single oder multi | leer | Pflicht | leer | wie day_trip bzw. multi_day_trip | | | leer |
| training_camp | multi | Pflicht | Pflicht | Pflicht | optional | Pflicht, > start_date | leer | leer |
| course | single oder multi | leer | Pflicht | Pflicht | wie day_trip bzw. multi_day_trip | | | leer |
| tour | single oder multi | leer | Pflicht | Pflicht | wie day_trip bzw. multi_day_trip | | | leer |

v0.8: Bei importierten Einsätzen (`forms_id` gesetzt) darf `organizer_person_id` auch dort leer sein, wo sie sonst Pflicht ist (Organisator in Forms nicht zuordenbar, C4).

Indizes: `(start_date desc)`, `(referat_id, start_date desc)`, `(group_id, start_date desc)`, `(location_id, start_date) where kind = 'training'`, unique `(client_request_id)`, unique `(tk_plan_id) where tk_plan_id is not null`.

### ez_event_groups (weitere Gruppen einer Wettkampfbetreuung, R30)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| event_id | uuid | ja | – | FK ez_events(id) on delete cascade; nur Einsätze `kind = 'competition'` (Prüfung in `ez_save_event`) |
| group_id | uuid | ja | – | FK gr_groups(id) on delete restrict; nicht gleich `ez_events.group_id`; Referat gleich dem Referat des Einsatzes |

PK `(event_id, group_id)`. Lesen wie `ez_attendances` (Einsatz lesbar); geschrieben nur von `ez_save_event`; nach dem Speichern nicht änderbar (wie die erste Gruppe, R19).

### ez_attendances (Anwesenheit)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| event_id | uuid | ja | – | FK ez_events(id) on delete cascade |
| person_id | uuid | ja | – | FK ea_persons(id) on delete restrict; nur `kind = 'human'` |
| role | ez_role | ja | – | Rolle in diesem Einsatz; Teilnehmer:in nur bei Einsätzen mit Gruppe |
| status | ez_attendance_status | ja | 'present' | `registered` nur bei Arbeitseinsatz, Kurs und Tour (R21) |
| is_substitute | boolean | ja | false | vom System gesetzt: Trainer:in/Helfer:in ohne gültige Funktion in der Gruppe am Stichtag (Vertretung); bei Einsätzen ohne Gruppe immer false |
| from_plan | boolean | ja | false | vom System gesetzt: Person kommt aus der Planung der Planungshilfe (`ez_upsert_planned_event`); in der Anwesenheitserfassung ergänzte Personen haben false (R25) |
| created_at / created_by, updated_at / updated_by | | | | Audit |

Unique `(event_id, person_id)` (R17). Index `(person_id)` (für spätere Einsatzhistorie und Löschprüfung).

Bei Training, Fahrten, Trainingslager und Wettkampfbetreuung werden nur angekreuzte Personen gespeichert (Status `present`). Nicht angekreuzte Personen der Gruppe erscheinen nicht in der Tabelle. Bei Arbeitseinsatz, Kurs und Tour werden Personen eingetragen und ihr Stand bestätigt.

### ez_trial_participants (Probetraining)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| event_id | uuid | ja | – | FK ez_events(id) on delete cascade |
| first_name | text | ja | – | nur Vorname, getrimmt, 1–30 Zeichen (R6) |
| created_at / created_by | timestamptz / uuid | ja | now() / auth.uid() | |

Probetrainings nur beim Training (bestätigt 24.10.2026).

### ez_privacy_confirmations (Bestätigung „Person informiert“, R29)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| id | uuid | ja | gen_random_uuid() | PK |
| person_id | uuid | ja | – | FK ea_persons(id) on delete cascade; die beim Arbeitseinsatz neu angelegte Person |
| event_id | uuid | nein | – | FK ez_events(id) on delete set null; Arbeitseinsatz, bei dem die Person angelegt wurde (bleibt als Nachweis, auch wenn der Einsatz gelöscht wird) |
| notice_version | text | ja | – | Kennung der Datenschutzhinweise, auf die hingewiesen wurde (z. B. Stand-Datum), aus der Konfiguration des Frontends; 1–50 Zeichen [ANNAHME] |
| confirmed_at / confirmed_by / confirmed_by_person_id | timestamptz / uuid / uuid | ja / ja / nein | now() / auth.uid() / – | bestätigt am / von; vom System gesetzt |

Nur `ez_create_helper` schreibt (keine Grants für Insert/Update/Delete). Lesen per RLS nur mit „EZ verwalten“ (`ez_can_delete()`). Gelöscht wird die Bestätigung mit der Person (Löschfrist der Person, rollen.md).

### ez_import_former_persons (ehemalige Teilnehmer:innen aus dem Import, neu v0.8)

| Spalte | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| person_id | uuid | ja | – | PK, FK ea_persons(id) on delete cascade; Person nur mit Vorname und Nachname „(ehemalig)“ |
| group_id | uuid | ja | – | FK gr_groups(id) on delete restrict; Gruppe aus Forms |
| name_key | text | ja | – | Vorname aus Forms, klein geschrieben, getrimmt |
| created_at | timestamptz | ja | now() | |

Unique `(group_id, name_key)`. Nur `ez_import_events` schreibt. Lesen per RLS nur mit „EZ verwalten“. Zweck: Wiederfinden der Person bei einem weiteren Lauf und Löschfrist (5 Jahre nach der letzten Anwesenheit, C-5; das Löschen kommt mit der allgemeinen Löschung der Einsätze, Abschnitt 11).

### Views (security_invoker = true)

- `ez_v_events`: alle Spalten von `ez_events` plus `is_cancelled` (`cancelled_at is not null`), Anzahl `present` je Rolle, Anzahl `registered` und `absent` sowie Anzahl Probetrainings. Gruppen- und Ortsnamen ergänzen `ez_list_events` und `ez_get_event`, weil `gr_groups` für Nutzer der Anwesenheitserfassung nicht direkt lesbar ist.

### Funktionen (security definer, fester `search_path`, Grants nur an `authenticated`)

Rechte (R13, R14; zentrale Stelle, damit Iteration 1 die Reichweite „Gruppe“ nur hier ergänzt):
- `ez_can_read(p_referat uuid) returns boolean` – stable: `ad_has_level('EZ','read') or p_referat = any(ad_my_referate('EZ','read'))`.
- `ez_can_write(p_referat uuid) returns boolean` – stable: `ad_has_level('EZ','edit') or p_referat = any(ad_my_referate('EZ','edit'))`.
- `ez_can_delete() returns boolean` – stable: `ad_has_level('EZ','manage')`.

Sichtbarkeit von Namen:
- `ez_person_visible(p_person uuid) returns boolean` – ersetzt den Platzhalter der Administration (`create or replace`, gleiche Signatur): wahr, wenn die Person in einem für den Nutzer lesbaren Einsatz (`ez_can_read(referat_id)`) als Anwesenheit, organisierende Person, `created_by_person_id` oder `updated_by_person_id` vorkommt. Abweichung von der Beschreibung in spec.md AD v0.8 (dort zusätzlich Gruppen und Aktive der Referate): nicht nötig, weil Namen vor dem Speichern über `gr_group_roster` und `ea_search_active_persons` kommen (Datensparsamkeit).

Sperre durch Finanzen (neu v0.6, Z3, R34):
- `fi_attendance_locked(p_attendance uuid) returns boolean` und `fi_event_locked(p_event uuid) returns boolean` – Platzhalter, liefern `false`; die erste Migration von Finanzen ersetzt sie mit derselben Signatur (spec.md FI Abschnitt 2). Die Anwesenheitserfassung legt sie an, damit ihre Schreibfunktionen sie schon jetzt aufrufen; security definer, stable, Grants an `authenticated`.

Lesen:
- `ez_list_events(p_from date, p_to date, p_referat uuid default null, p_group uuid default null, p_kind ez_event_kind default null, p_limit int default 50, p_offset int default 0) returns setof (…)` – Zeilen aus `ez_v_events`, für die `ez_can_read` gilt, plus `group_name` (bei mehreren Gruppen „Gruppe A + Gruppe B“); Filter auf start_date (bei mehrtägigen zählt der Beginn); Sortierung start_date desc, start_time desc; p_limit 1–200. Zusätzlich `total_count` je Zeile (für Paginierung). Abgesagte Einsätze sind enthalten und an `is_cancelled` erkennbar (R22).
- `ez_get_event(p_id uuid) returns jsonb` – Einsatz mit Gruppenname (bei Wettkampfbetreuung alle Gruppen, R30), Ortsname, Absage (abgesagt am, von, Grund), Kennzeichen „aus der Planungshilfe“ (`tk_plan_id is not null`), Anwesenheiten (id, person_id, role, status, is_substitute, from_plan), Probetrainings; Fehler `EZ_NOT_FOUND`, wenn nicht vorhanden oder nicht lesbar (keine Unterscheidung, damit keine Existenz verraten wird). Namen holt das Frontend über `ea_person_names`. **v0.6:** zusätzlich `remuneration_kind_id` mit Bezeichnung, `is_settled` = `fi_event_locked(id)` und je Anwesenheit `is_settled` = `fi_attendance_locked(id)` (R34).
- `ez_climbing_points_report(p_location uuid, p_from date, p_to date) returns setof (event_id uuid, start_date date, group_name text, participants_present int, trial_count int)` – nur nicht abgesagte Trainings am Ort mit `has_climbing_points = true` und lesbarem Referat **oder (v0.6) mit `ad_has_level('FI','manage')` alle Trainings am Ort**; keine Namen (US-EZ-16; Finanzen US-FI-17).
- `ez_settlement_basis(p_from date, p_to date, p_referate uuid[] default null) returns setof (event_id uuid, attendance_id uuid, kind ez_event_kind, span ez_span, remuneration_kind_id uuid, referat_id uuid, group_id uuid, group_name text, title text, organizer_person_id uuid, start_date date, start_time time, end_date date, end_time time, day_category ez_day_category, training_minutes int, person_id uuid, role ez_role, tk_plan_id uuid)` – **neu v0.6 (Z2, R33):** erlaubt nur mit `ad_has_level('FI','read')` (Reichweite alle), sonst `EZ_FORBIDDEN`; unabhängig von EZ-Rechten. Je Anwesenheit mit Stand `present` und Rolle `trainer` oder `helper` an nicht abgesagten Einsätzen mit `remuneration_kind_id is not null` und `start_date` zwischen p_from und p_to (bei p_referate nur diese Referate). `group_id`/`group_name` = erste Gruppe (`ez_events.group_id`); `training_minutes` = Dauer der Trainingszeit der Gruppe am Wochentag von `start_date` (`gr_training_times`, gültig am Datum; null ohne Trainingszeit; nur bei Training). Keine Teilnehmer:innen, keine Namen. Fehler `EZ_LOCATION_NO_POINTS`, wenn der Ort das Kennzeichen nicht hat.

Schreiben (direkte Insert/Update/Delete auf `ez_`-Tabellen sind für `authenticated` nicht erlaubt; alle Schreibvorgänge laufen über diese Funktionen):
- `ez_save_event(p_event jsonb, p_attendances jsonb, p_trials jsonb, p_confirm_duplicate boolean default false) returns uuid` – legt an (ohne `id`) oder ändert (mit `id`), in einer Transaktion:
  1. Rechte: Anlegen nur mit `ez_can_write(referat)`; das Referat ist bei Einsätzen mit Gruppe das Referat der Gruppe (über `gr_groups_for_attendance`), sonst `p_event.referat_id`. Ändern nur, wenn `ez_can_write` für das gespeicherte Referat gilt; wird bei einem Einsatz ohne Gruppe das Referat geändert (R19), zusätzlich `ez_can_write` für das neue Referat. Sonst `EZ_FORBIDDEN`.
  1a. Wettkampfbetreuung: `p_event.additional_group_ids` (0–n) nur bei `competition` (`EZ_KIND_NOT_ALLOWED`); jede Gruppe aus `gr_groups_for_attendance` mit dem Referat der ersten Gruppe (`EZ_GROUP_REFERAT_MISMATCH`, „Alle Gruppen müssen zum selben Referat gehören.“); nur beim Anlegen (R19).
  2. Idempotenz: existiert ein Einsatz mit gleicher `client_request_id`, gibt die Funktion dessen id zurück, ohne zu schreiben (US-EZ-18 AK2).
  3. Unveränderliche Felder beim Ändern: kind, group_id, weitere Gruppen, bei Einsätzen mit Gruppe auch referat_id → `EZ_FIELD_LOCKED` (R19). `span` (eintägig/mehrtägig) bleibt änderbar; die Form wird erneut geprüft. Abgesagter Einsatz → `EZ_EVENT_CANCELLED` (R22). Einsatz aus der Planungshilfe (`tk_plan_id` gesetzt): jede Änderung an Feldern von `ez_events` außer `remark` und `remuneration_kind_id` → `EZ_TK_MANAGED` (R25; v0.6). **v0.6 (R34):** Ist `fi_event_locked(id)`, dann lehnt die Funktion jede Änderung an `start_date`, `start_time`, `end_date`, `end_time`, `day_category`, `span`, `remuneration_kind_id` und `organizer_person_id` ab → `EZ_SETTLED`.
  3a. **v0.6 (R32):** Abrechnungsart: fehlt der Schlüssel `remuneration_kind_id` in `p_event` beim Anlegen, setzt die Funktion `ad_remuneration_default_at(kind, span, start_date)`; ist er vorhanden (auch null = keine Vergütung), gilt der übergebene Wert. Neu gewählte Abrechnungsart muss aktiv sein → `EZ_REMUNERATION_INACTIVE`.
  4. Form nach `ez_events_shape`, Längen, R2 → Fehlercodes aus Abschnitt 5.
  5. Ort aktiv (nur bei Anlage oder Änderung des Orts) → `EZ_LOCATION_INACTIVE` (R12).
  6. Organisierende Person mit Ehrenamtsstatus „aktiv“ (nur bei Anlage oder Änderung) → `EZ_ORGANIZER_NOT_ACTIVE` (R11).
  7. Anwesenheiten (`p_attendances`: Liste von {person_id, role, status}) ersetzen die gespeicherten vollständig (fehlende werden gelöscht, vorhandene aktualisiert, neue angelegt). Prüfungen: R17 (`EZ_DUPLICATE_PERSON`); Teilnehmer:innen müssen am start_date laut `gr_group_roster(group_id, start_date)` Teilnehmer:in der Gruppe sein (bei Wettkampfbetreuung: einer der Gruppen) (`EZ_PARTICIPANT_NOT_IN_GROUP`); Trainer:innen und Helfer:innen müssen laut Roster eine Funktion in der Gruppe haben oder Ehrenamtsstatus „aktiv“ haben (`EZ_PERSON_NOT_ACTIVE`; beim Ändern bleiben bereits gespeicherte Personen erlaubt); `is_substitute` = nicht als Gruppenleitung/Trainer:in/Helfer:in im Roster (nur bei Einsätzen mit Gruppe); Status `registered` nur bei Arbeitseinsatz, Kurs und Tour (`EZ_STATUS_NOT_ALLOWED`); Rolle Teilnehmer:in nicht bei Arbeitseinsatz, Kurs und Tour (`EZ_ROLE_NOT_ALLOWED`). Bei Einsätzen aus der Planungshilfe: Personen mit `from_plan = true` bleiben in der Liste und behalten ihre Rolle, nur ihr Stand ist änderbar; sonst `EZ_TK_MANAGED` (R25).
  8. R5 Mindestbesetzung (nicht bei Arbeitseinsatz, Kurs und Tour) → `EZ_MIN_ATTENDANCE`.
  9. Probetrainings (`p_trials`: Liste von Vornamen) ersetzen die gespeicherten; R6; nur beim Training.
  10. R8 Doppelte Erfassung: gibt es einen anderen, nicht abgesagten Einsatz mit gleicher Gruppe, gleichem start_date und gleicher Einsatzart und ist `p_confirm_duplicate = false`, dann Fehler `EZ_DUPLICATE_EVENT` mit Detail `existing_id` nur, wenn der vorhandene Einsatz lesbar ist (US-EZ-17 AK4).
  10a. **v0.6 (R34):** Anwesenheiten mit `fi_attendance_locked(id)` dürfen weder entfernt noch in Rolle oder Stand geändert werden → `EZ_SETTLED` (Detail: person_id).
  11. Audit: created_* bei Anlage, updated_* bei Änderung (Trigger).
- `ez_delete_event(p_id uuid)` – nur `ez_can_delete()`, sonst `EZ_DELETE_FORBIDDEN`; Einsatz aus der Planungshilfe → `EZ_TK_MANAGED` (R25); **v0.6:** `fi_event_locked(id)` → `EZ_SETTLED` (R34); löscht Einsatz mit Anwesenheiten und Probetrainings (cascade); Personen bleiben (R15). Auch abgesagte Einsätze sind löschbar.
- `ez_cancel_event(p_id uuid, p_reason text)` – Absagen (R22, R23): nur `ez_can_write(referat_id)` (`EZ_FORBIDDEN`); Einsatz aus der Planungshilfe → `EZ_TK_MANAGED`; schon abgesagt → `EZ_EVENT_CANCELLED`; **v0.6:** `fi_event_locked(id)` → `EZ_SETTLED` (R34); Grund leer oder länger als 500 Zeichen → `EZ_CANCEL_REASON`; mindestens eine Anwesenheit `present` → `EZ_CANCEL_NOT_ALLOWED`. Setzt `cancelled_at`, `cancelled_by`, `cancelled_by_person_id`, `cancel_reason`; Anwesenheiten (`registered`, `absent`) und Probetrainings bleiben gespeichert.
- `ez_restore_event(p_id uuid)` – Absage zurücknehmen (R24): nur `ez_can_write(referat_id)`; Einsatz aus der Planungshilfe → `EZ_TK_MANAGED`; nicht abgesagt → ohne Wirkung; leert die `cancelled_*`-Spalten und `cancel_reason`; setzt updated_*. Keine erneute Prüfung auf doppelte Erfassung (R8).
- `ez_create_helper(p_event uuid, p_first text, p_last text, p_preferred text default null, p_email text default null, p_privacy_confirmed boolean default false, p_notice_version text default null) returns uuid` – nur für Arbeitseinsätze (`EZ_KIND_NOT_ALLOWED`) mit `ez_can_write(referat)`; ohne `p_privacy_confirmed = true` und `p_notice_version` → `EZ_PRIVACY_NOT_CONFIRMED` (R29), es wird nichts angelegt; ruft `ea_create_volunteer` mit der Eigenschaftsart `system_key = 'function'` und dem Wert Helfer:in in `p_field_values` [ANNAHME: Feldschlüssel legt die erste EA-Migration fest], Referat des Einsatzes, `p_valid_from = start_date`, `p_contact_email`; legt die Anwesenheit (Rolle Helfer:in, Status `present`) und die Zeile in `ez_privacy_confirmations` in derselben Transaktion an; gibt die person_id zurück. Fehler aus `ea_create_volunteer` werden durchgereicht (R45 der Administration). Die Dublettenprüfung ruft das Frontend vorher über `ad_find_similar_persons` auf.

- `ez_reactivate_helper(p_event uuid, p_person uuid) returns void` – R31: nur für Arbeitseinsätze (`EZ_KIND_NOT_ALLOWED`) mit `ez_can_write(referat)`; Person mit Ehrenamtsstatus „ruhend“, „ausgeschieden“ oder ohne Ehrenamtsstatus (R45a der Administration; sonst `EZ_PERSON_NOT_INACTIVE`, „Diese Person ist bereits aktiv.“); ruft `ea_activate_person` der Administration mit der Eigenschaftsart Funktion, Wert Helfer:in, Referat des Einsatzes und `p_valid_from = start_date` (setzt Ehrenamtsstatus „aktiv“ mit Historie; Erweiterung um den Pfad der Anwesenheitserfassung: Übergabe an die Administration v1.4, A9); legt die Anwesenheit (Helfer:in, `present`) an. Kein Häkchen nach Art. 13 DSGVO, weil die Person schon erfasst war. Auch Personen, die zuletzt in einem anderen Referat aktiv waren (Product Owner 24.10.2026).

Anbindung der Planungshilfe Touren und Kurse (Übergabe TK v1.2; aufgerufen aus `tk_save_plan` und `tk_change_status`, spec.md TK R15; umgesetzt mit TK T13):
- `ez_upsert_planned_event(p_tk_plan_id uuid, p_kind ez_event_kind, p_referat_id uuid, p_title text, p_span ez_span, p_start_date date, p_start_time time, p_end_date date, p_end_time time, p_day_category ez_day_category, p_organizer_person_id uuid, p_persons jsonb, p_remuneration_kind_code text default null) returns uuid` – legt den Einsatz zur Planung an oder aktualisiert ihn (R26):
  1. Rechte: `tk_can_write(p_referat_id)` der Planungshilfe, sonst `EZ_FORBIDDEN`. Die Rechte der Anwesenheitserfassung (`ez_can_write`) werden nicht geprüft, weil der Einsatz im Auftrag der Planungshilfe entsteht.
  2. `p_kind` nur `course` oder `tour` (`EZ_KIND_NOT_ALLOWED`); Form nach `ez_events_shape`, Längen, R2, R11 wie bei `ez_save_event` (gleiche Fehlercodes; die Planungshilfe meldet sie als `TK_EZ_SYNC_FAILED`).
  3. Kein Einsatz mit `tk_plan_id = p_tk_plan_id` → anlegen (`client_request_id` = gen_random_uuid(), `referat_id` = `p_referat_id`). Vorhanden → abgesagt: `EZ_EVENT_CANCELLED`; mit mindestens einer Anwesenheit `present`: `EZ_EVENT_LOCKED` ohne Änderung; sonst Kopf überschreiben (Einsatzart und Referat bleiben, abweichende Werte → `EZ_FIELD_LOCKED`).
  4. `p_persons` = Liste {person_id, role `trainer`/`helper`}: Personen der Liste werden mit `from_plan = true` angelegt (Stand `registered`) bzw. ihre Rolle aktualisiert (eine schon in der Anwesenheitserfassung ergänzte Person wird dabei zu `from_plan = true`); Personen mit `from_plan = true`, die nicht mehr in der Liste stehen, werden entfernt; Personen mit `from_plan = false` bleiben unverändert. R17, R20 (`EZ_PERSON_NOT_ACTIVE`, außer bei bereits gespeicherten Personen). **v0.6:** Neue Einsätze erhalten `remuneration_kind_id` aus der Vorbelegung; ist `fi_event_locked`, wird nichts geändert → `EZ_SETTLED` (wird von der Planungshilfe wie `EZ_EVENT_LOCKED` gemeldet). **v0.7 (R26a):** Ist `p_remuneration_kind_code` gesetzt, erhält der Einsatz beim Anlegen und bei jedem Aktualisieren die Abrechnungsart mit diesem Code (statt der Vorbelegung); unbekannter oder inaktiver Code → `EZ_REMUNERATION_INACTIVE`. Ist er null, gilt beim Anlegen die Vorbelegung und beim Aktualisieren bleibt die Abrechnungsart unverändert.
  5. Audit wie `ez_save_event`; gibt die Einsatz-ID zurück.
- `ez_cancel_planned_event(p_tk_plan_id uuid, p_reason text)` – Absage aus der Planungshilfe (R27): Rechte wie oben; kein Einsatz zur Planung → ohne Wirkung; schon abgesagt → ohne Wirkung; mindestens eine Anwesenheit `present` → `EZ_EVENT_LOCKED`; sonst wie `ez_cancel_event` (v0.6 inkl. `EZ_SETTLED`).
- `ez_planned_event_state(p_tk_plan_id uuid) returns jsonb` – stable; Rechte `tk_can_read(referat_id)` der Planungshilfe, sonst `EZ_NOT_FOUND`: `event_id`, `is_cancelled`, Anzahl je Stand und Rolle, `is_done` = mindestens eine Person mit Rolle Trainer:in oder Helfer:in `present`; ohne Einsatz `null`. Keine Namen.

Trigger:
- `ez_events_before_insert`: setzt bei Einsätzen mit Gruppe `referat_id` aus der Gruppe (ignoriert den gelieferten Wert), `created_by_person_id`.
- `ez_events_before_update`: verhindert Änderung von kind, group_id, tk_plan_id, created_* und von referat_id bei Einsätzen mit Gruppe oder aus der Planungshilfe (`EZ_FIELD_LOCKED`); setzt updated_*.
- `ez_attendances_set_audit`: created_*/updated_*.

## 3. Rechte / RLS

Grundsatz: Lesen per RLS über `ez_can_read`; Schreiben nur über die Funktionen aus Abschnitt 2 (keine Insert/Update/Delete-Policies, keine Grants dafür). Namen von Personen nie direkt aus `ea_persons`, nur über `ea_person_names` (Bedingung `ez_person_visible`), `ea_search_active_persons` und `gr_group_roster` (R44 der Administration).

| Rechtevorlage (Startwert) | Lesen | Anlegen | Ändern | Absagen / zurücknehmen | Löschen | Personen anlegen (Arbeitseinsatz) |
|---|---|---|---|---|---|---|
| Admin (EZ lesen, alle) | alle Einsätze | – | – | – | – | – |
| Geschäftsstelle (EZ verwalten, alle) | alle | ja | ja | ja | ja | ja |
| Referent:in (EZ bearbeiten, Referat) | Einsätze ihrer Referate | nur für ihre Referate (Gruppen ihrer Referate bzw. Arbeitseinsatz, Kurs, Tour mit ihrem Referat) | Einsätze ihrer Referate | Einsätze ihrer Referate | – | ja, für ihre Referate |
| Vorstand (Startwert ohne Rechte) | – (mit „EZ lesen“ vom Admin: alle) | – | – | – | – | – |
| Gruppenleitung / Trainer:in | Iteration 1 (Reichweite „Gruppe“) | | | | | |
| Planungshilfe (`tk_can_write` im Referat der Planung) | Stand über `ez_planned_event_state` (mit `tk_can_read`) | Kurs/Tour über `ez_upsert_planned_event` | Kopf und Personen aus der Planung, bis zur ersten Anwesenheit „anwesend“ | Absagen über `ez_cancel_planned_event` | – | – |

Einsätze aus der Planungshilfe: Kopf, Absage und Löschen nur über die Planungshilfe; in der Anwesenheitserfassung nur Stand der Personen, weitere Personen und Bemerkung (R25).

| Tabelle / Objekt | Lesen | Anlegen | Ändern | Löschen |
|---|---|---|---|---|
| ez_events | `ez_can_read(referat_id)` | `ez_save_event`, `ez_upsert_planned_event` | `ez_save_event`, `ez_cancel_event`, `ez_restore_event`, `ez_upsert_planned_event`, `ez_cancel_planned_event` | `ez_delete_event` |
| ez_attendances | Einsatz lesbar | `ez_save_event`, `ez_create_helper`, `ez_upsert_planned_event` | `ez_save_event`, `ez_upsert_planned_event` | `ez_save_event` (Ersetzen), `ez_upsert_planned_event`, cascade |
| ez_privacy_confirmations | `ez_can_delete()` (Geschäftsstelle) | `ez_create_helper` | – | mit der Person (cascade) |
| ez_trial_participants | Einsatz lesbar | `ez_save_event` | `ez_save_event` | `ez_save_event`, cascade |

Gruppen und Anwesenheitslisten: über `gr_groups_for_attendance`, `gr_group_roster`, `gr_my_groups` (Rechteprüfung in Gruppen). Orte: `ad_locations` (lesbar mit aktivem Zugang). Referate: `ea_referate`.

Routenschutz: `/ez/*` ohne `ad_has_any_level('EZ','read')` → /kein-zugriff. Schaltflächen „Neuer Einsatz“, „Bearbeiten“ nur bei `ad_has_any_level('EZ','edit')` bzw. `ez_can_write(referat)` des Einsatzes; „Löschen“ nur bei `ad_has_level('EZ','manage')`.

## 4. Zustände und Übergänge

Einsatz: „erfasst“ oder „abgesagt“ (keine Freigabe im MVP). Löschen entfernt den Einsatz endgültig (nur Geschäftsstelle, nicht bei Einsätzen aus der Planungshilfe).

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | erfasst | Nutzer mit Schreibrecht (`ez_save_event`); Planungshilfe (`ez_upsert_planned_event`) | Planungshilfe nur Kurs und Tour, bei Status „in Yolawo angelegt“ |
| erfasst | abgesagt | Nutzer mit Schreibrecht (`ez_cancel_event`, nicht bei Einsätzen aus der Planungshilfe); Planungshilfe (`ez_cancel_planned_event`) | Grund angegeben; keine Anwesenheit „anwesend“ (R23) |
| abgesagt | erfasst | Nutzer mit Schreibrecht (`ez_restore_event`) | nicht bei Einsätzen aus der Planungshilfe (R24) |
| erfasst, abgesagt | (gelöscht) | Geschäftsstelle (`ez_delete_event`) | nicht bei Einsätzen aus der Planungshilfe |

Anwesenheit:

| Von | Nach | Wer | Bedingung |
|---|---|---|---|
| – | anwesend | Nutzer mit Schreibrecht | Ankreuzen bei Training, Fahrt, Trainingslager, Wettkampfbetreuung; Hinzufügen bei Arbeitseinsatz, Kurs, Tour vor Ort; neue Person beim Arbeitseinsatz |
| – | eingetragen | Nutzer mit Schreibrecht; Planungshilfe (Personen aus der Planung) | nur Arbeitseinsatz, Kurs, Tour (vorab gemeldet) |
| eingetragen | anwesend / nicht erschienen | Nutzer mit Schreibrecht | Arbeitseinsatz, Kurs, Tour; „alle anwesend“ setzt nur „eingetragen“ → „anwesend“ |
| anwesend / nicht erschienen | eingetragen / anwesend / nicht erschienen | Nutzer mit Schreibrecht | Korrektur bei Arbeitseinsatz, Kurs, Tour |
| anwesend | (entfernt) | Nutzer mit Schreibrecht | Haken entfernen bzw. Person entfernen (Korrektur); nicht bei Personen aus der Planung (R25) |
| eingetragen / nicht erschienen | (entfernt) | Planungshilfe | Person steht nicht mehr in der Planung, solange niemand „anwesend“ ist (R26) |

In abgesagten Einsätzen ist keine Änderung der Anwesenheit möglich (R22).

## 5. Geschäftsregeln

R1–R12 aus 01-erhebung.md, R13–R18 und R22–R27 aus 02-stories.md, hier mit Meldung und Fehlercode; R19–R21 neu in der Spec.

- R1 Pflichtfelder je Einsatzart (Tabelle `ez_events_shape`): Wenn ein Pflichtfeld fehlt, dann „Bitte ‚<Feld>‘ angeben.“ (`EZ_FIELD_REQUIRED`, Detail: Feld). Feldnamen: Gruppe, Referat, Titel, Organisierende Person, Datum, Startdatum, Enddatum, Beginn, Ende, Dauer, Ort, Grund.
- R2: Wenn bei mehrtägigen Einsätzen das Enddatum nicht nach dem Startdatum liegt, dann „Das Enddatum muss nach dem Startdatum liegen. Für eintägige Einsätze bitte ‚eintägig‘ wählen.“ (`EZ_END_DATE`).
- R3: Eintägige Einsätze außer Training speichern keine Uhrzeiten, nur die Dauer „unter 8 Stunden“ / „mindestens 8 Stunden“.
- R4: Beginn und Ende mehrtägiger Einsätze sind Abfahrt und Rückkehr am Startort; beide optional (Product Owner 24.10.2026); Hinweise am Feld „Abfahrt am Startort“ / „Rückkehr am Startort“.
- R5: Bei Training, Fahrt, Trainingslager und Wettkampfbetreuung mindestens eine anwesende Person mit Rolle Trainer:in oder Helfer:in und mindestens eine anwesende Teilnehmer:in (Product Owner 24.10.2026), sonst „Bitte mindestens eine Trainer:in oder Helfer:in und eine Teilnehmer:in auswählen.“ (`EZ_MIN_ATTENDANCE`). Gilt nicht bei Arbeitseinsatz, Kurs und Tour.
- R6: Wenn das Probetraining leer oder länger als 30 Zeichen ist, dann „Bitte einen Vornamen eingeben.“ bzw. „Bitte höchstens 30 Zeichen eingeben.“ (`EZ_TRIAL_NAME`). Hinweis am Feld: „Nur Vorname eintragen.“
- R7: Bemerkung optional, höchstens 500 Zeichen, sonst „Die Bemerkung darf höchstens 500 Zeichen haben.“ (`EZ_REMARK_LENGTH`). Hinweis am Feld: „Keine Angaben zu Gesundheit oder anderen sensiblen Daten von Kindern.“
- R8: Wenn für dieselbe Gruppe, dasselbe Datum (start_date) und dieselbe Einsatzart schon ein nicht abgesagter Einsatz besteht, dann Rückfrage „Für diese Gruppe ist an diesem Tag bereits ein Einsatz dieser Art erfasst. Trotzdem speichern?“ (`EZ_DUPLICATE_EVENT`); „Trotzdem speichern“ ruft erneut mit `p_confirm_duplicate = true` auf. Link zum vorhandenen Einsatz nur, wenn lesbar.
- R9: „Erfasst von/am“ und „geändert von/am“ setzt das System; nicht änderbar.
- R10: Bezeichnungen der Einsatzarten in der Oberfläche: Training, Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Wettkampfbetreuung, Trainingslager, Arbeitseinsatz, Kurs, Tour.
- R11: Die organisierende Person muss beim Setzen Ehrenamtsstatus „aktiv“ haben, sonst „Bitte eine aktive Person auswählen.“ (`EZ_ORGANIZER_NOT_ACTIVE`). Auswahl per Suche ab 2 Zeichen; bei gewählter Gruppe stehen deren Gruppenleitung, Trainer:innen und Helfer:innen (aus dem Roster) oben; bei Kurs und Tour die bereits eingetragenen Personen.
- R12: Nur aktive Orte wählbar; beim Speichern eines inaktiven Orts „Dieser Ort ist nicht mehr aktiv. Bitte einen anderen Ort wählen.“ (`EZ_LOCATION_INACTIVE`). Gespeicherte Einsätze behalten einen inzwischen inaktiven Ort.
- R13: Referent:innen sehen, legen an und ändern nur Einsätze ihrer Referate; bei Einsätzen mit Gruppe gilt das Referat der Gruppe. Sonst „Für diesen Bereich hast du keine Rechte.“ (`EZ_FORBIDDEN`); nicht lesbare Einsätze erscheinen als „Einsatz nicht gefunden.“ (`EZ_NOT_FOUND`).
- R14: Admin und Vorstand (mit „EZ lesen“) lesen nur; Schreibversuche → `EZ_FORBIDDEN`.
- R15: Löschen nur mit „EZ verwalten“, nach Rückfrage „Einsatz und alle Anwesenheiten löschen?“; sonst `EZ_DELETE_FORBIDDEN` („Du darfst Einsätze nicht löschen.“). Anwesenheiten und Probetrainings werden mitgelöscht, Personen nicht.
- R16: Die Anwesenheitsliste zeigt Teilnehmer:innen mit gültiger Teilnahme und Gruppenleitung, Trainer:innen, Helfer:innen mit gültiger Funktion am start_date (Stichtag; mehrtägig = Startdatum). Teilnehmer:innen anderer Gruppen können nicht hinzugefügt werden: „Diese Person ist an diesem Tag nicht Teilnehmer:in der Gruppe.“ (`EZ_PARTICIPANT_NOT_IN_GROUP`).
- R17: Eine Person steht je Einsatz höchstens einmal in der Anwesenheit, sonst „Diese Person ist bereits eingetragen.“ (`EZ_DUPLICATE_PERSON`). Ist eine Person in der Gruppe Teilnehmer:in und Helfer:in, zeigt die Liste sie einmal mit der Rolle aus der Funktion (Helfer:in) vorbelegt; die Rolle ist änderbar.
- R18: Vorschlag der eigenen Gruppe nach `gr_my_groups(start_date)`: genau eine eigene, für den Nutzer beschreibbare Gruppe → vorausgewählt; mehrere → oben in der Auswahl, keine vorausgewählt (Product Owner 24.10.2026). Der Vorschlag gibt keine Rechte; wählbar sind nur Gruppen aus `gr_groups_for_attendance` mit `ez_can_write(referat_id)`.
- R19 (neu): Einsatzart und Gruppe (bei Wettkampfbetreuung alle Gruppen) sind nach dem Speichern nicht änderbar (bestätigt 22.10.2026); „Einsatzart und Gruppe können nicht geändert werden. Bitte den Einsatz löschen lassen und neu erfassen.“ (`EZ_FIELD_LOCKED`). Das Referat folgt bei Einsätzen mit Gruppe der Gruppe; bei Arbeitseinsatz, Kurs und Tour (von Hand) ist es änderbar, nur auf ein Referat, für das der Nutzer Schreibrecht hat (Product Owner 24.10.2026; Kurs und Tour wie Arbeitseinsatz).
- R20 (neu): Trainer:innen und Helfer:innen ohne Funktion in der Gruppe am Stichtag (Vertretungen, Personen bei Arbeitseinsatz, Kurs und Tour) müssen beim Hinzufügen Ehrenamtsstatus „aktiv“ haben, sonst „Bitte eine aktive Person auswählen.“ (`EZ_PERSON_NOT_ACTIVE`).
- R21 (neu): Status „eingetragen“ gibt es nur bei Arbeitseinsatz, Kurs und Tour (`EZ_STATUS_NOT_ALLOWED`); die Rolle Teilnehmer:in gibt es dort nicht (`EZ_ROLE_NOT_ALLOWED`, „Bei dieser Einsatzart gibt es keine Teilnehmer:innen.“).
- R22: Ein abgesagter Einsatz bleibt in Liste und Detail sichtbar (Kennzeichen „abgesagt“ mit Grund), ist nicht änderbar („Der Einsatz ist abgesagt. Bitte zuerst die Absage zurücknehmen.“, `EZ_EVENT_CANCELLED`) und zählt nicht für Abrechnung, Kontrollliste Kletterhalle und Warnung bei doppelter Erfassung.
- R23: Absagen nur mit Grund (1–500 Zeichen, sonst „Bitte einen Grund mit höchstens 500 Zeichen angeben.“, `EZ_CANCEL_REASON`) und nur, solange niemand „anwesend“ ist, sonst „Der Einsatz hat schon anwesende Personen und kann nicht abgesagt werden.“ (`EZ_CANCEL_NOT_ALLOWED`). Absagen darf, wer den Einsatz ändern darf (R13).
- R24: Eine Absage kann zurückgenommen werden, von Nutzern mit Schreibrecht; danach ist der Einsatz wieder „erfasst“ und änderbar.
- R25: Einsätze aus der Planungshilfe Touren und Kurse: Kopf (Titel, Zeiten, organisierende Person), Personen aus der Planung und ihre Rolle, Absage und Löschen nur über die Planungshilfe; in der Anwesenheitserfassung nur Stand der Personen, weitere Personen und Bemerkung. Sonst „Dieser Einsatz kommt aus der Planungshilfe Touren und Kurse. Bitte dort ändern.“ (`EZ_TK_MANAGED`).
- R26: Die Planungshilfe aktualisiert ihren Einsatz nur, solange niemand „anwesend“ ist, sonst `EZ_EVENT_LOCKED` („Der Einsatz ist schon erfasst und wurde nicht geändert.“; die Planungshilfe zeigt `TK_EZ_LOCKED`).
- R26a (neu v0.7): Bei Gemeinschaftstouren übergibt die Planungshilfe die Abrechnungsart „Gemeinschaftstour“ (`p_remuneration_kind_code = 'COMMUNITY_TOUR'`); bei Kurs und Führungstour gilt die Vorbelegung der Einsatzart. Ein gesetzter Code wird bei jedem Aktualisieren aus der Planung erneut gesetzt, solange der Einsatz nicht abgerechnet ist (R34).
- R27: Sagt die Planungshilfe ab, wird der Einsatz „abgesagt“ mit dem Grund der Planung; mit anwesenden Personen `EZ_EVENT_LOCKED`.
- R28: Ein Training wird ohne Uhrzeit erfasst; Beginn und Ende ergeben sich aus der Trainingszeit der Gruppe am Wochentag des Datums (Gruppen, `gr_training_times`), die beim Erfassen nur angezeigt wird. Je Gruppe und Wochentag gibt es höchstens eine Trainingszeit; eine Gruppe kann an mehreren Wochentagen trainieren (Product Owner 24.10.2026; Übergabe an Gruppen v1.0, G6). Hat die Gruppe am Wochentag keine Trainingszeit, erscheint der Hinweis „Für diesen Wochentag ist keine Trainingszeit hinterlegt.“; speichern ist möglich.
- R29: Beim Anlegen einer neuen Person im Arbeitseinsatz muss bestätigt werden, dass die Person über die Speicherung ihrer Daten informiert und auf die Datenschutzhinweise hingewiesen wurde (Art. 13 DSGVO; Übergabe EA v1.0, Product Owner 22.10.2026). Ohne Häkchen ist „Anlegen“ nicht möglich: „Bitte bestätige, dass die Person informiert wurde.“ (`EZ_PRIVACY_NOT_CONFIRMED`). Die Bestätigung wird mit Zeitpunkt, bestätigender Person und Version der Datenschutzhinweise gespeichert (Product Owner 24.10.2026).
- R30: Eine Wettkampfbetreuung kann mehrere Gruppen umfassen (z. B. Starter:innen aus zwei Gruppen); die Anwesenheitsliste zeigt die Personen aller gewählten Gruppen zum Stichtag, je Person einmal (Product Owner 24.10.2026). Alle Gruppen gehören zum selben Referat.
- R31: Findet die Dublettenprüfung beim Arbeitseinsatz eine ruhende oder ausgeschiedene Person oder eine Person ohne Ehrenamtsstatus (z. B. Erziehungsberechtigte:r), kann sie direkt als aktiv eingetragen werden, nach Rückfrage „Diese Person ist ruhend (bzw. ausgeschieden seit TT.MM.JJJJ). Wieder als aktiv eintragen?“ bzw. bei Personen ohne Ehrenamtsstatus „Diese Person ist noch nicht als Aktive:r geführt. Als aktiv eintragen?“; sie erhält Ehrenamtsstatus „aktiv“ und die Funktion Helfer:in im Referat des Einsatzes (Product Owner 24.10.2026).
- R32 (neu v0.6, Abrechnungsart am Einsatz): Jeder Einsatz hat eine Abrechnungsart oder „keine Vergütung“. Beim Anlegen ist sie aus der Einsatzart vorbelegt (Stammdaten der Administration, R52 AD), wählbar ist jede aktive Abrechnungsart oder „keine Vergütung“ (Product Owner 25.10.2026, z. B. Arbeitseinsatz Bergfilmfestival). Wählen und ändern darf, wer den Einsatz anlegen bzw. ändern darf (R13; Product Owner 26.10.2026). Inaktive Abrechnungsart: „Diese Abrechnungsart ist nicht mehr aktiv. Bitte eine andere wählen.“ (`EZ_REMUNERATION_INACTIVE`). Wechselt die Erfassung zwischen eintägig und mehrtägig, bleibt die gewählte Abrechnungsart; das Formular zeigt die neue Vorbelegung als Hinweis [ANNAHME].
- R33 (neu v0.6, Lesen für Finanzen; v0.8: ohne Einsätze mit `settled_outside`): Finanzen liest Einsätze und Anwesenheiten nur über `ez_settlement_basis` (FI-Reichweite „alle“) und die Kontrollliste der Kletterhalle; keine Teilnehmer:innen außer Anzahlen, keine Namen.
- R35 (neu v0.8, Sperre „außerhalb abgerechnet“): Ein Einsatz mit `settled_outside` ist für alle Rechtevorlagen gesperrt: Kopf, Anwesenheiten und Probetrainings nicht änderbar, nicht absagbar, keine Absage zurücknehmen. Meldung „Dieser Einsatz wurde aus Microsoft Forms übernommen und außerhalb des Vereins OS abgerechnet. Er lässt sich nicht ändern.“ (`EZ_IMPORTED`). Löschen bleibt mit „EZ verwalten“ möglich (R15). Geprüft per Trigger auf `ez_events` und `ez_attendances`/`ez_trial_participants`; nur `ez_import_events` schreibt in solche Einsätze. Importierte Einsätze nach dem Stichtag (Dezember 2026) sind normale Einsätze.
- R34 (neu v0.6, Sperre abgerechneter Einsätze): Steckt eine Anwesenheit in einer abgeschlossenen Abrechnung (Finanzen), kann sie nicht entfernt und ihre Rolle oder ihr Stand nicht geändert werden; Datum, Zeiten, Dauer, eintägig/mehrtägig, Abrechnungsart und organisierende Person des Einsatzes sind gesperrt; der Einsatz kann nicht abgesagt oder gelöscht werden – für alle Rechtevorlagen. Meldung „Dieser Einsatz ist abgerechnet. Änderungen nur nach Rücknahme des Abschlusses in Finanzen.“ (`EZ_SETTLED`). Bemerkung, Ort und Anwesenheiten anderer, nicht abgerechneter Personen bleiben änderbar (Product Owner 24.10.2026).
- Längen: Titel 1–90 Zeichen, sonst „Bitte einen Titel mit höchstens 90 Zeichen eingeben.“ (`EZ_TITLE_LENGTH`).
- Weitere Meldungen: Netzfehler „Die Eingabe wurde nicht gesendet. Bitte bei Verbindung erneut speichern.“; Sitzung abgelaufen „Bitte erneut anmelden.“; Löschen fehlgeschlagen „Der Einsatz konnte nicht gelöscht werden. Bitte erneut versuchen.“; Suche ohne Treffer „Keine aktive Person gefunden.“; unerwartet „Etwas ist schiefgelaufen. Bitte versuche es erneut.“

Fehlercodes neu v0.8: `EZ_IMPORTED`.

Fehlercodes neu v0.6: `EZ_SETTLED`, `EZ_REMUNERATION_INACTIVE`.

Fehlercodes neu: `EZ_FORBIDDEN`, `EZ_NOT_FOUND`, `EZ_DELETE_FORBIDDEN`, `EZ_FIELD_REQUIRED`, `EZ_FIELD_LOCKED`, `EZ_END_DATE`, `EZ_TITLE_LENGTH`, `EZ_TRIAL_NAME`, `EZ_REMARK_LENGTH`, `EZ_LOCATION_INACTIVE`, `EZ_LOCATION_NO_POINTS`, `EZ_ORGANIZER_NOT_ACTIVE`, `EZ_PERSON_NOT_ACTIVE`, `EZ_PARTICIPANT_NOT_IN_GROUP`, `EZ_DUPLICATE_PERSON`, `EZ_DUPLICATE_EVENT`, `EZ_MIN_ATTENDANCE`, `EZ_STATUS_NOT_ALLOWED`, `EZ_ROLE_NOT_ALLOWED`, `EZ_KIND_NOT_ALLOWED`, `EZ_EVENT_CANCELLED`, `EZ_CANCEL_REASON`, `EZ_CANCEL_NOT_ALLOWED`, `EZ_TK_MANAGED`, `EZ_EVENT_LOCKED`, `EZ_PRIVACY_NOT_CONFIRMED`, `EZ_GROUP_REFERAT_MISMATCH`, `EZ_PERSON_NOT_INACTIVE`. `EZ_KIND_NOT_AVAILABLE` entfällt (v0.2). Ergänzung in `docs/specs/ad-administration/contracts/error-codes.md` (gemeinsame Liste) mit deutschem Text je Code.

## 6. Screens und Interaktionen

Allgemein wie Administration: deutsch, „du“, Datum TT.MM.JJJJ, Zeit HH:MM, shadcn/ui, ab 375 px ohne horizontales Scrollen; Namen „Rufname Nachname“, sonst „Vorname Nachname“. Startseite: Kachel „Anwesenheitserfassung“ über `ad_my_modules` (mit `is_available`).

| Route | Zeigt | Aktionen | Leer / Fehler | Story |
|---|---|---|---|---|
| /ez | Liste: Datum bzw. Zeitraum („07.–09.11.2026“), Einsatzart, Gruppe oder Titel, Referat, Anzahl anwesend je Rolle (z. B. „2 T · 1 H · 9 TN“), Kennzeichen „abgesagt“ (Titel durchgestrichen, Anzahl ausgegraut); Filter Zeitraum (Standard: aktuelles Halbjahr; Auswahl „1. Halbjahr JJJJ“, „2. Halbjahr JJJJ“, frei), Referat (nur lesbare), Gruppe, Einsatzart; 50 je Seite; mobil als Karten | Neuer Einsatz; Einsatz öffnen | „Keine Einsätze gefunden.“ | US-EZ-14, -15 |
| /ez/neu | Schritt 1: Einsatzart als große Schaltflächen (Training, Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Wettkampfbetreuung, Trainingslager, Arbeitseinsatz, Kurs, Tour). Schritt 2: Formular je Einsatzart (unten). Schritt 3 (gleiche Seite, unter dem Formular): Anwesenheit | Speichern; Abbrechen | Fehler je Feld; R8-Rückfrage | US-EZ-01, -05, -06, -08, -09, -19, -20, -21 |
| /ez/:id | Kopf (Einsatzart, Gruppe/Titel, Referat, Zeiten, Ort, organisierende Person, Bemerkung, erfasst von/am, geändert von/am; bei Absage Hinweis „Abgesagt am TT.MM.JJJJ von <Name>: <Grund>“; bei Einsätzen aus der Planungshilfe Hinweis „Aus der Planungshilfe Touren und Kurse. Kopf und Personen aus der Planung werden dort geändert.“), Anwesenheit nach Rolle mit Stand und Kennzeichen „Vertretung“ bzw. „aus der Planung“, Probetrainings | Bearbeiten; Absagen (Dialog mit Pflichtfeld „Grund“) bzw. Absage zurücknehmen (mit Rückfrage „Absage zurücknehmen?“); Löschen (nur Geschäftsstelle, mit Rückfrage); bei Arbeitseinsatz, Kurs und Tour direkt „anwesend“/„nicht erschienen“ je Person, „alle anwesend“, „Person hinzufügen“; „Neue Person anlegen“ nur beim Arbeitseinsatz. Abgesagt: nur Absage zurücknehmen und Löschen. Aus der Planungshilfe: kein Absagen, kein Löschen | „Einsatz nicht gefunden.“ | US-EZ-10, -12, -13, -15, -22, -23 |

**v0.6 (Nachtrag Finanzen):** In allen Formularen nach den Zeiten das Feld **„Vergütung“** (Auswahl: aktive Abrechnungsarten nach Bezeichnung, dazu „keine Vergütung“; vorbelegt nach R32; Hilfetext „Vorbelegt aus der Einsatzart. Ändern nur, wenn für diesen Einsatz eine andere Vergütung gilt.“). Im Detail /ez/:id Zeile „Vergütung: <Abrechnungsart>“ bzw. „keine Vergütung“; bei abgerechneten Einsätzen Kennzeichen „abgerechnet“ (Schloss-Symbol mit Text) am Einsatz und an den betroffenen Personen; gesperrte Felder und Aktionen (Absagen, Löschen, Entfernen der Person) sind ausgegraut mit Hinweis nach R34 (US-EZ-24, US-EZ-25).
| /ez/:id/bearbeiten | wie /ez/neu Schritt 2–3, Einsatzart und Gruppe nur angezeigt; bei Einsätzen aus der Planungshilfe Kopf nur angezeigt (außer Bemerkung) | Speichern | wie oben | US-EZ-12, -23 |
| /ez/kletterhalle | Ort (nur aktive und inaktive Orte mit Punktekonto), Zeitraum (Standard: Vormonat); Tabelle je Training: Datum, Gruppe, anwesende Teilnehmer:innen, Probetrainings; Summenzeile | – | „Keine Trainings im Zeitraum.“ | US-EZ-16 |

Formular je Einsatzart:
- **Training:** Gruppe (Auswahl, eigene Gruppe vorbelegt nach R18, eigene Gruppen oben) → Datum (Standard heute; keine Uhrzeit, R28; die Trainingszeit des Wochentags aus dem Roster wird nur angezeigt, z. B. „Trainingszeit: Di 17:00–19:00“) → Ort (Auswahlfeld „Ort“ der Administration) → Anwesenheit → Probetraining (Liste, „Probetraining hinzufügen“) → Bemerkung.
- **Tagesausflug:** Gruppe → Titel → Organisierende Person → Datum → Dauer (zwei Optionen) → Anwesenheit → Bemerkung.
- **Mehrtagesfahrt:** Gruppe → Titel → Organisierende Person → Startdatum, Beginn optional („Abfahrt am Startort“) → Enddatum, Ende optional („Rückkehr am Startort“) → Anwesenheit → Bemerkung.
- **Ausbildungsfahrt, Wettkampfbetreuung:** zuerst „eintägig“ / „mehrtägig“, dann wie Tagesausflug bzw. Mehrtagesfahrt; Wettkampfbetreuung ohne organisierende Person, mit „Weitere Gruppe hinzufügen“ (nur Gruppen desselben Referats, R30).
- **Trainingslager:** wie Mehrtagesfahrt (Gruppe → Titel → Organisierende Person → Start → Ende → Anwesenheit → Bemerkung).
- **Arbeitseinsatz:** Referat (nur beschreibbare; bei genau einem vorausgewählt) → Titel → eintägig/mehrtägig → Zeiten → Personen eintragen (Suche „Aktive“, Rolle Helfer:in vorbelegt und änderbar, Status „eingetragen“) → Bemerkung.
- **Kurs, Tour:** Referat (nur beschreibbare; bei genau einem vorausgewählt) → Titel → Organisierende Person → eintägig/mehrtägig → Zeiten → Personen eintragen (Suche „Aktive“, Rolle Trainer:in vorbelegt und änderbar zu Helfer:in, Status „eingetragen“; keine Teilnehmenden) → Bemerkung. Hinweis oben: „Kurse und Touren aus der Planungshilfe Touren und Kurse werden automatisch angelegt.“.

Anwesenheit (Training, Fahrt, Trainingslager, Wettkampfbetreuung):
- Lädt nach Wahl von Gruppe und Datum `gr_group_roster(group_id, start_date)`; bei Datumswechsel neu laden; bereits gesetzte Haken von Personen, die am neuen Datum nicht mehr in der Liste sind, werden entfernt und es erscheint „Die Liste wurde für das neue Datum aktualisiert.“
- Zwei Abschnitte: „Trainer:innen und Helfer:innen“ (Gruppenleitung erscheint mit Rolle Trainer:in vorbelegt, Trainer:in → Trainer:in, Helfer:in → Helfer:in) und „Teilnehmer:innen“; je Zeile Kontrollkästchen (Touch-Fläche mind. 44 px), Name, Rollenauswahl (nur bei angehakten Trainer:innen/Helfer:innen sichtbar). Alphabetisch nach Nachname. Zähler „n ausgewählt“ je Abschnitt.
- „Person hinzufügen“ (Vertretung): Personensuche „Aktive“ der Administration; Rolle Trainer:in oder Helfer:in wählen; Kennzeichen „Vertretung“.
- Keine Anzeige von Geburtsdatum, Alter oder anderen Angaben.

Organisierende Person: Komponente „Personensuche Aktive“ der Administration; vor der Eingabe Liste der Gruppenleitung, Trainer:innen und Helfer:innen aus dem Roster („Aus der Gruppe“), darunter Suchergebnisse („Alle Aktiven“).

Neue Person beim Arbeitseinsatz (nur in /ez/:id, nach dem ersten Speichern): Dialog Vorname, Nachname, Rufname (optional), E-Mail (optional), Pflicht-Häkchen „Ich habe die Person über die Speicherung ihrer Daten informiert und auf die Datenschutzhinweise der Sektion hingewiesen.“ mit Link auf die Datenschutzhinweise (R29; Text und Link [OFFEN], Link und `notice_version` als Konfiguration im Frontend) → `ad_find_similar_persons` → bei Treffern Dublettendialog der Administration mit „Diese Person eintragen“ (Treffer mit Ehrenamtsstatus „aktiv“: Anwesenheit über `ez_save_event`; „ruhend“, „ausgeschieden“ oder ohne Ehrenamtsstatus: Rückfrage nach R31, dann `ez_reactivate_helper`) / „Trotzdem anlegen“ / „Abbrechen“ → `ez_create_helper`. „Diese Person eintragen“ (vorhandene Person) braucht kein Häkchen.

Speichern und Netz (US-EZ-18):
- Das Formular erzeugt beim Öffnen eine `client_request_id` und behält sie bis zum Erfolg.
- Entwurf im Browser (`localStorage`, Schlüssel je Nutzer) bei jeder Änderung; enthält nur Feldwerte und Person-IDs, keine Namen; wird nach erfolgreichem Speichern, beim Abbrechen und beim Abmelden gelöscht. Beim erneuten Öffnen von /ez/neu: „Es gibt eine nicht gespeicherte Eingabe vom TT.MM. HH:MM. Fortsetzen?“ (Ja/Verwerfen).
- Netzfehler: Meldung, Formular bleibt; erneutes Speichern mit derselben `client_request_id`.

Navigation EZ: Einsätze · Kontrolle Kletterhalle (nur mit `ad_has_any_level('EZ','edit')` oder Admin).

## 7. Schnittstellen

| Schnittstelle | Richtung | Inhalt |
|---|---|---|
| Administration | AD → EZ | `ad_has_level`, `ad_my_referate`, `ad_has_any_level`, `ad_me`, `ad_modules` (EZ, `is_available` setzt die letzte EZ-Migration bzw. das Freigabeskript), `ad_locations`, `ea_referate`, `ea_person_names`, `ea_search_active_persons`, `ad_find_similar_persons`, `ea_create_volunteer`; Komponenten „Personensuche Aktive“, „Auswahlfeld Ort“, Dublettendialog |
| Administration | EZ → AD | ersetzt `ez_person_visible` (gleiche Signatur); ergänzt Fehlercodes in contracts/error-codes.md |
| Gruppen | EZ → GR | Übergabe v1.0 (`uebergabe-gruppen.md`, erledigt): höchstens eine Trainingszeit je Gruppe und Wochentag (G6–G9), umgesetzt in Gruppen v0.3.1 |
| Gruppen | GR → EZ | `gr_groups_for_attendance(p_date)` (wählbare Gruppen: id, Name, Referat), `gr_group_roster(group_id, date)` (Trainingszeiten, Namen, Rollen zum Stichtag), `gr_my_groups(p_date)` (eigene Gruppen für den Vorschlag); FK `ez_events.group_id → gr_groups(id)` |
| Ehrenamtsmanagement | EZ → EA | neue Aktive aus Arbeitseinsätzen über `ea_create_volunteer` (`created_in = 'EZ'`; `'EA'`, wenn der Nutzer passende Rechte im Ehrenamtsmanagement hat, AD v0.8.2) und Reaktivieren über `ea_activate_person` (R45a); später Einsatzhistorie (E2, Iteration 2, liest `ez_attendances`) |
| Finanzen | EZ → FI | **v0.6:** `ez_settlement_basis` (R33), `ez_climbing_points_report` mit FI-Rechten; Abrechnungsart am Einsatz (R32) |
| Finanzen | FI → EZ | **v0.6:** ersetzt `fi_attendance_locked`, `fi_event_locked` (R34) |
| Administration | AD → EZ | **v0.6:** `ad_remuneration_kinds` (aktive für die Auswahl), `ad_remuneration_default_at` (Vorbelegung), Nachtrag v0.10 der Administration |
| Planungshilfe Touren und Kurse | TK → EZ | `ez_upsert_planned_event` (bei Status „in Yolawo angelegt“ und bei jedem Speichern danach; v0.7 mit Abrechnungsart `COMMUNITY_TOUR` bei Gemeinschaftstouren), `ez_cancel_planned_event` (bei Absage), `ez_planned_event_state` (Stand „durchgeführt“); Inhalt nach spec.md TK R15; Rechte über `tk_can_write` / `tk_can_read` der Planungshilfe. Umsetzung mit TK T13 (Übergabe TK v1.2) |
| Microsoft Forms | Forms → EZ | **v0.8:** einmaliger Import der Anwesenheiten 2025 und 2026 (v0.9) über `scripts/ez-import/` und `ez_import_events` (Abschnitt 7a); Forms läuft bis Iteration 1 parallel |

## 7a. Import der Anwesenheiten 2025 und 2026 aus der Forms-Excel (neu v0.8, 2025 neu v0.9)

Entscheidungen: Product Owner 25./26.12.2026 (entwurf-iteration-1.md EZ Teil C) und 31.12.2026 (2025, „Ohne feste Gruppe“). Zweck: Nachweis, Auswertung, Vorjahresvergleich und Abbruch-Auswertung im Dashboard; **nicht** Abrechnung bis zum Stichtag.

**Skript** `scripts/ez-import/` (TypeScript mit `tsx`, `exceljs`, `@supabase/supabase-js`), Bedienung und Schutz wie das Importskript der Gruppen (spec.md GR Abschnitt 7):
- Aufruf `npm run ez:import -- --file <pfad> --dry-run|--run [--zuordnung <csv>] [--abgerechnet-bis TT.MM.JJJJ]` (Standard 30.11.2026, C-4).
- Projekt-URL und Secret Key werden beim Start abgefragt, der Schlüssel verdeckt; keine `.env`-Datei. Datei im Repository-Verzeichnis = Abbruch (außer der fiktiven Beispieldatei). `--run` verlangt die Projekt-Ref und macht vorher einen Probelauf; Fehler im Probelauf = Abbruch. Läufe führt nur der Admin aus, nicht Claude Code. Die echte Datei läuft nur gegen PROD, auch im Probelauf; gegen TEST nur die fiktive Beispieldatei (v0.9, keine Echtdaten in TEST).
- Prüfbericht `<datei>.pruefbericht.md` bzw. `.abschlussbericht.md` neben der Datei; Namen nur, wo eine Zuordnung fehlt, mehrdeutig ist, eine ehemalige Teilnehmer:in neu angelegt oder jemand als Vertretung übernommen wird (v0.10); keine E-Mail-Adressen. `.gitignore`: `scripts/ez-import/*.xlsx` außer `beispiel.xlsx`, `*.csv`, Berichte.

**Excel:** erstes Tabellenblatt, Kopfzeile in Zeile 1, Spalten über die Überschriften (Vergleich ohne Groß-/Kleinschreibung): `ID`, `E-Mail` (nicht übernommen, C-1), `Art`, `Gruppe`, `Datum`, `Ort`, `Dauer`, `Beginn`, `Startdatum`, `Enddatum`, `Bezeichnung`, `Organisator`, `TN_Kinder`, `TN_Trainer:innen`, `Bemerkungen`. Fehlt eine Überschrift (außer `E-Mail`): Abbruch.

| Forms | Einsatz im Vereins OS |
|---|---|
| ID | `forms_id`; schon importiert = Zeile übersprungen; zweimal in der Datei = Fehler an der zweiten Zeile (v0.9) |
| Art | Training → `training`, Tagesausflug → `day_trip`, Mehrtagesfahrt → `multi_day_trip`, Ausbildungsfahrt (auch mit Zusatz in Klammern, z. B. „(mehrtägig)“, v0.9) → `training_trip`, Wettkampfbetreuung (oder „Wettkampf…“) → `competition`, Trainingslager → `training_camp`; anderer Wert = Fehler |
| Gruppe | Gruppe: Zuordnungstabelle, sonst Gruppennummer („Gruppe 5a“ oder „5a“), sonst Name der Gruppe (ohne Groß-/Kleinschreibung); nicht aufgelöst am Datum; nicht gefunden oder mehrdeutig = Fehler. Wettkampfbetreuungen laufen über die Gruppe „Kader“ (Referat Leistungssport, ohne Teilnahmen), die die Geschäftsstelle vorher anlegt. Fahrten mit Kindern aus mehreren Gruppen laufen über die Gruppe „Ohne feste Gruppe“ (ohne Teilnahmen, v0.9), die ebenfalls vorher angelegt wird |
| Datum, Startdatum, Enddatum | Ist ein Enddatum gesetzt und liegt es nach dem Beginn (Startdatum, sonst Datum): mehrtägig (`multi`), sonst eintägig mit Datum (sonst Startdatum). Training immer eintägig. Kein Datum = Fehler; Mehrtagesfahrt und Trainingslager ohne Enddatum nach dem Beginn = Fehler. Datum außerhalb 2025 und 2026 = Fehler (v0.9) |
| Beginn | `start_time` nur bei mehrtägigen Einsätzen. Grobe Angaben wie „vor 16:00 Uhr“ kommen als „Beginn laut Forms: …“ in die Bemerkung, `start_time` bleibt leer; bei Einsätzen nach dem Stichtag Warnung, weil die Uhrzeit für die Abrechnung zählt (v0.9) |
| Dauer | „Mindestens 8 Stunden“ → `at_least_8h`, „Weniger als 8 Stunden“ → `under_8h` (eintägig außer Training; fehlt = Fehler). Zahl in Stunden bei Training: weicht sie von der Trainingszeit der Gruppe am Wochentag ab, kommt „Dauer laut Forms: <Zahl> Stunden“ in die Bemerkung |
| Ort | nur Training: Ort über die Zuordnungstabelle, sonst gleicher Name in `ad_locations`; fehlt oder nicht gefunden = Fehler |
| Bezeichnung | Titel (außer Training); leer = Bezeichnung der Einsatzart; länger als 90 Zeichen = gekürzt mit Warnung |
| Organisator | organisierende Person bei Tagesausflug, Mehrtagesfahrt, Ausbildungsfahrt, Trainingslager; Zuordnung wie Trainer:innen; nicht gefunden oder mehrdeutig = Warnung, bleibt leer |
| TN_Kinder | Liste (`["Anna","Ben"]`, sonst mit Komma getrennt), nur Vornamen; Anwesenheit Rolle Teilnehmer:in, Stand „anwesend“ |
| TN_Trainer:innen | Liste mit Vor- und Nachnamen; Anwesenheit Stand „anwesend“; Rolle aus der Funktion in der Gruppe am Datum, sonst aus der zeitlich nächsten Funktion in dieser Gruppe (v0.10): Helfer:in → `helper`, sonst `trainer`; in dieser Gruppe nie eine Funktion → `trainer` mit `is_substitute` und Warnung (v0.10, je Gruppe und Person einmal) |
| Bemerkungen | Bemerkung (nur Text); länger als 500 Zeichen = gekürzt mit Warnung |

**Zuordnung der Personen:**
- **Kinder** (nur Vorname): Zuordnungstabelle (Gruppe + Vorname → Person-ID), sonst Teilnehmer:innen der Gruppe, deren Teilnahme am Datum nicht beendet ist (auch künftige, C4), bei Wettkampfbetreuung und in den Gruppen „Kader“ und „Ohne feste Gruppe“ aller Gruppen (v0.9); Vergleich mit Vorname, erstem Teil des Vornamens oder Rufname, ohne Groß-/Kleinschreibung. Zwei Treffer = Fehler. Kein Treffer: ehemalige Teilnehmer:in (C-2, C-8) – je Gruppe und Vorname **eine** Person mit Vorname und Nachname „(ehemalig)“, `created_in = 'script'`, sonst nichts (kein Geburtsdatum, keine Kontaktdaten, keine Erziehungsberechtigten, kein Vertrag, keine Teilnahme, C-6); vermerkt in `ez_import_former_persons`, bei einem weiteren Lauf wiederverwendet; Warnung mit Vorname und Gruppe.
- **Trainer:innen und Organisator** (Vor- und Nachname): Zuordnungstabelle (Name → Person-ID), sonst Aktive (Ehrenamtsstatus gesetzt oder Funktion in einer Gruppe) mit gleichem Vor- bzw. Rufnamen und Nachnamen, ohne Groß-/Kleinschreibung. Trainer:in nicht gefunden oder mehrdeutig = Fehler (C-3); vor dem Lauf im Ehrenamtsmanagement anlegen oder in der Zuordnungstabelle eintragen.
- Dieselbe Person zweimal in einer Zeile: einmal übernommen, Warnung. Personen ohne gültige Teilnahme bzw. Funktion am Datum: erlaubt (keine Prüfung `EZ_PARTICIPANT_NOT_IN_GROUP`). Ohne anwesende Trainer:in oder Teilnehmer:in (R5): Warnung.

**Zuordnungstabelle** (optional, CSV mit `;`, UTF-8, Kopfzeile `Art;Gruppe;Forms;Vereins OS`): `Gruppe;;<Forms-Wert>;<Gruppennummer oder Name>`, `Ort;;<Forms-Wert>;<Name des Orts>`, `Kind;<Forms-Gruppe>;<Vorname>;<Person-ID>`, `Person;;<Vor- und Nachname>;<Person-ID>`. Unbekannte Art oder ungültige Person-ID = Fehler.

**Einsatz:** `settled_outside` = Datum ≤ Stichtag; Abrechnungsart aus der Vorbelegung der Einsatzart am Datum (R32); Referat aus der Gruppe; „erfasst von“ leer. Doppelte Einsätze (C6): Gibt es einen nicht importierten, nicht abgesagten Einsatz mit gleicher Gruppe, gleichem Datum und gleicher Einsatzart, wird die Zeile übersprungen (Warnung). Gibt es schon einen importierten, werden die Personen dort ergänzt (Warnung). Wiederholter Lauf mit derselben Datei schreibt nichts doppelt.

**Datenbankfunktion** `ez_import_events(p_rows jsonb, p_mapping jsonb, p_settled_until date, p_dry_run boolean) returns jsonb` – security definer, Grant nur an `service_role`; alles oder nichts je Lauf (jede Zeile in einer eigenen Untertransaktion, Fehler sammeln, bei Fehlern oder Probelauf alles zurückrollen); Rückgabe `{errors, warnings, counts, written}` wie `gr_import_participants`. Zähler: Zeilen, Einsätze neu, davon „außerhalb abgerechnet“, zusammengeführt, übersprungen (schon importiert / schon erfasst), Anwesenheiten, Ehemalige neu.

**Oberfläche:** Im Detail Kennzeichen „aus Forms übernommen“; bei `settled_outside` der Hinweis aus R35, keine Knöpfe zum Bearbeiten, Absagen und Ändern der Anwesenheit (Löschen bleibt für „EZ verwalten“). In der Liste vorerst kein eigenes Kennzeichen.

## 8. Nicht-funktionale Anforderungen

- RLS auf jeder `ez_`-Tabelle; Schreiben nur über Funktionen; pgTAP-Tests für jede Rechtevorlage.
- Mobil ab 375 px; Training mit 12 Personen in unter 1 Minute erfassbar (Abnahme mit Testzugang auf dem Telefon).
- Mengengerüst: ca. 13 Gruppen, ca. 1.200 Einsätze und 15.000 Anwesenheiten je Jahr; Liste (50 Zeilen) < 1 s; `ez_save_event` mit 30 Anwesenheiten < 1 s; Kontrollliste eines Monats < 1 s.
- Datum und Zeit ohne Zeitzone, immer Ortszeit Leipzig.
- Keine Personendaten im Browser-Speicher außer Person-IDs im Entwurf (gelöscht nach Speichern bzw. Abmelden).
- Kosten 0 €.
- Datenschutz: Verarbeitungsverzeichnis „Anwesenheitserfassung“ (Zweck: Nachweis, Abrechnung, Kontrolle Punktekonto; Kategorien: Namen, Anwesenheit, Rolle; Minderjährige: nur Name). Löschfrist [OFFEN] mit Finanzen; kein Löschlauf im MVP. Information neuer Personen nach Art. 13 DSGVO über das Pflicht-Häkchen mit gespeicherter Bestätigung (R29); Text und Link [OFFEN].

## 9. Testdaten (supabase/seed.sql, nur TEST, nach den Seeds von Administration und Gruppen)

Voraussetzung: Seed Administration (Testzugänge Admin, Geschäftsstelle, Referent:in „Rita Referentin“ Referat Klettern, Vorstand; Orte „Kletterhalle Test“ mit Punktekonto, „Fels Test“, „Halle alt Test“ inaktiv; Aktive Toni Muster, Karl Zweireferat) und Seed Gruppen (mindestens zwei Gruppen in zwei Referaten). Die Namen der Gruppen hier sind Platzhalter und werden an den Seed Gruppen angepasst: „Gruppe Test Klettern“ (Referat Klettern, Trainingszeit Di 17:00–19:00, Trainerin Toni Muster) und „Gruppe Test Jugend“ (Referat Kinder und Jugend). Zusätzlich: Rita Referentin ist Trainerin der „Gruppe Test Klettern“ (für US-EZ-19). Alle Namen fiktiv.

| # | Einsatz | Daten | Anwesenheit | Zweck |
|---|---|---|---|---|
| 1 | Training, Gruppe Test Klettern | 13.10.2026, Kletterhalle Test | Toni Muster (Trainer:in), 5 Teilnehmer:innen; Probetraining „Lena“ | Normalfall, Kontrollliste |
| 2 | Training, Gruppe Test Klettern | 20.10.2026, Kletterhalle Test | Karl Zweireferat (Helfer:in, Vertretung), 4 Teilnehmer:innen | Vertretung, Summe Kontrollliste |
| 3 | Training, Gruppe Test Jugend | 14.10.2026, Fels Test | Trainer:in der Gruppe, 3 Teilnehmer:innen | anderes Referat: für Rita nicht sichtbar |
| 4 | Tagesausflug „Boulderfelsen“, Gruppe Test Klettern | 03.10.2026, mindestens 8 Stunden, organisiert von Toni Muster | 2 Trainer:innen, 6 Teilnehmer:innen | eintägig |
| 5 | Mehrtagesfahrt „Elbsandstein“, Gruppe Test Jugend | 07.11.2026 16:00 – 09.11.2026 18:30, organisiert von Karl Zweireferat | 2 Trainer:innen, 8 Teilnehmer:innen | mehrtägig, Stichtag |
| 6 | Wettkampfbetreuung „Jugendcup Test“, Gruppe Test Klettern | 24.10.2026, unter 8 Stunden | 1 Trainer:in, 3 Teilnehmer:innen | ohne organisierende Person |
| 7 | Arbeitseinsatz „Aufbau Test-Cup“, Referat Klettern | 17.10.2026, mindestens 8 Stunden | 3 eingetragen, 2 anwesend, 1 nicht erschienen | Stände |
| 8 | Ausbildungsfahrt mehrtägig „Alpinfahrt Test“, Gruppe Test Klettern | 01.08.2026 08:00 – 08.08.2026 20:00 | 1 Trainer:in, 1 Helfer:in, 4 Teilnehmer:innen | 2. Halbjahr 2026; Stichtag: eine Teilnehmerin mit Eintrittsdatum 01.09.2026 erscheint nicht in der Anwesenheitsliste und wird beim Speichern mit `EZ_PARTICIPANT_NOT_IN_GROUP` abgelehnt |
| 9 | Kurs „Toprope-Kurs Test“ (von Hand), Referat Klettern | 21.11.2026, mindestens 8 Stunden, organisiert von Toni Muster | Toni Muster (Trainer:in, eingetragen), Karl Zweireferat (Helfer:in, eingetragen) | Kurs ohne Gruppe, keine Teilnehmenden; Rolle Teilnehmer:in → `EZ_ROLE_NOT_ALLOWED` |
| 10 | Trainingslager „Frankenjura Test“, Gruppe Test Klettern | 28.12.2026 09:00 – 02.01.2027 17:00, organisiert von Toni Muster | 1 Trainer:in, 5 Teilnehmer:innen | wie Mehrtagesfahrt |
| 11 | Tagesausflug „Sächsische Schweiz Test“, Gruppe Test Klettern, **abgesagt** (Grund „Wetter“) | 10.10.2026, unter 8 Stunden, organisiert von Toni Muster | keine Anwesenheit | Absage, Rücknahme, `EZ_EVENT_CANCELLED` beim Ändern; fehlt in der Kontrollliste |

Einsätze aus der Planungshilfe (Einsatz mit `tk_plan_id`) legt der Seed der Planungshilfe über `ez_upsert_planned_event` an (TK T14), nicht dieser Seed.

Erwartete Sichtbarkeit (Grundlage pgTAP T9):

| Testzugang | sieht Einsätze | darf schreiben, absagen | darf löschen |
|---|---|---|---|
| Admin (EZ lesen) | 1–11 | nein | nein |
| Geschäftsstelle (EZ verwalten) | 1–11 | alle | ja |
| Referent:in Klettern | 1, 2, 4, 6, 7, 8, 9, 10, 11 | diese | nein |
| Vorstand (ohne EZ) | keine | nein | nein |

Zusätzlich: `ez_person_visible` für Rita liefert Namen der Personen aus 1, 2, 4, 6–11, nicht die Teilnehmer:innen aus 3 und 5; `ez_climbing_points_report(Kletterhalle Test, 01.10.2026, 31.10.2026)` liefert 2 Zeilen mit 5 und 4 Teilnehmer:innen und 1 bzw. 0 Probetrainings.

## 10. Umsetzungs-Tasks

Voraussetzung: Administration T50–T58, Gruppen US-GR-18 bis US-GR-20 (inkl. `gr_groups_for_attendance`).

- [ ] T1: Migration Typen und Tabellen: Enums, `ez_events` mit Check `ez_events_shape` (alle neun Einsatzarten), Spalten `tk_plan_id` und `cancelled_*`, `ez_event_groups` (R30), `ez_attendances` mit `from_plan`, `ez_trial_participants`, Indizes, RLS an, Select-Policies, keine Schreib-Grants (US-EZ-01, -05, -06, -08, -09, -20, -21, -22)
- [ ] T2: Migration Rechte- und Sichtbarkeitsfunktionen: `ez_can_read`, `ez_can_write`, `ez_can_delete`, `ez_person_visible` (ersetzt Platzhalter) (US-EZ-14, -15, R13, R14)
- [ ] T3: Migration Trigger: Referat aus Gruppe, Audit inkl. `*_person_id`, Sperre unveränderlicher Felder (R9, R19)
- [ ] T4: Migration `ez_save_event` mit allen Prüfungen aus Abschnitt 2 (Schritte 1–11) und Fehlercodes (US-EZ-01 bis -12, -17, -18)
- [ ] T5: Migration `ez_privacy_confirmations` (RLS, Select-Policy), `ez_delete_event`, `ez_create_helper` mit Bestätigung (R29), `ez_reactivate_helper` (R31, nach AD A9), `ez_cancel_event`, `ez_restore_event` (US-EZ-11, -13, -22)
- [ ] T6: Migration Lesefunktionen `ez_list_events`, `ez_get_event`, `ez_climbing_points_report`, View `ez_v_events` (US-EZ-14, -15, -16)
- [ ] T7: Fehlercodes in contracts/error-codes.md (Abschnitt 5)
- [ ] T8: Seed nach Abschnitt 9 (US-EZ alle)
- [ ] T9: pgTAP: Sichtbarkeitsmatrix Abschnitt 9; jede Regel R1–R31 mit mindestens einem Fehlerfall (R25 mit einem im Test gesetzten `tk_plan_id`; R29: ohne Häkchen nichts angelegt, mit Häkchen Zeile in `ez_privacy_confirmations`, Referent:in kann sie nicht lesen); Idempotenz `client_request_id`; Stichtag (Einsatz 8); direkte Insert/Update/Delete auf `ez_`-Tabellen abgelehnt; `ez_person_visible` nur Namen lesbarer Einsätze; Mengentest Abschnitt 8
- [ ] T10: Frontend Liste /ez mit Filtern und Paginierung (US-EZ-14, -15)
- [ ] T11: Frontend Formular Einsatzart-Auswahl und Formulare je Einsatzart inkl. Gruppenvorschlag (R18) und Anzeige der Trainingszeit (R28) (US-EZ-01, -05, -06, -08, -09, -19, -20, -21)
- [ ] T12: Frontend Anwesenheitsliste aus `gr_group_roster`, Vertretung, Probetraining, Bemerkung (US-EZ-02, -03, -04)
- [ ] T13: Frontend organisierende Person (US-EZ-07)
- [ ] T14: Frontend Detail /ez/:id inkl. Stände bei Arbeitseinsatz, Kurs und Tour, „alle anwesend“, neue Person anlegen (US-EZ-10, -11), Bearbeiten (US-EZ-12), Löschen (US-EZ-13)
- [ ] T15: Frontend Doppel-Warnung, Entwurf im Browser, Netzfehler (US-EZ-17, -18)
- [ ] T16: Frontend Kontrollliste /ez/kletterhalle (US-EZ-16)
- [ ] T17: Abnahme in TEST mit den Testzugängen auf dem Telefon (375 px): Admin, Geschäftsstelle, Referent:in, Vorstand; danach `ad_modules.is_available = true` für EZ per Migration (Freigabe durch den Product Owner)
- [ ] T18: Frontend Absagen und Absage zurücknehmen in /ez/:id, Kennzeichen „abgesagt“ in Liste und Detail; Anzeige von Einsätzen aus der Planungshilfe (Hinweis, gesperrte Felder, Kennzeichen „aus der Planung“) (US-EZ-22, -23)

Anbindung der Planungshilfe Touren und Kurse (erst zusammen mit TK T13, weil `tk_can_write` und `tk_can_read` aus der Planungshilfe genutzt werden):
- [ ] T19: Migration `ez_upsert_planned_event`, `ez_cancel_planned_event`, `ez_planned_event_state`; Grants an `authenticated` (US-EZ-23, R26, R27)
- [ ] T20: pgTAP: Anlegen und Aktualisieren aus der Planung; `from_plan`-Abgleich (Personen aus der Planung entfernen, in EZ ergänzte bleiben); `EZ_EVENT_LOCKED` nach erster Anwesenheit „anwesend“; Absage aus der Planung; `EZ_FORBIDDEN` ohne `tk_can_write`; `ez_planned_event_state` mit und ohne Einsatz
- [ ] T21: Abstimmung mit TK T14 (gemeinsamer Test von `tk_change_status` publish/cancel)

Nachtrag v0.6 (Finanzen; Voraussetzung: Administration Nachtrag v0.10, T68–T72):
- [ ] T22: Migration Spalte `ez_events.remuneration_kind_id` (FK, null erlaubt); Altbestand mit `ad_remuneration_default_at(kind, span, start_date)` füllen; `ez_v_events`, `ez_get_event`, `ez_list_events` um Abrechnungsart erweitern (R32)
- [ ] T23: Migration Platzhalter `fi_attendance_locked`, `fi_event_locked` (false); Prüfungen in `ez_save_event` (Schritte 3, 3a, 10a), `ez_cancel_event`, `ez_delete_event`, `ez_upsert_planned_event`, `ez_cancel_planned_event`; `is_settled` in `ez_get_event` (R34)
- [ ] T24: Migration `ez_settlement_basis` und Erweiterung `ez_climbing_points_report` um FI-Rechte (R33)
- [ ] T25: Fehlercodes `EZ_SETTLED`, `EZ_REMUNERATION_INACTIVE` in contracts/error-codes.md
- [ ] T26: pgTAP: Vorbelegung je Einsatzart und Auswahl (inkl. „keine Vergütung“, inaktive Abrechnungsart); Sperre mit im Test ersetztem Platzhalter (`fi_event_locked`/`fi_attendance_locked` = true für eine Anwesenheit): Entfernen, Rollenwechsel, Absagen, Löschen, Kopfdaten → `EZ_SETTLED`, Bemerkung erlaubt; `ez_settlement_basis` nur mit FI-Reichweite „alle“, ohne Teilnehmer:innen, mit `training_minutes`
- [ ] T27: Frontend Feld „Vergütung“ in allen Formularen, Anzeige im Detail, Kennzeichen „abgerechnet“ und gesperrte Aktionen (US-EZ-24, US-EZ-25)
- [ ] T28: Abnahme der Ergänzung in TEST (mit T17 oder danach)

Nachtrag v0.8 (Import der Anwesenheiten 2026):
- [ ] T29: Migration Spalten `forms_id`, `settled_outside`, Anpassung `ez_events_shape` (Organisator bei Import optional), Tabelle `ez_import_former_persons` (RLS, Grants), Sperre R35 per Trigger, `ez_settlement_basis` ohne `settled_outside`
- [ ] T30: Migration `ez_import_events` (Grant nur `service_role`)
- [ ] T31: pgTAP: Import (Zuordnung, Ehemalige, Zusammenführen, Überspringen, Fehler, Probelauf), Sperre R35, Löschen, Abrechnungsgrundlage
- [ ] T32: Skript `scripts/ez-import/` mit Tests und fiktiver Beispieldatei
- [ ] T33: Frontend Kennzeichen „aus Forms übernommen“, Hinweis und gesperrte Knöpfe bei `settled_outside`, Meldung `EZ_IMPORTED`; Anleitung
- [ ] T34: Probelauf und Lauf durch den Admin (TEST nur mit der fiktiven Beispieldatei, echte Datei nur gegen PROD, v0.9)
- [ ] T35 (v0.9): Import 2025 – Kinder aus allen Gruppen bei „Kader“ und „Ohne feste Gruppe“, Schreibweisen, Ort und Personen je Zeile zusammen melden; pgTAP und Skript-Tests
- [ ] T36 (v0.10): Rolle aus der zeitlich nächsten Funktion in der Gruppe, Warnung je Vertretung; pgTAP

## 11. Annahmen und offene Punkte

Bestätigt vom Product Owner (21./22.10.2026): Modulname und Kürzel; Einsatzarten und Bezeichnungen wie im Forms-Formular; Erfassung je Gruppe; Kinder mit Vor- bzw. Rufname und Nachname; organisierende Person aus allen Aktiven; Zeiten eintägig über Dauer-Kategorie, mehrtägig mit Start und Ende (ab Startort); Orte als Stammdaten, nur Admin pflegt, Startliste bei der Umsetzung; Kontrolle Punktekonto nur Kinder; Löschen nur Geschäftsstelle; Einsatzart und Gruppe nicht änderbar; Standardrolle Helfer:in beim Arbeitseinsatz; keine organisierende Person bei der Wettkampfbetreuung; Stichtag (mehrtägig: Startdatum); Feldlängen; Vorschlag der eigenen Gruppe ohne Rechte; kein Offline-Betrieb.

Bestätigt vom Product Owner (24.10.2026, Abgleich mit dem Forms-Formular): Training ohne Uhrzeit; Dauer eines Trainings für die Abrechnung = gültige Trainingszeit der Gruppe am Wochentag des Datums, ein kürzeres oder längeres Training nur in der Bemerkung (vorläufig); Training ohne Trainingszeit am Wochentag mit Hinweis speicherbar (vorläufig); höchstens eine Trainingszeit je Gruppe und Wochentag (Übergabe an Gruppen v1.0); mindestens eine Teilnehmer:in auch bei Fahrten, Trainingslager und Wettkampfbetreuung; Einsatzart Wettkampfbetreuung; Anmeldung von Fahrten als eigene Spezifikation.

Bestätigt vom Product Owner (24.10.2026, Übergabe der Planungshilfe Touren und Kurse v1.2): Die Planungshilfe erzeugt den Einsatz Kurs bzw. Tour bei „in Yolawo angelegt“ und sagt ihn bei Absage ab (Stand „abgesagt“ statt Löschen); Kurs, Tour und Trainingslager sind im MVP auch von Hand anlegbar; Kurs und Tour ohne Gruppe, mit Referat, Titel, organisierender Person, Zeiten und nur Trainer:innen und Helfer:innen (keine Teilnehmenden); Trainingslager wie Mehrtagesfahrt (mit Gruppe und Teilnehmer:innen); Titel 1–90 Zeichen für alle Einsatzarten (die Planungshilfe muss nicht mehr kürzen); „abgesagt“ für alle Einsatzarten, mit Grund, durch Nutzer mit Schreibrecht, zurücknehmbar, nur ohne anwesende Personen; Einsätze aus der Planungshilfe: Kopf, Absage und Löschen nur über die Planungshilfe, in der Anwesenheitserfassung nur die Anwesenheit; Stände „eingetragen / anwesend / nicht erschienen“ bei Kurs und Tour wie beim Arbeitseinsatz.

Bestätigt vom Product Owner (24.10.2026, Durchgang aller Annahmen): Schreiben nur über Datenbankfunktionen; „eintägig/mehrtägig“ nach dem Speichern änderbar; Gruppenleitung mit Rolle Trainer:in vorbelegt; Probetrainings nur beim Training; neue Person beim Arbeitseinsatz erst nach dem ersten Speichern; „alle anwesend“ lässt „nicht erschienen“ unverändert; Kurs und Tour von Hand mit Rolle Trainer:in vorbelegt; Liste Standard aktuelles Halbjahr, 50 je Seite; Probetrainings in der Kontrollliste getrennt; Warnung ohne Link bei nicht lesbarem Einsatz; Darstellung „abgesagt“ und Hinweistext zur Planungshilfe; Bemerkung bei Einsätzen aus der Planungshilfe änderbar, Rolle aus der Planung fest; Absage aus der Planungshilfe mit anwesenden Personen abgelehnt; „durchgeführt“ = mindestens eine Trainer:in oder Helfer:in anwesend; Rücknahme der Absage ohne Doppel-Warnung; Schutz gegen Doppel-Speichern; Entwurf im Browser nur mit IDs; Bestätigung „Person informiert“ in eigener Tabelle, nur Geschäftsstelle liest, gelöscht mit der Person; Mengengerüst und Antwortzeiten; `ez_person_visible` enger als in spec.md AD v0.8; `tk_plan_id` ohne FK; Namen der Testgruppen an den Seed Gruppen angepasst.

Geändert vom Product Owner (24.10.2026): Wettkampfbetreuung mit einer oder mehreren Gruppen (R30, statt „nur mit Gruppe“); Referat bei Einsätzen ohne Gruppe änderbar (R19); ruhende und ausgeschiedene Dublettentreffer direkt wieder aktiv eintragen (R31, statt Hinweis an die Geschäftsstelle); bei mehreren eigenen Gruppen keine Vorauswahl (R18).

Entschieden zum Querschnitts-Check der Administration (Product Owner 24.10.2026): Q1 – eigene Aktion „freigeben“ im Rechtemodell (betrifft Administration und Planungshilfe, nicht die Anwesenheitserfassung); Q2 – `ea_person_names` wird je Modul erweitert (wie `ez_person_visible`).

Bestätigt vom Product Owner (24.10.2026, neue Annahmen v0.3): Alle Gruppen einer Wettkampfbetreuung gehören zum selben Referat, weitere Gruppen nach dem Speichern nicht änderbar; Referat bei Kurs und Tour von Hand änderbar wie beim Arbeitseinsatz; beim Reaktivieren kein erneutes Häkchen nach Art. 13 DSGVO; Reaktivieren auch referatsübergreifend (eine Person, die zuletzt in einem anderen Referat aktiv war, wird im Referat des Arbeitseinsatzes wieder aktiv).

Freigabe: Status Ready am 24.10.2026 (Product Owner). Übernommen aus der Administration (Entscheidungen des Product Owners im Chat Administration): Reaktivieren auch ohne Ehrenamtsstatus (R45a); `created_in` je nach Rechteweg (v0.8.2). Der Wortlaut der Rückfrage für Personen ohne Ehrenamtsstatus (R31) ist ein Vorschlag und wird in der Abnahme bestätigt.

Offene technische Annahme (legt die Umsetzung fest):
- [ANNAHME] Länge von `notice_version` 1–50 Zeichen.

Offen (kein Blocker für den MVP):
- Entschieden 24.10.2026 (Chat Finanzen): Lehreinheiten bei Kursen erfasst Finanzen in Iteration 1 von Hand bzw. aus der Planungshilfe, nicht die Anwesenheitserfassung.
- [OFFEN] Doppelte Erfassung von Kurs und Tour: Ein von Hand angelegter Kurs und ein später aus der Planungshilfe erzeugter Einsatz für dieselbe Veranstaltung werden nicht erkannt (R8 gilt nur für Einsätze mit Gruppe). Hinweis im Formular reicht [ANNAHME], oder Warnung bei gleichem Referat, Datum und Einsatzart?
- Entschieden 24.10.2026 (Chat Finanzen): Beginn und Ende mehrtägiger Einsätze bleiben optional; ohne Uhrzeit zählt der Tag in Finanzen als Tagessatz mit Hinweis und Korrekturmöglichkeit.
- Entschieden 24./25.10.2026 (Q4): Löschfrist der Einsätze und Anwesenheiten 5 Jahre wie überall, auch als Abrechnungsgrundlage; Belege liegen in der Finanzbuchhaltung. Der Löschlauf kommt übergreifend nach dem MVP.
- [OFFEN] Text des Hinweises und Link auf die Datenschutzhinweise der Sektion (Product Owner, vor dem Start der Anwesenheitserfassung); Kennung `notice_version`.
- Entschieden 24.10.2026 (Chat Finanzen): Sperre abgerechneter Anwesenheiten ab dem Abschluss der Abrechnung in Finanzen (R34, Nachtrag v0.6).

Annahmen v0.6 (bei Abnahme bestätigen):
- [ANNAHME] Abrechnungsart bleibt beim Wechsel eintägig/mehrtägig; Hinweis auf die neue Vorbelegung.
- [ANNAHME] Bei Einsätzen aus der Planungshilfe ist die Abrechnungsart in der Anwesenheitserfassung änderbar (Einzelfälle; v0.7: die Gemeinschaftstour übergibt die Planungshilfe selbst, R26a). Speichert die Planungshilfe danach erneut mit gesetztem Code, gilt wieder ihr Wert.
- [ANNAHME] Ort bleibt bei abgerechneten Einsätzen änderbar (nicht abrechnungsrelevant).

Entschieden vom Product Owner (25./26.12.2026, Nachtrag v0.8, entwurf-iteration-1.md EZ Teil C): Anwesenheiten 2026 per Skript übernehmen; erfassende Person nicht übernehmen (C-1); ehemalige Teilnehmer:innen nur mit Vorname und Platzhalter „(ehemalig)“, ohne weitere Daten (C-2, C-8); fehlende Trainer:in = Fehler (C-3); Stichtag „außerhalb abgerechnet“ 30.11.2026 (C-4); Löschfrist der Ehemaligen 5 Jahre nach der letzten Anwesenheit (C-5); keine Teilnahme für Ehemalige, Gruppenbezug aus den Anwesenheiten (C-6); Spalten und Formate der Forms-Excel (Q3, Q4a–Q4f); Gruppe „Kader“ für Wettkampfbetreuungen (Q4b).

Entschieden vom Product Owner (31.12.2026, v0.9): auch 2025 übernehmen; eigene Gruppe „Ohne feste Gruppe“. Annahme v0.9: [ANNAHME] Einsätze aus 2025 haben keine Abrechnungsart, weil die Vorbelegung (R32) erst ab 01.01.2026 gilt; sie sind ohnehin außerhalb abgerechnet.
Entschieden vom Product Owner (31.12.2026, v0.10): Rolle beim Import aus der zeitlich nächsten Funktion in der Gruppe; die Funktionen in PROD werden nicht zurückdatiert.

Annahmen v0.8: [ANNAHME] Die Ehemaligen werden mit der allgemeinen Löschung der Einsätze nach 5 Jahren gelöscht; bis dahin gibt es keinen eigenen Löschlauf (erste Löschung 2030 für Einsätze aus 2025, v0.9). [ANNAHME] Kein Zurücknehmen eines ganzen Laufs per Skript (Vorschlag C6 aus dem Entwurf); einzelne Einsätze löscht die Geschäftsstelle. Offen: Abrechnungsperiode der Trainings bis 30.11. (C-7, Finanzen).
