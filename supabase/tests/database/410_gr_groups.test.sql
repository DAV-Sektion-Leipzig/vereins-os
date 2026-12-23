-- US-GR-03, US-GR-04, US-GR-18 (GR spec T1, T3, T10): Gruppen anlegen, ändern, auflösen; Trainingszeiten
-- (R1, R9, R18, R19 v0.3, R21, A12, A13) mit dem Seed aus GR spec.md Abschnitt 9.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
create function pg_temp.referat(p_name text) returns uuid language sql as $$
  select id from public.ea_referate where name = p_name
$$;

-- Struktur und Rechte
select ok((select relrowsecurity from pg_class where oid = 'public.gr_groups'::regclass), 'RLS auf gr_groups');
select ok((select relrowsecurity from pg_class where oid = 'public.gr_training_times'::regclass), 'RLS auf gr_training_times');
select ok(not has_table_privilege('authenticated', 'public.gr_groups', 'INSERT'), 'kein Insert-Recht auf gr_groups');
select ok(not has_table_privilege('authenticated', 'public.gr_training_times', 'UPDATE'), 'kein Update-Recht auf gr_training_times');
select ok(not has_table_privilege('anon', 'public.gr_groups', 'SELECT'), 'anon liest gr_groups nicht');
select is(public.gr_today(), (now() at time zone 'Europe/Berlin')::date, 'gr_today = heute in Europe/Berlin');

-- Lesen: Geschäftsstelle und Admin alle Gruppen; Referent:in über EA (Gruppenname, US-GR-13 AK3); Vorstand nichts
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
-- Seed-Gruppen über ihre festen IDs; der Startbestand aus 20261226000200_gr_groups_bestand.sql kommt hinzu
select is((select count(*)::int from public.gr_groups where id::text like 'c0000000-%'), 4, 'Geschäftsstelle liest alle Gruppen');
select is((select count(*)::int from public.gr_groups where id::text not like 'c0000000-%'), 12, 'Geschäftsstelle liest den Startbestand');
select is((select count(*)::int from public.gr_training_times where id::text like 'c1000000-%'), 5, 'Geschäftsstelle liest Trainingszeiten');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.gr_groups where id::text like 'c0000000-%'), 4, 'Referent:in liest Gruppennamen (EA-Recht)');
select is((select count(*)::int from public.gr_training_times), 0, 'Referent:in liest keine Trainingszeiten');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.gr_groups), 0, 'Vorstand liest keine Gruppen');

-- gr_save_group (R1, R21)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok(format($$ select public.gr_save_group(null, 'Neue Gruppe', %L) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_FORBIDDEN', 'Admin (Gruppen lesen) legt keine Gruppe an');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.gr_save_group(null, '  ', null) $$, 'P0001', 'GR_GROUP_FIELDS_REQUIRED', 'Name und Referat Pflicht');
select throws_ok(format($$ select public.gr_save_group(null, 'jugendgruppe test 1', %L) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_GROUP_NAME_TAKEN', 'Name ohne Groß-/Kleinschreibung eindeutig (R1)');
select lives_ok(format($$ select public.gr_save_group(null, 'Altgruppe Test', %L) $$, pg_temp.referat('Kinder und Jugend')),
  'Name einer aufgelösten Gruppe ist wieder frei');

select pg_temp.as_owner();
update public.ea_referate set is_active = false where name = 'Touren';
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok(format($$ select public.gr_save_group(null, 'Tourengruppe', %L) $$, pg_temp.referat('Touren')),
  'P0001', 'GR_REFERAT_INACTIVE', 'nur aktive Referate (R21)');

select lives_ok($$ select public.gr_save_group('c0000000-0000-4000-8000-000000000003', ' Klettergruppe Test neu ',
                                               (select referat_id from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000003')) $$,
  'Gruppe umbenennen');
select is((select name from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000003'), 'Klettergruppe Test neu',
  'Name getrimmt gespeichert');
select throws_ok(format($$ select public.gr_save_group('c0000000-0000-4000-8000-000000000004', 'Altgruppe neu', %L) $$,
                        pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_GROUP_DISSOLVED', 'aufgelöste Gruppe nicht änderbar');

-- Trainingszeiten (R18, R19)
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000003', null, '17:00', '18:00', public.gr_today()) $$,
  'P0001', 'GR_TRAINING_TIME_REQUIRED', 'Wochentag Pflicht (R18)');
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000003', 1::smallint, '18:00', '18:00', public.gr_today()) $$,
  'P0001', 'GR_TRAINING_TIME_END', 'Ende nach Beginn (R18)');
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000003', 1::smallint, '17:00', '18:00',
                                                        public.gr_today(), public.gr_today() - 1) $$,
  'P0001', 'GR_VALID_TO_BEFORE_FROM', '„gültig bis“ nicht vor „gültig von“ (R18)');
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000001', 2::smallint, '17:00', '18:30',
                                                        public.gr_today()) $$,
  'P0001', 'GR_TRAINING_TIME_WEEKDAY_EXISTS', 'zweite Trainingszeit am Dienstag abgelehnt (R19)');
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000001', 2::smallint, '10:00', '11:00',
                                                        public.gr_today() + 400) $$,
  'P0001', 'GR_TRAINING_TIME_WEEKDAY_EXISTS', 'auch ohne Überschneidung der Uhrzeit und mit späterem Beginn (R19)');
select throws_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000002', 3::smallint, '10:00', '11:00',
                                                        date '2025-06-01', date '2025-06-30') $$,
  'P0001', 'GR_TRAINING_TIME_WEEKDAY_EXISTS', 'auch in der Vergangenheit (Mi 2025 von Test 2)');
select is((select count(*)::int from public.gr_training_times where group_id = 'c0000000-0000-4000-8000-000000000001'), 2,
  'nichts gespeichert');
select is(public.gr_add_training_time('c0000000-0000-4000-8000-000000000001', 5::smallint, '17:00', '18:30',
                                      public.gr_today()) - 'id', '{}'::jsonb,
  'zweiter Wochentag erlaubt; Rückgabe nur id (ohne overlap)');
select lives_ok($$ select public.gr_add_training_time('c0000000-0000-4000-8000-000000000002', 3::smallint, '10:00', '11:00',
                                                       date '2024-01-01', date '2024-12-31') $$,
  'gleicher Wochentag vor der bisherigen Gültigkeit erlaubt');

select throws_ok($$ select public.gr_change_training_time('c1000000-0000-4000-8000-000000000001', date '2025-09-01',
                                                           2::smallint, '16:00', '17:30') $$,
  'P0001', 'GR_CHANGE_DATE_INVALID', '„Ändern ab“ nicht am „gültig von“ (R19)');
select throws_ok($$ select public.gr_change_training_time('c1000000-0000-4000-8000-000000000003', date '2026-02-01',
                                                           3::smallint, '16:00', '17:30') $$,
  'P0001', 'GR_CHANGE_DATE_INVALID', '„Ändern ab“ nicht nach „gültig bis“ (R19)');
select throws_ok($$ select public.gr_change_training_time('c1000000-0000-4000-8000-000000000001', date '2026-03-01',
                                                           4::smallint, '16:00', '17:30') $$,
  'P0001', 'GR_TRAINING_TIME_WEEKDAY_EXISTS', '„Ändern ab“ auf den belegten Donnerstag abgelehnt (R19)');
select lives_ok($$ select public.gr_change_training_time('c1000000-0000-4000-8000-000000000001', date '2026-03-01',
                                                          2::smallint, '16:00', '17:30') $$, '„Ändern ab“ am selben Wochentag');
select is((select valid_to from public.gr_training_times where id = 'c1000000-0000-4000-8000-000000000001'), date '2026-02-28',
  'alte Trainingszeit endet am Vortag');
select results_eq(
  $$ select starts_at, ends_at, valid_to from public.gr_training_times
      where group_id = 'c0000000-0000-4000-8000-000000000001' and valid_from = date '2026-03-01' $$,
  $$ values (time '16:00', time '17:30', null::date) $$,
  'neue Trainingszeit ab dem Datum mit altem „gültig bis“');

select lives_ok($$ select public.gr_change_training_time('c1000000-0000-4000-8000-000000000003', date '2025-06-01',
                                                          1::smallint, '17:00', '18:30') $$,
  '„Ändern ab“ auf einen freien Wochentag');
select throws_ok($$ select public.gr_end_training_time('c1000000-0000-4000-8000-000000000003', date '2026-02-01') $$,
  'P0001', 'GR_TRAINING_TIME_WEEKDAY_EXISTS', '„gültig bis“ nicht in die spätere Mittwochszeit verlängern (R19)');
select lives_ok($$ select public.gr_end_training_time('c1000000-0000-4000-8000-000000000002', date '2026-12-31') $$, 'beenden');
select lives_ok($$ select public.gr_end_training_time('c1000000-0000-4000-8000-000000000002', date '2027-06-30') $$,
  '„gültig bis“ ändern');
select throws_ok($$ select public.gr_end_training_time('c1000000-0000-4000-8000-000000000002', date '2025-01-01') $$,
  'P0001', 'GR_VALID_TO_BEFORE_FROM', 'beenden vor „gültig von“');

select pg_temp.as_owner();
select throws_ok($$ update public.gr_training_times set weekday = 5 where id = 'c1000000-0000-4000-8000-000000000002' $$,
  'P0001', 'GR_TRAINING_TIME_LOCKED', 'Kernfelder gesperrt, auch für den Eigentümer (A13)');
select throws_ok($$ insert into public.gr_training_times (group_id, weekday, starts_at, ends_at, valid_from)
                    values ('c0000000-0000-4000-8000-000000000001', 4, '10:00', '11:00', date '2027-01-01') $$,
  '23P01', null, 'Ausschluss-Constraint sichert R19 auch beim direkten Schreiben');
select hasnt_function('public', 'gr_training_time_overlaps', array['uuid'], 'Hinweisfunktion entfernt');
select ok(not has_function_privilege('authenticated',
  'public.gr_training_time_weekday_taken(uuid, smallint, date, date, uuid)', 'EXECUTE'), 'Prüffunktion nur intern');

-- Auflösen (R9, A12)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.gr_dissolve_group('c0000000-0000-4000-8000-000000000001', public.gr_today()) $$,
  'P0001', 'GR_GROUP_HAS_MEMBERS', 'Gruppe mit aktiven Teilnehmer:innen (R9)');
select throws_ok($$ select public.gr_dissolve_group('c0000000-0000-4000-8000-000000000003', public.gr_today() + 1) $$,
  'P0001', 'GR_DATE_IN_FUTURE', 'Auflösungsdatum nicht in der Zukunft');

select pg_temp.as_owner();
update public.gr_memberships set left_on = public.gr_today() - 1 where group_id = 'c0000000-0000-4000-8000-000000000002';
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.gr_dissolve_group('c0000000-0000-4000-8000-000000000002', public.gr_today()) $$,
  'P0001', 'GR_GROUP_HAS_PENDING', 'Gruppe mit offener Aufnahme (R9)');

-- Leere Gruppe mit Funktion und Trainingszeit; eine Trainingszeit beginnt erst nach dem Auflösungsdatum
select pg_temp.as_owner();
insert into public.ea_properties (person_id, property_type_id, field_values, related_group_id, valid_from)
select 'a0000000-0000-4000-8000-000000000026', t.id, '{"function": "Helfer:in"}', 'c0000000-0000-4000-8000-000000000003',
       public.gr_today() - 100
  from public.ea_property_types t where t.system_key = 'group_function';
insert into public.gr_training_times (id, group_id, weekday, starts_at, ends_at, valid_from)
values ('c1000000-0000-4000-8000-0000000000fe', 'c0000000-0000-4000-8000-000000000003', 3, '16:00', '17:00', public.gr_today() - 100);
insert into public.gr_training_times (id, group_id, weekday, starts_at, ends_at, valid_from)
values ('c1000000-0000-4000-8000-0000000000ff', 'c0000000-0000-4000-8000-000000000003', 6, '10:00', '11:00', public.gr_today() + 30);
update public.gr_memberships set left_on = public.gr_today() - 10 where group_id = 'c0000000-0000-4000-8000-000000000003';

select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is(public.gr_dissolve_group('c0000000-0000-4000-8000-000000000003', public.gr_today() - 1) -> 'starts_after_dissolution',
  '[{"id": "c1000000-0000-4000-8000-0000000000ff", "kind": "training_time"}]'::jsonb,
  'später beginnende Trainingszeit bleibt und wird gemeldet (plan.md H5)');
select pg_temp.as_owner();
select is((select dissolved_on from public.gr_groups where id = 'c0000000-0000-4000-8000-000000000003'), public.gr_today() - 1,
  'aufgelöst am');
select is((select valid_to from public.ea_properties p
             where p.related_group_id = 'c0000000-0000-4000-8000-000000000003'), public.gr_today() - 1,
  'Funktion endet zum Auflösungsdatum (A12)');
select is((select valid_to from public.gr_training_times where id = 'c1000000-0000-4000-8000-000000000005'), date '2025-06-30',
  'Trainingszeit der Altgruppe unverändert');
select is((select count(*)::int from public.gr_training_times
             where group_id = 'c0000000-0000-4000-8000-000000000003' and valid_to = public.gr_today() - 1), 1,
  'offene Trainingszeit endet zum Auflösungsdatum (A12)');
select is((select valid_to from public.gr_training_times where id = 'c1000000-0000-4000-8000-0000000000ff'), null::date,
  'später beginnende Trainingszeit unverändert');

-- Gruppennummer und NoLimit-Nummer (spec.md v0.5, 2.1) und Startbestand (20261226000200_gr_groups_bestand.sql)
select pg_temp.as_owner();
select has_column('public', 'gr_groups', 'group_number', 'Spalte Gruppennummer');
select has_column('public', 'gr_groups', 'nolimit_number', 'Spalte NoLimit-Nummer');
select results_eq(
  $$ select g.group_number, g.name, g.nolimit_number, r.name
       from public.gr_groups g join public.ea_referate r on r.id = g.referat_id
      where g.id::text not like 'c0000000-%' and g.created_at < now()  -- ohne im Test angelegte Gruppen
      order by g.name collate "C" $$,
  $$ values (null::text, 'Alpingruppe'::text, null::text, 'Kinder und Jugend'::text),
            ('8', 'Bergauf mit Acht', '21', 'Kinder und Jugend'),
            ('6', 'Bouldergruppe', '20', 'Kinder und Jugend'),
            ('4', 'Expresso Clippers', '15', 'Kinder und Jugend'),
            ('1', 'Jugendgruppe', '18', 'Kinder und Jugend'),
            ('5', 'Kletteraffen', '36', 'Kinder und Jugend'),
            ('5a', 'Kletteraffen 2', '36', 'Kinder und Jugend'),
            ('3', 'Kletterexxen', '14', 'Kinder und Jugend'),
            ('10', 'Kletterlinge', null, 'Kinder und Jugend'),
            ('2', 'Murmeltiere', '13', 'Kinder und Jugend'),
            ('9', 'Sandsteinrockies', '16', 'Kinder und Jugend'),
            ('7', 'Wilde 13', '19', 'Kinder und Jugend') $$,
  'Startbestand: zwölf Gruppen mit Nummern im Referat Kinder und Jugend');
select results_eq(
  $$ select g.name, tt.weekday, tt.starts_at, tt.ends_at, tt.valid_from, tt.valid_to
       from public.gr_training_times tt join public.gr_groups g on g.id = tt.group_id
      where g.name in ('Jugendgruppe', 'Kletteraffen 2', 'Wilde 13')
      order by g.name $$,
  $$ values ('Jugendgruppe'::text, 3::smallint, '17:15'::time, '19:15'::time, date '2027-01-01', null::date),
            ('Kletteraffen 2', 2::smallint, '16:45'::time, '18:15'::time, date '2027-01-01', null::date),
            ('Wilde 13', 5::smallint, '16:45'::time, '18:45'::time, date '2027-01-01', null::date) $$,
  'Startbestand: Trainingszeiten ab 01.01.2027');
select is((select count(*)::int from public.gr_training_times tt join public.gr_groups g on g.id = tt.group_id
            where g.id::text not like 'c0000000-%' and g.created_at < now()), 11, 'Startbestand: elf Trainingszeiten (Alpingruppe ohne)');
select is_empty($$ select 1 from public.gr_training_times tt join public.gr_groups g on g.id = tt.group_id
                    where g.name = 'Alpingruppe' $$, 'Alpingruppe ohne Trainingszeit');
select throws_ok($$ update public.gr_groups set group_number = '5A' where name = 'Alpingruppe' $$,
  '23505', null, 'Gruppennummer eindeutig unter nicht aufgelösten Gruppen (ohne Groß-/Kleinschreibung)');
select throws_ok($$ update public.gr_groups set group_number = ' 11' where name = 'Alpingruppe' $$,
  '23514', null, 'Gruppennummer getrimmt');
select throws_ok($$ update public.gr_groups set nolimit_number = '' where name = 'Alpingruppe' $$,
  '23514', null, 'NoLimit-Nummer nicht leer');
select lives_ok($$ update public.gr_groups set nolimit_number = '36' where name = 'Alpingruppe' $$,
  'NoLimit-Nummer darf mehrfach vorkommen');

-- gr_save_group mit Nummern (spec.md v0.6)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok(format($$ select public.gr_save_group(null, 'Nummerngruppe', %L, '11', null) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_FORBIDDEN', 'Nummern: Admin (Gruppen lesen) legt keine Gruppe an');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select lives_ok(format($$ select public.gr_save_group(null, 'Nummerngruppe', %L, ' 11 ', ' 42 ') $$, pg_temp.referat('Kinder und Jugend')),
  'Gruppe mit Nummern anlegen');
select results_eq($$ select group_number, nolimit_number from public.gr_groups where name = 'Nummerngruppe' $$,
  $$ values ('11'::text, '42'::text) $$, 'Nummern getrimmt gespeichert');
select throws_ok(format($$ select public.gr_save_group(null, 'Zweite Nummerngruppe', %L, '5A', null) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_GROUP_NUMBER_TAKEN', 'Gruppennummer eindeutig (ohne Groß-/Kleinschreibung)');
select throws_ok(format($$ select public.gr_save_group(null, 'Zweite Nummerngruppe', %L, '12345678901', null) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_TEXT_TOO_LONG', 'Gruppennummer höchstens 10 Zeichen');
select throws_ok(format($$ select public.gr_save_group(null, 'Zweite Nummerngruppe', %L, null, repeat('9', 21)) $$, pg_temp.referat('Kinder und Jugend')),
  'P0001', 'GR_TEXT_TOO_LONG', 'NoLimit-Nummer höchstens 20 Zeichen');
select lives_ok(format($$ select public.gr_save_group(null, 'Zweite Nummerngruppe', %L, null, '36') $$, pg_temp.referat('Kinder und Jugend')),
  'NoLimit-Nummer darf eine andere Gruppe auch haben');
select lives_ok($$ select public.gr_save_group(g.id, g.name, g.referat_id, '11', '43') from public.gr_groups g where g.name = 'Nummerngruppe' $$,
  'eigene Gruppennummer beim Ändern behalten');
select lives_ok($$ select public.gr_save_group(g.id, g.name, g.referat_id, '', '  ') from public.gr_groups g where g.name = 'Nummerngruppe' $$,
  'Nummern leeren');
select results_eq($$ select group_number, nolimit_number from public.gr_groups where name = 'Nummerngruppe' $$,
  $$ values (null::text, null::text) $$, 'leere Eingabe = keine Nummer');
-- bisherige Fassung (drei Parameter) lässt die Nummern unverändert
select lives_ok($$ select public.gr_save_group(g.id, 'Jugendgruppe neu', g.referat_id) from public.gr_groups g where g.name = 'Jugendgruppe' $$,
  'Ändern mit der bisherigen Fassung');
select results_eq($$ select group_number, nolimit_number from public.gr_groups where name = 'Jugendgruppe neu' $$,
  $$ values ('1'::text, '18'::text) $$, 'bisherige Fassung: Nummern bleiben');
select throws_ok($$ select public.gr_save_group('c0000000-0000-4000-8000-000000000004', 'Altgruppe neu', g.referat_id, '99', null)
                      from public.gr_groups g where g.id = 'c0000000-0000-4000-8000-000000000004' $$,
  'P0001', 'GR_GROUP_DISSOLVED', 'Nummern: aufgelöste Gruppe nicht änderbar');
select ok(not has_function_privilege('anon', 'public.gr_save_group(uuid, text, uuid, text, text)', 'EXECUTE'),
  'anon darf gr_save_group (Nummern) nicht ausführen');

select * from finish();
rollback;
