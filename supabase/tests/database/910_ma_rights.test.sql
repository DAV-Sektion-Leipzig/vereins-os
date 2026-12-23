-- Materialausleihe (spec.md MA v0.2, T6; tasks.md T009, T012, T022, T033, T043): Struktur, RLS, Modul und Startwerte,
-- Lesen je Vorlage, Zählungen und Prüfhinweise in den Views, Storage-Policies.
-- Seed: b…01 Admin, b…02 Geschäftsstelle, b…03 Vorstand, b…07 gesperrt, b…09 Referent:in.
-- Im Test angelegt: e…801 Mia Test (Vorlage Materialausleihe), e…802 Otto Ohnema (aktiv, ohne Vorlage).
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

-- Testzugänge
insert into public.ea_persons (id, first_name, last_name) values
  ('c0000000-0000-4000-8000-000000000801', 'Mia', 'Test'),
  ('c0000000-0000-4000-8000-000000000802', 'Otto', 'Ohnema');
insert into public.ad_accesses (person_id, login_email) values
  ('c0000000-0000-4000-8000-000000000801', 'mia.test@dav-leipzig.de'),
  ('c0000000-0000-4000-8000-000000000802', 'otto.ohnema@dav-leipzig.de');
insert into auth.users (id, email, encrypted_password, aud, role) values
  ('e0000000-0000-4000-8000-000000000801', 'mia.test@dav-leipzig.de', '', 'authenticated', 'authenticated'),
  ('e0000000-0000-4000-8000-000000000802', 'otto.ohnema@dav-leipzig.de', '', 'authenticated', 'authenticated');
update public.ad_accesses set status = 'active'
 where person_id in ('c0000000-0000-4000-8000-000000000801', 'c0000000-0000-4000-8000-000000000802');
insert into public.ad_template_assignments (person_id, template_id)
select 'c0000000-0000-4000-8000-000000000801', id from public.ad_templates where name = 'Materialausleihe';

-- Struktur, RLS, Grants
select ok((select bool_and(c.relrowsecurity) from pg_class c
            where c.relnamespace = 'public'::regnamespace
              and c.relname in ('ma_categories', 'ma_materials', 'ma_sizes', 'ma_pieces', 'ma_piece_conditions',
                                'ma_fields', 'ma_field_values')
            having count(*) = 7),
  'RLS auf allen sieben Tabellen der MA');
select is_empty($$ select relname from pg_class c
                    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and c.relname like 'ma\_%'
                      and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT')) $$,
  'anon: keine Rechte an Tabellen und Views der MA');
select is_empty($$ select relname from pg_class c
                    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'ma\_%'
                      and (has_table_privilege('authenticated', c.oid, 'INSERT')
                           or has_table_privilege('authenticated', c.oid, 'UPDATE')
                           or has_table_privilege('authenticated', c.oid, 'DELETE')) $$,
  'authenticated: Schreiben nur über Funktionen (A8)');
select is_empty($$ select polname from pg_policy p join pg_class c on c.oid = p.polrelid
                    where c.relnamespace = 'public'::regnamespace and c.relname like 'ma\_%' and p.polcmd <> 'r' $$,
  'keine Schreib-Policies auf den Tabellen der MA');
select ok((select bool_and(coalesce(c.reloptions, '{}') @> array['security_invoker=true']) from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relname in ('ma_pieces_v', 'ma_materials_v')
            having count(*) = 2),
  'Views mit security_invoker');
select is_empty($$ select p.proname from pg_proc p
                    where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_%'
                      and has_function_privilege('anon', p.oid, 'EXECUTE') $$,
  'anon: keine Funktion der MA');
select is_empty($$ select p.proname from pg_proc p
                    where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_%' and p.prosecdef
                      and not coalesce(p.proconfig, '{}') @> array['search_path=""'] $$,
  'security definer nur mit leerem search_path');
select ok(not has_function_privilege('authenticated', 'public.ma_daily()', 'EXECUTE'), 'ma_daily nur für den Job');
select ok(not has_function_privilege('authenticated', 'public.ma_require(public.ad_level)', 'EXECUTE'),
  'ma_require nur intern');

-- Modul und Startwerte (T1, A1, A2)
select results_eq($$ select name, is_available from public.ad_modules where code = 'MA' $$,
  $$ values ('Materialausleihe'::text, true) $$, 'Modul MA verfügbar (Oberfläche, Migration ma_available)');
select is((select sort_order from public.ad_modules where code = 'MA'),
          (select sort_order + 1 from public.ad_modules where code = 'TK'), 'MA direkt nach TK');
select results_eq(
  $$ select t.name, r.level::text, r.scope::text, r.can_approve
       from public.ad_template_rights r join public.ad_templates t on t.id = r.template_id
      where r.module_code = 'MA' order by t.name $$,
  $$ values ('Admin'::text, 'read'::text, 'all'::text, false), ('Budgetpflege', 'read', 'all', false),
            ('Freigabe Touren und Kurse', 'read', 'all', false), ('Geschäftsstelle', 'manage', 'all', false),
            ('Materialausleihe', 'edit', 'all', false), ('Referent:in', 'read', 'all', false),
            ('Vorstand', 'read', 'all', false) $$,
  'Startwerte MA: Geschäftsstelle verwalten, Materialausleihe bearbeiten, alle übrigen lesen');
select is((select description from public.ad_templates where name = 'Materialausleihe'),
  'Ehrenamtliche der Materialausleihe: Bestand pflegen, Zustand und Prüfung erfassen.', 'Beschreibung der Vorlage');
select is((select count(*)::int from public.ad_template_rights r join public.ad_templates t on t.id = r.template_id
            where t.name = 'Materialausleihe' and r.level <> 'none'), 1, 'Vorlage Materialausleihe: nur MA');

-- Zweiter Lauf der Startwerte überschreibt keine Änderung des Admins (T012)
update public.ad_template_rights r set level = 'none'
  from public.ad_templates t where r.template_id = t.id and t.name = 'Vorstand' and r.module_code = 'MA';
insert into public.ad_template_rights (template_id, module_code)
select t.id, 'MA' from public.ad_templates t on conflict do nothing;
update public.ad_template_rights r
   set level = case when t.name = 'Geschäftsstelle' then 'manage'::public.ad_level else 'read'::public.ad_level end
  from public.ad_templates t
 where r.template_id = t.id and r.module_code = 'MA' and r.object is null and r.level = 'none' and r.scope = 'all'
   and not r.can_approve and t.name <> 'Vorstand';
insert into public.ad_templates (name, description)
select 'Materialausleihe', 'x' where not exists (select 1 from public.ad_templates t where lower(t.name) = 'materialausleihe');
select is((select count(*)::int from public.ad_templates where name = 'Materialausleihe'), 1, 'keine zweite Vorlage');
select is((select r.level::text from public.ad_template_rights r join public.ad_templates t on t.id = r.template_id
            where t.name = 'Vorstand' and r.module_code = 'MA'), 'none', 'Änderung des Admins bleibt erhalten');
update public.ad_template_rights r set level = 'read'
  from public.ad_templates t where r.template_id = t.id and t.name = 'Vorstand' and r.module_code = 'MA';

insert into public.ad_templates (name) values ('Testvorlage MA');
select is((select r.level::text from public.ad_template_rights r join public.ad_templates t on t.id = r.template_id
            where t.name = 'Testvorlage MA' and r.module_code = 'MA'), 'none', 'neue Vorlage startet mit MA kein Zugriff');

-- Stufen je Testzugang
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select ok(public.ad_has_level('MA', 'read') and not public.ad_has_level('MA', 'edit'), 'Admin: MA lesen');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select ok(public.ad_has_level('MA', 'manage'), 'Geschäftsstelle: MA verwalten');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select ok(public.ad_has_level('MA', 'read') and not public.ad_has_level('MA', 'edit'), 'Vorstand: MA lesen');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select ok(public.ad_has_level('MA', 'read') and not public.ad_has_level('MA', 'edit'), 'Referent:in: MA lesen');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000801');
select ok(public.ad_has_level('MA', 'edit') and not public.ad_has_level('MA', 'manage'), 'Materialausleihe: MA bearbeiten');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000802');
select ok(not public.ad_has_level('MA', 'read'), 'ohne Vorlage: kein Zugriff');

-- Testdaten als Geschäftsstelle: Gurt mit Größen S/L, Helm ohne Größen, Schaufel ohne Prüfabstand
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
create temp table ma_ids (key text primary key, id uuid) on commit drop;
grant all on ma_ids to authenticated, service_role;
insert into ma_ids values ('cat', public.ma_save_category(null, 'Klettergurt (Test 910)'));
insert into ma_ids values ('gurt', public.ma_save_material(null, (select id from ma_ids where key = 'cat'), 'Gurt', null,
  2, 8, 30, 12, '[{"name": "S", "numbers": ["gurt-1", "gurt-2", "gurt-3"]}, {"name": "L", "numbers": ["gurt-4", "gurt-5"]}]'));
insert into ma_ids values ('helm', public.ma_save_material(null, (select id from ma_ids where key = 'cat'), 'Helm', null,
  1, 4, null, 12, '[{"name": null, "numbers": ["helm-1", "helm-2", "helm-3", "helm-4", "helm-5", "helm-6"]}]'));
insert into ma_ids values ('schaufel', public.ma_save_material(null, (select id from ma_ids where key = 'cat'), 'Schaufel',
  null, 1, 4, null, null, '[{"name": null, "numbers": ["schaufel-1"]}]'));

create function pg_temp.piece(p_key text, p_number int) returns uuid language sql as $$
  select p.id from public.ma_pieces p where p.material_id = (select id from ma_ids where key = p_key) and p.number = p_key || '-' || p_number
$$;

-- Gurt: Stück 1 (S) defekt, Stück 2 (S) ausgesondert
select public.ma_set_condition(array[pg_temp.piece('gurt', 1)], 'defective', 'Schnalle klemmt');
select public.ma_set_condition(array[pg_temp.piece('gurt', 2)], 'retired', 'Riss');

-- Helm: Prüfhinweise relativ zu heute (T033)
select public.ma_set_dates(array[pg_temp.piece('helm', 1)], null, (public.ma_today() - interval '12 months' + interval '30 days')::date, false, true);
select public.ma_set_dates(array[pg_temp.piece('helm', 2)], null, (public.ma_today() - interval '12 months' + interval '31 days')::date, false, true);
select public.ma_set_dates(array[pg_temp.piece('helm', 3)], null, (public.ma_today() - interval '12 months' - interval '1 day')::date, false, true);
select public.ma_set_dates(array[pg_temp.piece('helm', 4)], null, (public.ma_today() - interval '12 months')::date, false, true);
select public.ma_set_dates(array[pg_temp.piece('helm', 6)], null, (public.ma_today() - interval '13 months')::date, false, true);
select public.ma_set_condition(array[pg_temp.piece('helm', 6)], 'retired', 'zu alt');

-- Lesen je Testzugang
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.ma_materials where category_id = (select id from ma_ids where key = 'cat')), 3,
  'Vorstand liest die Materialien');
select is((select count(*)::int from public.ma_piece_conditions c join public.ma_pieces p on p.id = c.piece_id
            where p.material_id = (select id from ma_ids where key = 'gurt')), 7, 'Vorstand liest den Verlauf');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.ma_pieces_v where material_id = (select id from ma_ids where key = 'helm')), 6,
  'Referent:in liest die Stücke');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.ma_sizes where material_id = (select id from ma_ids where key = 'gurt')), 2,
  'Admin liest die Größen');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000802');
select is((select count(*)::int from public.ma_materials), 0, 'ohne MA: keine Materialien');
select is((select count(*)::int from public.ma_materials_v), 0, 'ohne MA: View leer');
select is((select count(*)::int from public.ma_categories), 0, 'ohne MA: keine Kategorien');
select is((select count(*)::int from public.ma_pieces_v), 0, 'ohne MA: keine Stücke');
select is((select count(*)::int from public.ma_piece_history(pg_temp.piece('gurt', 1))), 0, 'ohne MA: kein Verlauf');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000007');
select is((select count(*)::int from public.ma_materials), 0, 'gesperrt: keine Materialien');
select pg_temp.as_owner();
set local role anon;
select throws_ok($$ select count(*) from public.ma_materials $$, '42501', null, 'anon: kein Zugriff');
select pg_temp.as_owner();

-- Zählungen (T022): defekt im Bestand, nicht verfügbar; ausgesondert in keinem
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select results_eq(
  $$ select pieces_total::int, pieces_in_stock::int, pieces_available::int, all_retired
       from public.ma_materials_v where id = (select id from ma_ids where key = 'gurt') $$,
  $$ values (5, 4, 3, false) $$, 'Gurt: 5 Stück, 4 im Bestand, 3 verfügbar');
select is((select sizes from public.ma_materials_v where id = (select id from ma_ids where key = 'gurt')),
  jsonb_build_array(
    jsonb_build_object('id', (select id from public.ma_sizes where material_id = (select id from ma_ids where key = 'gurt') and name = 'S'),
                       'name', 'S', 'in_stock', 2, 'available', 1),
    jsonb_build_object('id', (select id from public.ma_sizes where material_id = (select id from ma_ids where key = 'gurt') and name = 'L'),
                       'name', 'L', 'in_stock', 2, 'available', 2)),
  'Gurt: Größen in Reihenfolge mit Bestand und verfügbar');
select is((select is_available from public.ma_pieces_v where id = pg_temp.piece('gurt', 1)), false, 'defekt: nicht verfügbar');
select is((select is_available from public.ma_pieces_v where id = pg_temp.piece('gurt', 3)), true, 'neu: verfügbar');

-- Prüfhinweise (T033)
select results_eq(
  $$ select split_part(number, '-', 2)::int, inspection_hint::text from public.ma_pieces_v
      where material_id = (select id from ma_ids where key = 'helm') order by 1 $$,
  $$ values (1, 'due_soon'::text), (2, 'none'), (3, 'overdue'), (4, 'due_soon'), (5, 'not_inspected'), (6, 'none') $$,
  'Hinweise: bis 30 Tage bald fällig, heute fällig = bald fällig, gestern = überfällig, ohne Prüfung, ausgesondert ohne');
select is((select next_inspection_on - (last_inspection_on + interval '12 months')::date
             from public.ma_pieces_v where id = pg_temp.piece('helm', 3)), 0,
  'nächste Prüfung = letzte Prüfung + Prüfabstand');
select results_eq(
  $$ select pieces_due_soon::int, pieces_overdue::int, pieces_not_inspected::int
       from public.ma_materials_v where id = (select id from ma_ids where key = 'helm') $$,
  $$ values (2, 1, 1) $$, 'Helm: Summen der Hinweise');
select is((select inspection_hint::text from public.ma_pieces_v where material_id = (select id from ma_ids where key = 'schaufel')),
  'none', 'ohne Prüfabstand kein Hinweis');
select is((select next_inspection_on from public.ma_pieces_v where material_id = (select id from ma_ids where key = 'schaufel')),
  null, 'ohne Prüfabstand keine nächste Prüfung');

-- Alle Stücke ausgesondert
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select public.ma_set_condition(array[pg_temp.piece('schaufel', 1)], 'retired', 'verloren');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select results_eq($$ select pieces_in_stock::int, all_retired from public.ma_materials_v where id = (select id from ma_ids where key = 'schaufel') $$,
  $$ values (0, true) $$, 'alle Stücke ausgesondert → all_retired');

-- Storage (T043)
select pg_temp.as_owner();
select results_eq($$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'ma-photos' $$,
  $$ values (false, 2097152::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$, 'Bucket ma-photos privat, 2 MB, JPG/PNG/WebP');
select is(
  (select string_agg(policyname || ' ' || cmd || ' ' || array_to_string(roles, ','), '; ' order by policyname)
     from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'ma\_photos\_%'),
  'ma_photos_delete DELETE authenticated; ma_photos_insert INSERT authenticated; '
  || 'ma_photos_select SELECT authenticated; ma_photos_update UPDATE authenticated',
  'Policies nur für authenticated');
select ok((select bool_and(coalesce(qual, '') || coalesce(with_check, '') like '%ad_has_level(''MA''%''edit''%')
             from pg_policies where schemaname = 'storage' and tablename = 'objects'
              and policyname in ('ma_photos_insert', 'ma_photos_update', 'ma_photos_delete')),
  'schreiben auf ma-photos nur mit MA bearbeiten');
select ok((select qual like '%ma-photos%' and qual like '%ad_has_level(''MA''%''read''%'
             from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'ma_photos_select'),
  'lesen auf ma-photos mit MA lesen');

set local role service_role;
insert into storage.objects (bucket_id, name) values ('ma-photos', (select id from ma_ids where key = 'gurt') || '/test.webp');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from storage.objects where bucket_id = 'ma-photos'), 1, 'Vorstand sieht das Foto');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('ma-photos', 'x/vorstand.webp') $$,
  '42501', null, 'Vorstand lädt kein Foto hoch');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000802');
select is((select count(*)::int from storage.objects where bucket_id = 'ma-photos'), 0, 'ohne MA: kein Foto');

select pg_temp.as_owner();
select * from finish();
rollback;
