-- Mengentest zur Auswertung der Gruppen (spec.md DS v0.3 12.9): 30 Gruppen mit 600 Teilnehmer:innen, 3 Jahre mit je rund
-- 3.600 Trainings und 45.000 Anwesenheiten. „Heute“ ist der 30.06.2028. Zeiten sind Anhaltspunkte (clock_timestamp()).
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);
create or replace function public.ad_today() returns date language sql stable set search_path = '' as $$ select date '2028-06-30' $$;
create temp table ref as select id from public.ea_referate where name = 'Kinder und Jugend';

insert into public.gr_groups (id, name, referat_id)
select ('c7250000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'Menge ' || n, ref.id from ref, generate_series(1, 30) n;
insert into public.ea_persons (id, first_name, last_name, kind, created_in)
select ('a7250000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'Menge' || n, 'Auswertung', 'human', 'GR' from generate_series(1, 600) n;
insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
select ('a7250000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, t.id, jsonb_build_object('date', date '2012-01-01' + n * 5), '2020-01-01'
  from public.ea_property_types t, generate_series(1, 600) n where t.system_key = 'birth_date';
insert into public.gr_memberships (group_id, person_id, joined_on)
select ('c7250000-0000-4000-8000-' || lpad((n % 30 + 1)::text, 12, '0'))::uuid, ('a7250000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, '2025-07-01'
  from generate_series(1, 600) n;
create temp table e as
select gen_random_uuid() as id, g, date '2025-07-01' + (i * 1095 / 360) as d from generate_series(1, 30) g, generate_series(0, 359) i;
insert into public.ez_events (id, kind, span, referat_id, group_id, start_date, location_id, client_request_id, created_by)
select e.id, 'training', 'single', ref.id, ('c7250000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, d,
       (select id from public.ad_locations limit 1), gen_random_uuid(), 'b0000000-0000-4000-8000-000000000002' from e, ref;
insert into public.ez_attendances (event_id, person_id, role)
select e.id, ('a7250000-0000-4000-8000-' || lpad((k * 30 + g - 1)::text, 12, '0'))::uuid,
       (case when k = 13 then 'trainer' else 'participant' end)::public.ez_role from e, generate_series(1, 13) k;
analyze public.ez_events; analyze public.ez_attendances; analyze public.gr_memberships; analyze public.ea_properties;

select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-000000000032", "role": "authenticated"}', true);
create function pg_temp.ms(p_sql text) returns numeric language plpgsql as $$
declare v timestamptz := clock_timestamp();
begin execute p_sql; return round(extract(epoch from clock_timestamp() - v) * 1000); end $$;
create temp table t as select pg_temp.ms('select public.ds_group_overview((select id from ref))') as uebersicht,
  pg_temp.ms('select public.ds_group_detail(''c7250000-0000-4000-8000-000000000001'')') as detail;
select diag('Übersicht ' || uebersicht || ' ms, Gruppendetail ' || detail || ' ms') from t;
select cmp_ok((select uebersicht from t), '<', 2000::numeric, 'Übersicht unter 2 s');
select cmp_ok((select detail from t), '<', 2000::numeric, 'Gruppendetail unter 2 s');
select * from finish();
rollback;
