-- EZ spec.md v0.10 Abschnitt 7a: Rolle aus der zeitlich nächsten Funktion in der Gruppe. Alle Daten fiktiv.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into public.gr_groups (id, name, referat_id)
select v.id::uuid, v.name, g.referat_id
  from public.gr_groups g, (values ('c0000000-0000-4000-8000-000000000796', 'Rollengruppe'),
                                   ('c0000000-0000-4000-8000-000000000797', 'Andere Rollengruppe')) v (id, name)
 where g.id = 'c0000000-0000-4000-8000-000000000001';
insert into public.ea_persons (id, first_name, last_name, kind, created_in, volunteer_status, volunteer_status_since)
select ('a0000000-0000-4000-8000-00000000073' || n)::uuid, 'Rolle' || n, 'Test', 'human', 'EA', 'active', date '2025-01-01'
  from generate_series(1, 6) n;
insert into public.ea_properties (person_id, property_type_id, field_values, related_group_id, valid_from, valid_to)
select ('a0000000-0000-4000-8000-00000000073' || v.n)::uuid, t.id, jsonb_build_object('function', v.fn), v.grp::uuid, v.von::date, v.bis::date
  from public.ea_property_types t, (values
    (1, 'Helfer:in',  'c0000000-0000-4000-8000-000000000796', '2026-12-23', null),
    (2, 'Trainer:in', 'c0000000-0000-4000-8000-000000000796', '2026-12-23', null),
    (3, 'Trainer:in', 'c0000000-0000-4000-8000-000000000797', '2025-01-01', null),
    (4, 'Helfer:in',  'c0000000-0000-4000-8000-000000000796', '2025-01-01', '2025-04-30'),
    (4, 'Trainer:in', 'c0000000-0000-4000-8000-000000000796', '2026-01-01', null),
    (5, 'Helfer:in',  'c0000000-0000-4000-8000-000000000796', '2025-01-01', '2025-12-31'),
    (5, 'Trainer:in', 'c0000000-0000-4000-8000-000000000796', '2026-01-01', null)) v (n, fn, grp, von, bis)
 where t.system_key = 'group_function';

create temp table result as
select public.ez_import_events(
  (select jsonb_agg(jsonb_build_object('row', i, 'forms_id', 'r' || i, 'kind', 'training_trip', 'group', 'Rollengruppe',
     'start_date', date '2025-05-01' + i, 'end_date', date '2025-05-02' + i, 'title', 'Fahrt ' || i,
     'trainers', '["Rolle1 Test","Rolle2 Test","Rolle3 Test","Rolle4 Test","Rolle5 Test","Rolle6 Test"]'::jsonb,
     'children', '[]'::jsonb)) from generate_series(2, 3) i), '{}', date '2026-11-30', false) as value;

select is((select value -> 'errors' from result), '[]'::jsonb, 'ohne Fehler');
select is((select value ->> 'written' from result), 'true', 'geschrieben');

create function pg_temp.att(p_n int) returns text language sql as $$
  select a.role || case when a.is_substitute then ' Vertretung' else '' end
    from public.ez_attendances a join public.ez_events e on e.id = a.event_id
   where e.forms_id = 'r2' and a.person_id = ('a0000000-0000-4000-8000-00000000073' || p_n)::uuid $$;
select is(pg_temp.att(1), 'helper', 'Funktion erst später eingetragen: Helfer:in bleibt Helfer:in');
select is(pg_temp.att(2), 'trainer', 'Funktion erst später eingetragen: Trainer:in ohne Vertretung');
select is(pg_temp.att(3), 'trainer Vertretung', 'Funktion nur in anderer Gruppe: Vertretung');
select is(pg_temp.att(4), 'helper', 'zwischen zwei Funktionen: die zeitlich nächste');
select is(pg_temp.att(5), 'helper', 'am Datum gültige Funktion geht vor');
select is(pg_temp.att(6), 'trainer Vertretung', 'nie eine Funktion: Vertretung');
select is((select count(*)::int from result, jsonb_array_elements(value -> 'warnings') w where w ->> 'message' like '%in Vertretung%'),
  2, 'Hinweis je Person und Gruppe nur einmal');

select * from finish();
rollback;
