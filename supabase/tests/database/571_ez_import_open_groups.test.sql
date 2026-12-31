-- EZ spec.md v0.9 Abschnitt 7a: Import 2025 – Gruppen ohne eigene Teilnehmer:innen (open_groups) suchen Kinder in allen
-- Gruppen; ein fehlender Ort verdeckt die Personen nicht. Alle Daten fiktiv; Ort und Gruppe c…01 aus dem Seed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into public.gr_groups (id, name, referat_id)
select 'c0000000-0000-4000-8000-000000000799', 'Ohne feste Gruppe', referat_id
  from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000001';
insert into public.ea_persons (id, first_name, last_name, kind, created_in, volunteer_status, volunteer_status_since) values
  ('a0000000-0000-4000-8000-000000000711', 'Tara', 'Offentrainerin', 'human', 'EA', 'active', date '2025-01-01'),
  ('a0000000-0000-4000-8000-000000000712', 'Runa', 'Offenkind', 'human', 'GR', null, null);
insert into public.gr_memberships (group_id, person_id, joined_on) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000712', date '2026-07-01');

create temp table result (kind text primary key, value jsonb);
create function pg_temp.trip() returns jsonb language sql as $$
  select '[{"row": 2, "forms_id": "o1", "kind": "training_trip", "group": "ohne feste Gruppe", "date": "2025-05-16",
            "start_date": "2025-05-16", "end_date": "2025-05-18", "title": "Fahrt Test", "organizer": "Tara Offentrainerin",
            "trainers": ["Tara Offentrainerin"], "children": ["Runa", "Quirin"]}]'::jsonb $$;

insert into result values ('closed', public.ez_import_events(pg_temp.trip(), '{}', date '2026-11-30', true));
select is((select value -> 'counts' ->> 'former_persons' from result where kind = 'closed'), '2',
  'ohne open_groups: nur in der Gruppe gesucht');

insert into result values ('open', public.ez_import_events(pg_temp.trip(), '{"open_groups": ["ohne feste gruppe"]}', date '2026-11-30', false));
select is((select value -> 'errors' from result where kind = 'open'), '[]'::jsonb, 'open_groups: ohne Fehler');
select is((select value ->> 'written' from result where kind = 'open'), 'true', 'open_groups: geschrieben');
select is((select value -> 'counts' ->> 'former_persons' from result where kind = 'open'), '1',
  'Kind aus anderer Gruppe gefunden, nur unbekanntes Kind ehemalig');
select ok(exists (select 1 from public.ez_attendances a join public.ez_events e on e.id = a.event_id
                   where e.forms_id = 'o1' and a.person_id = 'a0000000-0000-4000-8000-000000000712'),
  'Anwesenheit am vorhandenen Kind');
select is((select start_date || ' ' || span || ' ' || settled_outside from public.ez_events where forms_id = 'o1'),
  '2025-05-16 multi true', 'Einsatz 2025: mehrtägig, außerhalb abgerechnet');
select is((select remuneration_kind_id from public.ez_events where forms_id = 'o1'), null::uuid,
  '2025: keine Abrechnungsart (Vorbelegung gilt ab 2026)');

-- Ort und Personen in einer Meldung
insert into result values ('errors', public.ez_import_events('[
  {"row": 3, "forms_id": "o2", "kind": "training", "group": "Jugendgruppe Test 1", "date": "2025-05-20", "location": "Mond",
   "trainers": ["Unbekannte Trainerin"], "children": ["Runa"]},
  {"row": 4, "forms_id": "o3", "kind": "training", "group": "Jugendgruppe Test 1", "date": "2025-05-22",
   "trainers": ["Tara Offentrainerin"], "children": ["Runa"]},
  {"row": 5, "forms_id": "o4", "kind": "training", "group": "Jugendgruppe Test 1", "date": "2025-05-27", "location": "Kletterhalle Test",
   "trainers": ["Tara Offentrainerin"], "children": ["Runa"]}]', '{}', date '2026-11-30', false));
select is((select value -> 'errors' -> 0 ->> 'message' from result where kind = 'errors'),
  'Ort „Mond“ nicht gefunden (Zuordnungstabelle ergänzen); Trainer:in „Unbekannte Trainerin“ gibt es im Vereins OS nicht (im Ehrenamtsmanagement anlegen oder Zuordnungstabelle).',
  'Ort und Trainer:in zusammen gemeldet');
select is((select value -> 'errors' -> 1 ->> 'message' from result where kind = 'errors'), 'Ort fehlt.', 'Ort fehlt');
select is((select jsonb_array_length(value -> 'errors') from result where kind = 'errors'), 2, 'Zeile ohne Fehler bleibt ohne Meldung');
select is((select count(*) from public.ez_events where forms_id in ('o2', 'o3', 'o4'))::int, 0, 'Fehler: nichts geschrieben');
select ok(not has_function_privilege('authenticated', 'public.ez_import_events(jsonb, jsonb, date, boolean)', 'EXECUTE'),
  'weiter nur service_role');

select * from finish();
rollback;
