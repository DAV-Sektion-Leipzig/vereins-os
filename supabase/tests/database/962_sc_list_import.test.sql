-- Rückimport der Listen für den Notbetrieb (nachtrag-listen.md Teil B, US-SC-29 und US-SC-30, R50 bis R55): Rechte, Probelauf,
-- Unterschied je Angabe, Konflikt, vorläufige Kennungen, zweiter Lauf, Abbruch ohne Schreiben, gesperrte Einsätze.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Rechte (US-SC-30 AK6) ------------------------------------------------------------------------------------------------
select is_empty(
  $$ select p.proname || ' ' || r.rolname from pg_proc p cross join pg_roles r
      where p.pronamespace = 'public'::regnamespace and (p.proname like 'sc\_import\_%' or p.proname = 'sc_list_import')
        and r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, p.oid, 'EXECUTE') $$,
  'weder anon noch Nutzer spielen Listen ein');
select ok(has_function_privilege('service_role', 'public.sc_list_import(text, jsonb, jsonb, boolean)', 'EXECUTE'), 'nur mit dem Secret Key');
select ok((select relrowsecurity from pg_class where oid = 'public.sc_list_imports'::regclass), 'RLS auf sc_list_imports');
select ok(not has_table_privilege('authenticated', 'public.sc_list_imports', 'INSERT, UPDATE, DELETE'), 'Nutzer schreiben sc_list_imports nicht');
select ok(not has_table_privilege('anon', 'public.sc_list_imports', 'SELECT'), 'anon liest sc_list_imports nicht');

-- Testdaten: ein Zugang mit den Rechten der Geschäftsstelle, einer ohne Gruppen --------------------------------------------
insert into auth.users (id, email, instance_id, aud, role) values
  ('ba000000-0000-4000-8000-0000000000f1', 'rueckimport.gs@dav-leipzig.de', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('ba000000-0000-4000-8000-0000000000f2', 'rueckimport.ea@dav-leipzig.de', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
insert into public.ea_persons (id, last_name, first_name, volunteer_status, volunteer_status_since) values
  ('ba000000-0000-4000-8000-000000000001', 'Rückimport', 'Aktiva', 'active', '2020-01-01'),
  ('ba000000-0000-4000-8000-000000000002', 'Rückimport', 'Amtlich', null, null),
  ('ba000000-0000-4000-8000-000000000003', 'Rückimport', 'Kind', null, null),
  ('ba000000-0000-4000-8000-000000000004', 'Rückimport', 'Mutter', null, null),
  ('ba000000-0000-4000-8000-000000000005', 'Rückimport', 'Ohnerecht', null, null);
insert into public.ad_accesses (person_id, auth_user_id, login_email, status) values
  ('ba000000-0000-4000-8000-000000000002', 'ba000000-0000-4000-8000-0000000000f1', 'rueckimport.gs@dav-leipzig.de', 'active'),
  ('ba000000-0000-4000-8000-000000000005', 'ba000000-0000-4000-8000-0000000000f2', 'rueckimport.ea@dav-leipzig.de', 'active');
insert into public.ad_templates (id, name) values ('ba000000-0000-4000-8000-0000000000a1', 'Rückimport Test'), ('ba000000-0000-4000-8000-0000000000a2', 'Rückimport nur EA');
-- Die Zeilen je Modul legt ein Trigger an
update public.ad_template_rights set level = 'manage'
 where (template_id = 'ba000000-0000-4000-8000-0000000000a1' and module_code in ('EA', 'GR', 'EZ'))
    or (template_id = 'ba000000-0000-4000-8000-0000000000a2' and module_code = 'EA');
insert into public.ad_template_assignments (person_id, template_id) values
  ('ba000000-0000-4000-8000-000000000002', 'ba000000-0000-4000-8000-0000000000a1'),
  ('ba000000-0000-4000-8000-000000000005', 'ba000000-0000-4000-8000-0000000000a2');
insert into public.gr_groups (id, name, referat_id, group_number)
select 'bb000000-0000-4000-8000-000000000001', 'Rückimportgruppe', (select r.id from public.ea_referate r where r.is_active order by r.sort_order limit 1), 'R77';
insert into public.ea_properties (id, person_id, property_type_id, field_values, valid_from)
select v.id::uuid, v.person::uuid, t.id, v.vals::jsonb, '2020-01-01'
  from (values ('be000000-0000-4000-8000-000000000001', 'ba000000-0000-4000-8000-000000000001', 'contact', '{"email": "alt@example.test", "city": "Leipzig"}'),
               ('be000000-0000-4000-8000-000000000003', 'ba000000-0000-4000-8000-000000000003', 'birth_date', '{"date": "2015-05-05"}'),
               ('be000000-0000-4000-8000-000000000004', 'ba000000-0000-4000-8000-000000000004', 'contact', '{"phone_mobile": "0151 1"}')) as v (id, person, key, vals)
  join public.ea_property_types t on t.system_key = v.key;
insert into public.gr_memberships (id, person_id, group_id, joined_on)
values ('bc000000-0000-4000-8000-000000000001', 'ba000000-0000-4000-8000-000000000003', 'bb000000-0000-4000-8000-000000000001', public.sc_list_from());
insert into public.gr_guardians (child_person_id, guardian_person_id) values ('ba000000-0000-4000-8000-000000000003', 'ba000000-0000-4000-8000-000000000004');

create function pg_temp.cols() returns jsonb language sql as $$
  select jsonb_object_agg(s.sheet, (select jsonb_agg(jsonb_build_object('head', h, 'edit', h not in ('Kennung', 'Person')) order by o)
                                      from unnest(string_to_array(s.heads, '|')) with ordinality u (h, o)))
    from (values
      ('Aktive', 'Kennung|Nachname|Vorname|Rufname|Ehrenamtsstatus|Status seit|Geburtsdatum|Geschlecht|Mitgliedsnummer|E-Mail|DAV-E-Mail-Adresse|Telefon mobil|Telefon Festnetz|Straße und Hausnummer|PLZ|Ort|Führungszeugnis eingesehen am|Ehrenkodex unterschrieben am|Gruppen'),
      ('Teilnehmer', 'Kennung|Nachname|Vorname|Rufname|Geburtsdatum|Mitgliedsnummer|E-Mail|Telefon mobil|Telefon Festnetz|Straße und Hausnummer|PLZ|Ort|Fotoerlaubnis|Fotoerlaubnis seit|Einwilligung gesundheitliche Angaben|Einwilligung seit|Gesundheitliche Einschränkungen'),
      ('Teilnahmen', 'Kennung|Teilnehmer:in|Nachname|Vorname|Gruppe|Name der Gruppe|Eintritt|Austritt'),
      ('Kontakte', 'Kennung|Teilnehmer:in|Nachname Teilnehmer:in|Vorname Teilnehmer:in|Art|Reihenfolge|Kontaktperson|Nachname|Vorname|Telefon mobil|Telefon Festnetz|E-Mail|Straße und Hausnummer|PLZ|Ort'),
      ('Verträge', 'Kennung|Teilnahme|Nachname Teilnehmer:in|Vorname Teilnehmer:in|Gruppe|Vertragsinhaber:in|Name Vertragsinhaber:in|Kontoinhaber:in|IBAN|Mandatsreferenz|Mandat unterschrieben am|Verwendungszweck|Monatsbeitrag in Euro|Vertragsbeginn|gekündigt am|Vertragsende'),
      ('Einsätze', 'Kennung|Einsatzart|Referat|Gruppe|Name der Gruppe|Weitere Gruppen|Datum|Ende (mehrtägig)|Beginn|Ende|Dauer (eintägig)|Ort|Titel|Organisator:in|Name Organisator:in|Vergütung|Bemerkung|abgesagt|gesperrt'),
      ('Anwesenheiten', 'Kennung|Einsatz|Datum|Einsatzart|Gruppe|Person|Nachname|Vorname|Rolle|Stand|Vertretung')) s (sheet, heads);
$$;
create function pg_temp.r(p_sheet text, p_row int, p_id text, p_new jsonb, p_old jsonb default '{}', p_ref text default null) returns jsonb language sql as $$
  select jsonb_build_object('sheet', p_sheet, 'row', p_row, 'source', 'test|1', 'id', p_id, 'ref', p_ref, 'hash', md5(p_new::text), 'old', p_old, 'new', p_new);
$$;
create function pg_temp.go(p_rows jsonb, p_dry boolean default false, p_email text default 'rueckimport.gs@dav-leipzig.de') returns jsonb language plpgsql as $$
declare v jsonb;
begin
  v := public.sc_list_import(p_email, pg_temp.cols(), p_rows, p_dry);
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
  return v;
end; $$;
create function pg_temp.city() returns text language sql as $$
  select field_values ->> 'city' from public.ea_properties where id = 'be000000-0000-4000-8000-000000000001' $$;

-- Zugang ---------------------------------------------------------------------------------------------------------------
select throws_ok($$ select pg_temp.go('[]', true, 'gibtesnicht@dav-leipzig.de') $$, 'P0001', 'SC_IMPORT_USER', 'unbekannter Zugang');
select throws_ok($$ select pg_temp.go(jsonb_build_array(pg_temp.r('Teilnehmer', 2, 'ba000000-0000-4000-8000-000000000003', '{"Ort": "Halle"}')), true, 'rueckimport.ea@dav-leipzig.de') $$,
  'P0001', 'SC_IMPORT_USER', 'ohne Rechte in Gruppen keine Teilnehmer:innen');

-- Probelauf, Lauf, Konflikt (R50, R51) ------------------------------------------------------------------------------------
create temp table res (k text primary key, v jsonb);
insert into res select 'probe', pg_temp.go(jsonb_build_array(pg_temp.r('Aktive', 5, 'ba000000-0000-4000-8000-000000000001',
  '{"Ort": "Halle", "E-Mail": "neu@example.test"}', '{"Ort": "Leipzig", "E-Mail": "vorher@example.test"}')), true);
select is((select v -> 'counts' -> 'Aktive' ->> 'changed' from res where k = 'probe'), '1', 'Probelauf zählt die geänderte Zeile');
select is((select v ->> 'written' from res where k = 'probe'), 'false', 'Probelauf schreibt nicht');
select is(pg_temp.city(), 'Leipzig', 'nach dem Probelauf unverändert');
select is((select v -> 'skipped' from res where k = 'probe'), '[{"row": 5, "code": "SC_IMPORT_CONFLICT", "sheet": "Aktive", "column": "E-Mail"}]'::jsonb,
  'Konflikt mit Blatt, Zeile und Spalte');
insert into res select 'lauf', pg_temp.go(jsonb_build_array(pg_temp.r('Aktive', 5, 'ba000000-0000-4000-8000-000000000001',
  '{"Ort": "Halle", "E-Mail": "neu@example.test"}', '{"Ort": "Leipzig", "E-Mail": "vorher@example.test"}')));
select is((select v ->> 'written' from res where k = 'lauf'), 'true', 'Lauf schreibt');
select is((select field_values from public.ea_properties where id = 'be000000-0000-4000-8000-000000000001'),
  '{"city": "Halle", "email": "alt@example.test"}'::jsonb, 'übernommen; der Konflikt behält den Wert im Vereins OS');

-- Fehler: nichts geschrieben, Meldung ohne Werte (US-SC-30 AK3, R54) --------------------------------------------------------
insert into res select 'fehler', pg_temp.go(jsonb_build_array(
  pg_temp.r('Aktive', 5, 'ba000000-0000-4000-8000-000000000001', '{"Ort": "Dresden"}', '{"Ort": "Halle"}'),
  pg_temp.r('Aktive', 6, null, '{"Nachname": "Geheimname", "Vorname": "Neu"}'),
  pg_temp.r('Verträge', 9, null, '{"Teilnahme": "NEU-99", "Vertragsinhaber:in": "ba000000-0000-4000-8000-000000000004"}')));
select is((select jsonb_array_length(v -> 'errors') from res where k = 'fehler'), 2, 'alle Fehler auf einmal');
select ok((select v -> 'errors' @> '[{"sheet": "Aktive", "row": 6, "column": "Status seit", "code": "SC_IMPORT_REQUIRED"}]' from res where k = 'fehler'), 'Blatt, Zeile, Spalte, Grund');
select ok((select v::text not like '%Geheimname%' from res where k = 'fehler'), 'keine Namen in der Antwort');
select is(pg_temp.city(), 'Halle', 'bei Fehlern bleibt alles unverändert');

-- Neue Teilnehmer:in mit Kontakt und Vertrag über vorläufige Kennungen (R47, R52), zweiter Lauf (AK2) -------------------------
create temp table neu as select jsonb_build_array(
  pg_temp.r('Teilnehmer', 9, null, '{"Nachname": "Neuimport", "Vorname": "Nora", "Geburtsdatum": "2016-01-01", "Straße und Hausnummer": "Weg 1", "PLZ": "04109", "Ort": "Leipzig"}', '{}', 'NEU-1'),
  pg_temp.r('Teilnahmen', 9, null, jsonb_build_object('Teilnehmer:in', 'NEU-1', 'Gruppe', 'R77', 'Eintritt', public.ad_today()), '{}', 'NEU-1'),
  pg_temp.r('Kontakte', 9, null, '{"Teilnehmer:in": "NEU-1", "Art": "erziehungsberechtigt", "Kontaktperson": "NEU-2", "Nachname": "Neuimport", "Vorname": "Papa", "Telefon mobil": "0151 2", "Straße und Hausnummer": "Weg 1", "PLZ": "04109", "Ort": "Leipzig"}'),
  pg_temp.r('Verträge', 9, null, jsonb_build_object('Teilnahme', 'NEU-1', 'Vertragsinhaber:in', 'NEU-2', 'Kontoinhaber:in', 'P N', 'IBAN', 'DE89370400440532013000',
    'Mandatsreferenz', 'RI-1', 'Mandat unterschrieben am', public.ad_today(), 'Verwendungszweck', 'Beitrag', 'Monatsbeitrag in Euro', 25, 'Vertragsbeginn', public.ad_today()))) as v;
insert into res select 'iban', pg_temp.go(jsonb_set((select v from neu), '{3,new,IBAN}', '"DE00123"'));
select is((select v -> 'errors' from res where k = 'iban'), '[{"row": 9, "code": "GR_IBAN_INVALID", "sheet": "Verträge"}]'::jsonb, 'falsche IBAN steht an der Zeile des Vertrags');
insert into res select 'inhaber', pg_temp.go(jsonb_set((select v from neu), '{3,new,Vertragsinhaber:in}', '"NEU-8"'));
select is((select v -> 'errors' from res where k = 'inhaber'), '[{"row": 9, "code": "SC_IMPORT_REF", "sheet": "Verträge", "column": "Vertragsinhaber:in"}]'::jsonb,
  'fehlende Vertragsinhaber:in steht einmal, an der Zeile des Vertrags');
insert into res select 'neu', pg_temp.go((select v from neu));
select is((select v -> 'errors' from res where k = 'neu'), '[]'::jsonb, 'neue Teilnahme ohne Fehler');
select is((select count(*)::int from public.gr_contracts c join public.gr_memberships m on m.id = c.membership_id join public.ea_persons p on p.id = m.person_id
            where p.last_name = 'Neuimport' and c.mandate_reference = 'RI-1'), 1, 'Teilnahme mit Vertrag angelegt');
insert into res select 'neu2', pg_temp.go((select v from neu));
select is((select v -> 'counts' -> 'Teilnehmer' ->> 'known' from res where k = 'neu2'), '1', 'zweiter Lauf erkennt die Zeile');
select is((select count(*)::int from public.ea_persons where last_name = 'Neuimport'), 2, 'zweiter Lauf legt niemanden doppelt an');
insert into res select 'neu3', pg_temp.go(jsonb_set((select v from neu), '{0,hash}', '"anders"'));
select ok((select v -> 'hints' @> '[{"code": "SC_IMPORT_ROW_CHANGED", "sheet": "Teilnehmer"}]' from res where k = 'neu3'), 'nach dem Einspielen geänderte neue Zeile ist ein Hinweis');

-- Neuer Einsatz mit Anwesenheiten; gesperrter Einsatz bleibt (R55, AK4) ------------------------------------------------------
insert into public.ad_locations (name) values ('Rückimport Halle');
insert into res select 'einsatz', pg_temp.go(jsonb_build_array(
  pg_temp.r('Einsätze', 3, null, jsonb_build_object('Einsatzart', 'Training', 'Gruppe', 'R77', 'Datum', public.ad_today(), 'Ort', 'Rückimport Halle'), '{}', 'NEU-1'),
  pg_temp.r('Anwesenheiten', 3, null, '{"Einsatz": "NEU-1", "Person": "ba000000-0000-4000-8000-000000000001", "Rolle": "Trainer:in"}'),
  pg_temp.r('Anwesenheiten', 4, null, '{"Einsatz": "NEU-1", "Person": "ba000000-0000-4000-8000-000000000003", "Rolle": "Teilnehmer:in", "Stand": "anwesend"}')));
select is((select v -> 'errors' from res where k = 'einsatz'), '[]'::jsonb, 'neuer Einsatz ohne Fehler');
select results_eq(
  $$ select a.role::text, a.status::text from public.ez_attendances a join public.ez_events e on e.id = a.event_id
      where e.group_id = 'bb000000-0000-4000-8000-000000000001' order by 1 $$,
  $$ values ('participant', 'present'), ('trainer', 'present') $$, 'Anwesenheiten mit Rolle und Stand');
create or replace function public.fi_event_locked(p_event uuid) returns boolean language sql stable security definer set search_path = '' as $$ select true $$;
insert into res select 'gesperrt', pg_temp.go(jsonb_build_array(
  pg_temp.r('Einsätze', 3, (select id::text from public.ez_events where group_id = 'bb000000-0000-4000-8000-000000000001'), '{"Einsatzart": "Tagesausflug"}', '{"Einsatzart": "Training"}'),
  pg_temp.r('Aktive', 5, 'ba000000-0000-4000-8000-000000000001', '{"Ort": "Chemnitz"}', '{"Ort": "Halle"}')), true);
select isnt((select v -> 'errors' from res where k = 'gesperrt'), '[]'::jsonb, 'Einsatzart lässt sich nicht ändern');
insert into res select 'gesperrt2', public.sc_list_import('rueckimport.gs@dav-leipzig.de',
  pg_temp.cols(),
  jsonb_build_array(pg_temp.r('Einsätze', 3, (select id::text from public.ez_events where group_id = 'bb000000-0000-4000-8000-000000000001'),
    jsonb_build_object('Datum', public.ad_today() - 1), jsonb_build_object('Datum', public.ad_today())),
    pg_temp.r('Aktive', 5, 'ba000000-0000-4000-8000-000000000001', '{"Ort": "Chemnitz"}', '{"Ort": "Halle"}')), false);
select is((select v -> 'skipped' from res where k = 'gesperrt2'), '[{"row": 3, "code": "EZ_SETTLED", "sheet": "Einsätze"}]'::jsonb, 'abgerechneter Einsatz steht im Bericht');
select is((select start_date from public.ez_events where group_id = 'bb000000-0000-4000-8000-000000000001'), public.ad_today(), 'abgerechneter Einsatz unverändert');
select is(pg_temp.city(), 'Chemnitz', 'die übrigen Änderungen kommen an');

select * from finish();
rollback;
