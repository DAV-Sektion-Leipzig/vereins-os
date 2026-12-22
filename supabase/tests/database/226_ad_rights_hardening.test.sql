-- Sicherheitsprüfung 22.12.2026: M-1 Lesestufe von System-Eigenschaftsarten nur mit AD ≥ bearbeiten,
-- M-2 Rechteänderungen an Vorlagen im Protokoll (rights_changed).
-- Seed: b…01 Admin, b…02 Geschäftsstelle (EA verwalten, ohne AD), b…09 Referent:in.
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
create function pg_temp.template(p_name text) returns uuid language sql security definer as $$
  select id from public.ad_templates where name = p_name
$$;
create function pg_temp.read_level(p_key text) returns text language sql security definer as $$
  select read_level::text from public.ea_property_types where system_key = p_key
$$;
create function pg_temp.rights_entries() returns int language sql security definer as $$
  select count(*)::int from public.ad_audit_log where action = 'rights_changed'
$$;

-- Rechte der neuen Funktionen
select ok(not has_function_privilege('authenticated', 'public.ea_property_types_system_guard()', 'EXECUTE'),
  'Trigger-Funktion Lesestufe nicht aufrufbar');
select ok(not has_function_privilege('authenticated', 'public.ad_template_rights_audit()', 'EXECUTE'),
  'Trigger-Funktion Protokoll nicht aufrufbar');
select ok(not has_function_privilege('anon', 'public.ad_level_label(public.ad_level)', 'EXECUTE'),
  'ad_level_label nicht für anon');
select has_trigger('public', 'ea_property_types', 'ea_property_types_system_guard', 'Trigger Lesestufe vorhanden');
select has_trigger('public', 'ad_template_rights', 'ad_template_rights_audit', 'Trigger Protokoll vorhanden');

-- M-1: Geschäftsstelle senkt die Lesestufe der Bankverbindung nicht ab
select is(pg_temp.read_level('bank_account'), 'office', 'Ausgangslage: Bankverbindung „nur Geschäftsstelle und Admin“');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok(
  $$ update public.ea_property_types set read_level = 'all' where system_key = 'bank_account' $$,
  'P0001', 'AD_CONFIDENTIAL_ONLY_AD', 'Geschäftsstelle: Lesestufe Bankverbindung nicht änderbar');
select throws_ok(
  $$ update public.ea_property_types set read_level = 'all' where system_key = 'birth_date' $$,
  'P0001', 'AD_CONFIDENTIAL_ONLY_AD', 'Geschäftsstelle: Lesestufe Geburtsdatum nicht änderbar');
select throws_ok(
  $$ update public.ea_property_types set read_level = 'office' where system_key = 'contact' $$,
  'P0001', 'AD_CONFIDENTIAL_ONLY_AD', 'Geschäftsstelle: auch Anheben bei Systemarten nur mit AD');
select lives_ok(
  $$ update public.ea_property_types set purpose = purpose, read_level = read_level where system_key = 'bank_account' $$,
  'Geschäftsstelle: Speichern ohne Änderung der Lesestufe bleibt möglich');
select lives_ok(
  $$ update public.ea_property_types set valid_to_label = 'bis' where system_key = 'function' $$,
  'Geschäftsstelle: andere Spalten einer Systemart weiter änderbar');
select pg_temp.as_owner();
select is(pg_temp.read_level('bank_account'), 'office', 'Bankverbindung bleibt „nur Geschäftsstelle und Admin“');
select is(pg_temp.read_level('birth_date'), 'office', 'Geburtsdatum bleibt „nur Geschäftsstelle und Admin“');

-- Eigene Eigenschaftsarten: Geschäftsstelle ändert die Lesestufe wie bisher (R29)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select lives_ok($$ select public.ea_save_property_type('{"name": "Schuhgröße M1", "purpose": "Ausgabe", "visible_in": ["EA"]}',
  '[{"key": "size", "label": "Größe", "data_type": "number"}]') $$,
  'Geschäftsstelle legt eigene Art an');
select lives_ok(
  $$ update public.ea_property_types set read_level = 'office' where name = 'Schuhgröße M1' $$,
  'Geschäftsstelle ändert Lesestufe einer eigenen Art');
select pg_temp.as_owner();
select is((select read_level::text from public.ea_property_types where name = 'Schuhgröße M1'), 'office',
  'Lesestufe der eigenen Art geändert');

-- Admin (AD ≥ bearbeiten) und ohne Nutzerkontext: erlaubt
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select lives_ok(
  $$ update public.ea_property_types set read_level = 'all' where system_key = 'bank_account' $$,
  'Admin ändert Lesestufe einer Systemart');
select pg_temp.as_owner();
select is(pg_temp.read_level('bank_account'), 'all', 'Lesestufe durch Admin geändert');
select lives_ok(
  $$ update public.ea_property_types set read_level = 'office' where system_key = 'bank_account' $$,
  'ohne Nutzerkontext (Migration) erlaubt');

-- M-2: Rechteänderungen an Vorlagen im Protokoll
update public.ad_template_rights set level = 'read', can_approve = false, scope = 'all'
 where template_id = pg_temp.template('Vorstand') and module_code = 'TK';
select is(pg_temp.rights_entries(), 0, 'ohne Nutzerkontext kein Protokolleintrag');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select lives_ok(
  $$ update public.ad_template_rights set level = 'edit', can_approve = true
      where template_id = pg_temp.template('Vorstand') and module_code = 'TK' $$,
  'Admin ändert Stufe und „darf freigeben“');
select is(pg_temp.rights_entries(), 1, 'ein Eintrag je geänderter Zeile');
select results_eq(
  $$ select subject_person_id, actor_user_id, details from public.ad_audit_log
      where action = 'rights_changed' order by id $$,
  $$ values ('a0000000-0000-4000-8000-000000000001'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid,
             'Vorlage „Vorstand“, Planungshilfe Touren und Kurse: Stufe lesen → bearbeiten; darf freigeben nein → ja'::text) $$,
  'Eintrag nennt Vorlage, Modul und Änderung; betroffene Person ist die ändernde Person');

select lives_ok(
  $$ update public.ad_template_rights set scope = 'referat'
      where template_id = pg_temp.template('Vorstand') and module_code = 'TK' $$,
  'Admin ändert Reichweite');
select is(pg_temp.rights_entries(), 2, 'Reichweite protokolliert');
select is((select details from public.ad_audit_log where action = 'rights_changed' order by id desc limit 1),
  'Vorlage „Vorstand“, Planungshilfe Touren und Kurse: Reichweite alle → Referat', 'Text der Reichweite');

select lives_ok(
  $$ update public.ad_template_rights set level = level, scope = scope
      where template_id = pg_temp.template('Vorstand') and module_code = 'TK' $$,
  'Speichern ohne Änderung');
select is(pg_temp.rights_entries(), 2, 'Speichern ohne Änderung: kein Eintrag');

select ok(exists (select 1 from public.ad_v_audit_log where action = 'rights_changed'),
  'Admin sieht den Eintrag in der Protokoll-Sicht');
select throws_ok(
  $$ delete from public.ad_audit_log where action = 'rights_changed' $$,
  '42501', null, 'Protokoll bleibt unveränderbar');

select * from finish();
rollback;
