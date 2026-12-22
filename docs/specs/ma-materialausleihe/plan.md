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
