# Plan: Materialausleihe (MA) – MVP Bestand

Umsetzungsdatei zu [spec.md](spec.md) v0.2 (Ready, 22.12.2026); Tasks in [tasks.md](tasks.md). Hält die technischen Entscheidungen fest; fachlich gilt die Spec. Weitere Plan-Artefakte: [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md).

Branch: `claude/laughing-mendel-n5x46u` (Vorgabe der Sitzung; nach der Konvention wäre es `ma-bestand`). Stand: 22.12.2026.

## Summary

Neues Fachmodul „Materialausleihe“: Bestand an Leihmaterial (Kategorien, Materialien mit Größen und Anzahl, Stücke mit Zustand, Anschaffung, Prüfung und Zusatzfeldern, Foto je Material) ersetzt die Excel-Liste der Geschäftsstelle. Technisch: sieben Tabellen `ma_` mit RLS (nur lesen), Schreiben ausschließlich über `security definer`-Funktionen mit `ad_has_level('MA', …)`, zwei Views für Verfügbarkeit und Prüfhinweise, privater Storage-Bucket `ma-photos` für Fotos (erste Storage-Nutzung im Projekt), ein pg_cron-Job für die Löschung nach 5 Jahren, Oberfläche unter `/materialausleihe` in `src/features/ma/`.

## Technical Context

**Language/Version**: SQL (PostgreSQL auf Supabase, PL/pgSQL), TypeScript 7 mit React 19 und Vite
**Primary Dependencies**: Supabase (`@supabase/supabase-js`: Auth, PostgREST, Storage; pg_cron), React Router 7 mit Loadern, shadcn/ui (Radix), `sonner` für Meldungen; Canvas-API des Browsers für das Verkleinern der Fotos (keine neue Bibliothek)
**Storage**: Postgres-Schema `public` (Tabellen `ma_…`), Supabase Storage Bucket `ma-photos` (privat)
**Testing**: pgTAP in `supabase/tests/database/` (CI-Job `db-tests` mit lokalem Stack); reine Hilfsfunktionen des Frontends (Filter, Prüfhinweise, Zielgröße der Fotos, Eingabe von Zahlen) mit `node:test` über `tsx --test` in `scripts/ma/` (Muster `scripts/tk-calc`)
**Target Platform**: statische SPA auf Cloudflare Workers (Static Assets), Supabase Free-Plan (EU)
**Project Type**: Web-Anwendung (SPA + Supabase), kein eigenes Backend
**Performance Goals**: Übersicht < 2 s bei 500 Materialien und 3000 Stücken (A14); Suche und Filter im Browser
**Constraints**: mobil ab 375 px; nur kostenfreie Pläne (Storage Free-Plan 1 GB; bei ~1 MB je Foto reicht das für ~900 Materialien); keine Rechte an `anon`
**Scale/Scope**: 13 Stories, 15 Spec-Tasks; ca. 5 Migrationen, 2 pgTAP-Dateien, 4 Seiten bzw. Dialoge

Keine offenen Punkte („NEEDS CLARIFICATION“): alle technischen Fragen sind in [research.md](research.md) entschieden.

## Constitution Check

*GATE: vor Phase 0 und nach Phase 1 geprüft (Constitution v1.2.0).*

| Prinzip | Prüfung | Ergebnis |
|---|---|---|
| I Fachliche Quelle | Umsetzung genau nach spec.md v0.2 (Ready); Begriffe nach glossar.md v1.13 (Material = `material`, Stück = `piece`, Zustand = `condition`, Prüfung = `inspection`, Zusatzfeld = `field`); Plan-Artefakte in `docs/specs/ma-materialausleihe/` | ✅ |
| II Offene Punkte | Keine fachliche Entscheidung im Plan. Abweichungen rein technisch und hier begründet (P7 Seed-Datei, P12 Testzugang Geschäftsstelle). Spätere Fragen (Q-MA6 ff.) bleiben `[OFFEN]` in der Spec | ✅ |
| III Sicherheit in der Datenbank | RLS auf allen sieben Tabellen mit `select`-Policy `ad_has_level('MA','read')`; keine Schreib-Policies, Schreiben nur über Funktionen mit Rechteprüfung; Views `security_invoker`; Storage-Policies auf `storage.objects` mit derselben Prüfung; `revoke … from public, anon`, `grant … to authenticated` in jeder Migration | ✅ |
| IV Personenmodell, Historie | Keine Personendaten im Modul außer `recorded_by` (Verweis auf `auth.users`); Anzeigename nur über `ma_piece_history` (A11). Verlauf statt Überschreiben (`ma_piece_conditions`); Löschung ausgesonderter Stücke 5 Jahre nach dem Aussondern (A9). Bestand ist kein Personenmodell, daher Spalten statt Eigenschaftszeilen; Zusatzfelder als eigene Zeilen (`ma_fields`/`ma_field_values`) | ✅ |
| V Daten, Secrets, Umgebungen | Seed nur fiktiv (`seed-ma.sql`, Abbruch bei PROD über `seed.sh`); keine Secrets; keine Arbeit gegen PROD; Bucket per Migration, keine Einstellung im Dashboard | ✅ |
| VI Automatisieren, einmal pflegen | Nächste Prüfung und Verfügbarkeit berechnet (Views), Löschung per pg_cron; keine Kopie von Personendaten | ✅ |
| VII Kostenfrei, einfach, mobil | Storage im Free-Plan, Fotos verkleinert; Karten-Layout ab 375 px; Texte deutsch mit „du“ | ✅ |

Nach Phase 1 erneut geprüft: unverändert ✅. Hinweis für später (nicht MVP): Zahlung über Mollie oder Stripe (Iteration 2) berührt Prinzip VII (kostenpflichtige Dienste) und VI (keine Mitgliederverwaltung) – vor Iteration 2 mit dem Product Owner klären (spec.md Abschnitt 11, Q-MA15, Q-MA16).

## Project Structure

### Documentation (this feature)

```text
docs/specs/ma-materialausleihe/
├── 00-steckbrief.md, 01-erhebung.md, 02-stories.md, spec.md   fachlich (nicht ändern)
├── plan.md                 dieser Plan
├── research.md             technische Entscheidungen
├── data-model.md           Tabellen, Views, Trigger, Funktionen (technisch)
├── quickstart.md           Prüfablauf lokal und in TEST
├── contracts/
│   ├── database-api.md     Funktionen, Views, Fehlercodes für das Frontend
│   └── routes.md           Routen, Seiten, Rechte in der Oberfläche
├── tasks.md                (/speckit-tasks)
└── abnahme-test.md         (T15, später)
```

### Source Code (repository root)

```text
supabase/
├── migrations/
│   ├── 20261223000100_ma_module.sql      Modul, Startwerte, Vorlage „Materialausleihe“
│   ├── 20261223000200_ma_tables.sql      Typen, Tabellen, Trigger, RLS, Views
│   ├── 20261223000300_ma_functions.sql   Pflege-Funktionen, Verlauf
│   ├── 20261223000400_ma_storage.sql     Bucket ma-photos, Policies
│   └── 20261223000500_ma_daily.sql       pg_cron-Job, is_available
├── tests/database/
│   ├── 910_ma_rights.test.sql            RLS je Vorlage, Storage-Policies, anon
│   └── 920_ma_functions.test.sql         Regeln, Fehlercodes, Nummern, Prüfhinweise
├── seed-ma.sql                           fiktive Materialien, Testzugang Mia Ausleihe
├── seed.sh                               SEED_WITH_MA=1
└── config.toml                           [storage.buckets.ma-photos] für den lokalen Stack

src/features/ma/
├── MaLayout.tsx            Route-Rahmen, Rechte (access.ts)
├── access.ts               Stufen lesen/bearbeiten/verwalten über `src/lib/rights.ts` (`hasLevel`, `requireLevel`)
├── data.ts                 Loader (Views über RLS) und Funktionen über `callFunction` (contracts/database-api.md)
├── filter.ts               reine Logik Suche/Filter (getestet in scripts/ma/)
├── errors.ts               Fehlercodes → deutsche Texte
├── photo.ts                Verkleinern, Hochladen, signierte URLs
├── liste/                  Übersicht, Filter, Karten
├── kategorien/             Dialog
├── bearbeiten/             Material anlegen/bearbeiten, Größen, Zusatzfelder, Foto
└── detail/                 Stücke, Mehrfachauswahl, Dialoge, Verlauf

scripts/ma/                 node:test für filter.ts und photo.ts (Zielgröße)

docs/anleitung/             neuer Teil „Materialausleihe“ (T14)
```

**Structure Decision**: Muster der bestehenden Module (`src/features/<kürzel>/`, Migrationen je Thema, pgTAP-Dateien mit eigener Nummer 9xx, optionaler Seed je Modul).

## Phasen

| Phase | Inhalt | Spec-Tasks | Merge |
|---|---|---|---|
| 1 | Datenbank: Modul, Tabellen, Funktionen, Storage, Job, pgTAP, Seed | T1–T7 | Auto-Merge (nur Migrationen, Tests, Seed, Umsetzungsdateien) nach grünem `db-tests` und Cloudflare-Build; `config.toml` und `seed.sh` gehören zum Seed bzw. lokalen Stack [ANNAHME: zählt als Seed] |
| 2 | Oberfläche `/materialausleihe`, Startseiten-Kachel, Anleitung, Abnahmetest | T8–T15 | Product Owner nach Prüfung der Vorschau |

## Entscheidungen

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P1 | Migrationen | fünf Dateien je Thema (siehe Struktur), Datum 20261223 | Muster SC/TK |
| P2 | Schreiben | nur über Funktionen (A8); Tabellen ohne Schreib-Policies, `grant select` an `authenticated` | Regeln mit Zeilensperre (Nummern), Verlauf in derselben Transaktion |
| P3 | Nummern der Stücke | `ma_materials.next_piece_number` mit `select … for update` in `ma_add_pieces` | lückenlos je Material, nie wieder vergeben (R10) |
| P4 | Prüfhinweise | in `ma_pieces_v` mit `public.ma_today()` (= `(now() at time zone 'Europe/Berlin')::date`); pgTAP setzt das Datum über die Funktion mit festem Wert (Muster `gr_today`) | stabile Tests über Mitternacht UTC |
| P5 | Größe Pflicht | Trigger `ma_pieces_guard`: hat das Material sichtbare Größen, braucht jedes nicht ausgesonderte Stück eine Größe | R9 |
| P6 | Zusatzfeld-Werte | Trigger `ma_field_values_guard` prüft Art und Material; Umwandlung in `ma_set_field_value` (Datum `YYYY-MM-DD`, Zahl mit Punkt; Frontend wandelt Komma) | R7, R14 |
| P7 | Seed | eigene Datei `supabase/seed-ma.sql`, nur mit `SEED_WITH_MA=1` (nicht in CI); pgTAP legt seine Testdaten selbst an | Muster SC, TK, DS; spec.md 9 nennt `seed.sql` – technisch gleichwertig, Inhalt unverändert |
| P8 | Fotos | Bucket privat, 2 MB Grenze; Browser verkleinert per Canvas auf ≤ 1600 px WebP (Qualität 0,8; bei Bedarf 0,6); Upload nach `<material_id>/<uuid>.webp`, danach `ma_set_photo`, dann alte Datei per Storage-API löschen | A10; Free-Plan |
| P9 | Anzeige der Fotos | `createSignedUrls` (1 h) für alle Fotos einer Seite in einem Aufruf im Loader der Seite | wenige Anfragen |
| P10 | Storage-Policies in Tests | pgTAP prüft die Policies über `storage.objects` (lokaler Stack hat Storage); lokal ohne Docker (P11 SC) Platzhalter-Schema `storage` in `supabase/tests/bootstrap` | CI vollständig |
| P11 | Suche | im Browser über `ma_materials_v` (alle Materialien laden); Normalisierung ohne Groß-/Kleinschreibung und mit Umlauten unverändert | A14, keine Volltextsuche nötig |
| P12 | Testzugänge | Mia Ausleihe neu (Person `a…801`, Auth `b…801`, `test.ausleihe@dav-leipzig.de`); Geschäftsstelle im Abnahmetest = Testzugang Geschäftsstelle aus `seed.sql` (b…02), da „Gerd Geschäftsstelle“ nur mit `seed-fi.sql` existiert; Rita Referentin (b…09) liest | keine Abhängigkeit vom FI-Seed |
| P13 | Startseiten-Kachel | Zahl überfälliger Stücke aus `ma_materials_v` (Summe `pieces_overdue`), nur für MA bearbeiten | A13 |
| P14 | Modul sichtbar | `is_available = true` erst in `…0500` (Phase 1), Menüpunkt erscheint erst mit Phase 2 im Frontend | Muster SC |

## Complexity Tracking

Keine Verstöße gegen die Constitution; keine Begründung nötig.

---

# Teil B: Iteration 1a – Belegungsplan und Ausleihen

Umsetzungsdatei zu [spec.md](spec.md) v0.5 Teil B (Ready, 22.12.2026); Tasks in [tasks.md](tasks.md) Teil B. Stand: 23.12.2026. Teil A (MVP) ist umgesetzt und in Produktiv (Gesamtversion 2026.12.1).

## Summary

Zwei neue Tabellen (`ma_loans`, `ma_loan_pieces`), eine Spalte (`ma_pieces.purchase_price`), acht neue und vier geänderte Funktionen. Doppelbelegung verhindert eine Ausschlussbedingung in Postgres. Namen der Ausleihenden liefert die Datenbank nur mit MA bearbeiten. `ma_daily` macht Personendaten nach 6 Monaten unkenntlich. Oberfläche: Reiter Bestand, Belegungsplan, Ausleihen, Auswertung unter `/materialausleihe`.

**Technik:** wie Teil A, keine neue Bibliothek. Der Belegungsplan ist ein eigenes CSS-Raster; Datumsrechnung als reine Funktionen in `src/features/ma/zeitraum.ts` mit `node:test`. `btree_gist` ist schon installiert (Schema `extensions`, Migration `20261027000100`).

## Constitution Check (Teil B)

| Prinzip | Prüfung | Ergebnis |
|---|---|---|
| I Fachliche Quelle | nach spec.md Teil B; Begriffe nach glossar.md v1.17 (Ausleihe = `loan`, Ausleihende:r = `borrower`) | ✅ |
| II Offene Punkte | eine Lücke gemeldet und vom Product Owner entschieden: Material mit Ausleihen löschen (siehe unten) | ✅ |
| III Sicherheit in der Datenbank | RLS auf beiden Tabellen; `ma_loans` nur mit MA bearbeiten lesbar; Schreiben nur über Funktionen; nichts an `anon` | ✅ |
| IV Personenmodell, Historie | Aktive als Verweis auf `ea_persons`, keine Kopie des Namens; Mitglieder mit Name und E-Mail (Q-MA28); Löschung nach 6 Monaten statt 5 Jahren (Entscheidung Product Owner) | ✅ |
| V Daten, Umgebungen | Seed fiktiv, nur mit `SEED_WITH_MA=1`; PROD nur über „Produktiv ausrollen“ | ✅ |
| VI, VII | Zählung berechnet statt gepflegt; keine neuen Dienste, keine Kosten; ab 375 px | ✅ |

## Phasen

| Phase | Inhalt | Spec-Tasks | Modulversion | Merge |
|---|---|---|---|---|
| 1 | Datenbank: Tabellen, Funktionen, Job, pgTAP, Seed | B-T1 bis B-T5 | MA 1.1.0 (Vorbereitung, in der Oberfläche noch nicht sichtbar) | nach CLAUDE.md Auto-Merge möglich; erst nach #120 (P27) |
| 2 | Oberfläche, Anleitung, Abnahme-Test | B-T6 bis B-T13 | MA 2.0.0 (Iteration 1) | Product Owner nach Prüfung der Vorschau |

Danach entscheidet der Product Owner über die Übergabe `main → produktiv`. Phase 1 darf ohne Phase 2 nach Produktiv: Alle Änderungen sind mit der heutigen Oberfläche verträglich (P20).

## Entscheidungen (Fortsetzung)

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P15 | Migrationen | `20261225000100_ma_loans.sql`, `…0200_ma_loan_functions.sql`, `…0300_ma_daily_loans.sql` | Nummern hinter #120 (`20261224…`), siehe P27 |
| P16 | Ausschlussbedingung | `exclude using gist (piece_id extensions.gist_uuid_ops with =, daterange(starts_on, greatest(ends_on, starts_on + 1), '[)') with &&) where (is_active)` | Muster `gr_training_times`; Rückgabetag = nächster Ausgabetag erlaubt (Q-MA31). Folge laut Spec B2.2: Eine eintägige Ausleihe belegt ihren Tag ganz |
| P17 | Meldung bei Belegung | `ma_save_loan` prüft zuerst selbst und nennt Stück und Zeitraum (`detail` als JSON); die Ausschlussbedingung fängt gleichzeitiges Speichern ab, `exclusion_violation` wird zu `MA_PIECE_TAKEN` | genaue Meldung und sichere Prüfung |
| P18 | Person wird gelöscht | Trigger auf `ma_loans`: Wird `person_id` durch `on delete set null` leer, gilt die Ausleihe als unkenntlich (`anonymized_at`, Bemerkung und Grund leer) | sonst verletzt die Löschung den Check aus Spec B2.2 und die Person ließe sich nicht löschen |
| P19 | Namen für Liste und Ausleihe | zusätzliche Funktion `ma_loan_labels(p_loans uuid[])` (bearbeiten): Name der Ausleihenden, angelegt von, geändert von | Mit der Vorlage Materialausleihe ist `ea_persons` nicht lesbar; Liste (B6.2) und Ausleihe (B6.4) brauchen den Namen auch außerhalb des Plans |
| P20 | Anschaffungspreis beim Anlegen | `ma_add_pieces` erhält einen vierten Parameter mit Standardwert (alte Signatur vorher löschen, sonst sind Aufrufe mehrdeutig); `ma_save_material` behält die Signatur und liest optional `purchase_price` je Eintrag in `p_sizes` | heutige Oberfläche läuft unverändert weiter |
| P21 | Views | `ma_pieces_v` mit `create or replace view`, neue Spalte am Ende | keine abhängigen Objekte neu anlegen |
| P22 | Unkenntlich | in `ma_daily()` ergänzt: `ends_on < ma_today() - interval '6 months'`; Rückgabewert bleibt die Zahl gelöschter Stücke | bestehender Job und Test bleiben gültig |
| P23 | Belegungsplan | Raster mit `position: sticky` für den Zeilenkopf; je Stück eine Zeile, Balken über Rasterspalten; Rückgabetag und neuer Ausgabetag am selben Tag je zur Hälfte | beide Ausleihen bleiben sichtbar |
| P24 | Daten des Plans | Loader lädt Stücke und `ma_occupancy` für den sichtbaren Zeitraum; Filter im Browser | eine Abfrage je Zeitraum (B8) |
| P25 | Freie Stücke | im Browser aus Bestand und `ma_occupancy` berechnet (`zeitraum.ts`, dieselbe Regel wie P16); für Zeiträume über 93 Tage Hinweis `MA_RANGE_TOO_LONG` | keine zusätzliche Funktion |
| P26 | Auswertung | `ma_piece_stats` je Stück, Summen je Material und Kategorie im Browser | klein genug (A14, A31) |
| P27 | Reihenfolge mit #120 | #120 (Stripe, Migrationen `20261224…`) zuerst mergen. Kommt #120 später, müssen dessen Migrationen neue Nummern erhalten | `supabase db push` lehnt Migrationen ab, die älter sind als die letzte eingespielte; „Produktiv ausrollen“ würde abbrechen |

## Entschieden: Material mit Ausleihen löschen

Beim Planen als Lücke gemeldet, vom Product Owner am 23.12.2026 entschieden: nur aussondern, nicht löschen (spec.md v0.5 R32, `MA_HAS_LOANS`). `ma_delete_material` sperrt das Material, prüft `ma_loan_pieces` über die Stücke und bricht vor dem Löschen ab. Annahme A33 (auch künftige und abgesagte Ausleihen sperren) ist bestätigt.

## Nachtrag: Nummern frei wählbar (Product Owner 23.12.2026)

Auftrag im Chat: Nummern der Stücke beim Anlegen selbst bestimmen (Kürzel wie „KG-01“), je neues Stück ein Feld; eindeutig im ganzen Bestand; nachträglich änderbar. Ersetzt P3.

| # | Thema | Entscheidung | Grund |
|---|---|---|---|
| P28 | Datentyp | `ma_pieces.number` wird `text` (1–20 Zeichen, getrimmt); `ma_materials.next_piece_number` entfällt; Views `ma_pieces_v`, `ma_materials_v` unverändert neu angelegt (Migration `20261229000100`) | Spalte mit abhängigen Views |
| P29 | Eindeutigkeit | im ganzen Bestand ohne Groß-/Kleinschreibung, geprüft in `ma_check_numbers` unter `pg_advisory_xact_lock`; hart in der Tabelle nur je Material | bestehende Stücke tragen materialübergreifend dieselben Zahlen (1, 2, 3 …), bis sie umbenannt werden |
| P30 | Schnittstelle | `ma_add_pieces(p_material, p_size, p_numbers text[], p_purchase_price)`, `p_sizes[].numbers` statt `add_count`, neue Funktion `ma_set_piece_number`; Fehler `MA_NUMBER_TAKEN` mit `detail` | Meldung nennt Nummer und Material |
| P31 | Sortierung | im Browser natürlich (`compareNumbers`, KG-2 vor KG-10) | Datenbank sortiert Text nur alphabetisch |
| P32 | Oberfläche | Formular: je Größe bzw. ohne Größen eine Liste von Feldern (`NummernEingabe`, Enter = nächstes Feld, eingefügte Liste wird aufgeteilt); Detailseite: Stift je Stück öffnet „Nummer ändern“ | Vorgabe „jede Nummer frei eintippen“ |

# Teil C: Iteration 1b – Ausgabe, Rücknahme und Bezahlung

**Quelle**: spec.md MA Teil C | **Schnittstellen**: [contracts/database-api.md](contracts/database-api.md) Teil C

## Entscheidungen

| Nr. | Entscheidung | Grund |
|---|---|---|
| P33 | Eine einzige Rechenstelle `ma_loan_money(uuid[])`; Oberfläche, Ausgabe, Rückzahlung und Löschung lesen von dort | Beträge dürfen sich nicht widersprechen |
| P34 | Bis zur Ausgabe wird gerechnet, ab der Ausgabe gelten die festgehaltenen Beträge (`fee`, `deposit`, `ma_loan_charges`) | R36: spätere Preisänderungen ändern nichts |
| P35 | Ein Betrag von Hand merkt sich, wogegen er gesetzt wurde (`…_manual_base`), und verfällt, wenn sich der berechnete Betrag ändert | A38, A51 |
| P36 | `ma_loan_pieces.ends_on` wird bei früherer Rückgabe gekürzt, bei späterer nicht verlängert; „überfällig“ rechnet `ma_taken_detail` bis heute dazu | Folgereservierungen bleiben bestehen (R41), die Ausschlussbedingung greift nicht rückwirkend |
| P37 | Einnahmen je Stück auf den Cent genau über laufende Summen verteilt | Summe je Ausleihe stimmt immer |
| P38 | Migrationsnummern ab `20270104000400` | nach den Migrationen auf `main` (#180, #199) |

# Plan: Teil D – Iteration 2 (Homepage)

**Quelle**: spec.md MA v0.9 Teil D | **Schnittstellen**: [contracts/database-api.md](contracts/database-api.md) Teil D

| Nr. | Entscheidung | Grund |
|---|---|---|
| P39 | Unbestätigte Anfragen werden gelöscht statt auf „verfallen“ gesetzt; der Zustand des Links steht in `ma_loan_requests` ohne Personendaten | R54, US-MA-44 AK4 |
| P40 | Reservierungen der Homepage laufen nacheinander (Advisory Lock), dazu Zeilensperren auf den Stücken | Grenzen aus D5.5 und das letzte Stück lassen sich nicht durch gleichzeitige Aufrufe umgehen |
| P41 | `ma_expire_requests` läuft alle 10 Minuten und zusätzlich beim Ansehen und Reservieren | abgelaufenes Material ist sofort wieder frei |
| P42 | Grenze je Anschluss über den HMAC der IP-Adresse, bei IPv6 über das Netz (/64) | keine IP-Adresse gespeichert, kein neues Secret |
| P43 | Migrationsnummern ab `20270106000100` | nach dem Dashboard auf `main` (#244) |
