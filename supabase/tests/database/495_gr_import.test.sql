-- US-GR-16 v0.10 (GR spec T10 Teil, tasks.md T046): gr_import_participants – nur service_role, Probelauf schreibt nichts,
-- Fehler blockieren den ganzen Lauf, gleiche Person in zwei Blättern → eine Person, zwei Teilnahmen, Wiederholung
-- überspringt vorhandene Teilnahmen (AK9), keine Gruppen und keine Trainingszeiten. Gruppen aus dem Startbestand
-- (20261226000200_gr_groups_bestand.sql). Alle Daten fiktiv; IBAN nur die Beispiel-IBAN.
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

-- Zeile in der Form, die das Skript übergibt (contracts/import-script.md)
create function pg_temp.child_row(p_row int, p_first text, p_last text, p_birth text, p_mandate text,
                                  p_guardian_first text default 'Jana', p_email text default 'jana.import@example.test')
returns jsonb language sql as $$
  select jsonb_build_object(
    'row', p_row,
    'child', jsonb_build_object('first_name', p_first, 'last_name', p_last, 'birth_date', p_birth, 'member_number', null),
    'guardian', jsonb_build_object('first_name', p_guardian_first, 'last_name', p_last, 'street', 'Musterweg 1',
                                   'postal_code', '04109', 'city', 'Leipzig', 'phone_mobile', '0171 0000001', 'email', p_email),
    'emergency_contacts', jsonb_build_array(
      jsonb_build_object('first_name', p_guardian_first, 'last_name', p_last, 'phone_mobile', '0171 0000001'),
      jsonb_build_object('first_name', 'Opa', 'last_name', p_last, 'phone_landline', '0341 000002')),
    'contract', jsonb_build_object('account_holder', p_guardian_first || ' ' || p_last, 'iban', 'DE89 3704 0044 0532 0130 00',
                                   'mandate_reference', p_mandate, 'mandate_signed_on', '2025-08-28', 'purpose', 'Beitrag Gruppe',
                                   'monthly_amount', 15, 'starts_on', '2025-09-01'),
    'health_note', null,
    'photo_consent', true)
$$;

create function pg_temp.sheets() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('sheet', 'Murmeltiere', 'group_name', 'murmeltiere', 'rows', jsonb_build_array(
      pg_temp.child_row(3, 'Mia', 'Importtest', '2015-05-14', 'IMP-TEST-0001'),
      pg_temp.child_row(4, 'Ben', 'Importtest', '2017-01-02', 'IMP-TEST-0002')
        || jsonb_build_object('health_note', 'Heuschnupfen (fiktiv)'))),
    jsonb_build_object('sheet', 'Kletterexxen', 'group_name', 'Kletterexxen', 'rows', jsonb_build_array(
      pg_temp.child_row(3, 'Mia', 'Importtest', '2015-05-14', 'IMP-TEST-0003'))))
$$;

create function pg_temp.messages(p_result jsonb, p_kind text) returns text[] language sql as $$
  select coalesce(array_agg((m ->> 'sheet') || ':' || (m ->> 'row') || ' ' || (m ->> 'message')
                            order by m ->> 'sheet', (m ->> 'row')::int, m ->> 'message'), '{}')
    from jsonb_array_elements(p_result -> p_kind) m
$$;

create temp table result (kind text primary key, value jsonb);
grant all on result to service_role, authenticated;

create temp table before (n_persons bigint, n_groups bigint, n_times bigint);
insert into before select (select count(*) from public.ea_persons), (select count(*) from public.gr_groups),
                          (select count(*) from public.gr_training_times);

-- Rechte (AK6)
select ok(not has_function_privilege('authenticated', 'public.gr_import_participants(jsonb, date, boolean)', 'EXECUTE'),
  'authenticated darf gr_import_participants nicht ausführen');
select ok(not has_function_privilege('anon', 'public.gr_import_participants(jsonb, date, boolean)', 'EXECUTE'), 'anon auch nicht');
select ok(has_function_privilege('service_role', 'public.gr_import_participants(jsonb, date, boolean)', 'EXECUTE'), 'service_role darf');
select ok(not has_function_privilege('authenticated', 'public.gr_import_find_child(text, text, date)', 'EXECUTE'),
  'Hilfsfunktion nicht für authenticated');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.gr_import_participants('[]', null, true) $$, '42501', null,
  'test.admin erhält beim Aufruf einen Rechtefehler');

-- Probelauf (AK1): nichts geschrieben, keine Fehler
select pg_temp.as_service();
insert into result values ('dry', public.gr_import_participants(pg_temp.sheets(), null, true));
select pg_temp.as_owner();
select is((select value -> 'errors' from result where kind = 'dry'), '[]'::jsonb, 'Probelauf ohne Fehler');
select is((select (value ->> 'written')::boolean from result where kind = 'dry'), false, 'Probelauf schreibt nicht');
select is((select (value -> 'counts' ->> 'memberships')::int from result where kind = 'dry'), 3, 'Probelauf zählt 3 Teilnahmen');
select is((select count(*) from public.ea_persons), (select n_persons from before), 'Probelauf: keine Person angelegt');

-- Fehler blockieren den ganzen Lauf (AK1, AK4)
select pg_temp.as_service();
insert into result values ('errors', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Unbekannt', 'group_name', 'Gibt es nicht', 'rows', '[]'::jsonb),
  jsonb_build_object('sheet', 'Murmeltiere', 'group_name', 'Murmeltiere', 'rows', jsonb_build_array(
    pg_temp.child_row(3, 'Ok', 'Fehlertest', '2016-01-01', 'IMP-TEST-0100'),
    pg_temp.child_row(4, 'Iban', 'Fehlertest', '2016-01-01', 'IMP-TEST-0101')
      || jsonb_build_object('contract', pg_temp.child_row(4, 'x', 'y', '2016-01-01', 'IMP-TEST-0101') -> 'contract'
                                        || '{"iban": "DE00 1234"}'::jsonb),
    pg_temp.child_row(5, 'Doppelt', 'Fehlertest', '2016-01-01', 'IMP-TEST-0100'),
    pg_temp.child_row(6, 'Ohne', 'Fehlertest', '2016-01-01', 'IMP-TEST-0102')
      || jsonb_build_object('contract', '{}'::jsonb),
    pg_temp.child_row(7, 'Format', 'Fehlertest', '2016-01-01', 'IMP TEST ÜBER 35 ZEICHEN LANG 1234567890'),
    pg_temp.child_row(8, 'Datum', 'Fehlertest', '2016-13-40', 'IMP-TEST-0103')))), null, false));
select pg_temp.as_owner();
select is((select (value ->> 'written')::boolean from result where kind = 'errors'), false, 'Lauf mit Fehlern schreibt nicht');
select is(pg_temp.messages((select value from result where kind = 'errors'), 'errors'), array[
  'Murmeltiere:6 Pflichtfeld fehlt: Vertrag account_holder, Vertrag iban, Vertrag mandate_reference, Vertrag mandate_signed_on, Vertrag purpose, Vertrag monthly_amount, Vertrag starts_on',
  'Murmeltiere:7 Mandatsreferenz ungültig (höchstens 35 Zeichen, nur Buchstaben, Ziffern und + ? / : ( ) . , '' -).',
  'Murmeltiere:8 Datum nicht lesbar: Geburtsdatum, Vertragsbeginn oder Unterschriftsdatum',
  'Unbekannt:0 Gruppe „Gibt es nicht“ gibt es nicht (oder sie ist aufgelöst).'],
  'Fehler je Blatt und Zeile: unbekannte Gruppe, ohne Vertrag, Format, Datum');
select ok('Murmeltiere:4 Vertrag mit Kennzeichen „prüfen“ angelegt (IBAN ungültig), nicht im Einzug.'
            = any(pg_temp.messages((select value from result where kind = 'errors'), 'warnings'))
          and 'Murmeltiere:5 Vertrag mit Kennzeichen „prüfen“ angelegt (Mandatsreferenz kommt schon vor), nicht im Einzug.'
            = any(pg_temp.messages((select value from result where kind = 'errors'), 'warnings')),
  'v0.14: ungültige IBAN und doppelte Mandatsreferenz sind Warnungen mit Kennzeichen „prüfen“');
select is((select count(*) from public.ea_persons where last_name = 'Fehlertest'), 0::bigint,
  'auch die fehlerfreie Zeile wurde nicht geschrieben (alles oder nichts)');

-- Lauf (AK2)
select pg_temp.as_service();
insert into result values ('run', public.gr_import_participants(pg_temp.sheets(), null, false));
select pg_temp.as_owner();
select is((select value -> 'errors' from result where kind = 'run'), '[]'::jsonb, 'Lauf ohne Fehler');
select is((select (value ->> 'written')::boolean from result where kind = 'run'), true, 'Lauf schreibt');
select is((select value -> 'counts' from result where kind = 'run'),
  '{"sheets": 2, "rows": 3, "children_new": 2, "children_existing": 1, "guardians_new": 1, "guardians_existing": 2,
    "emergency_contacts": 4, "memberships": 3, "contracts": 3, "contracts_review": 0, "skipped": 0, "photo_consents": 2, "health_notes": 1}'::jsonb,
  'Zähler des Laufs');

select is((select count(*) from public.ea_persons where last_name = 'Importtest' and first_name = 'Mia'), 1::bigint,
  'Mia in zwei Blättern ist eine Person');
select results_eq(
  $$ select g.name, m.joined_on from public.gr_memberships m
       join public.gr_groups g on g.id = m.group_id
       join public.ea_persons p on p.id = m.person_id
      where p.first_name = 'Mia' and p.last_name = 'Importtest' order by g.name $$,
  $$ values ('Kletterexxen'::text, date '2025-09-01'), ('Murmeltiere', date '2025-09-01') $$,
  'Mia hat zwei Teilnahmen, Eintrittsdatum = Vertragsbeginn (A10)');
select is((select count(*) from public.gr_contracts c
             join public.gr_memberships m on m.id = c.membership_id
             join public.ea_persons p on p.id = m.person_id where p.last_name = 'Importtest'), 3::bigint, 'je Teilnahme ein Vertrag');
select is((select c.iban from public.gr_contracts c where c.mandate_reference = 'IMP-TEST-0001'), 'DE89370400440532013000',
  'IBAN normalisiert');
select is((select count(*) from public.ea_persons where last_name = 'Importtest' and first_name = 'Jana'), 1::bigint,
  'Erziehungsberechtigte mit gleichem Namen und gleicher E-Mail ist eine Person');
select is((select count(*) from public.gr_guardians g join public.ea_persons p on p.id = g.child_person_id
            where p.last_name = 'Importtest'), 2::bigint, 'Zuordnung Erziehungsberechtigte je Kind');
select is((select c.field_values ->> 'street' from public.ea_persons p
             join public.ea_properties c on c.person_id = p.id
             join public.ea_property_types t on t.id = c.property_type_id and t.system_key = 'contact'
            where p.first_name = 'Ben' and p.last_name = 'Importtest'), 'Musterweg 1',
  'Adresse des Kindes von der erziehungsberechtigten Person');
select is((select array_agg(cp.first_name order by e.sort_order) from public.gr_emergency_contacts e
             join public.ea_persons c on c.id = e.child_person_id
             join public.ea_persons cp on cp.id = e.contact_person_id
            where c.first_name = 'Ben' and c.last_name = 'Importtest'), array['Jana', 'Opa'],
  'Notfallkontakte in Reihenfolge, erziehungsberechtigte Person ohne zweite Person');
select is((select count(*) from public.gr_photo_consents f join public.ea_persons p on p.id = f.person_id
            where p.last_name = 'Importtest' and f.granted), 2::bigint, 'Fotoerlaubnis ja je Kind einmal');
select is((select n.note from public.gr_health_notes n join public.ea_persons p on p.id = n.person_id
            where p.first_name = 'Ben' and p.last_name = 'Importtest'), 'Heuschnupfen (fiktiv)', 'Gesundheitsangabe gespeichert');
select is((select f.granted from public.gr_health_consents f join public.ea_persons p on p.id = f.person_id
            where p.first_name = 'Ben' and p.last_name = 'Importtest'), true, 'Einwilligung zu Gesundheitsangaben ja');
select is((select array_agg(distinct created_in) from public.ea_persons where last_name = 'Importtest'), array['script'],
  'created_in = script');
select is((select count(*) from public.gr_groups), (select n_groups from before), 'keine Gruppe angelegt (AK3)');
select is((select count(*) from public.gr_training_times), (select n_times from before), 'keine Trainingszeit angelegt (AK3)');

-- Wiederholung (AK9): alles übersprungen, nichts doppelt
select pg_temp.as_service();
insert into result values ('again', public.gr_import_participants(pg_temp.sheets(), null, false));
select pg_temp.as_owner();
select is((select value -> 'errors' from result where kind = 'again'), '[]'::jsonb, 'Wiederholung ohne Fehler');
select is((select (value -> 'counts' ->> 'skipped')::int from result where kind = 'again'), 3, 'drei Zeilen übersprungen');
select is((select (value -> 'counts' ->> 'memberships')::int from result where kind = 'again'), 0, 'keine neue Teilnahme');
select ok('Murmeltiere:3 Das Kind ist schon Teilnehmer:in dieser Gruppe. Zeile übersprungen.'
            = any(pg_temp.messages((select value from result where kind = 'again'), 'warnings')),
  'übersprungene Zeile als Warnung');
select is((select count(*) from public.ea_persons where last_name = 'Importtest'), 4::bigint,
  'keine Person doppelt (Mia, Ben, Jana, Opa), auch nicht der Notfallkontakt der Geschwister');

-- Dublettenverdacht: gleicher Name, anderes Geburtsdatum → neue Person mit Warnung
select pg_temp.as_service();
insert into result values ('similar', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Kletterexxen', 'group_name', 'Kletterexxen', 'rows', jsonb_build_array(
    pg_temp.child_row(9, 'Ben', 'Importtest', '2017-02-03', 'IMP-TEST-0004')))), null, true));
select pg_temp.as_owner();
select ok('Kletterexxen:9 Dublettenverdacht: Eine Person mit ähnlichem Namen gibt es schon (anderes oder kein Geburtsdatum). Neue Person angelegt.'
            = any(pg_temp.messages((select value from result where kind = 'similar'), 'warnings')),
  'Dublettenverdacht bei ähnlichem Namen mit anderem Geburtsdatum');

-- v0.11: zwei Erziehungsberechtigte je Kind (guardians); Vertragsinhaber:in nach Kontoinhaber:in, sonst die erste
select pg_temp.as_service();
insert into result values ('two', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 5', 'group_name', 'Kletterexxen', 'rows', jsonb_build_array(
    (pg_temp.child_row(4, 'Lia', 'Zweitest', '2016-03-03', 'IMP-TEST-0010') - 'guardian')
      || jsonb_build_object('guardians', jsonb_build_array(
           jsonb_build_object('first_name', 'Jana', 'last_name', 'Zweitest', 'street', 'Musterweg 1', 'postal_code', '04109',
                              'city', 'Leipzig', 'email', 'jana.zweitest@example.test'),
           jsonb_build_object('first_name', 'Tom', 'last_name', 'Zweitest', 'street', 'Beispielgasse 2', 'postal_code', '04105',
                              'city', 'Leipzig', 'email', 'tom.zweitest@example.test')))
      || jsonb_build_object('contract', pg_temp.child_row(4, 'Lia', 'Zweitest', '2016-03-03', 'IMP-TEST-0010') -> 'contract'
                                        || jsonb_build_object('account_holder', 'Tom  Zweitest')),
    (pg_temp.child_row(6, 'Kai', 'Zweitest', '2017-04-04', 'IMP-TEST-0011') - 'guardian')
      || jsonb_build_object('guardians', jsonb_build_array(
           jsonb_build_object('first_name', 'Jana', 'last_name', 'Zweitest', 'street', 'Musterweg 1', 'postal_code', '04109',
                              'city', 'Leipzig', 'email', 'jana.zweitest@example.test'),
           jsonb_build_object('first_name', 'Tom', 'last_name', 'Zweitest', 'street', 'Beispielgasse 2', 'postal_code', '04105',
                              'city', 'Leipzig', 'email', 'tom.zweitest@example.test')))
      || jsonb_build_object('contract', pg_temp.child_row(6, 'Kai', 'Zweitest', '2017-04-04', 'IMP-TEST-0011') -> 'contract'
                                        || jsonb_build_object('account_holder', 'Oma Zweitest'))))), null, false));
select pg_temp.as_owner();
select is((select value -> 'errors' from result where kind = 'two'), '[]'::jsonb, 'zwei Erziehungsberechtigte: ohne Fehler');
select is((select (value -> 'counts' ->> 'guardians_new')::int from result where kind = 'two'), 2,
  'zwei Erziehungsberechtigte neu, beim Geschwisterkind wiederverwendet');
select is((select count(*) from public.gr_guardians g join public.ea_persons c on c.id = g.child_person_id
            where c.last_name = 'Zweitest' and c.first_name in ('Lia', 'Kai')), 4::bigint, 'je Kind zwei Erziehungsberechtigte');
select is((select h.first_name from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
            join public.ea_persons c on c.id = m.person_id join public.ea_persons h on h.id = k.holder_person_id
            where c.first_name = 'Lia' and c.last_name = 'Zweitest'), 'Tom', 'Vertragsinhaber:in nach Kontoinhaber:in');
select is((select h.first_name from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
            join public.ea_persons c on c.id = m.person_id join public.ea_persons h on h.id = k.holder_person_id
            where c.first_name = 'Kai' and c.last_name = 'Zweitest'), 'Jana', 'sonst die erste erziehungsberechtigte Person');
select ok('Gruppe 5:6 Kontoinhaber:in (Spalte P) passt zu keiner erziehungsberechtigten Person. Vertragsinhaber:in ist die erste erziehungsberechtigte Person.'
            = any(pg_temp.messages((select value from result where kind = 'two'), 'warnings')),
  'Warnung, wenn Kontoinhaber:in zu niemandem passt');
select is((select c.field_values ->> 'postal_code' from public.ea_persons p
             join public.ea_properties c on c.person_id = p.id
             join public.ea_property_types t on t.id = c.property_type_id and t.system_key = 'contact'
            where p.first_name = 'Lia' and p.last_name = 'Zweitest'), '04109', 'Adresse des Kindes von der ersten Person');
select ok(exists (select 1 from public.gr_emergency_contacts e join public.ea_persons c on c.id = e.child_person_id
                   join public.ea_persons p on p.id = e.contact_person_id
                   where c.first_name = 'Lia' and c.last_name = 'Zweitest' and p.first_name = 'Jana'
                     and p.id in (select g.guardian_person_id from public.gr_guardians g where g.child_person_id = c.id)),
  'Notfallkontakt mit dem Namen einer erziehungsberechtigten Person ist diese Person');

-- Pflichtfelder auch für die zweite erziehungsberechtigte Person
select pg_temp.as_service();
insert into result values ('second_missing', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 5', 'group_name', 'Kletterexxen', 'rows', jsonb_build_array(
    (pg_temp.child_row(8, 'Ole', 'Zweitest', '2016-05-05', 'IMP-TEST-0012') - 'guardian')
      || jsonb_build_object('guardians', jsonb_build_array(
           pg_temp.child_row(8, 'Ole', 'Zweitest', '2016-05-05', 'IMP-TEST-0012') -> 'guardian',
           jsonb_build_object('first_name', 'Tom', 'last_name', 'Zweitest')))))), null, true));
select pg_temp.as_owner();
select ok('Gruppe 5:8 Pflichtfeld fehlt: Erziehungsberechtigte:r 2 street, Erziehungsberechtigte:r 2 postal_code, Erziehungsberechtigte:r 2 city'
            = any(pg_temp.messages((select value from result where kind = 'second_missing'), 'errors')),
  'fehlende Adresse der zweiten Person ist ein Fehler');

-- v0.12: Gruppe über die Gruppennummer (Name in der Datei anders geschrieben)
select pg_temp.as_service();
insert into result values ('by_number', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 3', 'group_number', '3', 'group_name', 'Kletterexen', 'rows', jsonb_build_array(
    pg_temp.child_row(4, 'Nummer', 'Gruppentest', '2016-06-06', 'IMP-TEST-0020'))),
  jsonb_build_object('sheet', 'Gruppe 77', 'group_number', '77', 'group_name', 'Kletterexxen', 'rows', '[]'::jsonb)), null, true));
select pg_temp.as_owner();
select is((select value -> 'counts' ->> 'memberships' from result where kind = 'by_number'), '1',
  'Gruppe über die Nummer gefunden, obwohl der Name abweicht');
select ok('Gruppe 77:0 Gruppe Nr. 77 gibt es nicht (oder sie ist aufgelöst).'
            = any(pg_temp.messages((select value from result where kind = 'by_number'), 'errors')),
  'unbekannte Gruppennummer ist ein Fehler, auch wenn der Name passt');

-- v0.13: Volljährige ohne Erziehungsberechtigte (Name leer oder eigener Name), Minderjährige ohne bleibt Fehler
select pg_temp.as_service();
insert into result values ('adult', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 3', 'group_number', '3', 'rows', jsonb_build_array(
    pg_temp.child_row(4, 'Ada', 'Volltest', '2001-03-03', 'IMP-TEST-0030')
      || jsonb_build_object('guardian', jsonb_build_object('street', 'Erwachsenenweg 3', 'postal_code', '04107', 'city', 'Leipzig',
                                                           'email', 'ada.volltest@example.test'),
                            'contract', pg_temp.child_row(4, 'Ada', 'Volltest', '2001-03-03', 'IMP-TEST-0030') -> 'contract'
                                        || jsonb_build_object('account_holder', 'Ada Volltest')),
    pg_temp.child_row(6, 'Eli', 'Volltest', '2002-04-04', 'IMP-TEST-0031', 'Eli')))),
  null, false));
insert into result values ('minor', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 3', 'group_number', '3', 'rows', jsonb_build_array(
    pg_temp.child_row(8, 'Kim', 'Volltest', '2016-05-05', 'IMP-TEST-0032')
      || jsonb_build_object('guardian', jsonb_build_object('street', 'Musterweg 1', 'postal_code', '04109', 'city', 'Leipzig'))))),
  null, true));
select pg_temp.as_owner();
select is((select value -> 'counts' ->> 'memberships' from result where kind = 'adult'), '2',
  'zwei Volljährige ohne Erziehungsberechtigte importiert');
select is((select count(*)::int from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
            join public.ea_persons c on c.id = m.person_id
           where c.last_name = 'Volltest' and k.holder_person_id = m.person_id), 2,
  'Vertragsinhaber:in ist die volljährige Teilnehmer:in selbst');
select is((select count(*)::int from public.gr_guardians g join public.ea_persons c on c.id = g.child_person_id
           where c.last_name = 'Volltest'), 0, 'keine erziehungsberechtigte Person angelegt, auch nicht mit dem eigenen Namen');
select is((select count(*)::int from public.ea_persons where last_name = 'Volltest' and first_name = 'Eli'), 1,
  'eigener Name als Erziehungsberechtigte:r legt keine zweite Person an');
select is((select p.field_values ->> 'postal_code' from public.ea_properties p join public.ea_property_types t on t.id = p.property_type_id
             join public.ea_persons c on c.id = p.person_id
           where t.system_key = 'contact' and c.first_name = 'Ada' and c.last_name = 'Volltest'), '04107',
  'Adresse aus der Zeile gehört der volljährigen Teilnehmer:in');
select ok('Gruppe 3:4 Volljährig am Vertragsbeginn: ohne erziehungsberechtigte Person angelegt, Vertragsinhaber:in ist die Teilnehmer:in.'
            = any(pg_temp.messages((select value from result where kind = 'adult'), 'warnings')), 'Warnung bei Volljährigen');
select ok(exists (select 1 from jsonb_array_elements((select value -> 'errors' from result where kind = 'minor')) e
                  where e ->> 'row' = '8' and e ->> 'message' like '%Erziehungsberechtigte:r first_name%'),
  'minderjährig ohne erziehungsberechtigte Person bleibt ein Fehler');

-- v0.14: Kennzeichen „prüfen“ statt Fehler bei ungültiger IBAN, doppelter Mandatsreferenz, IBAN in der Datei als falsch markiert
select pg_temp.as_service();
insert into result values ('review', public.gr_import_participants(jsonb_build_array(
  jsonb_build_object('sheet', 'Gruppe 3', 'group_number', '3', 'rows', jsonb_build_array(
    pg_temp.child_row(4, 'Ina', 'Prueftest', '2016-06-06', 'IMP-TEST-0040')
      || jsonb_build_object('contract', pg_temp.child_row(4, 'Ina', 'Prueftest', '2016-06-06', 'IMP-TEST-0040') -> 'contract'
                                        || '{"iban": "DE00 1234 5678"}'::jsonb),
    pg_temp.child_row(6, 'Ole', 'Prueftest', '2016-07-07', 'IMP-TEST-0001'),
    pg_temp.child_row(8, 'Pia', 'Prueftest', '2016-08-08', 'IMP-TEST-0042')
      || jsonb_build_object('contract', pg_temp.child_row(8, 'Pia', 'Prueftest', '2016-08-08', 'IMP-TEST-0042') -> 'contract'
                                        || '{"iban_marked_wrong": true}'::jsonb)))),
  null, false));
select pg_temp.as_owner();
select is((select value -> 'errors' from result where kind = 'review'), '[]'::jsonb, 'Kennzeichen „prüfen“ blockiert den Lauf nicht');
select is((select (value -> 'counts' ->> 'contracts_review')::int from result where kind = 'review'), 3, 'drei Verträge mit Kennzeichen');
select is((select array_agg(k.review_note order by c.first_name) from public.gr_contracts k
             join public.gr_memberships m on m.id = k.membership_id join public.ea_persons c on c.id = m.person_id
            where c.last_name = 'Prueftest' and k.needs_review),
  array['IBAN ungültig', 'Mandatsreferenz kommt schon vor', 'IBAN in der Datei als nicht korrekt markiert'],
  'Grund am Vertrag, ohne IBAN');
select is((select k.iban from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
             join public.ea_persons c on c.id = m.person_id where c.first_name = 'Ina' and c.last_name = 'Prueftest'),
  'DE0012345678', 'ungültige IBAN wird normalisiert übernommen');
select throws_ok($$ insert into public.gr_contracts (membership_id, holder_person_id, starts_on, account_holder, iban,
                      mandate_reference, mandate_signed_on, purpose, monthly_amount)
                    select k.membership_id, k.holder_person_id, k.starts_on, k.account_holder, 'DE0012345678', 'IMP-TEST-0099',
                           k.mandate_signed_on, k.purpose, k.monthly_amount from public.gr_contracts k limit 1 $$,
  '23514', null, 'ohne Kennzeichen bleibt die IBAN-Prüfung in der Tabelle');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.gr_contracts_for_collection('2025-10-01') g
             join public.ea_persons c on c.id = g.participant_person_id where c.last_name = 'Prueftest'), 0,
  'Verträge mit Kennzeichen „prüfen“ kommen nicht in den Einzug');
select lives_ok($$ select public.gr_update_contract(
    (select k.id from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
       join public.ea_persons c on c.id = m.person_id where c.first_name = 'Ina' and c.last_name = 'Prueftest'),
    '{"iban": "DE89 3704 0044 0532 0130 00"}') $$, 'Vertrag mit gültiger IBAN speichern');
select is((select count(*)::int from public.gr_contracts_for_collection('2025-10-01') g
             join public.ea_persons c on c.id = g.participant_person_id where c.last_name = 'Prueftest'), 1,
  'nach dem Speichern mit gültigen Angaben wieder im Einzug');
select throws_ok($$ select public.gr_update_contract(
    (select k.id from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
       join public.ea_persons c on c.id = m.person_id where c.first_name = 'Ole' and c.last_name = 'Prueftest'),
    '{"purpose": "Neuer Zweck"}') $$, 'P0001', 'GR_MANDATE_TAKEN', 'in der Oberfläche gilt R6 weiter, auch für Verträge mit Kennzeichen');
select pg_temp.as_owner();
select is((select count(*)::int from public.gr_contracts k join public.gr_memberships m on m.id = k.membership_id
             join public.ea_persons c on c.id = m.person_id where c.last_name = 'Prueftest' and k.needs_review), 2,
  'Kennzeichen nur am gespeicherten Vertrag entfernt');

select * from finish();
rollback;
