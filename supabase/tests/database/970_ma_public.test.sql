-- Materialausleihe Iteration 2 (spec.md MA Teil D, D9; US-MA-37 bis US-MA-44): Material und freie Zeiträume der Homepage,
-- reservieren, bestätigen, ablaufen, absagen, Einstellungen, Rechte.
-- Seed: b…02 Geschäftsstelle (MA verwalten), b…03 Vorstand (MA lesen). „24 Stunden später“ heißt hier: confirm_by früher.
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

delete from public.ma_loans where true;
delete from public.ma_loan_requests where true;
delete from public.ma_public_hits where true;
delete from public.sc_outbox where true;
delete from public.sc_connection_modules where module_code = 'MA';
update public.ma_materials set is_public = false where true;

insert into public.ma_categories (id, name) values ('f9700000-0000-4000-8000-000000000001', 'Kategorie 970');
insert into public.ma_materials (id, category_id, name, loan_fee, deposit, inspection_interval_months, is_public, description) values
  ('f9700000-0000-4000-8000-0000000000a1', 'f9700000-0000-4000-8000-000000000001', 'LVS 970', 25, 240, 12, true, 'Bemerkung intern'),
  ('f9700000-0000-4000-8000-0000000000a2', 'f9700000-0000-4000-8000-000000000001', 'Schaufel 970', 10, 60, null, true, null),
  ('f9700000-0000-4000-8000-0000000000a3', 'f9700000-0000-4000-8000-000000000001', 'Gurt 970', 10, null, null, true, null),
  ('f9700000-0000-4000-8000-0000000000a4', 'f9700000-0000-4000-8000-000000000001', 'Ohne Gebühr 970', null, null, null, true, null),
  ('f9700000-0000-4000-8000-0000000000a5', 'f9700000-0000-4000-8000-000000000001', 'Nicht gezeigt 970', 10, 50, null, false, null);
insert into public.ma_sizes (id, material_id, name, sort_order) values
  ('f9700000-0000-4000-8000-0000000000b1', 'f9700000-0000-4000-8000-0000000000a3', 'S', 0),
  ('f9700000-0000-4000-8000-0000000000b2', 'f9700000-0000-4000-8000-0000000000a3', 'M', 1),
  ('f9700000-0000-4000-8000-0000000000b3', 'f9700000-0000-4000-8000-0000000000a3', 'L', 2);

create temp table t970 (key text primary key, val text) on commit drop;
grant select on t970 to authenticated;
create function pg_temp.v(p_key text) returns text language sql stable as $$ select val from t970 where key = p_key $$;
create function pg_temp.d(p_key text) returns date language sql stable as $$ select val::date from t970 where key = p_key $$;
-- Erster und zweiter wählbarer Mittwoch
insert into t970 select 'w' || row_number() over (order by d), d::text from public.ma_public_starts() d;

insert into public.ma_pieces (material_id, size_id, number, condition, last_inspection_on, retired_at) values
  ('f9700000-0000-4000-8000-0000000000a1', null, 'V970-1', 'good', public.ma_today(), null),
  -- Prüfung am ersten Mittwoch gerade noch gültig, am zweiten nicht mehr
  ('f9700000-0000-4000-8000-0000000000a1', null, 'V970-2', 'good', (pg_temp.d('w1') - interval '12 months')::date, null),
  ('f9700000-0000-4000-8000-0000000000a1', null, 'V970-3', 'good', null, null),
  ('f9700000-0000-4000-8000-0000000000a1', null, 'V970-4', 'defective', public.ma_today(), null),
  ('f9700000-0000-4000-8000-0000000000a1', null, 'V970-5', 'retired', public.ma_today(), now()),
  ('f9700000-0000-4000-8000-0000000000a2', null, 'S970-1', 'new', null, null),
  ('f9700000-0000-4000-8000-0000000000a2', null, 'S970-2', 'used', null, null),
  ('f9700000-0000-4000-8000-0000000000a3', 'f9700000-0000-4000-8000-0000000000b1', 'G970-1', 'good', null, null),
  ('f9700000-0000-4000-8000-0000000000a3', 'f9700000-0000-4000-8000-0000000000b2', 'G970-2', 'good', null, null),
  ('f9700000-0000-4000-8000-0000000000a3', 'f9700000-0000-4000-8000-0000000000b3', 'G970-3', 'defective', null, null),
  ('f9700000-0000-4000-8000-0000000000a4', null, 'O970-1', 'good', null, null),
  ('f9700000-0000-4000-8000-0000000000a5', null, 'N970-1', 'good', null, null);
insert into public.ma_pieces (material_id, size_id, number)
select 'f9700000-0000-4000-8000-0000000000a3', 'f9700000-0000-4000-8000-0000000000b1', 'G970-S' || n from generate_series(1, 30) n;

create function pg_temp.item(p_material text, p_count int, p_size text default null) returns jsonb language sql as $$
  select jsonb_build_object('material_id', 'f9700000-0000-4000-8000-0000000000' || p_material, 'count', p_count,
                            'size_id', 'f9700000-0000-4000-8000-0000000000' || p_size) $$;
create function pg_temp.reserve(p_items jsonb, p_email text default 'paula.probe@example.test', p_key text default 'a',
  p_starts date default null, p_ends date default null, p_name text default 'Paula Probe', p_number text default '318/00/000001',
  p_terms boolean default true)
returns timestamptz language sql as $$
  select public.ma_public_reserve(p_name, p_email, p_number, coalesce(p_starts, pg_temp.d('w1')),
           coalesce(p_ends, pg_temp.d('w1') + 7), p_items, p_terms, repeat(p_key, 64)) $$;
create function pg_temp.loan(p_email text default 'paula.probe@example.test') returns public.ma_loans language sql as $$
  select l from public.ma_loans l where l.borrower_email = p_email order by l.created_at desc limit 1 $$;
create function pg_temp.token(p_email text default 'paula.probe@example.test') returns text language sql as $$
  select substring(body from '#bestaetigen=([0-9a-f]{64})') from public.sc_outbox
   where recipient_email = p_email and occasion_code = 'ma_loan_confirm_request' $$;
create function pg_temp.free(p_material text, p_starts date, p_ends date) returns text language sql as $$
  select string_agg(coalesce(s.name || ':', '') || a.free, ',' order by s.sort_order)
    from public.ma_public_availability(p_starts, p_ends) a left join public.ma_sizes s on s.id = a.size_id
   where a.material_id = ('f9700000-0000-4000-8000-0000000000' || p_material)::uuid $$;

-- Rechte (R57, D8) --------------------------------------------------------------------------------------------------
select ok(not has_function_privilege('authenticated', p.oid, 'EXECUTE') and not has_function_privilege('anon', p.oid, 'EXECUTE'),
          'nicht für anon und authenticated: ' || p.proname)
  from pg_proc p where p.pronamespace = 'public'::regnamespace
   and (p.proname like 'ma\_public\_%' or p.proname in ('ma_expire_requests', 'ma_drop_request', 'ma_send_public_mail', 'ma_mail_key',
        'ma_euro', 'sc_mail_forget', 'sc_mail_ready'));
select is(
  (select string_agg(p.proname, ',' order by p.proname collate "C") from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_public\_%'
        and p.proacl::text like '%service_role=X%'
        and p.proname in ('ma_public_catalog', 'ma_public_availability', 'ma_public_quote', 'ma_public_reserve', 'ma_public_confirm')),
  'ma_public_availability,ma_public_catalog,ma_public_confirm,ma_public_quote,ma_public_reserve',
  'fünf Funktionen für die Edge Function');
select ok(not has_table_privilege(r, t, 'SELECT, INSERT, UPDATE, DELETE'), t || ' intern: ' || r)
  from unnest(array['anon', 'authenticated']) r, unnest(array['public.ma_loan_requests', 'public.ma_public_hits']) t;
select is((select schedule from cron.job where jobname = 'ma_expire_requests'), '*/10 * * * *', 'Ablauf alle 10 Minuten');

-- Einstellungen (US-MA-43 AK3 bis AK5) --------------------------------------------------------------------------------
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_save_public_settings(true, 3, 6, '{}', 'Sektion Test', null, 'https://example.org/a', 'https://example.org/d') $$,
  'P0001', 'MA_PUBLIC_SETTINGS', 'ohne Bankverbindung nicht einschalten (AK5)');
select throws_ok($$ select public.ma_save_public_settings(true, 3, 6, '{}', 'Sektion Test', 'DE89370400440532013000', 'https://example.org/a', ' ') $$,
  'P0001', 'MA_PUBLIC_SETTINGS', 'ohne Datenschutzhinweis nicht einschalten (A72)');
select throws_ok($$ select public.ma_save_public_settings(false, 3, 6, '{}', 'Sektion Test', 'DE00370400440532013000', null, null) $$,
  'P0001', 'MA_IBAN_INVALID', 'falsche IBAN');
select throws_ok($$ select public.ma_save_public_settings(false, 3, 6, '{}', null, null, 'http://example.org', null) $$,
  'P0001', 'MA_URL_INVALID', 'Link nur mit https');
select throws_ok(format('select public.ma_save_public_settings(false, 3, 6, %L, null, null, null, null)', array[pg_temp.d('w1') + 1]),
  'P0001', 'MA_VALUE_INVALID', 'Tag ohne Übergabe ist ein Mittwoch');
select throws_ok($$ select public.ma_save_public_settings(false, 3, 13, '{}', null, null, null, null) $$, 'P0001', 'MA_VALUE_INVALID', 'höchstens 12 Wochen');
select lives_ok($$ select public.ma_save_public_settings(true, 3, 6, '{}', 'Sektion Test', 'de89 3704 0044 0532 0130 00', 'https://example.org/a', 'https://example.org/d') $$,
  'einschalten mit allen Angaben');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.ma_save_public_settings(false, 3, 6, '{}', null, null, null, null) $$, 'P0001', 'MA_FORBIDDEN', 'Einstellungen nur mit MA verwalten');
select throws_ok($$ select public.ma_set_material_public('f9700000-0000-4000-8000-0000000000a5', true) $$, 'P0001', 'MA_FORBIDDEN', 'Material auswählen nur mit MA bearbeiten');
select pg_temp.as_owner();

-- Material (US-MA-37) ------------------------------------------------------------------------------------------------
select is(public.ma_public_catalog() ->> 'enabled', 'false', 'ohne freigegebene E-Mail-Anbindung nicht reservierbar');
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 1))) $$, 'P0001', 'MA_PUBLIC_OFF', 'ohne E-Mail keine Reservierung');
insert into public.sc_connections (id, kind, name, sender_email, state)
values ('f9700000-0000-4000-8000-0000000000c1', 'email_brevo', 'E-Mail 970', 'vereinsos.test@example.org', 'active');
insert into public.sc_connection_modules (connection_id, module_code) values ('f9700000-0000-4000-8000-0000000000c1', 'MA');
select is(public.ma_public_catalog() ->> 'enabled', 'true', 'eingeschaltet und freigegeben');

select is((select string_agg(m ->> 'name', ',' order by o) from jsonb_array_elements(public.ma_public_catalog() -> 'materials') with ordinality x(m, o)),
  'Gurt 970,LVS 970,Schaufel 970', 'nur ausgewähltes Material mit Ausleihgebühr (AK5)');
select is((select string_agg(distinct k, ',') from jsonb_array_elements(public.ma_public_catalog() -> 'materials') m, jsonb_object_keys(m) k),
  'category,deposit,fee,id,name,photo_path,sizes', 'nur erlaubte Angaben (R52, AK6)');
select is((select string_agg(k, ',' order by k collate "C") from jsonb_object_keys(public.ma_public_catalog()) k),
  'enabled,ends,handover,lead_days,materials,max_weeks,office_email,privacy_url,rules_url,starts',
  'keine Bankverbindung im Material');
select is((select string_agg(s ->> 'name', ',') from jsonb_array_elements(public.ma_public_catalog() -> 'materials') m, jsonb_array_elements(m -> 'sizes') s),
  'S,M', 'Größe ohne nutzbares Stück fehlt');

-- Tage (D5.1) --------------------------------------------------------------------------------------------------------
select ok(bool_and(extract(isodow from d) = 3 and d between public.ma_today() + 3 and (public.ma_today() + interval '6 months')::date)
          and count(*) >= 25, 'Ausgabe: Mittwoche von heute + 3 Tage bis 6 Monate') from public.ma_public_starts() d;
select ok(public.ma_public_period_ok(pg_temp.d('w1'), pg_temp.d('w1') + 7), '1 Woche');
select ok(public.ma_public_period_ok(pg_temp.d('w1'), pg_temp.d('w1') + 42), '6 Wochen');
select ok(not public.ma_public_period_ok(pg_temp.d('w1'), pg_temp.d('w1') + x), 'nicht wählbar: Rückgabe nach ' || x || ' Tagen')
  from unnest(array[-7, 0, 1, 6, 8, 49]) x;
select ok(not public.ma_public_period_ok(pg_temp.d('w1') + x, pg_temp.d('w1') + x + 7), 'nicht wählbar: Ausgabe ' || x || ' Tage neben dem ersten Mittwoch')
  from unnest(array[-7, 1, 210]) x;
select ok(not public.ma_public_period_ok(null, null), 'ohne Tage nicht wählbar');
update public.ma_settings set public_closed_days = array[pg_temp.d('w2')] where id;
select ok(not public.ma_public_period_ok(pg_temp.d('w1'), pg_temp.d('w2')), 'Tag ohne Übergabe: keine Rückgabe (A69)');
select ok(not public.ma_public_period_ok(pg_temp.d('w2'), pg_temp.d('w3')), 'Tag ohne Übergabe: keine Ausgabe (A69)');
select ok(public.ma_public_period_ok(pg_temp.d('w1'), pg_temp.d('w3')), 'über den Tag ohne Übergabe hinweg');
select ok(not (public.ma_public_catalog() -> 'starts') ? pg_temp.v('w2') and not (public.ma_public_catalog() -> 'ends') ? pg_temp.v('w2'), 'Tag ohne Übergabe wird nicht angeboten');
update public.ma_settings set public_closed_days = '{}' where id;
select throws_ok($$ select * from public.ma_public_availability(pg_temp.d('w1'), pg_temp.d('w1') + 8) $$, 'P0001', 'MA_PUBLIC_DATE', 'freie Zeiträume nur für wählbare Tage');

-- Freie Stücke (US-MA-38) --------------------------------------------------------------------------------------------
select is(pg_temp.free('a1', pg_temp.d('w1'), pg_temp.d('w2')), '2', 'Prüfung am Ausgabetag gültig; ohne Prüfung, defekt und ausgesondert zählen nicht (AK3)');
select is(pg_temp.free('a1', pg_temp.d('w2'), pg_temp.d('w3')), '1', 'eine Woche später ist eine Prüfung abgelaufen');
select is(pg_temp.free('a3', pg_temp.d('w1'), pg_temp.d('w2')), 'S:31,M:1', 'je Größe');
select is((select count(*)::int from public.ma_public_availability(pg_temp.d('w1'), pg_temp.d('w2')) a
            where a.material_id::text ~ 'a[45]$'), 0, 'nicht gezeigtes Material fehlt');

-- Kosten (US-MA-39 AK1) ----------------------------------------------------------------------------------------------
select is(public.ma_public_quote(pg_temp.d('w1'), pg_temp.d('w2'), jsonb_build_array(pg_temp.item('a1', 1), pg_temp.item('a2', 1))) - 'items',
  '{"fee": 35.00, "deposit": 300.00, "total": 335.00}', '35 € Ausleihgebühr, 300 € Kaution');
select is(public.ma_public_quote(pg_temp.d('w1'), pg_temp.d('w1') + 28, jsonb_build_array(pg_temp.item('a2', 2))) - 'items',
  '{"fee": 40.00, "deposit": 120.00, "total": 160.00}', '4 Wochen: zwei Ausleihgebühren je Stück');
select throws_ok($$ select public.ma_public_quote(pg_temp.d('w1'), pg_temp.d('w2'), jsonb_build_array(pg_temp.item('a5', 1))) $$, 'P0001', 'MA_NOT_FOUND', 'kein Preis für nicht gezeigtes Material');

-- Angaben (US-MA-39 AK3, AK6; US-MA-44 AK3) --------------------------------------------------------------------------
select throws_ok(format('select pg_temp.reserve(jsonb_build_array(pg_temp.item(''a2'', 1)), %s)', args), 'P0001', code, label)
  from (values
    ('p_name => ''  ''', 'MA_NAME_REQUIRED', 'Name fehlt'),
    ('p_name => repeat(''x'', 121)', 'MA_NAME_REQUIRED', 'Name zu lang'),
    ('p_email => ''paula''', 'MA_EMAIL_INVALID', 'E-Mail-Adresse ungültig'),
    ('p_number => ''12''', 'MA_MEMBER_NUMBER', 'Mitgliedsnummer zu kurz'),
    ('p_number => ''abc-123''', 'MA_MEMBER_NUMBER', 'Mitgliedsnummer mit Buchstaben'),
    ('p_number => ''////''', 'MA_MEMBER_NUMBER', 'Mitgliedsnummer ohne Ziffer'),
    ('p_terms => false', 'MA_TERMS_REQUIRED', 'Ausleihordnung nicht bestätigt'),
    ('p_terms => null', 'MA_TERMS_REQUIRED', 'Ausleihordnung ohne Angabe'),
    ('p_key => ''z''', 'MA_VALUE_INVALID', 'Anschluss ohne gültigen Wert'),
    ('p_starts => pg_temp.d(''w1'') + 1', 'MA_PUBLIC_DATE', 'Ausgabe nicht am Mittwoch')
  ) x(args, code, label);
select throws_ok(format('select pg_temp.reserve(%L)', items), 'P0001', code, label)
  from (values
    ('[]'::jsonb, 'MA_PIECES_REQUIRED', 'nichts ausgewählt'),
    ('{}', 'MA_VALUE_INVALID', 'Auswahl ist keine Liste'),
    ('[{"material_id": "x", "count": 1}]', 'MA_VALUE_INVALID', 'Material ist keine Kennung'),
    (jsonb_build_array(pg_temp.item('a2', -1)), 'MA_VALUE_INVALID', 'Anzahl negativ'),
    (jsonb_build_array(pg_temp.item('a3', 6, 'b1'), pg_temp.item('a3', 5, 'b1')), 'MA_PUBLIC_TOO_MANY', 'mehr als 10 Stücke (A65)'),
    (jsonb_build_array(pg_temp.item('a5', 1)), 'MA_PUBLIC_TAKEN', 'nicht gezeigtes Material'),
    (jsonb_build_array(pg_temp.item('a3', 1)), 'MA_PUBLIC_TAKEN', 'Größe fehlt'),
    (jsonb_build_array(pg_temp.item('a2', 1), pg_temp.item('a1', 3)), 'MA_PUBLIC_TAKEN', 'mehr als frei')
  ) x(items, code, label);
select is((select count(*)::int from public.ma_loans), 0, 'nach Fehlern bleibt nichts blockiert, auch nicht teilweise');
select is((select count(*)::int from public.sc_outbox) + (select count(*)::int from public.ma_public_hits), 0, 'und keine E-Mail');

-- Reservieren (US-MA-39 AK2) -----------------------------------------------------------------------------------------
select is(pg_temp.reserve(jsonb_build_array(pg_temp.item('a1', 1), pg_temp.item('a2', 1)), p_name => E' Paula \n Probe '), now() + interval '24 hours', 'Frist 24 Stunden (A58)');
select results_eq($$ select status::text, source, borrower_kind::text, borrower_name, member_number, starts_on, ends_on, created_by, reference ~ '^MA-[2-9A-HJ-NP-Z]{6}$' from pg_temp.loan() $$,
  $$ values ('requested', 'homepage', 'member', 'Paula Probe', '318/00/000001', pg_temp.d('w1'), pg_temp.d('w2'), null::uuid, true) $$, 'Ausleihe angefragt');
select is((select string_agg(p.number, ',' order by p.number) from public.ma_loan_pieces lp join public.ma_pieces p on p.id = lp.piece_id where lp.loan_id = (pg_temp.loan()).id),
  'S970-1,V970-1', 'kleinste Nummer zuerst (R56)');
select is(pg_temp.free('a2', pg_temp.d('w1'), pg_temp.d('w2')), '1', 'sofort blockiert (R53, US-MA-38 AK4)');
select is(pg_temp.free('a2', pg_temp.d('w2'), pg_temp.d('w3')), '2', 'am Rückgabetag wieder frei');
select is((select m.open_amount + m.open_deposit from public.ma_loan_money(array[(pg_temp.loan()).id]) m), 0::numeric, 'angefragt: kein offener Betrag');
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 1)), p_email => 'PAULA.Probe@example.test') $$, 'P0001', 'MA_PUBLIC_PENDING', 'nur eine offene Anfrage je Adresse (US-MA-44 AK1)');

select ok(body like '%- 1 × LVS 970%- 1 × Schaufel 970%' and body !~ '970-[0-9]' and body not like '%Paula%' and pg_temp.token() is not null,
  'E-Mail mit Material und Link, ohne Nummern und Namen (US-MA-40 AK1)') from public.sc_outbox where occasion_code = 'ma_loan_confirm_request';
select ok(not exists (select 1 from public.ma_loan_requests where encode(token_hash, 'hex') = pg_temp.token()), 'Schlüssel nicht gespeichert');

-- Nichts frei: nächster Mittwoch (US-MA-38 AK2)
select lives_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 1)), p_email => 'peter.test@example.test', p_starts => pg_temp.d('w1'), p_ends => pg_temp.d('w3')) $$, 'zweite Reservierung');
select results_eq($$ select free, next_starts_on from public.ma_public_availability(pg_temp.d('w1'), pg_temp.d('w2')) where material_id::text like '%a2' $$,
  $$ values (0, pg_temp.d('w2')) $$, 'nächster Mittwoch mit derselben Dauer');
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 1)), p_email => 'petra.probe@example.test') $$, 'P0001', 'MA_PUBLIC_TAKEN', 'nicht mehr frei (US-MA-39 AK4)');

-- Bestätigen (US-MA-40) ----------------------------------------------------------------------------------------------
select is(public.ma_public_confirm(t, true), '{"state": "invalid"}', 'ungültiger Link ohne Angaben (AK6)') from unnest(array[null, '', 'x', repeat('0', 64)]) t;
create temp table link970 on commit drop as select pg_temp.token() as token, pg_temp.token('peter.test@example.test') as peter;
select results_eq($$ select r ->> 'state', r ->> 'starts_on', r -> 'items' from (select public.ma_public_confirm(token, false) r from link970) x $$,
  $$ values ('open', pg_temp.v('w1'), '[{"name": "LVS 970", "size": null, "count": 1}, {"name": "Schaufel 970", "size": null, "count": 1}]'::jsonb) $$, 'nur öffnen: Zeitraum und Material');
select is((pg_temp.loan()).status::text, 'requested', 'Öffnen bestätigt nicht (AK2)');
select is(public.ma_public_confirm(token, true) ->> 'state', 'confirmed', 'bestätigt') from link970;
select is((pg_temp.loan()).status::text, 'reserved', 'Ausleihe reserviert');
select is(public.ma_public_confirm(token, c), '{"state": "already"}', 'zweimal: schon bestätigt (AK5)') from link970, unnest(array[true, false]) c;
select is((select count(*)::int from public.sc_outbox where occasion_code = 'ma_loan_confirmed'), 1, 'nur eine zweite E-Mail (AK5)');
select ok(body like '%Ausleihgebühr: 35,00 €%Kaution: 300,00 €%Zusammen: 335,00 €%Sektion Test%DE89 3704 0044 0532 0130 00%'
              and body like '%' || (pg_temp.loan()).reference || '%mittwochs in der Geschäftsstelle%https://example.org/a%geschaeftsstelle@dav-leipzig.de%',
  'Beträge, Bankverbindung, Verwendungszweck, Übergabezeit, Absagen (AK3)') from public.sc_outbox where occasion_code = 'ma_loan_confirmed';
select results_eq($$ select open_amount, open_deposit from public.ma_loan_money(array[(pg_temp.loan()).id]) $$, $$ values (35.00, 300.00) $$, 'Beträge wie im Kern berechnet');

-- Bearbeiten im Vereins OS (US-MA-41) --------------------------------------------------------------------------------
create temp table ids970 on commit drop as select (pg_temp.loan()).id as paula, (pg_temp.loan('peter.test@example.test')).id as peter;
grant select on ids970 to authenticated;
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is((select created_by_name from public.ma_loan_labels(array[(select paula from ids970)])), 'Homepage', 'angelegt von: Homepage');
select results_eq($$ select distinct loan_id = (select peter from ids970), borrower_label, is_requested, confirm_by is not null
                       from public.ma_occupancy(pg_temp.d('w1'), pg_temp.d('w1')) order by 1 $$,
  $$ values (false, 'Paula Probe', false, false), (true, 'Paula Probe', true, true) $$, 'Belegungsplan: angefragt mit Ablaufzeit (AK4)');
select throws_ok(format(q, (select peter from ids970)), 'P0001', 'MA_LOAN_LOCKED', 'angefragt gesperrt: ' || q)
  from unnest(array['select public.ma_confirm_receipt(%L, ''fee'', public.ma_today())', 'select public.ma_issue_loan(%L, public.ma_today(), ''{}'')',
                    'select public.ma_set_issue_day(%L, public.ma_today())', 'select public.ma_set_loan_amounts(%L, 1, ''x'', null, null)']) q;
select is((select not_collected + issue_today from public.ma_loan_todo()), 0, 'Aufgaben ohne Anfragen');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select results_eq($$ select distinct borrower_label, is_requested, confirm_by from public.ma_occupancy(pg_temp.d('w1'), pg_temp.d('w1')) $$,
  $$ values (null::text, null::boolean, null::timestamptz) $$, 'MA lesen sieht nur „belegt“ (AK5)');
select is((select count(*)::int from public.ma_loans), 0, 'MA lesen sieht keine Ausleihen');

-- Absagen
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_cancel_loan((select paula from ids970), ' ', true) $$, 'P0001', 'MA_REASON_REQUIRED', 'mit E-Mail ist der Grund Pflicht');
select lives_ok($$ select public.ma_cancel_loan((select paula from ids970), 'Mitgliedschaft fehlt', true) $$, 'bestätigte Reservierung absagen (AK3)');
select lives_ok($$ select public.ma_cancel_loan((select peter from ids970), null) $$, 'Anfrage absagen (AK4)');
select pg_temp.as_owner();
select ok(body like '%Grund: Mitgliedschaft fehlt%', 'E-Mail mit Grund') from public.sc_outbox where occasion_code = 'ma_loan_cancelled';
select is((select count(*)::int from public.sc_outbox where occasion_code = 'ma_loan_cancelled'), 1, 'keine E-Mail zur Anfrage (A73)');
select is((select count(*)::int from public.ma_loans where id = (select peter from ids970)) + (select count(*)::int from public.sc_outbox where recipient_email = 'peter.test@example.test'),
  0, 'abgesagte Anfrage: alle Angaben gelöscht, auch im Postausgang (A73)');
select is(public.ma_public_confirm(peter, true), '{"state": "cancelled"}', 'Link: abgesagt') from link970;
select is(pg_temp.free('a2', pg_temp.d('w1'), pg_temp.d('w2')), '2', 'Material wieder frei');

-- Ablauf (R54, US-MA-40 AK4, US-MA-44 AK4) ---------------------------------------------------------------------------
select lives_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 2)), p_email => 'heidi@example.test', p_key => 'b') $$, 'neue Anfrage');
insert into link970 select pg_temp.token('heidi@example.test');
update public.ma_loans set confirm_by = now() + interval '1 second' where status = 'requested';
select is(public.ma_expire_requests(), 0, 'kurz vor Ablauf bleibt sie');
update public.ma_loans set confirm_by = now() where status = 'requested';
select is(public.ma_public_confirm(token, true), '{"state": "expired"}', 'nach 24 Stunden nicht mehr bestätigbar, auch vor dem Aufräumen') from link970 where peter is null;
select is(pg_temp.free('a2', pg_temp.d('w1'), pg_temp.d('w2')), '2', 'Ansehen räumt Abgelaufenes auf, Material frei');
select is((select count(*)::int from public.ma_loans where borrower_email = 'heidi@example.test') + (select count(*)::int from public.sc_outbox where recipient_email = 'heidi@example.test')
          + (select count(*)::int from public.ma_loan_mails lm where not exists (select 1 from public.ma_loans l where l.id = lm.loan_id)), 0, 'Name, Adresse und Mitgliedsnummer gelöscht, auch im Postausgang');
select is(public.ma_public_confirm(token, true), '{"state": "expired"}', 'Link: abgelaufen') from link970 where peter is null;
update public.ma_loan_requests set state_changed_at = now() - interval '31 days' where state = 'expired';
insert into public.ma_public_hits (key_hash, hit_at) values (repeat('d', 64), now() - interval '25 hours');
select is(public.ma_expire_requests(), 0, 'Aufräumen');
select is(public.ma_public_confirm(token, true), '{"state": "invalid"}', 'nach 30 Tagen ist auch der Eintrag weg') from link970 where peter is null;
select is((select count(*)::int from public.ma_public_hits where key_hash = repeat('d', 64)), 0, 'Anschluss nach 24 Stunden gelöscht');

-- Schutz vor Missbrauch (US-MA-44 AK2, A70) --------------------------------------------------------------------------
delete from public.ma_public_hits where true;
select lives_ok(format($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'k%s@example.test', p_key => 'c') $$, n), 'Reservierung ' || n || ' je Anschluss')
  from generate_series(1, 3) n;
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'k4@example.test', p_key => 'c') $$, 'P0001', 'MA_PUBLIC_BUSY', 'die vierte in einer Stunde nicht');
update public.ma_public_hits set hit_at = now() - interval '61 minutes' where key_hash = repeat('c', 64);
select lives_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'k4@example.test', p_key => 'c') $$, 'nach einer Stunde wieder');
select lives_ok(format($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'm%s@example.test', p_key => %L) $$, n, to_hex(n % 16)), 'offene Anfrage ' || n + 4)
  from generate_series(1, 16) n where n <> 12;
select lives_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'm12@example.test', p_key => 'e') $$, 'die zwanzigste');
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a3', 1, 'b1')), p_email => 'n1@example.test', p_key => 'f') $$, 'P0001', 'MA_PUBLIC_BUSY', 'höchstens 20 offene Anfragen');
delete from public.ma_loans where status = 'requested';

-- Ausgeschaltet (US-MA-43 AK4)
update public.ma_settings set public_enabled = false where id;
select ok(public.ma_public_catalog() ->> 'enabled' = 'false' and jsonb_array_length(public.ma_public_catalog() -> 'materials') = 3, 'ausgeschaltet: Material sichtbar, nicht reservierbar');
select throws_ok($$ select pg_temp.reserve(jsonb_build_array(pg_temp.item('a2', 1)), p_email => 'x@example.test') $$, 'P0001', 'MA_PUBLIC_OFF', 'ausgeschaltet');

-- Löschung der Mitgliedsnummer nach 6 Monaten
update public.ma_loans set starts_on = starts_on - 400, ends_on = ends_on - 400 where id = (select paula from ids970);
select lives_ok('select public.ma_daily()', 'täglicher Lauf');
select results_eq($$ select borrower_name, borrower_email, member_number, anonymized_at is not null from public.ma_loans where id = (select paula from ids970) $$,
  $$ values (null::text, null::text, null::text, true) $$, 'Mitgliedsnummer mit den Personendaten gelöscht');

select * from finish();
rollback;
