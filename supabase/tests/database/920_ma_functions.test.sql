-- Materialausleihe (spec.md MA v0.2, T6; tasks.md T014, T017, T023, T026, T030, T035, T038, T043, T047, T052):
-- Funktionen mit allen Fehlercodes, Nummernvergabe, Größen, Zustand und Verlauf, Datumsangaben, Zusatzfelder, Foto,
-- Löschen, Job ma_daily.
-- Seed: b…02 Geschäftsstelle (Anna Fiktiv, verwalten), b…03 Vorstand (lesen).
-- Im Test angelegt: e…811 Mia Test (Vorlage Materialausleihe, bearbeiten).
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

insert into public.ea_persons (id, first_name, last_name, preferred_name) values
  ('c0000000-0000-4000-8000-000000000811', 'Maria', 'Test', 'Mia');
insert into public.ad_accesses (person_id, login_email) values
  ('c0000000-0000-4000-8000-000000000811', 'mia.test920@dav-leipzig.de');
insert into auth.users (id, email, encrypted_password, aud, role) values
  ('e0000000-0000-4000-8000-000000000811', 'mia.test920@dav-leipzig.de', '', 'authenticated', 'authenticated');
update public.ad_accesses set status = 'active' where person_id = 'c0000000-0000-4000-8000-000000000811';
insert into public.ad_template_assignments (person_id, template_id)
select 'c0000000-0000-4000-8000-000000000811', id from public.ad_templates where name = 'Materialausleihe';

create temp table ma_ids (key text primary key, id uuid) on commit drop;
grant all on ma_ids to authenticated;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from ma_ids where key = p_key $$;
-- Nummern der Stücke: „<Schlüssel>-<n>“, z. B. gurt-3; pg_temp.n liest n zurück
create function pg_temp.piece(p_key text, p_number int) returns uuid language sql as $$
  select p.id from public.ma_pieces p where p.material_id = pg_temp.id(p_key) and p.number = p_key || '-' || p_number
$$;
create function pg_temp.n(p_number text) returns int language sql as $$ select split_part(p_number, '-', 2)::int $$;
create function pg_temp.detail(p_sql text) returns jsonb language plpgsql as $$
declare v text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v = pg_exception_detail;
  return v::jsonb;
end $$;

-- Kategorien (T014)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.ma_save_category(null, 'Helm') $$, 'P0001', 'MA_FORBIDDEN', 'lesen: keine Kategorie anlegen');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');
insert into ma_ids values ('cat', public.ma_save_category(null, '  Klettergurt 920 '));
select is((select name from public.ma_categories where id = pg_temp.id('cat')), 'Klettergurt 920', 'Kategorie angelegt, Name getrimmt');
select throws_ok($$ select public.ma_save_category(null, 'KLETTERGURT 920') $$, 'P0001', 'MA_NAME_TAKEN',
  'gleicher Name ohne Groß-/Kleinschreibung');
select throws_ok($$ select public.ma_save_category(null, '   ') $$, 'P0001', 'MA_VALUE_INVALID', 'leerer Name');
select throws_ok($$ select public.ma_save_category(null, repeat('x', 61)) $$, 'P0001', 'MA_VALUE_INVALID', 'Name über 60 Zeichen');
insert into ma_ids values ('cat2', public.ma_save_category(null, 'Bibliothek 920'));
select is(public.ma_save_category(pg_temp.id('cat2'), 'Bücher 920'), pg_temp.id('cat2'), 'Kategorie umbenannt');
select lives_ok($$ select public.ma_save_category(pg_temp.id('cat2'), 'bücher 920') $$, 'eigene Schreibweise ändern');
select lives_ok($$ select public.ma_delete_category(pg_temp.id('cat2')) $$, 'leere Kategorie löschen');
select throws_ok($$ select public.ma_delete_category(pg_temp.id('cat2')) $$, 'P0001', 'MA_NOT_FOUND', 'gelöschte Kategorie');

-- Material anlegen (T017)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'X', null, 4, null, null, '[{"name": null, "numbers": ["x-1"]}]') $$,
  'P0001', 'MA_FORBIDDEN', 'lesen: kein Material anlegen');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');
insert into ma_ids values ('gurt', public.ma_save_material(null, pg_temp.id('cat'), 'Kindergurt', 'Beschreibung', 2, 30, 12,
  '[{"name": "S", "numbers": ["gurt-1", "gurt-2", "gurt-3"]}, {"name": "L", "numbers": ["gurt-4", "gurt-5"]}]'));
select results_eq(
  $$ select pg_temp.n(p.number), s.name, p.condition::text from public.ma_pieces p join public.ma_sizes s on s.id = p.size_id
      where p.material_id = pg_temp.id('gurt') order by 1 $$,
  $$ values (1, 'S'::text, 'new'::text), (2, 'S', 'new'), (3, 'S', 'new'), (4, 'L', 'new'), (5, 'L', 'new') $$,
  'Stücke mit Größen und den eingegebenen Nummern, Zustand neu');
select is((select count(*)::int from public.ma_piece_conditions c join public.ma_pieces p on p.id = c.piece_id
            where p.material_id = pg_temp.id('gurt') and c.condition = 'new' and c.recorded_by = 'e0000000-0000-4000-8000-000000000811'),
  5, 'je Stück ein Verlaufseintrag neu');
select results_eq($$ select name, sort_order from public.ma_sizes where material_id = pg_temp.id('gurt') order by sort_order $$,
  $$ values ('S'::text, 0), ('L', 1) $$, 'Größen in Reihenfolge der Liste');
insert into ma_ids values ('helm', public.ma_save_material(null, pg_temp.id('cat'), 'Helm', null, 4, null, null,
  '[{"name": null, "numbers": ["helm-1", "helm-2", "helm-3", "helm-4"]}]'));
select results_eq($$ select pg_temp.n(number), size_id from public.ma_pieces where material_id = pg_temp.id('helm') order by 1 $$,
  $$ values (1, null::uuid), (2, null), (3, null), (4, null) $$, 'ohne Größen: 4 Stücke ohne Größe');

select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'kindergurt', null, 4, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_NAME_TAKEN', 'doppelter Name in der Kategorie');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": []}]') $$,
  'P0001', 'MA_COUNT_REQUIRED', 'keine Nummer');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": "S", "numbers": ["neu-1", "neu-2"]}, {"name": "M"}]') $$,
  'P0001', 'MA_COUNT_REQUIRED', 'eine Größe ohne Nummern');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[]') $$,
  'P0001', 'MA_COUNT_REQUIRED', 'keine Anzahl');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, -1, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'negative Ausleihgebühr');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 1.005, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'mehr als zwei Nachkommastellen');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, null, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Ausleihgebühr fehlt');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 1, -5, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'negative Kaution');
select throws_ok($$ select public.ma_save_material(null, null, 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Kategorie fehlt');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), '', null, 4, null, null, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Name fehlt');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, 0, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Prüfabstand 0');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, 121, '[{"name": null, "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Prüfabstand 121');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": "S", "numbers": ["neu-1"]}, {"name": "s", "numbers": ["neu-2"]}]') $$,
  'P0001', 'MA_NAME_TAKEN', 'doppelte Größe');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": "S", "numbers": ["neu-1"]}, {"name": null, "numbers": ["neu-2"]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Größen gemischt mit „ohne Größe“');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null,
  (select jsonb_build_array(jsonb_build_object('name', null, 'numbers', jsonb_agg('neu-' || g))) from generate_series(1, 201) g)) $$,
  'P0001', 'MA_VALUE_INVALID', 'mehr als 200 Stücke');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "add_count": 1}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Anzahl statt Nummern (alte Form)');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": "neu-1"}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Nummern keine Liste');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["  "]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'leere Nummer');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": [null]}]') $$,
  'P0001', 'MA_VALUE_INVALID', 'Nummer null');
select throws_ok(format($$ select public.ma_save_material(null, %L, 'Neu', null, 4, null, null, %L) $$, pg_temp.id('cat'),
  jsonb_build_array(jsonb_build_object('name', null, 'numbers', jsonb_build_array(repeat('x', 21))))),
  'P0001', 'MA_VALUE_INVALID', 'Nummer über 20 Zeichen');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["neu-1", "NEU-1 "]}]') $$,
  'P0001', 'MA_NUMBER_TAKEN', 'Nummer doppelt in der Liste (Groß-/Kleinschreibung, Leerzeichen egal)');
select is(pg_temp.detail($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["neu-1", "neu-1"]}]') $$),
  '{"number": "neu-1", "material": null}'::jsonb, 'Meldung nennt die doppelte Nummer');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": "S", "numbers": ["neu-1"]}, {"name": "M", "numbers": ["neu-1"]}]') $$,
  'P0001', 'MA_NUMBER_TAKEN', 'Nummer doppelt in zwei Größen');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["HELM-2"]}]') $$,
  'P0001', 'MA_NUMBER_TAKEN', 'Nummer gibt es schon bei einem anderen Material');
select is(pg_temp.detail($$ select public.ma_save_material(null, pg_temp.id('cat'), 'Neu', null, 4, null, null, '[{"name": null, "numbers": ["neu-1", "helm-2"]}]') $$),
  '{"number": "helm-2", "material": "Helm"}'::jsonb, 'Meldung nennt Nummer und Material');
select is((select count(*)::int from public.ma_materials where category_id = pg_temp.id('cat')), 2, 'abgelehnte Materialien nicht gespeichert');
select throws_ok($$ select public.ma_delete_category(pg_temp.id('cat')) $$, 'P0001', 'MA_CATEGORY_IN_USE', 'Kategorie mit Material');

-- ma_add_pieces direkt
select is(public.ma_add_pieces(pg_temp.id('helm'), null, array[' helm-5', 'helm-6']), array['helm-5', 'helm-6'],
  'Stücke helm-5 und helm-6 ergänzt, Nummern getrimmt');
select throws_ok($$ select public.ma_add_pieces(pg_temp.id('helm'), null, '{}'::text[]) $$, 'P0001', 'MA_VALUE_INVALID', 'keine Nummer beim Ergänzen');
select throws_ok($$ select public.ma_add_pieces(pg_temp.id('helm'), null, array['Helm-6']) $$, 'P0001', 'MA_NUMBER_TAKEN', 'Nummer schon vergeben');
select throws_ok($$ select public.ma_add_pieces(pg_temp.id('gurt'), null, array['gurt-99']) $$, 'P0001', 'MA_SIZE_REQUIRED', 'Größe fehlt');
select throws_ok($$ select public.ma_add_pieces(pg_temp.id('helm'), (select id from public.ma_sizes where material_id = pg_temp.id('gurt') limit 1), array['helm-99']) $$,
  'P0001', 'MA_SIZE_REQUIRED', 'Größe eines anderen Materials');

-- Material bearbeiten (T023)
select public.ma_save_material(pg_temp.id('gurt'), pg_temp.id('cat'), 'Kindergurt', 'neu', 2.5, null, 12,
  jsonb_build_array(
    jsonb_build_object('id', (select id from public.ma_sizes where material_id = pg_temp.id('gurt') and name = 'S'), 'name', 'S', 'numbers', jsonb_build_array('gurt-6')),
    jsonb_build_object('name', 'M', 'numbers', jsonb_build_array('gurt-7', 'gurt-8')),
    jsonb_build_object('id', (select id from public.ma_sizes where material_id = pg_temp.id('gurt') and name = 'L'), 'name', 'L', 'numbers', jsonb_build_array())));
select results_eq(
  $$ select pg_temp.n(p.number), s.name from public.ma_pieces p join public.ma_sizes s on s.id = p.size_id
      where p.material_id = pg_temp.id('gurt') and pg_temp.n(p.number) > 5 order by 1 $$,
  $$ values (6, 'S'::text), (7, 'M'), (8, 'M') $$, 'Stücke ergänzt und neue Größe M mit den eingegebenen Nummern');
select results_eq($$ select loan_fee, deposit, description from public.ma_materials where id = pg_temp.id('gurt') $$,
  $$ values (2.50::numeric, null::numeric, 'neu'::text) $$, 'Angaben geändert, Kaution entfernt');
select results_eq($$ select name, sort_order from public.ma_sizes where material_id = pg_temp.id('gurt') order by sort_order $$,
  $$ values ('S'::text, 0), ('M', 1), ('L', 2) $$, 'Reihenfolge S, M, L');
select throws_ok($$ select public.ma_save_material(pg_temp.id('gurt'), pg_temp.id('cat'), 'Kindergurt', null, 8, null, 12,
  '[{"name": "S", "numbers": []}, {"name": "M"}]') $$, 'P0001', 'MA_SIZE_IN_USE',
  'Größe L mit Stücken im Bestand nicht entfernbar (Größen ohne id über den Namen erkannt)');

-- Größe L ohne Stücke im Bestand: Stücke 4 und 5 aussondern, dann entfernen → ausgeblendet
select public.ma_set_condition(array[pg_temp.piece('gurt', 4), pg_temp.piece('gurt', 5)], 'retired', 'zu klein');
create temp table ma_sizes_now as
select id, name from public.ma_sizes where material_id = pg_temp.id('gurt');
select throws_ok(
  format($$ select public.ma_save_material(%L, %L, 'Kindergurt', null, 8, null, 12, %L) $$, pg_temp.id('gurt'), pg_temp.id('cat'),
         jsonb_build_array(jsonb_build_object('id', (select id from ma_sizes_now where name = 'M'), 'name', 'M'),
                           jsonb_build_object('id', (select id from ma_sizes_now where name = 'L'), 'name', 'L'))),
  'P0001', 'MA_SIZE_IN_USE', 'Größe S mit Stücken im Bestand nicht entfernbar');
select lives_ok(
  format($$ select public.ma_save_material(%L, %L, 'Kindergurt', null, 8, null, 12, %L) $$, pg_temp.id('gurt'), pg_temp.id('cat'),
         jsonb_build_array(jsonb_build_object('id', (select id from ma_sizes_now where name = 'S'), 'name', 'S'),
                           jsonb_build_object('id', (select id from ma_sizes_now where name = 'M'), 'name', 'M'))),
  'Größe L ohne Stücke im Bestand entfernen');
select is((select sort_order from public.ma_sizes where id = (select id from ma_sizes_now where name = 'L')), -1,
  'Größe L mit ausgesonderten Stücken bleibt ausgeblendet (A12)');
select is((select sizes from public.ma_materials_v where id = pg_temp.id('gurt'))::text like '%"L"%', false,
  'ausgeblendete Größe nicht in der Übersicht');
select throws_ok($$ select public.ma_add_pieces(pg_temp.id('gurt'), (select id from ma_sizes_now where name = 'S'), array['gurt-4']) $$,
  'P0001', 'MA_NUMBER_TAKEN', 'Nummer eines ausgesonderten Stücks nicht wiederverwendbar');
select is(public.ma_add_pieces(pg_temp.id('gurt'), (select id from ma_sizes_now where name = 'S'), array['gurt-9']), array['gurt-9'],
  'Stück mit neuer Nummer ergänzt');

-- Wechsel ohne → mit Größen (A12)
select throws_ok($$ select public.ma_save_material(pg_temp.id('helm'), pg_temp.id('cat'), 'Helm', null, 4, null, null,
  '[{"name": "M", "numbers": ["helm-99"]}]') $$, 'P0001', 'MA_SIZES_LOCKED', 'ohne → mit Größen bei Stücken im Bestand');
insert into ma_ids values ('lampe', public.ma_save_material(null, pg_temp.id('cat'), 'Lampe', null, 4, null, null,
  '[{"name": null, "numbers": ["lampe-1"]}]'));
select public.ma_set_condition(array[pg_temp.piece('lampe', 1)], 'retired', 'kaputt');
select lives_ok($$ select public.ma_save_material(pg_temp.id('lampe'), pg_temp.id('cat'), 'Lampe', null, 4, null, null,
  '[{"name": "M", "numbers": ["lampe-2", "lampe-3"]}]') $$, 'ohne → mit Größen, wenn alle Stücke ausgesondert sind');
select results_eq($$ select pg_temp.n(number), size_id is not null from public.ma_pieces where material_id = pg_temp.id('lampe') order by 1 $$,
  $$ values (1, false), (2, true), (3, true) $$, 'neue Stücke mit Größe, ausgesondertes ohne');
-- Umstellung auf die Ausleihgebühr: altes Material ohne Betrag bleibt lesbar, Speichern verlangt den Betrag
select pg_temp.as_owner();
update public.ma_materials set loan_fee = null, fee_day = 1, fee_week = 4 where id = pg_temp.id('lampe');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');
select results_eq($$ select name, loan_fee from public.ma_materials_v where id = pg_temp.id('lampe') $$,
  $$ values ('Lampe'::text, null::numeric) $$, 'Material ohne Ausleihgebühr steht in der Übersicht');
select throws_ok($$ select public.ma_save_material(pg_temp.id('lampe'), pg_temp.id('cat'), 'Lampe', null, null, null, null,
  '[{"name": "M", "numbers": []}]') $$, 'P0001', 'MA_VALUE_INVALID', 'Speichern ohne Ausleihgebühr abgelehnt');
select lives_ok($$ select public.ma_save_material(pg_temp.id('lampe'), pg_temp.id('cat'), 'Lampe', null, 10, 50, null,
  '[{"name": "M", "numbers": []}]') $$, 'Ausleihgebühr nachtragen');
select is((select loan_fee from public.ma_materials_v where id = pg_temp.id('lampe')), 10.00::numeric, 'Ausleihgebühr eingetragen');
select throws_ok($$ select public.ma_save_material(gen_random_uuid(), pg_temp.id('cat'), 'X', null, 4, null, null, '[]') $$,
  'P0001', 'MA_NOT_FOUND', 'unbekanntes Material');

-- Nummer ändern (Product Owner 23.12.2026)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.ma_set_piece_number(pg_temp.piece('helm', 3), 'H-03') $$, 'P0001', 'MA_FORBIDDEN', 'lesen: Nummer nicht ändern');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');
select throws_ok($$ select public.ma_set_piece_number(pg_temp.piece('helm', 3), 'GURT-1') $$, 'P0001', 'MA_NUMBER_TAKEN',
  'Nummer eines anderen Materials');
select throws_ok($$ select public.ma_set_piece_number(pg_temp.piece('helm', 3), 'helm-2') $$, 'P0001', 'MA_NUMBER_TAKEN',
  'Nummer eines anderen Stücks desselben Materials');
select throws_ok($$ select public.ma_set_piece_number(pg_temp.piece('helm', 3), ' ') $$, 'P0001', 'MA_VALUE_INVALID', 'leere Nummer');
select throws_ok($$ select public.ma_set_piece_number(pg_temp.piece('helm', 3), null) $$, 'P0001', 'MA_VALUE_INVALID', 'Nummer null');
select throws_ok($$ select public.ma_set_piece_number(gen_random_uuid(), 'x-1') $$, 'P0001', 'MA_NOT_FOUND', 'unbekanntes Stück');
select is(public.ma_set_piece_number(pg_temp.piece('helm', 3), 'HELM-3'), 'HELM-3', 'eigene Schreibweise ändern');
select is(public.ma_set_piece_number((select id from public.ma_pieces where number = 'HELM-3'), ' helm-3 '), 'helm-3',
  'zurück, getrimmt');
select is(public.ma_set_piece_number(pg_temp.piece('gurt', 4), 'gurt-40'), 'gurt-40', 'ausgesondertes Stück umbenannt');
select is(public.ma_set_piece_number((select id from public.ma_pieces where number = 'gurt-40'), 'gurt-4'), 'gurt-4', 'und zurück');

-- Zustand und Verlauf (T026, T035)
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'defective', ' ') $$,
  'P0001', 'MA_NOTE_REQUIRED', 'defekt ohne Bemerkung');
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'retired', null) $$,
  'P0001', 'MA_NOTE_REQUIRED', 'aussondern ohne Bemerkung');
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1), pg_temp.piece('gurt', 1)], 'good', null) $$,
  'P0001', 'MA_VALUE_INVALID', 'Stücke verschiedener Materialien');
select throws_ok($$ select public.ma_set_condition(array[gen_random_uuid()], 'good', null) $$,
  'P0001', 'MA_VALUE_INVALID', 'unbekanntes Stück');
select lives_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1), pg_temp.piece('helm', 2)], 'used', null) $$,
  'gebraucht ohne Bemerkung für zwei Stücke');
select results_eq($$ select pg_temp.n(number), condition::text from public.ma_pieces where material_id = pg_temp.id('helm') and pg_temp.n(number) <= 2 order by 1 $$,
  $$ values (1, 'used'::text), (2, 'used') $$, 'Zustand für mehrere Stücke');
select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'defective', 'Kinnriemen gerissen');
select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'retired', 'nicht reparierbar');
select ok((select retired_at is not null and condition = 'retired' from public.ma_pieces where id = pg_temp.piece('helm', 1)),
  'aussondern setzt retired_at');
select results_eq($$ select condition::text, note, recorded_by_name from public.ma_piece_history(pg_temp.piece('helm', 1)) $$,
  $$ values ('retired'::text, 'nicht reparierbar'::text, 'Mia Test'::text), ('defective', 'Kinnriemen gerissen', 'Mia Test'),
            ('used', null, 'Mia Test'), ('new', null, 'Mia Test') $$,
  'Verlauf neueste zuerst mit Rufname und Nachname');
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'good', 'doch gut') $$,
  'P0001', 'MA_RETIRED_LOCKED', 'zurückholen mit bearbeiten');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'good', null) $$,
  'P0001', 'MA_NOTE_REQUIRED', 'zurückholen ohne Bemerkung');
select lives_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 1)], 'good', 'Riemen ersetzt') $$,
  'zurückholen mit verwalten');
select ok((select retired_at is null and condition = 'good' from public.ma_pieces where id = pg_temp.piece('helm', 1)),
  'zurückholen leert retired_at');
select is((select recorded_by_name from public.ma_piece_history(pg_temp.piece('helm', 1)) limit 1), 'Anna Fiktiv',
  'Verlauf mit Vorname, wenn kein Rufname');
select pg_temp.as_owner();
update public.ma_piece_conditions set recorded_by = null
 where piece_id = pg_temp.piece('helm', 1) and condition = 'new';
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select is((select recorded_by_name from public.ma_piece_history(pg_temp.piece('helm', 1)) where condition = 'new'), 'unbekannt',
  'Verlauf ohne Person: unbekannt');
select throws_ok($$ select public.ma_set_condition(array[pg_temp.piece('helm', 2)], 'good', null) $$,
  'P0001', 'MA_FORBIDDEN', 'lesen: kein Zustand ändern');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');

-- Datumsangaben (T030)
select public.ma_set_condition(array[pg_temp.piece('helm', 4)], 'retired', 'alt');
select lives_ok(format($$ select public.ma_set_dates(array[pg_temp.piece('helm', 2), pg_temp.piece('helm', 3), pg_temp.piece('helm', 4)],
  %L, %L, true, true) $$, public.ma_today() - 400, public.ma_today() - 10), 'Anschaffung und Prüfung für drei Stücke');
select results_eq($$ select pg_temp.n(number), purchased_on - public.ma_today(), last_inspection_on - public.ma_today()
                     from public.ma_pieces where material_id = pg_temp.id('helm') and pg_temp.n(number) in (2, 3, 4) order by 1 $$,
  $$ values (2, -400, -10), (3, -400, -10), (4, null, null) $$, 'ausgesondertes Stück übersprungen');
select lives_ok(format($$ select public.ma_set_dates(array[pg_temp.piece('helm', 2)], null, %L, false, true) $$, public.ma_today()),
  'nur Prüfung, heute');
select results_eq($$ select purchased_on - public.ma_today(), last_inspection_on - public.ma_today() from public.ma_pieces where id = pg_temp.piece('helm', 2) $$,
  $$ values (-400, 0) $$, 'Anschaffung bleibt, wenn nicht gesetzt');
select throws_ok(format($$ select public.ma_set_dates(array[pg_temp.piece('helm', 2)], null, %L, false, true) $$, public.ma_today() + 1),
  'P0001', 'MA_DATE_FUTURE', 'Prüfung in der Zukunft');
select throws_ok(format($$ select public.ma_set_dates(array[pg_temp.piece('helm', 2)], %L, null, true, false) $$, public.ma_today() + 1),
  'P0001', 'MA_DATE_FUTURE', 'Anschaffung in der Zukunft');
select lives_ok(format($$ select public.ma_set_dates(array[pg_temp.piece('helm', 2)], %L, null, false, true) $$, public.ma_today() + 1),
  'nicht gesetzte Anschaffung wird nicht geprüft; Prüfung geleert');
select is((select last_inspection_on from public.ma_pieces where id = pg_temp.piece('helm', 2)), null, 'Prüfung entfernt');

-- nächste Prüfung am Monatsende, Prüfabstand geändert → neu berechnet
select public.ma_save_material(pg_temp.id('helm'), pg_temp.id('cat'), 'Helm', null, 4, null, 1, '[]');
select public.ma_set_dates(array[pg_temp.piece('helm', 3)], null, '2026-01-31', false, true);
select is((select next_inspection_on from public.ma_pieces_v where id = pg_temp.piece('helm', 3)), '2026-02-28'::date,
  '31.01. + 1 Monat = 28.02.');
select public.ma_save_material(pg_temp.id('helm'), pg_temp.id('cat'), 'Helm', null, 4, null, 13, '[]');
select is((select next_inspection_on from public.ma_pieces_v where id = pg_temp.piece('helm', 3)), '2027-02-28'::date,
  'Prüfabstand 13 Monate: neu berechnet');

-- Zusatzfelder (T038)
insert into ma_ids values ('sn', public.ma_save_field(null, pg_temp.id('helm'), 'Seriennummer', 'text', null));
insert into ma_ids values ('bat', public.ma_save_field(null, pg_temp.id('helm'), 'Batterie', 'date', null));
insert into ma_ids values ('gew', public.ma_save_field(null, pg_temp.id('helm'), 'Gewicht', 'number', null));
select results_eq($$ select name, field_type::text, sort_order from public.ma_fields where material_id = pg_temp.id('helm') order by sort_order $$,
  $$ values ('Seriennummer'::text, 'text'::text, 0), ('Batterie', 'date', 1), ('Gewicht', 'number', 2) $$,
  'Felder angelegt, ans Ende sortiert');
select throws_ok($$ select public.ma_save_field(null, pg_temp.id('helm'), 'seriennummer', 'text', null) $$,
  'P0001', 'MA_NAME_TAKEN', 'doppeltes Zusatzfeld');
select throws_ok($$ select public.ma_save_field(null, pg_temp.id('helm'), repeat('x', 41), 'text', null) $$,
  'P0001', 'MA_VALUE_INVALID', 'Feldname über 40 Zeichen');
select lives_ok($$ select public.ma_save_field(pg_temp.id('gew'), null, 'Masse', 'text', 5) $$, 'Art ohne Werte änderbar, umbenannt');
select public.ma_save_field(pg_temp.id('gew'), null, 'Gewicht', 'number', 2);

select lives_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('sn'), ' SN-1 ') $$, 'Text');
select lives_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('bat'), '2026-02-28') $$, 'Datum');
select lives_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('gew'), '350.5') $$, 'Zahl mit Punkt');
select results_eq($$ select value_text, value_date, value_number from public.ma_field_values where piece_id = pg_temp.piece('helm', 2)
                     order by field_id = pg_temp.id('sn') desc, field_id = pg_temp.id('bat') desc $$,
  $$ values ('SN-1'::text, null::date, null::numeric), (null, '2026-02-28', null), (null, null, 350.5) $$,
  'Werte in der passenden Spalte');
select lives_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('sn'), 'SN-2') $$, 'Wert ändern');
select is((select value_text from public.ma_field_values where piece_id = pg_temp.piece('helm', 2) and field_id = pg_temp.id('sn')),
  'SN-2', 'Wert geändert');
select throws_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('bat'), '28.02.2026') $$,
  'P0001', 'MA_VALUE_INVALID', 'Datum nicht ISO');
select throws_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('bat'), '2026-02-30') $$,
  'P0001', 'MA_VALUE_INVALID', 'Datum ungültig');
select throws_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('gew'), '350,5') $$,
  'P0001', 'MA_VALUE_INVALID', 'Zahl mit Komma');
select throws_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('sn'), repeat('x', 201)) $$,
  'P0001', 'MA_VALUE_INVALID', 'Text über 200 Zeichen');
select throws_ok($$ select public.ma_set_field_value(pg_temp.piece('gurt', 1), pg_temp.id('sn'), 'X') $$,
  'P0001', 'MA_VALUE_INVALID', 'Feld eines anderen Materials');
select throws_ok($$ select public.ma_save_field(pg_temp.id('sn'), null, 'Seriennummer', 'number', null) $$,
  'P0001', 'MA_FIELD_TYPE_LOCKED', 'Art mit Werten gesperrt');
select lives_ok($$ select public.ma_set_field_value(pg_temp.piece('helm', 2), pg_temp.id('gew'), '') $$, 'leer löscht');
select is((select count(*)::int from public.ma_field_values where field_id = pg_temp.id('gew')), 0, 'Wert gelöscht');
select lives_ok($$ select public.ma_delete_field(pg_temp.id('bat')) $$, 'Feld löschen');
select is((select count(*)::int from public.ma_field_values where field_id = pg_temp.id('bat')), 0, 'Werte des Felds gelöscht');
select pg_temp.as_owner();
select throws_ok($$ insert into public.ma_field_values (piece_id, field_id, value_number)
                    values (pg_temp.piece('helm', 3), pg_temp.id('sn'), 5) $$, 'P0001', 'MA_VALUE_INVALID',
  'Trigger: Wert passt nicht zur Art');
select throws_ok($$ update public.ma_pieces set size_id = null where id = pg_temp.piece('gurt', 1) $$, 'P0001', 'MA_SIZE_REQUIRED',
  'Trigger: Stück im Bestand braucht eine Größe');
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');

-- Foto (T043)
select is(public.ma_set_photo(pg_temp.id('gurt'), pg_temp.id('gurt') || '/a.webp'), null, 'erstes Foto: kein alter Pfad');
select is(public.ma_set_photo(pg_temp.id('gurt'), pg_temp.id('gurt') || '/b.webp'), pg_temp.id('gurt') || '/a.webp',
  'neues Foto gibt alten Pfad zurück');
select throws_ok($$ select public.ma_set_photo(pg_temp.id('gurt'), pg_temp.id('helm') || '/c.webp') $$,
  'P0001', 'MA_VALUE_INVALID', 'Pfad eines anderen Materials');
select throws_ok($$ select public.ma_set_photo(pg_temp.id('gurt'), 'c.webp') $$, 'P0001', 'MA_VALUE_INVALID', 'Pfad ohne Präfix');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.ma_set_photo(pg_temp.id('gurt'), null) $$, 'P0001', 'MA_FORBIDDEN', 'lesen: kein Foto');

-- Material löschen (T047)
select pg_temp.as_user('e0000000-0000-4000-8000-000000000811');
select throws_ok($$ select public.ma_delete_material(pg_temp.id('helm')) $$, 'P0001', 'MA_FORBIDDEN', 'bearbeiten: kein Löschen');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is(public.ma_delete_material(pg_temp.id('gurt')), pg_temp.id('gurt') || '/b.webp', 'Löschen gibt den Foto-Pfad zurück');
select is(public.ma_delete_material(pg_temp.id('helm')), null, 'Material ohne Foto gelöscht');
select pg_temp.as_owner();
select is((select count(*)::int from public.ma_materials where id in (pg_temp.id('gurt'), pg_temp.id('helm'))), 0, 'Materialien weg');
select is((select count(*)::int from public.ma_sizes where material_id = pg_temp.id('gurt')), 0, 'Größen weg');
select is((select count(*)::int from public.ma_pieces where material_id in (pg_temp.id('gurt'), pg_temp.id('helm'))), 0, 'Stücke weg');
select is((select count(*)::int from public.ma_fields where material_id = pg_temp.id('helm')), 0, 'Felder weg');
select is((select count(*)::int from public.ma_field_values where field_id = pg_temp.id('sn')), 0, 'Werte weg');
select is((select count(*)::int from public.ma_piece_conditions c where not exists (select 1 from public.ma_pieces p where p.id = c.piece_id)),
  0, 'kein Verlauf ohne Stück');

-- Job ma_daily (T052): ausgesonderte Stücke nach 5 Jahren löschen
update public.ma_pieces set retired_at = now() - interval '5 years 1 day' where id = pg_temp.piece('lampe', 1);
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select public.ma_set_condition(array[pg_temp.piece('lampe', 2)], 'retired', 'frisch ausgesondert');
select pg_temp.as_owner();
select is(public.ma_daily(), 1, 'ma_daily löscht ein Stück');
select results_eq($$ select pg_temp.n(number) from public.ma_pieces where material_id = pg_temp.id('lampe') order by 1 $$,
  $$ values (2), (3) $$, 'frisch ausgesonderte und Stücke im Bestand bleiben');
select is((select count(*)::int from public.ma_materials where id = pg_temp.id('lampe')), 1, 'Material bleibt bestehen');
select is((select count(*)::int from cron.job where jobname = 'ma_daily' and schedule = '10 3 * * *'), 1, 'Job täglich 03:10');

select * from finish();
rollback;
