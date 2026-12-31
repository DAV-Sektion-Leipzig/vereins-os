-- Listen für den Notbetrieb (nachtrag-listen.md, US-SC-26 bis US-SC-28, R42 bis R49): Rechte, Zahl der Werte je Blatt,
-- Zeitraum, Auswahl der Zeilen, Gruppenbezeichnung, Gesundheitsangaben nur mit Einwilligung, keine Bankverbindung der Aktiven.
-- Die Daten legt der Test selbst an; der Seed ist nur für Referate und Orte nötig.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Rechte (R41, AK6) ----------------------------------------------------------------------------------------------------
select ok(has_function_privilege('service_role', 'public.sc_backup_list(uuid, text)', 'EXECUTE'), 'Listen für die Edge Function');
select is_empty(
  $$ select p.proname || ' ' || r.rolname from pg_proc p cross join pg_roles r
      where p.pronamespace = 'public'::regnamespace and (p.proname like 'sc\_list\_%' or p.proname = 'sc_backup_list')
        and r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, p.oid, 'EXECUTE') $$,
  'weder anon noch Nutzer lesen die Listen');
select throws_ok($$ select * from public.sc_backup_list(gen_random_uuid(), 'aktive') $$, 'P0001', 'SC_BACKUP_STATE',
  'Listen nur, solange ein Abzug läuft');

-- Zeitraum (Q-BK16) ----------------------------------------------------------------------------------------------------
select is(public.sc_list_from(),
  case when extract(month from public.ad_today()) <= 6 then make_date(extract(year from public.ad_today())::int - 1, 7, 1)
       else make_date(extract(year from public.ad_today())::int, 1, 1) end, 'Beginn des vorigen Halbjahres');

-- Testdaten ------------------------------------------------------------------------------------------------------------
insert into public.ea_persons (id, last_name, first_name, volunteer_status, volunteer_status_since) values
  ('aa000000-0000-4000-8000-000000000001', 'Listentest', 'Aktiva', 'active', '2020-01-01'),
  ('aa000000-0000-4000-8000-000000000002', 'Listentest', 'Ehemalig', 'left', '2020-01-01'),
  ('aa000000-0000-4000-8000-000000000003', 'Listentest', 'Kind Eins', null, null),
  ('aa000000-0000-4000-8000-000000000004', 'Listentest', 'Kind Zwei', null, null),
  ('aa000000-0000-4000-8000-000000000005', 'Listentest', 'Kind Früher', null, null),
  ('aa000000-0000-4000-8000-000000000006', 'Listentest', 'Mutter', null, null);
insert into public.gr_groups (id, name, referat_id, group_number, dissolved_on)
select v.id::uuid, v.name, (select r.id from public.ea_referate r where r.is_active order by r.sort_order limit 1), v.number, v.dissolved
  from (values ('ab000000-0000-4000-8000-000000000001', 'Listengruppe Mit Nummer', 'T77', null::date),
               ('ab000000-0000-4000-8000-000000000002', 'Listengruppe Ohne Nummer', null, null),
               ('ab000000-0000-4000-8000-000000000003', 'Listengruppe Alt', 'T77', public.sc_list_from())) as v (id, name, number, dissolved);

create function pg_temp.prop(p_person int, p_key text, p_values jsonb, p_from date, p_to date default null, p_group uuid default null,
                             p_referat uuid default null)
returns void language sql as $$
  insert into public.ea_properties (person_id, property_type_id, field_values, valid_from, valid_to, related_group_id, related_referat_id)
  select ('aa000000-0000-4000-8000-00000000000' || p_person)::uuid, t.id, p_values, p_from, p_to, p_group, p_referat
    from public.ea_property_types t where t.system_key = p_key;
$$;
select pg_temp.prop(1, 'contact', '{"email": "aktiva@example.test", "phone_mobile": "0151 000", "postal_code": "04109", "city": "Leipzig"}', '2020-01-01');
select pg_temp.prop(1, 'member', '{"is_member": true, "member_number": "000340"}', '2020-01-01');
select pg_temp.prop(1, 'bank_account', '{"account_holder": "Aktiva Listentest", "iban": "DE89370400440532013000"}', '2020-01-01');
select pg_temp.prop(1, 'code_of_conduct', '{"signed": true}', '2021-02-03');
select pg_temp.prop(1, 'function', '{"function": "Trainer:in", "training_units_per_week": 1.5}', '2020-01-01', null, null,
                    (select r.id from public.ea_referate r where r.is_active order by r.sort_order limit 1));
select pg_temp.prop(1, 'function', '{"function": "Helfer:in"}', '2015-01-01', public.sc_list_from() - 1, null,
                    (select r.id from public.ea_referate r where r.is_active order by r.sort_order limit 1));
select pg_temp.prop(1, 'license', jsonb_build_object('qualification_type',
                      (select q.id from public.ad_qualification_types q where q.kind = 'license' and q.status = 'current' order by q.code limit 1),
                      'valid_until', '2027-12-31', 'license_number', 'TEST-0007'), '2020-01-01');
select pg_temp.prop(1, 'group_function', '{"function": "Gruppenleitung"}', '2020-01-01', null, 'ab000000-0000-4000-8000-000000000001');
select pg_temp.prop(6, 'contact', '{"phone_mobile": "0151 006"}', '2020-01-01');

insert into public.gr_training_times (group_id, weekday, starts_at, ends_at, valid_from, valid_to) values
  ('ab000000-0000-4000-8000-000000000001', 2, '16:00', '17:30', '2020-01-01', null),
  ('ab000000-0000-4000-8000-000000000001', 3, '16:00', '17:30', '2019-01-01', public.sc_list_from() - 1);
insert into public.gr_memberships (id, group_id, person_id, joined_on, left_on) values
  ('ac000000-0000-4000-8000-000000000001', 'ab000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000003', '2020-01-01', null),
  ('ac000000-0000-4000-8000-000000000002', 'ab000000-0000-4000-8000-000000000003', 'aa000000-0000-4000-8000-000000000004', '2020-01-01', public.sc_list_from()),
  ('ac000000-0000-4000-8000-000000000003', 'ab000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000005', '2020-01-01', public.sc_list_from() - 1);
insert into public.gr_guardians (child_person_id, guardian_person_id) values
  ('aa000000-0000-4000-8000-000000000003', 'aa000000-0000-4000-8000-000000000006');
insert into public.gr_emergency_contacts (child_person_id, contact_person_id, sort_order) values
  ('aa000000-0000-4000-8000-000000000003', 'aa000000-0000-4000-8000-000000000006', 1);
insert into public.gr_contracts (id, membership_id, holder_person_id, starts_on, account_holder, iban, mandate_reference, mandate_signed_on, purpose, monthly_amount)
values ('ad000000-0000-4000-8000-000000000001', 'ac000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000006', '2020-01-01', 'Mutter Listentest',
        'DE89370400440532013000', 'LISTENTEST-1', '2020-01-01', 'Beitrag', 15.5);
insert into public.gr_health_consents (person_id, granted, effective_on) values
  ('aa000000-0000-4000-8000-000000000003', false, '2020-01-01'),
  ('aa000000-0000-4000-8000-000000000003', true, '2021-01-01'),
  ('aa000000-0000-4000-8000-000000000004', true, '2020-01-01'),
  ('aa000000-0000-4000-8000-000000000004', false, '2021-01-01');
insert into public.gr_health_notes (person_id, note) values
  ('aa000000-0000-4000-8000-000000000003', 'Allergie (erfunden)'),
  ('aa000000-0000-4000-8000-000000000004', 'widerrufen (erfunden)');

insert into public.ez_events (id, kind, span, referat_id, group_id, title, organizer_person_id, start_date, day_category, location_id,
                              client_request_id, cancelled_at, cancel_reason, created_by)
select v.id::uuid, v.kind::public.ez_event_kind, 'single', (select r.id from public.ea_referate r where r.is_active order by r.sort_order limit 1),
       'ab000000-0000-4000-8000-000000000001', v.title, v.organizer::uuid, v.day, v.category::public.ez_day_category,
       case when v.kind = 'training' then (select l.id from public.ad_locations l order by l.name limit 1) end,
       gen_random_uuid(), v.cancelled, case when v.cancelled is not null then 'Regen' end, 'b0000000-0000-4000-8000-000000000001'
  from (values ('ae000000-0000-4000-8000-000000000001', 'training', null, null, public.sc_list_from(), null, null::timestamptz),
               ('ae000000-0000-4000-8000-000000000002', 'training', null, null, public.sc_list_from() - 1, null, null),
               ('ae000000-0000-4000-8000-000000000003', 'day_trip', 'Felstag', 'aa000000-0000-4000-8000-000000000001', public.sc_list_from() + 1,
                'at_least_8h', now())) as v (id, kind, title, organizer, day, category, cancelled);
insert into public.ez_event_groups (event_id, group_id) values
  ('ae000000-0000-4000-8000-000000000003', 'ab000000-0000-4000-8000-000000000002');
insert into public.ez_attendances (event_id, person_id, role, status) values
  ('ae000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'trainer', 'present'),
  ('ae000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000003', 'participant', 'absent'),
  ('ae000000-0000-4000-8000-000000000002', 'aa000000-0000-4000-8000-000000000003', 'participant', 'present');

insert into public.ma_categories (id, name) values ('af000000-0000-4000-8000-000000000001', 'Listentest');
insert into public.ma_materials (id, category_id, name, loan_fee, deposit, inspection_interval_months) values
  ('af000000-0000-4000-8000-000000000002', 'af000000-0000-4000-8000-000000000001', 'Testhelm', 5, 20, 12);
insert into public.ma_pieces (id, material_id, number, condition, last_inspection_on, retired_at) values
  ('af000000-0000-4000-8000-000000000011', 'af000000-0000-4000-8000-000000000002', '01', 'good', '2026-05-02', null),
  ('af000000-0000-4000-8000-000000000012', 'af000000-0000-4000-8000-000000000002', '02', 'new', null, null),
  ('af000000-0000-4000-8000-000000000013', 'af000000-0000-4000-8000-000000000002', '03', 'retired', null, now());
insert into public.ma_loans (id, borrower_kind, borrower_name, borrower_email, starts_on, ends_on) values
  ('af000000-0000-4000-8000-000000000021', 'member', 'Gerda Mitglied', 'gerda@example.test', public.ad_today() + 1, public.ad_today() + 8);
insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on) values
  ('af000000-0000-4000-8000-000000000021', 'af000000-0000-4000-8000-000000000011', public.ad_today() + 1, public.ad_today() + 8),
  ('af000000-0000-4000-8000-000000000021', 'af000000-0000-4000-8000-000000000012', public.ad_today() + 1, public.ad_today() + 8);

-- Aufruf wie durch die Edge Function
create temp table run on commit drop as select gen_random_uuid() as id;
insert into public.sc_connections (id, kind, name, storage_account_id, storage_bucket)
values ('af000000-0000-4000-8000-0000000000ff', 'storage_r2', 'Listentest', repeat('0a', 16), 'listentest');
insert into public.sc_backup_runs (id, connection_id, backup_date, trigger)
values ((select id from run), 'af000000-0000-4000-8000-0000000000ff', public.ad_today(), 'manual');
grant select on run to service_role;
set local role service_role;
create temp table part on commit drop as
  select l.list, p.sheet, p.content
    from unnest('{aktive,gruppen,teilnehmer,anwesenheiten,materialausleihe}'::text[]) as l (list)
   cross join lateral public.sc_backup_list((select id from run), l.list) p;
select throws_ok($$ select * from public.sc_backup_list((select id from run), 'ea_persons') $$, 'P0001', 'SC_BACKUP_LIST_UNKNOWN', 'nur bekannte Listen');
reset role;
create function pg_temp.line(p_sheet text, p_text text) returns jsonb language sql as $$
  select l from part, jsonb_array_elements(content) l where sheet = p_sheet and l::text like '%' || p_text || '%' limit 1;
$$;
create function pg_temp.lines(p_sheet text, p_text text) returns int language sql as $$
  select count(*)::int from part, jsonb_array_elements(content) l where sheet = p_sheet and l::text like '%' || p_text || '%';
$$;

-- Aufbau: Zahl der Werte = Zahl der Spalten in listen.ts (dort geprüft in listen.test.ts) -------------------------------------
select results_eq(
  $$ select list, sheet, min(jsonb_array_length(l)), max(jsonb_array_length(l)) from part, jsonb_array_elements(content) l
      where sheet not like '@%' group by list, sheet order by list, sheet collate "C" $$,
  $$ values ('aktive', 'Aktive', 19, 19), ('aktive', 'Funktionen', 9, 9), ('aktive', 'Qualifikationen', 14, 14),
            ('anwesenheiten', 'Anwesenheiten', 11, 11), ('anwesenheiten', 'Einsätze', 19, 19), ('anwesenheiten', 'Leere Liste', 5, 5),
            ('gruppen', 'Gruppen', 7, 7), ('gruppen', 'Trainer und Helfer', 10, 10), ('gruppen', 'Trainingszeiten', 8, 8),
            ('materialausleihe', 'Ausleihen', 16, 16), ('materialausleihe', 'Bestand', 9, 9),
            ('teilnehmer', 'Kontakte', 15, 15), ('teilnehmer', 'Teilnahmen', 8, 8), ('teilnehmer', 'Teilnehmer', 17, 17),
            ('teilnehmer', 'Verträge', 16, 16) $$,
  'alle Blätter mit fester Zahl von Werten');

-- Aktive ---------------------------------------------------------------------------------------------------------------
select is(pg_temp.line('Aktive', 'Aktiva') - 0,
  '["Listentest", "Aktiva", null, "aktiv", "2020-01-01", null, null, "000340", "aktiva@example.test", null, "0151 000", null, null, "04109",
    "Leipzig", null, "2021-02-03", "T77"]'::jsonb, 'Aktive: Werte in der Reihenfolge der Spalten, führende Nullen');
select is(pg_temp.lines('Aktive', 'Listentest'), 1, 'Aktive: nur aktiv und ruhend, keine Ausgeschiedenen, keine Kinder');
select is(pg_temp.lines('Funktionen', 'Listentest'), 1, 'Funktionen: vor dem vorigen Halbjahr beendete fehlen');
select is(pg_temp.line('Funktionen', 'Aktiva') -> 6, '1.5'::jsonb, 'Trainingseinheiten als Zahl');
select is(pg_temp.lines('Qualifikationen', 'TEST-0007'), 1, 'Qualifikationen mit Lizenznummer');
select is((select count(*)::int from part where list = 'aktive' and content::text like '%DE89370400440532013000%'), 0,
  'keine Bankverbindung der Aktiven (R49)');

-- Gruppen --------------------------------------------------------------------------------------------------------------
select is(pg_temp.lines('Gruppen', 'Listengruppe'), 2, 'aufgelöste Gruppe steht nicht in der Liste');
select is(pg_temp.line('Gruppen', 'Mit Nummer') -> 6, '1'::jsonb, 'Zahl der heutigen Teilnehmer:innen');
select is(pg_temp.lines('Trainingszeiten', 'Mit Nummer'), 1, 'nur Trainingszeiten seit dem vorigen Halbjahr');
select is(pg_temp.line('Trainingszeiten', 'Mit Nummer') -> 3, '"Dienstag"'::jsonb, 'Wochentag als Wort');
select is(pg_temp.line('Trainer und Helfer', 'Aktiva') -> 6, '"Gruppenleitung"'::jsonb, 'Funktion in der Gruppe');

-- Teilnehmer:innen (A34) -------------------------------------------------------------------------------------------------
select is(pg_temp.lines('Teilnehmer', 'Listentest'), 2, 'laufende und im Zeitraum beendete Teilnahme, keine frühere');
select is(pg_temp.line('Teilnehmer', 'Kind Eins') -> 16, '"Allergie (erfunden)"'::jsonb, 'Gesundheitsangabe mit Einwilligung');
select results_eq($$ select l -> 14, l -> 16 from pg_temp.line('Teilnehmer', 'Kind Zwei') l $$, $$ values ('"nein"'::jsonb, 'null'::jsonb) $$,
  'Einwilligung widerrufen: keine Gesundheitsangabe (GR R11, R24)');
select is((select count(*)::int from part where content::text like '%widerrufen (erfunden)%'), 0, 'widerrufene Angabe in keiner Liste');
select is(pg_temp.line('Teilnahmen', 'Kind Zwei') -> 4, '"Listengruppe Alt (aufgelöst)"'::jsonb,
  'aufgelöste Gruppe mit Namen, ihre Nummer ist neu vergeben (R45)');
select is(pg_temp.line('Teilnahmen', 'Kind Eins') -> 4, '"T77"'::jsonb, 'Gruppe mit Nummer');
select is(pg_temp.lines('Kontakte', 'Mutter'), 2, 'erziehungsberechtigt und Notfallkontakt je eine Zeile');
select is(pg_temp.line('Verträge', 'LISTENTEST-1') -> 8, '"DE89370400440532013000"'::jsonb, 'Vertrag mit IBAN (Q-BK15)');
select is(pg_temp.line('Verträge', 'LISTENTEST-1') ->> 12, '15.50', 'Monatsbeitrag');

-- Anwesenheiten ----------------------------------------------------------------------------------------------------------
select is(pg_temp.lines('Einsätze', 'Listengruppe'), 2, 'Einsätze ab Beginn des vorigen Halbjahres, nicht davor (AK4)');
select results_eq($$ select l ->> 1, l ->> 3, l ->> 5, l ->> 10, l ->> 14, l ->> 17, l ->> 18 from pg_temp.line('Einsätze', 'Felstag') l $$,
  $$ values ('Tagesausflug', 'T77', 'Listengruppe Ohne Nummer', 'mindestens 8 Stunden', 'Aktiva Listentest', 'ja', 'nein') $$,
  'Einsatz: Art, Gruppen, Dauer, Organisator:in, abgesagt, gesperrt');
select results_eq($$ select l ->> 8, l ->> 9, l ->> 10 from pg_temp.line('Anwesenheiten', 'Kind Eins') l $$,
  $$ values ('Teilnehmer:in', 'nicht erschienen', 'nein') $$, 'Anwesenheit: Rolle, Stand, Vertretung');
select is(pg_temp.lines('Anwesenheiten', 'Listentest'), 2, 'Anwesenheiten nur zu Einsätzen im Zeitraum');
select is(pg_temp.lines('Leere Liste', 'Listentest'), 2, 'leere Liste: wer heute zur Gruppe gehört (A35)');
select is((select content ->> 0 from part where sheet = '@ab'), public.sc_list_from()::text, 'Beginn des Zeitraums für die Hinweise');

-- Materialausleihe ---------------------------------------------------------------------------------------------------------
select results_eq(
  $$ select l ->> 2, l ->> 3, l ->> 9, l ->> 11, l ->> 12 from part, jsonb_array_elements(content) l
      where sheet = 'Ausleihen' and l::text like '%Gerda Mitglied%' order by l ->> 9 $$,
  $$ select 'reserviert', 'Gerda Mitglied', v.number, v.fee, v.deposit
       from (values ('01', (select b.fee_due::text from public.ma_loan_money('{af000000-0000-4000-8000-000000000021}') b),
                     (select b.deposit_due::text from public.ma_loan_money('{af000000-0000-4000-8000-000000000021}') b)),
                    ('02', null, null)) as v (number, fee, deposit) $$,
  'Ausleihe: je Stück eine Zeile, Beträge der Ausleihe nur einmal');
select is(pg_temp.lines('Bestand', 'Testhelm'), 2, 'Bestand ohne ausgesonderte Stücke');
select is(pg_temp.line('Bestand', '"01"') ->> 7, '2027-05-02', 'nächste Prüfung');

-- E-Mail nennt die Listen ------------------------------------------------------------------------------------------------
select ok((select body like '%Listen für den Notbetrieb (Excel)%' from public.sc_mail_occasions where code = 'sc_backup_ready'),
  '„Abzug liegt bereit“ nennt die Listen');

select * from finish();
rollback;
