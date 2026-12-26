-- Anwesenheitserfassung Nachtrag v0.8 (spec.md EZ v0.8 Abschnitt 7a, R33, R35; T31): ez_import_events – nur service_role,
-- Probelauf schreibt nichts, Fehler blockieren den ganzen Lauf, Zuordnung von Gruppe, Ort, Trainer:innen und Kindern,
-- ehemalige Teilnehmer:innen mit Platzhalter „(ehemalig)“, Zusammenführen, Wiederholung, Sperre „außerhalb abgerechnet“,
-- Abrechnungsgrundlage. Alle Daten fiktiv; Gruppe und Ort aus dem Seed.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role service_role';
end $$;
create function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

create temp table result (kind text primary key, value jsonb);
grant select, insert, update on result to authenticated, service_role;
create function pg_temp.r(p_kind text) returns jsonb language sql as $$ select value from result where kind = p_kind $$;
create function pg_temp.messages(p_result jsonb, p_kind text) returns text[] language sql as $$
  select coalesce(array_agg((m ->> 'row') || ' ' || (m ->> 'message') order by (m ->> 'row')::int, m ->> 'message'), '{}')
    from jsonb_array_elements(p_result -> p_kind) m
$$;
create function pg_temp.event(p_forms_id text) returns uuid language sql as $$
  select id from public.ez_events where forms_id = p_forms_id $$;
create function pg_temp.person(p_first text, p_last text) returns uuid language sql as $$
  select id from public.ea_persons where first_name = p_first and last_name = p_last $$;

-- Testdaten: Jugendgruppe Test 1 (c…01, Trainingszeit Di 16:30–18:00 aus dem Seed) mit Gruppennummer T1
update public.gr_groups set group_number = 'T1' where id = 'c0000000-0000-4000-8000-000000000001';
insert into public.ea_persons (id, first_name, last_name, preferred_name, kind, created_in, volunteer_status, volunteer_status_since) values
  ('a0000000-0000-4000-8000-000000000701', 'Tara', 'Importtrainerin', null, 'human', 'EA', 'active', date '2025-09-01'),
  ('a0000000-0000-4000-8000-000000000702', 'Hugo', 'Importhelfer', null, 'human', 'EA', 'active', date '2025-09-01'),
  ('a0000000-0000-4000-8000-000000000703', 'Otto', 'Importorga', null, 'human', 'EA', 'active', date '2025-09-01'),
  ('a0000000-0000-4000-8000-000000000704', 'Mila Sophie', 'Importkind', null, 'human', 'GR', null, null),
  ('a0000000-0000-4000-8000-000000000705', 'Lea', 'Importkind', null, 'human', 'GR', null, null),
  ('a0000000-0000-4000-8000-000000000706', 'Lea', 'Zweitkind', null, 'human', 'GR', null, null),
  ('a0000000-0000-4000-8000-000000000707', 'Benjamin', 'Importkind', 'Ben', 'human', 'GR', null, null);
insert into public.gr_memberships (group_id, person_id, joined_on, left_on) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000704', date '2025-09-01', null),
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000705', date '2025-09-01', null),
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000706', date '2025-09-01', null),
  -- Teilnahme laut Gruppen-Import erst ab 01.12.2026: zählt trotzdem (spec.md EZ 7a)
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000707', date '2026-12-01', null);
insert into public.ea_properties (person_id, property_type_id, field_values, related_group_id, valid_from)
select v.person_id, t.id, v.field_values, 'c0000000-0000-4000-8000-000000000001', date '2025-09-01'
  from (values ('a0000000-0000-4000-8000-000000000701'::uuid, '{"function": "Trainer:in"}'::jsonb),
               ('a0000000-0000-4000-8000-000000000702', '{"function": "Helfer:in"}')) v (person_id, field_values)
  cross join public.ea_property_types t where t.system_key = 'group_function';

create function pg_temp.rows_ok() returns jsonb language sql as $$
  select '[
    {"row": 2, "forms_id": "1", "kind": "training", "group": "Gruppe T1", "date": "2026-10-13", "location": "kletterhalle test",
     "hours": 2, "trainers": ["Tara Importtrainerin", "Hugo  Importhelfer"], "children": ["Mila", "Fritzi", "Ben"],
     "remark": "Halle voll"},
    {"row": 3, "forms_id": "2", "kind": "training", "group": "Jugendgruppe Test 1", "date": "2026-12-01", "location": "Kletterhalle Test",
     "hours": 1.5, "trainers": ["Tara Importtrainerin"], "children": ["fritzi", "Mila"]},
    {"row": 4, "forms_id": "3", "kind": "day_trip", "group": "T1", "date": "2026-10-17", "title": "Ausflug Test",
     "day_category": "at_least_8h", "organizer": "Niemand Bekannt", "trainers": ["Tara Importtrainerin"], "children": ["Mila"]},
    {"row": 5, "forms_id": "4", "kind": "training", "group": "Gruppe T1", "date": "2026-10-13", "location": "Kletterhalle Test",
     "trainers": ["Tara Importtrainerin"], "children": ["Mila", "Ole"]},
    {"row": 6, "forms_id": "5", "kind": "multi_day_trip", "group": "Gruppe T1", "start_date": "2026-11-06", "end_date": "2026-11-08",
     "start_time": "16:00", "organizer": "Otto Importorga", "trainers": ["Tara Importtrainerin"], "children": ["Mila", "Mila"]}
  ]'::jsonb $$;

-- Rechte
select ok(not has_function_privilege('authenticated', 'public.ez_import_events(jsonb, jsonb, date, boolean)', 'EXECUTE'),
  'authenticated darf nicht importieren');
select ok(has_function_privilege('service_role', 'public.ez_import_events(jsonb, jsonb, date, boolean)', 'EXECUTE'),
  'service_role darf importieren');

-- Probelauf
select pg_temp.as_service();
insert into result values ('dry', public.ez_import_events(pg_temp.rows_ok(), '{}', date '2026-11-30', true));
select pg_temp.as_owner();
select is(pg_temp.r('dry') ->> 'written', 'false', 'Probelauf: nichts geschrieben');
select is(jsonb_array_length(pg_temp.r('dry') -> 'errors'), 0, 'Probelauf ohne Fehler');
select is((pg_temp.r('dry') -> 'counts' ->> 'events')::int, 4, 'Probelauf zählt 4 Einsätze');
select is((select count(*) from public.ez_events where forms_id is not null)::int, 0, 'Probelauf legt keine Einsätze an');
select is((select count(*) from public.ea_persons where last_name = '(ehemalig)')::int, 0, 'Probelauf legt keine Personen an');

-- Fehler blockieren den ganzen Lauf
select pg_temp.as_service();
insert into result values ('errors', public.ez_import_events(pg_temp.rows_ok() || '[
    {"row": 7, "forms_id": "6", "kind": "training", "group": "Gruppe 99", "date": "2026-10-20", "location": "Kletterhalle Test"},
    {"row": 8, "forms_id": "7", "kind": "training", "group": "Gruppe T1", "date": "2026-10-20", "location": "Mond",
     "trainers": ["Tara Importtrainerin"]},
    {"row": 9, "forms_id": "8", "kind": "training", "group": "Gruppe T1", "date": "2026-10-22", "location": "Kletterhalle Test",
     "trainers": ["Unbekannte Trainerin"], "children": ["Lea"]},
    {"row": 10, "forms_id": "9", "kind": "multi_day_trip", "group": "Gruppe T1", "date": "2026-11-06", "title": "x"},
    {"row": 11, "forms_id": "10", "kind": "day_trip", "group": "Gruppe T1", "date": "2026-11-14", "title": "x"},
    {"row": 12, "forms_id": "", "kind": "training"},
    {"row": 13, "forms_id": "11", "kind": "tour", "group": "Gruppe T1", "date": "2026-11-14"}
  ]'::jsonb, '{}', date '2026-11-30', false));
select pg_temp.as_owner();
select is(pg_temp.r('errors') ->> 'written', 'false', 'Lauf mit Fehlern: nichts geschrieben');
select is(pg_temp.messages(pg_temp.r('errors'), 'errors'), array[
  '7 Gruppe „Gruppe 99“ nicht gefunden (Zuordnungstabelle ergänzen).',
  '8 Ort „Mond“ nicht gefunden (Zuordnungstabelle ergänzen).',
  '9 Trainer:in „Unbekannte Trainerin“ gibt es im Vereins OS nicht (im Ehrenamtsmanagement anlegen oder Zuordnungstabelle); Vorname „Lea“ passt zu mehreren Teilnehmer:innen (Zuordnungstabelle).',
  '10 Mehrtagesfahrt und Trainingslager brauchen ein Enddatum nach dem Startdatum.',
  '11 Dauer fehlt („Mindestens 8 Stunden“ oder „Weniger als 8 Stunden“).',
  '12 ID fehlt.',
  '13 Art „tour“ wird nicht übernommen.'],
  'Fehler mit Zeile und Grund');
select is((select count(*) from public.ez_events where forms_id is not null)::int, 0, 'bei Fehlern auch gültige Zeilen nicht geschrieben');

-- Lauf, mit Zuordnungstabelle für Lea
select pg_temp.as_service();
insert into result values ('run', public.ez_import_events(pg_temp.rows_ok() || '[
    {"row": 9, "forms_id": "8", "kind": "training", "group": "Gruppe T1", "date": "2026-10-22", "location": "Kletterhalle Test",
     "trainers": ["Tara Importtrainerin"], "children": ["Lea"]}]'::jsonb,
  '{"children": {"gruppe t1|lea": "a0000000-0000-4000-8000-000000000706"}}', date '2026-11-30', false));
select pg_temp.as_owner();
select is(pg_temp.r('run') ->> 'written', 'true', 'Lauf geschrieben');
select is(pg_temp.r('run') -> 'counts', '{"rows": 6, "events": 5, "settled_outside": 4, "merged": 1, "skipped_imported": 0,
  "skipped_existing": 0, "attendances": 15, "former_persons": 2}'::jsonb, 'Zähler');
select is(pg_temp.messages(pg_temp.r('run'), 'warnings'), array[
  '2 Ehemalige Teilnehmer:in „Fritzi“ in Gruppe „Gruppe T1“ angelegt (Nachname „(ehemalig)“).',
  '4 Organisator „Niemand Bekannt“ nicht gefunden, bleibt leer.',
  '5 Ehemalige Teilnehmer:in „Ole“ in Gruppe „Gruppe T1“ angelegt (Nachname „(ehemalig)“).',
  '5 Gleicher Einsatz wie ID 1 (Gruppe, Datum, Art): Personen dort ergänzt.',
  '6 „Mila“ steht doppelt in der Zeile, einmal übernommen.'],
  'Warnungen');

-- Einsatz aus Zeile 2: Training, außerhalb abgerechnet, Dauer abweichend in der Bemerkung, Abrechnungsart vorbelegt
select is((select row(kind, span, referat_id, settled_outside, remark, location_id, created_by, created_by_person_id)::text
             from public.ez_events where id = pg_temp.event('1')),
  row('training'::public.ez_event_kind, 'single'::public.ez_span,
      (select referat_id from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000001'), true,
      'Halle voll Dauer laut Forms: 2 Stunden.', 'e1000000-0000-4000-8000-000000000001'::uuid,
      '00000000-0000-0000-0000-000000000000'::uuid, null::uuid)::text,
  'Training: Kopf, Ort über den Namen, Dauer laut Forms in der Bemerkung, „erfasst von“ leer');
select is((select remuneration_kind_id from public.ez_events where id = pg_temp.event('1')),
  (select id from public.ad_remuneration_kinds where code = 'TRAINING'), 'Abrechnungsart aus der Vorbelegung');
select results_eq(
  format($$ select pe.first_name || ' ' || pe.last_name, a.role::text, a.is_substitute, a.status::text
              from public.ez_attendances a join public.ea_persons pe on pe.id = a.person_id
             where a.event_id = %L order by 1 $$, pg_temp.event('1')),
  $$ values ('Benjamin Importkind', 'participant', false, 'present'), ('Fritzi (ehemalig)', 'participant', false, 'present'),
            ('Hugo Importhelfer', 'helper', false, 'present'), ('Mila Sophie Importkind', 'participant', false, 'present'),
            ('Ole (ehemalig)', 'participant', false, 'present'), ('Tara Importtrainerin', 'trainer', false, 'present') $$,
  'Anwesenheit: Rolle aus der Funktion, Kinder über Vorname, ersten Vornamen und Rufnamen, Ehemalige, zusammengeführt');
select is((select count(*) from public.ez_events where forms_id = '4')::int, 0, 'zusammengeführte Zeile ohne eigenen Einsatz');

-- Ehemalige: nur Vorname und Platzhalter, keine weiteren Daten, je Gruppe und Vorname eine Person
select is((select count(*) from public.ea_persons where first_name = 'Fritzi' and last_name = '(ehemalig)')::int, 1,
  'Fritzi einmal angelegt, im Dezember wiederverwendet');
select is((select row(created_in, kind::text, volunteer_status, preferred_name)::text from public.ea_persons
            where id = pg_temp.person('Fritzi', '(ehemalig)')), row('script', 'human', null::text, null::text)::text,
  'Ehemalige: angelegt vom Skript');
select is((select count(*) from public.ea_properties where person_id = pg_temp.person('Fritzi', '(ehemalig)'))::int, 0,
  'Ehemalige: keine Eigenschaften (kein Geburtsdatum, keine Kontaktdaten)');
select is((select count(*) from public.gr_memberships where person_id = pg_temp.person('Fritzi', '(ehemalig)'))::int, 0,
  'Ehemalige: keine Teilnahme (C-6)');
select is((select group_id || '|' || name_key from public.ez_import_former_persons
            where person_id = pg_temp.person('Fritzi', '(ehemalig)')),
  'c0000000-0000-4000-8000-000000000001|fritzi', 'Ehemalige vermerkt');
select ok(exists (select 1 from public.ez_attendances where event_id = pg_temp.event('2')
                   and person_id = pg_temp.person('Fritzi', '(ehemalig)')), 'Fritzi auch im Dezember-Training');

-- Weitere Einsätze
select is((select row(settled_outside, remark)::text from public.ez_events where id = pg_temp.event('2')),
  row(false, null::text)::text, 'Dezember: nicht außerhalb abgerechnet; 1,5 Stunden = Trainingszeit, keine Bemerkung');
select is((select row(kind, span, title, organizer_person_id, day_category)::text from public.ez_events where id = pg_temp.event('3')),
  row('day_trip'::public.ez_event_kind, 'single'::public.ez_span, 'Ausflug Test', null::uuid,
      'at_least_8h'::public.ez_day_category)::text, 'Tagesausflug ohne zuordenbaren Organisator');
select is((select row(span, start_date, end_date, start_time, title, organizer_person_id, day_category)::text
             from public.ez_events where id = pg_temp.event('5')),
  row('multi'::public.ez_span, date '2026-11-06', date '2026-11-08', time '16:00', 'Mehrtagesfahrt',
      'a0000000-0000-4000-8000-000000000703'::uuid, null::public.ez_day_category)::text,
  'Mehrtagesfahrt: Zeitraum, Beginn, Titel aus der Art, Organisator');
select ok(exists (select 1 from public.ez_attendances where event_id = pg_temp.event('8')
                   and person_id = 'a0000000-0000-4000-8000-000000000706'), 'Kind über die Zuordnungstabelle');
select is((select is_substitute from public.ez_attendances where event_id = pg_temp.event('8')
            and person_id = 'a0000000-0000-4000-8000-000000000701'), false, 'Trainerin mit Funktion: keine Vertretung');

-- Wiederholung schreibt nichts doppelt
select pg_temp.as_service();
insert into result values ('again', public.ez_import_events(pg_temp.rows_ok(), '{}', date '2026-11-30', false));
select pg_temp.as_owner();
select is((pg_temp.r('again') -> 'counts' ->> 'skipped_imported')::int, 4, 'Wiederholung: importierte Zeilen übersprungen');
select is((pg_temp.r('again') -> 'counts' ->> 'attendances')::int, 0, 'Wiederholung: keine neuen Anwesenheiten');
select is((select count(*) from public.ez_events where forms_id is not null)::int, 5, 'Wiederholung: keine neuen Einsätze');

-- Schon im Vereins OS erfasster Einsatz: Zeile übersprungen (C6)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select lives_ok($$ select public.ez_save_event(
  jsonb_build_object('kind', 'training', 'group_id', 'c0000000-0000-4000-8000-000000000001', 'start_date', '2026-10-27',
                     'location_id', 'e1000000-0000-4000-8000-000000000001', 'client_request_id', gen_random_uuid()),
  '[{"person_id": "a0000000-0000-4000-8000-000000000701", "role": "trainer", "status": "present"},
    {"person_id": "a0000000-0000-4000-8000-000000000704", "role": "participant", "status": "present"}]', '[]') $$,
  'Training im Vereins OS erfasst');
select pg_temp.as_service();
insert into result values ('existing', public.ez_import_events('[
    {"row": 20, "forms_id": "20", "kind": "training", "group": "Gruppe T1", "date": "2026-10-27", "location": "Kletterhalle Test",
     "trainers": ["Tara Importtrainerin"], "children": ["Mila"]}]', '{}', date '2026-11-30', false));
select pg_temp.as_owner();
select is(pg_temp.messages(pg_temp.r('existing'), 'warnings'),
  array['20 Den Einsatz gibt es schon im Vereins OS (gleiche Gruppe, gleiches Datum, gleiche Art). Zeile übersprungen.'],
  'schon erfasster Einsatz übersprungen');
select is(pg_temp.event('20'), null::uuid, 'kein Einsatz für die übersprungene Zeile');

-- R35: Sperre „außerhalb abgerechnet“
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok(format($$ select public.ez_save_event(jsonb_build_object('id', %L, 'kind', 'training',
    'group_id', 'c0000000-0000-4000-8000-000000000001', 'start_date', '2026-10-13',
    'location_id', 'e1000000-0000-4000-8000-000000000001', 'remark', 'geändert'),
  '[{"person_id": "a0000000-0000-4000-8000-000000000701", "role": "trainer", "status": "present"},
    {"person_id": "a0000000-0000-4000-8000-000000000704", "role": "participant", "status": "present"}]', '[]') $$,
  pg_temp.event('1')), 'P0001', 'EZ_IMPORTED', 'außerhalb abgerechnet: nicht änderbar');
select pg_temp.as_owner();
select throws_ok(format($$ update public.ez_events set cancelled_at = now(), cancel_reason = 'Test' where id = %L $$,
  pg_temp.event('1')), 'P0001', 'EZ_IMPORTED', 'außerhalb abgerechnet: nicht absagbar');
select lives_ok(format($$ update public.ez_events set remark = 'Dezember geändert' where id = %L $$, pg_temp.event('2')),
  'Dezember-Einsatz aus Forms: normal änderbar');
select throws_ok(format($$ insert into public.ez_attendances (event_id, person_id, role) values (%L,
    'a0000000-0000-4000-8000-000000000705', 'participant') $$, pg_temp.event('1')), 'P0001', 'EZ_IMPORTED',
  'Anwesenheit nicht ergänzbar');
select throws_ok(format($$ delete from public.ez_attendances where event_id = %L $$, pg_temp.event('1')), 'P0001', 'EZ_IMPORTED',
  'Anwesenheit nicht entfernbar');
select throws_ok(format($$ insert into public.ez_trial_participants (event_id, first_name) values (%L, 'Probe') $$,
  pg_temp.event('1')), 'P0001', 'EZ_IMPORTED', 'kein Probetraining ergänzbar');
select throws_ok($$ insert into public.ez_events (kind, span, group_id, start_date, location_id, client_request_id, created_by, forms_id)
  values ('training', 'single', 'c0000000-0000-4000-8000-000000000001', date '2026-10-29', 'e1000000-0000-4000-8000-000000000001',
          gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'x') $$, 'P0001', 'EZ_FIELD_LOCKED',
  'forms_id nur über den Import');
select throws_ok(format($$ update public.ez_events set settled_outside = true where id = %L $$, pg_temp.event('3')),
  'P0001', 'EZ_IMPORTED', 'Kennzeichen nicht änderbar');

-- R33: Abrechnungsgrundlage ohne „außerhalb abgerechnet“
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is((select count(*) from public.ez_settlement_basis(date '2026-10-01', date '2026-11-30')
            where event_id in (pg_temp.event('1'), pg_temp.event('3'), pg_temp.event('5'), pg_temp.event('8')))::int, 0,
  'außerhalb abgerechnet: nicht in der Abrechnungsgrundlage');

-- Detail zeigt die Kennzeichen
select is((public.ez_get_event(pg_temp.event('1')) -> 'event' ->> 'settled_outside'), 'true', 'Detail: settled_outside');
select is((public.ez_get_event(pg_temp.event('1')) -> 'event' ->> 'forms_id'), '1', 'Detail: forms_id');

-- Ehemalige nur mit „EZ verwalten“ lesbar
select is((select count(*) from public.ez_import_former_persons)::int, 2, 'Geschäftsstelle liest die Ehemaligen');

-- Löschen bleibt möglich (R15); Anwesenheiten gehen mit
select lives_ok(format($$ select public.ez_delete_event(%L) $$, pg_temp.event('1')), 'außerhalb abgerechnet: löschbar');
select pg_temp.as_owner();
select is(pg_temp.event('1'), null::uuid, 'Einsatz gelöscht');

select * from finish();
rollback;
