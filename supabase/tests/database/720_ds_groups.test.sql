-- Auswertung der Gruppen im Dashboard (spec.md DS v0.3 Abschnitt 12). „Heute“ ist in dieser Transaktion der 15.06.2027.
-- Alle Daten fiktiv; erwartete Werte von Hand gerechnet.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create or replace function public.ad_today() returns date language sql stable set search_path = '' as $$ select date '2027-06-15' $$;

create function pg_temp.as_user(p_n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'b0000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'),
                                                             'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_owner() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', true); end $$;
create function pg_temp.g(n int) returns uuid language sql as $$ select ('c7200000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.p(n int) returns uuid language sql as $$ select ('a7200000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

create temp table refs as select id, name from public.ea_referate;
grant select on refs to authenticated;
create function pg_temp.ref(p text) returns uuid language sql as $$ select id from refs where name = p $$;

-- Eigenes, leeres Referat für exakte Summen; Kim (Kinder und Jugend) sieht nur Gruppen des eigenen Referats
update public.gr_groups set dissolved_on = date '2024-12-31' where referat_id = pg_temp.ref('Kinder und Jugend');
insert into public.gr_groups (id, name, referat_id) values
  (pg_temp.g(1), 'Auswertung A', pg_temp.ref('Kinder und Jugend')),
  (pg_temp.g(2), 'Auswertung B ohne Teilnahmen', pg_temp.ref('Kinder und Jugend')),
  (pg_temp.g(3), 'Auswertung C ohne Trainings', pg_temp.ref('Kinder und Jugend')),
  (pg_temp.g(4), 'Auswertung Klettern', pg_temp.ref('Klettern'));

-- Personen 1–6: 8 Jahre, 7–10: 10 Jahre, 11: ohne Geburtsdatum, 12: wird am 01.03.2027 neun, 13: wird am 01.03.2027
-- fünfzehn, 14: ehemalig ohne Teilnahme; 21: Trainerin mit Lizenz, 22 und 23: Helfer:innen, 24: Trainer ohne Lizenz
insert into public.ea_persons (id, first_name, last_name, kind, created_in)
select pg_temp.p(n), 'P' || n, case when n = 14 then '(ehemalig)' else 'Auswertung' end, 'human', 'GR'
  from generate_series(1, 24) n where n <= 14 or n >= 21;
insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
select pg_temp.p(v.n), t.id, jsonb_build_object('date', v.d), date '2020-01-01'
  from public.ea_property_types t,
       (select n, case when n <= 6 then '2018-09-01' when n <= 10 then '2016-09-01' when n = 12 then '2018-03-01'
                       else '2012-03-01' end as d from generate_series(1, 13) n where n <> 11) v
 where t.system_key = 'birth_date';
insert into public.gr_memberships (group_id, person_id, joined_on, left_on)
select pg_temp.g(1), pg_temp.p(n), case when n = 10 then date '2027-03-01' else date '2026-07-01' end, null
  from generate_series(1, 10) n;
insert into public.ea_properties (person_id, property_type_id, field_values, related_group_id, valid_from)
select pg_temp.p(v.n), t.id, jsonb_build_object('function', v.f), pg_temp.g(1), date '2026-12-23'
  from public.ea_property_types t, (values (21, 'Trainer:in'), (22, 'Helfer:in'), (23, 'Helfer:in'), (24, 'Trainer:in')) v (n, f)
 where t.system_key = 'group_function';
insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
select pg_temp.p(21), t.id, jsonb_build_object('qualification_type', q.id, 'valid_until', '2027-08-31'), date '2026-01-01'
  from public.ea_property_types t, (select id from public.ad_qualification_types where dosb_eligible limit 1) q
 where t.system_key = 'license';

create temp table ev (key text primary key, id uuid);
create function pg_temp.training(p_key text, p_group uuid, p_date date, p_kids int[], p_sup int[], p_trials int default 0,
                                 p_cancel text default null) returns void language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into public.ez_events (id, kind, span, referat_id, group_id, start_date, location_id, client_request_id, created_by,
                                cancelled_at, cancel_reason)
  select v, 'training', 'single', g.referat_id, g.id, p_date, (select id from public.ad_locations limit 1), gen_random_uuid(),
         'b0000000-0000-4000-8000-000000000002', case when p_cancel is not null then now() end, p_cancel
    from public.gr_groups g where g.id = p_group;
  insert into public.ez_attendances (event_id, person_id, role) select v, pg_temp.p(n), 'participant' from unnest(p_kids) n;
  insert into public.ez_attendances (event_id, person_id, role)
  select v, pg_temp.p(n), (case when n in (21, 24) then 'trainer' else 'helper' end)::public.ez_role from unnest(p_sup) n;
  insert into public.ez_trial_participants (event_id, first_name) select v, 'Probe' || n from generate_series(1, p_trials) n;
  insert into ev values (p_key, v);
end $$;
create function pg_temp.need(p text) returns int language sql as $$ select need from public.gr_supervision_needs(array(select id from ev where key = p)) $$;

-- 1. Halbjahr 2027, Gruppe A
select pg_temp.training('gemischt', pg_temp.g(1), '2027-02-01', '{1,2,3,4,5,6,7,8,9,10}', '{21,22,23}');  -- 10 gehört erst ab März dazu
select pg_temp.training('unter', pg_temp.g(1), '2027-03-08', '{1,2,3,4,5,6,7,8,9,10}', '{21,22}');
select pg_temp.training('probe', pg_temp.g(1), '2027-04-05', '{7,8,9}', '{21}', 2);
select pg_temp.training('unklar', pg_temp.g(1), '2027-05-03', '{1,11}', '{21}');
select pg_temp.training('leer', pg_temp.g(1), '2027-05-10', '{}', '{}');
select pg_temp.training('abgesagt', pg_temp.g(1), '2027-05-17', '{}', '{}', 0, 'Halle belegt');
select pg_temp.training('zukunft', pg_temp.g(1), '2027-06-22', '{1}', '{21}');
-- Gruppe B: Trainings ohne Teilnahmen; Altersgrenzen am Tag davor und am Geburtstag
select pg_temp.training('acht', pg_temp.g(2), '2027-02-28', '{12,7,8,9}', '{21}');
select pg_temp.training('neun', pg_temp.g(2), '2027-03-01', '{12,7,8,9}', '{21}');
select pg_temp.training('vierzehn', pg_temp.g(2), '2027-02-28', '{13,1,7,8}', '{21}');
select pg_temp.training('fuenfzehn', pg_temp.g(2), '2027-03-01', '{13,1,7,8}', '{21}');
select pg_temp.training('nurprobe', pg_temp.g(2), '2027-03-03', '{}', '{21}', 1);
-- Übernahmezeit
select pg_temp.training('alt1', pg_temp.g(1), '2026-02-02', '{1,2,3,14}', '{21,22}');
select pg_temp.training('alt2', pg_temp.g(1), '2026-03-02', '{1,2}', '{21}');
select pg_temp.training('alt3', pg_temp.g(1), '2026-06-20', '{1,2,3,4}', '{21}');  -- nach dem gleichen Tag des Vorjahres
select pg_temp.training('alt4', pg_temp.g(1), '2026-09-07', '{1,2}', '{21}');
insert into public.ez_events (id, kind, span, referat_id, group_id, title, organizer_person_id, start_date, day_category, client_request_id, created_by)
values ('f7200000-0000-4000-8000-000000000001', 'day_trip', 'single', pg_temp.ref('Kinder und Jugend'), pg_temp.g(1), 'Ausflug',
        pg_temp.p(21), '2027-05-01', 'at_least_8h', gen_random_uuid(), 'b0000000-0000-4000-8000-000000000002');
insert into public.ez_attendances (event_id, person_id, role)
select 'f7200000-0000-4000-8000-000000000001', pg_temp.p(n), 'participant' from generate_series(1, 5) n;

-- Betreuungsschlüssel je Training (R41–R43)
select is(pg_temp.need('gemischt'), 3, '6 × 8 Jahre und 4 × 10 Jahre: 2 + 1 = 3');
select is(pg_temp.need('probe'), 2, '3 × 10 Jahre und 2 Probetrainings wie das jüngste Kind: 5 / 4 = 2');
select is(pg_temp.need('unklar'), null, 'ohne Geburtsdatum nicht prüfbar');
select is(pg_temp.need('acht'), 2, 'einen Tag vor dem 9. Geburtstag zählt 1:3');
select is(pg_temp.need('neun'), 1, 'am 9. Geburtstag zählt 1:4');
select is(pg_temp.need('vierzehn'), 2, 'mit 14 Jahren zählt 1:4');
select is(pg_temp.need('fuenfzehn'), 1, 'ab 15 Jahren zählt 1:6');
select is(pg_temp.need('nurprobe'), null, 'nur Probetraining: Alter unbekannt');
select is(pg_temp.need('leer'), 0, 'niemand da: niemand nötig');

create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;
select pg_temp.as_user(32);  -- Kim, Referent:in Kinder und Jugend
insert into r select 'neu', public.ds_group_overview(pg_temp.ref('Kinder und Jugend'));
insert into r select 'alt', public.ds_group_overview(pg_temp.ref('Kinder und Jugend'), '2026-01-01');
insert into r select 'detail', public.ds_group_detail(pg_temp.g(1));
insert into r select 'detail_alt', public.ds_group_detail(pg_temp.g(1), '2026-01-01');
select throws_ok(format('select public.ds_group_overview(%L)', pg_temp.ref('Klettern')), 'P0001', 'DS_GROUP_FORBIDDEN', 'fremdes Referat gesperrt');
select throws_ok(format('select public.ds_group_detail(%L)', pg_temp.g(4)), 'P0001', 'DS_GROUP_FORBIDDEN', 'fremde Gruppe gesperrt');
select throws_ok(format('select public.ds_group_detail(%L)', pg_temp.g(99)), 'P0001', 'DS_GROUP_NOT_FOUND', 'unbekannte Gruppe');
select throws_ok(format('select public.ds_group_overview(%L, %L)', pg_temp.ref('Kinder und Jugend'), d), 'P0001', 'DS_HALF_INVALID', 'Halbjahr ' || d)
  from unnest(array['2025-01-01', '2027-07-01', '2027-02-01']) d;
select throws_ok(format('select public.ez_group_figures(%L, %L, %L)', pg_temp.g(1), '2027-01-01', '2027-06-15'), '42501', null, 'Rechenfunktion nicht direkt aufrufbar');
select throws_ok('select * from public.gr_supervision_needs(''{}'')', '42501', null, 'Bedarf nicht direkt aufrufbar');
select pg_temp.as_owner();

create function pg_temp.grp(p_key text, p_n int) returns jsonb language sql as $$
  select g from r, jsonb_array_elements(v -> 'groups') g where k = p_key and (g ->> 'id')::uuid = pg_temp.g(p_n) $$;

select is((select v ->> 'half' from r where k = 'neu'), '2027-01-01', 'laufendes Halbjahr vorgewählt');
select is((select v ->> 'until' from r where k = 'neu'), '2027-06-15', 'Stichtag heute');
select is((select jsonb_array_length(v -> 'groups') from r where k = 'neu'), 3, 'aufgelöste Gruppen fehlen');
select is(pg_temp.grp('neu', 1) ->> 'trainings', '4', 'ohne leere, abgesagte und künftige Trainings');
select is(pg_temp.grp('neu', 1) ->> 'cancelled', '1', 'eine Absage');
select is(pg_temp.grp('neu', 1) ->> 'participants', '10', 'Teilnahmen am Stichtag');
-- Anwesende mit Teilnahme: 9 (10 noch nicht dabei) + 10 + 3 + 1 = 23; Teilnahmen: 9 + 10 + 10 + 10 = 39
select is(pg_temp.grp('neu', 1) ->> 'present', '23', 'Anwesende mit Teilnahme am Datum');
select is(pg_temp.grp('neu', 1) ->> 'expected', '39', 'Teilnahmen am Datum');
select is(pg_temp.grp('neu', 1) ->> 'attendance', '59.0', 'Anwesenheit 23 / 39');
select is(pg_temp.grp('neu', 1) ->> 'under_ratio', '2', 'zwei Trainings darunter');
select is(pg_temp.grp('neu', 1) ->> 'unchecked', '1', 'eines nicht prüfbar');
select is(pg_temp.grp('neu', 1) ->> 'trials', '2', 'Probetrainings der letzten 3 Monate');
select is(pg_temp.grp('neu', 1) ->> 'licensed', '1', 'eine Trainer:in mit Lizenz');
select is(pg_temp.grp('neu', 1) ->> 'helpers', '2', 'zwei Helfer:innen');
select is(pg_temp.grp('neu', 1) ->> 'rating_cancelled', 'ok', '1 von 5 abgesagt ist nicht mehr als 20 %');
select is(pg_temp.grp('neu', 1) ->> 'status', 'warn', 'Status beobachten');
select is(pg_temp.grp('neu', 1) #>> '{previous,trainings}', '2', 'Vorjahr bis zum gleichen Tag');
select is(pg_temp.grp('neu', 2) ->> 'attendance', null, 'ohne Teilnahmen keine Anwesenheit');
select is(pg_temp.grp('neu', 2) ->> 'participants', '0', 'ohne Teilnahmen');
select is(pg_temp.grp('neu', 2) ->> 'status', 'bad', 'keine Trainer:in mit Lizenz');
select is(pg_temp.grp('neu', 3) ->> 'status', 'none', 'ohne Trainings keine Daten');
select is((select v #>> '{total,trips,day_trip}' from r where k = 'neu'), '{"count": 1, "participants": 5}', 'Fahrten');

select is(pg_temp.grp('alt', 1) ->> 'estimated', 'true', 'Übernahmezeit geschätzt');
select is(pg_temp.grp('alt', 1) ->> 'participants', '5', 'mindestens einmal anwesend');
-- 10 Anwesende ÷ (5 × 3)
select is(pg_temp.grp('alt', 1) ->> 'attendance', '66.7', 'Anwesenheit in der Übernahmezeit');
select is(pg_temp.grp('alt', 1) ->> 'kids_per_supervisor', '2.5', '10 Kinder ÷ 4 Betreuer:innen');
select is(pg_temp.grp('alt', 1) ->> 'under_ratio', null, 'kein Schlüssel');
select is(pg_temp.grp('alt', 1) ->> 'cancelled', null, 'keine Absagen');
select is(pg_temp.grp('alt', 1) ->> 'trials', null, 'keine Probetrainings');
select is(pg_temp.grp('alt', 1) ->> 'licensed', null, 'Betreuung erst ab 2. Halbjahr 2026');

-- Gruppendetail
select is((select jsonb_array_length(v -> 'persons') from r where k = 'detail'), 10, 'zehn Teilnehmer:innen');
select is((select p ->> 'present' || ' von ' || (p ->> 'total') from r, jsonb_array_elements(v -> 'persons') p
            where k = 'detail' and p ->> 'first_name' = 'P10'), '1 von 3', 'zählt erst ab Beginn der Teilnahme');
select is((select p ->> 'clarify' || (p ->> 'no_emergency') || (p ->> 'no_guardian') from r, jsonb_array_elements(v -> 'persons') p
            where k = 'detail' and p ->> 'first_name' = 'P1'), 'truetruetrue', 'Hinweise');
select is((select count(*)::int from r, jsonb_array_elements(v -> 'persons') p where k = 'detail_alt' and p ->> 'last_name' = '(ehemalig)'
            and p ->> 'clarify' = 'false'), 1, 'Ehemalige ohne Hinweise');
select is((select string_agg(h ->> 'half', ',') from r, jsonb_array_elements(v -> 'history') h where k = 'detail'),
  '2026-01-01,2026-07-01,2027-01-01', 'Verlauf nur Halbjahre mit Trainings');
select is((select v #>> '{history,0,trainings}' from r where k = 'detail'), '3', 'Verlauf zeigt ganze Halbjahre');
select is((select string_agg(t ->> 'ratio', ',' order by t ->> 'date') from r, jsonb_array_elements(v -> 'trainings') t where k = 'detail'),
  'ok,under,under,unchecked', 'Schlüssel je Training');
select is((select t ->> 'cancel_reason' from r, jsonb_array_elements(v -> 'trainings') t where k = 'detail' and (t ->> 'cancelled')::boolean),
  'Halle belegt', 'Grund der Absage');
select is((select v #>> '{supervisors,0,expires_soon}' from r where k = 'detail'), 'true', 'Lizenz läuft in 90 Tagen ab');
select is((select v #>> '{supervisors,1,license_name}' from r where k = 'detail'), null, 'ohne Lizenz');
select unalike((select string_agg(v::text, '') from r), '%2018-09-01%', 'kein Geburtsdatum in der Ausgabe');
select unalike((select string_agg(v::text, '') from r), '%birth%', 'kein Feld zum Alter');
select unalike((select string_agg(v::text, '') from r), '%Probe1%', 'keine Vornamen der Probetrainings');

-- Rechte (spec 12.2)
select pg_temp.as_user(3);
select is(public.ds_group_detail(pg_temp.g(1)) -> 'persons', 'null'::jsonb, 'Vorstand ohne Namen der Teilnehmer:innen');
select is(jsonb_array_length(public.ds_group_detail(pg_temp.g(1)) -> 'supervisors'), 4, 'Vorstand mit Betreuung');
select is(public.ds_group_detail(pg_temp.g(1)) ->> 'can_open_events', 'false', 'Vorstand ohne Link zum Einsatz');
select lives_ok(format('select public.ds_group_overview(%L)', pg_temp.ref('Klettern')), 'Vorstand sieht jedes Referat');
select pg_temp.as_user(2);
select is(jsonb_array_length(public.ds_group_detail(pg_temp.g(1)) -> 'persons'), 10, 'Geschäftsstelle mit Namen');
select pg_temp.as_user(15);
select throws_ok(format('select public.ds_group_overview(%L)', pg_temp.ref('Klettern')), 'P0001', 'DS_GROUP_FORBIDDEN', 'ohne DS gesperrt');
select throws_ok(format('select public.ds_group_detail(%L)', pg_temp.g(99)), 'P0001', 'DS_GROUP_FORBIDDEN', 'ohne DS keine Auskunft über Gruppen');
select pg_temp.as_owner();
select ok(not has_function_privilege('anon', 'public.ds_group_overview(uuid, date)', 'execute'), 'anon ohne Zugriff (Übersicht)');
select ok(not has_function_privilege('anon', 'public.ds_group_detail(uuid, date)', 'execute'), 'anon ohne Zugriff (Detail)');

-- Grenzwerte (R44): 10 Teilnahmen, je ein Training pro Gruppe → 3, 5 bzw. 8 von 10 anwesend
insert into public.gr_groups (id, name, referat_id) select pg_temp.g(n), 'Grenze ' || n, pg_temp.ref('Leistungssport') from generate_series(10, 14) n;
insert into public.gr_memberships (group_id, person_id, joined_on) select pg_temp.g(n), pg_temp.p(m), '2027-01-01' from generate_series(10, 14) n, generate_series(1, 10) m;
insert into public.ea_properties (person_id, property_type_id, field_values, related_group_id, valid_from)
select pg_temp.p(21), t.id, '{"function": "Trainer:in"}', pg_temp.g(n), '2027-01-01' from public.ea_property_types t, generate_series(10, 14) n where t.system_key = 'group_function';
select pg_temp.training('g10', pg_temp.g(10), '2027-06-01', '{1,2}', '{21,22,23}');
select pg_temp.training('g11', pg_temp.g(11), '2027-06-01', '{1,2,3}', '{21,22,23}');
select pg_temp.training('g12', pg_temp.g(12), '2027-06-01', '{1,2,3,4,5}', '{21,22,23}');
select pg_temp.training('g13', pg_temp.g(13), '2027-06-01', '{3,4,5,6,7,8,9,10}', '{21,22,23,24}', 3);
select pg_temp.training('g14', pg_temp.g(14), '2027-06-01', '{4,5,6,7,8,9,10}', '{21,22,23,24}', 3);
select is(public.ds_group_rated(pg_temp.g(n), '2027-01-01', '2027-06-15') ->> 'status', s, 'Grenzwert ' || t)
  from (values (10, 'bad', '20 %'), (11, 'warn', '30 %'), (12, 'ok', '50 %'), (13, 'high', '80 % mit 3 Probetrainings'), (14, 'ok', '70 % mit 3 Probetrainings')) x (n, s, t);

-- Jahreswechsel (R27): am 01.01. ist das vorherige Halbjahr vorgewählt
create or replace function public.ad_today() returns date language sql stable set search_path = '' as $$ select date '2027-01-01' $$;
select pg_temp.as_user(32);
select is(public.ds_group_overview(pg_temp.ref('Kinder und Jugend')) ->> 'half', '2026-07-01', 'Neujahr: 2. Halbjahr 2026 vorgewählt');
select is(public.ds_group_overview(pg_temp.ref('Kinder und Jugend')) ->> 'until', '2026-12-31', 'bis Silvester');
select pg_temp.as_owner();

select * from finish();
rollback;
