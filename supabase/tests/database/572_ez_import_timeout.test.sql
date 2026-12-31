-- EZ spec.md v0.9 Abschnitt 7a: eigenes Zeitlimit für den Import; gleiche Namen in mehreren Zeilen. Alle Daten fiktiv.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select ok((select 'statement_timeout=90s' = any(proconfig) from pg_proc
            where oid = 'public.ez_import_events(jsonb, jsonb, date, boolean)'::regprocedure),
  'Import mit eigenem Zeitlimit');
select ok(not has_function_privilege('authenticated', 'public.ez_import_events(jsonb, jsonb, date, boolean)', 'execute'),
  'weiterhin nicht für angemeldete Nutzer:innen');

insert into public.gr_groups (id, name, referat_id)
select 'c0000000-0000-4000-8000-000000000798', 'Zeitlimitgruppe', referat_id
  from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000001';
insert into public.ea_persons (id, first_name, last_name, kind, created_in, volunteer_status, volunteer_status_since) values
  ('a0000000-0000-4000-8000-000000000721', 'Tara', 'Mehrfachtrainerin', 'human', 'EA', 'active', date '2025-01-01');

create temp table result as
select public.ez_import_events(
  (select jsonb_agg(jsonb_build_object('row', i, 'forms_id', 'z' || i, 'kind', 'training_trip', 'group', 'Zeitlimitgruppe',
     'date', date '2025-05-01' + i, 'start_date', date '2025-05-01' + i, 'end_date', date '2025-05-02' + i,
     'title', 'Fahrt ' || i, 'organizer', 'Tara Mehrfachtrainerin',
     'trainers', jsonb_build_array('Tara Mehrfachtrainerin', 'Nora Unbekannt'), 'children', '[]'::jsonb))
     from generate_series(2, 4) i), '{}', date '2026-11-30', true) as value;

select is((select count(*)::int from result, jsonb_array_elements(value -> 'errors') e
            where e ->> 'message' like '%Nora Unbekannt%'), 3, 'unbekannter Name in jeder Zeile gemeldet');
select is((select count(*)::int from result, jsonb_array_elements(value -> 'errors') e
            where e ->> 'message' like '%Mehrfachtrainerin%'), 0, 'bekannter Name in jeder Zeile gefunden');
select is((select value ->> 'written' from result), 'false', 'Probelauf schreibt nichts');

select * from finish();
rollback;
