-- Materialausleihe Iteration 1b (spec.md MA Teil C, C2–C5.1, C5.3): Struktur, Rechte, Gebühr und Kaution, Beträge von Hand,
-- Eingänge, Ausgabe, Verlängern, Einstellungen. Erwartungswerte aus der Spec hergeleitet, unabhängig von der Umsetzung.
-- Seed: b…02 Geschäftsstelle (verwalten), b…03 Vorstand (lesen).
-- Im Test angelegt: e…951 Mia Test (Vorlage Materialausleihe, bearbeiten), c…952 Erik Ehrenamt (Aktiver).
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
create function pg_temp.mia() returns void language sql as $$ select pg_temp.as_user('e0000000-0000-4000-8000-000000000951') $$;
create function pg_temp.gerd() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-4000-8000-000000000002') $$;
create function pg_temp.vorstand() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-4000-8000-000000000003') $$;
create function pg_temp.d(p_days int) returns date language sql as $$ select public.ma_today() + p_days $$;

insert into public.ea_persons (id, first_name, last_name, preferred_name, kind) values
  ('c0000000-0000-4000-8000-000000000951', 'Maria', 'Test', 'Mia', 'human'),
  ('c0000000-0000-4000-8000-000000000952', 'Erik', 'Ehrenamt', null, 'human');
update public.ea_persons set volunteer_status = 'active', volunteer_status_since = '2024-01-01'
 where id = 'c0000000-0000-4000-8000-000000000952';
insert into public.ad_accesses (person_id, login_email) values
  ('c0000000-0000-4000-8000-000000000951', 'mia.test950@dav-leipzig.de');
insert into auth.users (id, email, encrypted_password, aud, role) values
  ('e0000000-0000-4000-8000-000000000951', 'mia.test950@dav-leipzig.de', '', 'authenticated', 'authenticated');
update public.ad_accesses set status = 'active' where person_id = 'c0000000-0000-4000-8000-000000000951';
insert into public.ad_template_assignments (person_id, template_id)
select 'c0000000-0000-4000-8000-000000000951', id from public.ad_templates where name = 'Materialausleihe';

create temp table ma_ids (key text primary key, id uuid) on commit drop;
grant all on ma_ids to authenticated;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from ma_ids where key = p_key $$;
create function pg_temp.piece(p_key text, p_number int) returns uuid language sql as $$
  select p.id from public.ma_pieces p where p.material_id = pg_temp.id(p_key) and p.number = p_key || '-' || p_number
$$;
-- Paulas Stücke: LVS-Gerät, Lawinenschaufel, Lawinensonde (zusammen Gebühr 45 €, Kaution 360 €)
create function pg_temp.trio(p_number int) returns uuid[] language sql as $$
  select array[pg_temp.piece('lvs', p_number), pg_temp.piece('ls', p_number), pg_temp.piece('so', p_number)]
$$;
create function pg_temp.pieces(p_key text) returns uuid[] language sql as $$
  select array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = pg_temp.id(p_key) order by 1)
$$;
-- Zeitraum als Eigentümer verschieben (Ausleihe und Stücke), danach wieder Mia
create function pg_temp.shift(p_key text, p_a int, p_b int) returns void language plpgsql as $$
begin
  perform pg_temp.as_owner();
  update public.ma_loans set starts_on = pg_temp.d(p_a), ends_on = pg_temp.d(p_b) where id = pg_temp.id(p_key);
  update public.ma_loan_pieces set starts_on = pg_temp.d(p_a), ends_on = pg_temp.d(p_b) where loan_id = pg_temp.id(p_key);
  perform pg_temp.mia();
end $$;
create function pg_temp.save(p_id uuid, p_kind text, p_a int, p_b int, p_pieces uuid[]) returns uuid language plpgsql as $$
begin
  return public.ma_save_loan(p_id, p_kind::public.ma_borrower_kind,
    case when p_kind = 'active' then 'c0000000-0000-4000-8000-000000000952'::uuid end,
    case when p_kind <> 'active' then 'Paula Probe' end, case when p_kind <> 'active' then 'paula.probe@example.test' end,
    pg_temp.d(p_a), pg_temp.d(p_b), p_pieces, null);
end $$;
-- Reservierung unter einem Schlüssel anlegen; beginnt sie in der Vergangenheit, wird sie dorthin verschoben
create function pg_temp.mk(p_key text, p_kind text, p_a int, p_b int, p_pieces uuid[]) returns void language plpgsql as $$
begin
  if p_a >= 0 then
    insert into ma_ids values (p_key, pg_temp.save(null, p_kind, p_a, p_b, p_pieces));
  else
    insert into ma_ids values (p_key, pg_temp.save(null, p_kind, 400, 400 + p_b - p_a, p_pieces));
    perform pg_temp.shift(p_key, p_a, p_b);
  end if;
end $$;
-- Eingänge bestätigen, soweit bei dieser Art etwas zu zahlen ist
create function pg_temp.pay(p_key text) returns void language plpgsql as $$
declare
  v_kind text;
begin
  select borrower_kind::text into v_kind from public.ma_loans where id = pg_temp.id(p_key);
  if v_kind <> 'active' then
    perform public.ma_confirm_receipt(pg_temp.id(p_key), 'fee', pg_temp.d(0));
  end if;
  if v_kind = 'member' then
    perform public.ma_confirm_receipt(pg_temp.id(p_key), 'deposit', pg_temp.d(0));
  end if;
end $$;
create function pg_temp.issue(p_key text, p_on int) returns void language plpgsql as $$
begin
  perform public.ma_issue_loan(pg_temp.id(p_key), pg_temp.d(p_on), pg_temp.pieces(p_key));
end $$;
-- bezahlte und am Ausgabedatum ausgegebene Ausleihe
create function pg_temp.out(p_key text, p_kind text, p_a int, p_b int, p_pieces uuid[]) returns void language plpgsql as $$
begin
  perform pg_temp.mk(p_key, p_kind, p_a, p_b, p_pieces);
  perform pg_temp.pay(p_key);
  perform pg_temp.issue(p_key, p_a);
end $$;
-- Rücknahme; p_over = {"Nummer": ["Zustand", "Bemerkung"]}, alle übrigen Stücke unverändert
create function pg_temp.ret(p_key text, p_on int, p_over jsonb default '{}', p_late numeric default null, p_reason text default null)
returns void language plpgsql as $$
begin
  perform public.ma_return_loan(pg_temp.id(p_key), pg_temp.d(p_on),
    (select jsonb_agg(jsonb_build_object('piece_id', p.id, 'condition', p_over -> p.number ->> 0, 'note', p_over -> p.number ->> 1))
       from public.ma_pieces p where p.id = any (pg_temp.pieces(p_key))), p_late, p_reason);
end $$;
-- Ausgewählte Spalten als JSON; Zahlen vergleichen sich darin unabhängig von Nachkommastellen
create function pg_temp.pick(p_row jsonb, p_cols text[]) returns jsonb language sql as $$
  select jsonb_object_agg(c, p_row -> c) from unnest(p_cols) c
$$;
create function pg_temp.fin(p_key text, variadic p_cols text[]) returns jsonb language plpgsql as $$
declare
  v jsonb;
begin
  select to_jsonb(f) into v from public.ma_loan_finance(array[pg_temp.id(p_key)]) f;
  return pg_temp.pick(v, p_cols);
exception when others then
  return jsonb_build_object('fehler', sqlerrm);
end $$;
create function pg_temp.loan(p_key text, variadic p_cols text[]) returns jsonb language sql as $$
  select pg_temp.pick(to_jsonb(l), p_cols) from public.ma_loans l where l.id = pg_temp.id(p_key)
$$;
-- Ergebnis eines Ausdrucks als JSON; ein Fehler bricht die Datei nicht ab
create function pg_temp.val(p_sql text) returns jsonb language plpgsql as $$
declare
  v jsonb;
begin
  execute 'select to_jsonb((' || p_sql || '))' into v;
  return v;
exception when others then
  return jsonb_build_object('fehler', sqlerrm);
end $$;
-- Fehlercode und Einzelheiten
create function pg_temp.err(p_sql text) returns jsonb language plpgsql as $$
declare
  v text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v = pg_exception_detail;
  return jsonb_build_object('code', sqlerrm, 'detail', nullif(v, '')::jsonb);
end $$;
create function pg_temp.price(p_key text, p_fee numeric, p_deposit numeric) returns void language plpgsql as $$
begin
  perform pg_temp.as_owner();
  update public.ma_materials set loan_fee = p_fee, deposit = p_deposit where id = pg_temp.id(p_key);
  perform pg_temp.mia();
end $$;

-- Bestand: Preise so, dass Paulas Beispiel aus den Stories stimmt (45,00 € Gebühr, 360,00 € Kaution)
select pg_temp.mia();
insert into ma_ids values ('cat', public.ma_save_category(null, 'Kategorie 950'));
insert into ma_ids
select v.k, public.ma_save_material(null, pg_temp.id('cat'), v.name, null, v.fee, v.deposit, null,
         jsonb_build_array(jsonb_build_object('name', null, 'purchase_price', v.price,
           'numbers', (select jsonb_agg(v.k || '-' || g) from generate_series(1, 60) g))))
  from (values ('lvs', 'LVS 950', 25, 240, null), ('ls', 'Schaufel 950', 10, 60, null), ('so', 'Sonde 950', 10, 60, null),
               ('he', 'Helm 950', 10, null, 40), ('gu', 'Gurt 950', 15, null, null), ('ks', 'Set 950', 10, null, null),
               ('ohne', 'Ohne Gebühr 950', 1, null, null)) v(k, name, fee, deposit, price);
select pg_temp.price('ohne', null, null);

-- Struktur und Rechte (C2.2, C3) ----------------------------------------------------------------------------------------
select is((select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace
            and c.relname in ('ma_loans', 'ma_loan_pieces', 'ma_loan_charges', 'ma_loan_mails', 'ma_settings') and c.relrowsecurity),
  5, 'RLS auf allen Tabellen der Ausleihen');
select is((select count(*)::int from pg_policy where polrelid = ('public.' || t)::regclass and polcmd = 'r'), 1, 'Policy zum Lesen: ' || t)
  from unnest(array['ma_loan_charges', 'ma_loan_mails', 'ma_settings']) t;
select is((select count(*)::int from pg_policy where polrelid = ('public.' || t)::regclass and polcmd <> 'r'), 0, 'keine Schreib-Policy: ' || t)
  from unnest(array['ma_loans', 'ma_loan_charges', 'ma_loan_mails', 'ma_settings']) t;
select ok(not has_table_privilege('anon', 'public.' || t, 'SELECT, INSERT, UPDATE, DELETE'), 'anon hat kein Recht: ' || t)
  from unnest(array['ma_loan_charges', 'ma_loan_mails', 'ma_settings']) t;
select ok(not has_table_privilege('authenticated', 'public.' || t, 'INSERT, UPDATE, DELETE'), 'kein Schreibrecht: ' || t)
  from unnest(array['ma_loans', 'ma_loan_charges', 'ma_loan_mails', 'ma_settings']) t;
select ok(has_table_privilege('authenticated', 'public.' || t, 'SELECT'), 'lesbar über RLS: ' || t)
  from unnest(array['ma_loan_charges', 'ma_loan_mails', 'ma_settings']) t;
create function pg_temp.api() returns text[] language sql as $$
  select array['ma_loan_mail_state', 'ma_loan_quote', 'ma_loan_finance', 'ma_extension_preview', 'ma_loan_todo', 'ma_failed_loans', 'ma_occupancy',
               'ma_loan_labels', 'ma_piece_stats', 'ma_save_loan', 'ma_cancel_loan', 'ma_set_loan_amounts', 'ma_confirm_receipt',
               'ma_undo_receipt', 'ma_set_issue_day', 'ma_issue_loan', 'ma_extend_loan', 'ma_return_loan', 'ma_release_deposit', 'ma_confirm_refund',
               'ma_reset_issue', 'ma_reset_return', 'ma_save_settings', 'ma_save_public_settings', 'ma_set_material_public']
$$;
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f), 1, 'genau eine Funktion: ' || f)
  from unnest(pg_temp.api()) f;
select ok((select bool_and(p.prosecdef and p.proconfig @> array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'EXECUTE'))
             from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f),
          'security definer, search_path leer, aufrufbar: ' || f)
  from unnest(pg_temp.api()) f;
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_%' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  null, 'anon führt keine Funktion aus');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_%' and has_function_privilege('authenticated', p.oid, 'EXECUTE')
              and p.proname <> all (pg_temp.api() || array['ma_active_persons', 'ma_add_pieces', 'ma_delete_category', 'ma_delete_field',
                'ma_delete_material', 'ma_piece_history', 'ma_save_category', 'ma_save_field', 'ma_save_material', 'ma_set_condition',
                'ma_set_dates', 'ma_set_field_value', 'ma_set_photo', 'ma_set_piece_number', 'ma_set_purchase_price', 'ma_today'])),
  null, 'interne Hilfsfunktionen sind nicht aufrufbar');

-- Berechnung für das Formular (C5.1, US-MA-24, US-MA-25 AK1–AK3, AK7) --------------------------------------------------
create function pg_temp.quote(p_kind text, p_days int, p_pieces uuid[]) returns jsonb language plpgsql as $$
begin
  return (select jsonb_build_object('n', count(*), 'fee', sum(q.fee), 'deposit', sum(q.deposit), 'missing', count(*) filter (where q.fee_missing))
            from public.ma_loan_quote(p_kind::public.ma_borrower_kind, pg_temp.d(3), pg_temp.d(3 + p_days), p_pieces) q);
exception when others then
  return jsonb_build_object('fehler', sqlerrm);
end $$;
select is(pg_temp.quote('member', v.days, pg_temp.trio(1)), jsonb_build_object('n', 3, 'fee', v.fee, 'deposit', 360, 'missing', 0),
          'Mitglied, ' || v.days || ' Tage: ' || v.fee || ' €')
  from (values (0, 45), (1, 45), (7, 45), (21, 45), (22, 90), (42, 90), (43, 135)) v(days, fee);
select is(pg_temp.quote('family', v.days, pg_temp.trio(1)), jsonb_build_object('n', 3, 'fee', v.fee, 'deposit', 0, 'missing', 0),
          'Familie zahlt die Gebühr, keine Kaution: ' || v.days || ' Tage')
  from (values (7, 45), (22, 90)) v(days, fee);
select is(pg_temp.quote('active', 43, pg_temp.trio(1)), '{"n": 3, "fee": 0, "deposit": 0, "missing": 0}', 'Aktive:r: weder Gebühr noch Kaution');
select is(pg_temp.quote('member', 7, array[pg_temp.piece('he', 1)]), '{"n": 1, "fee": 10, "deposit": 0, "missing": 0}', 'Kaution leer = 0');
select is(pg_temp.quote('member', 7, array[pg_temp.piece('ohne', 1)]), '{"n": 1, "fee": null, "deposit": 0, "missing": 1}', 'Ausleihgebühr fehlt');
select is(pg_temp.quote('family', 7, array[pg_temp.piece('ohne', 1)]), '{"n": 1, "fee": null, "deposit": 0, "missing": 1}', 'Ausleihgebühr fehlt auch bei Familie');

-- Beträge der reservierten Ausleihe (C5.1, C5.2)
select lives_ok($$ select pg_temp.mk('b1', 'member', 3, 10, pg_temp.trio(1)) $$, 'Reservierung für ein Mitglied');
select is(pg_temp.fin('b1', 'fee_calc', 'fee_due', 'fee_is_manual', 'deposit_calc', 'deposit_due', 'deposit_is_manual', 'fee_missing',
                      'open_amount', 'open_deposit', 'late_fee_preview', 'refund_amount', 'refund_ready', 'deposit_state', 'is_settled'),
  '{"fee_calc": 45, "fee_due": 45, "fee_is_manual": false, "deposit_calc": 360, "deposit_due": 360, "deposit_is_manual": false,
    "fee_missing": false, "open_amount": 45, "open_deposit": 360, "late_fee_preview": 0, "refund_amount": 0, "refund_ready": false,
    "deposit_state": "open", "is_settled": false}', 'Mitglied, 7 Tage: 45 € und 360 € offen');
select lives_ok($$ select pg_temp.mk('b2', 'family', 3, 10, pg_temp.trio(2)) $$, 'Reservierung für Familie einer/eines Aktiven');
select is(pg_temp.loan('b2', 'borrower_kind', 'borrower_name', 'borrower_email', 'person_id'),
  '{"borrower_kind": "family", "borrower_name": "Paula Probe", "borrower_email": "paula.probe@example.test", "person_id": null}',
  'Familie wird mit Name und E-Mail erfasst');
select is(pg_temp.fin('b2', 'fee_due', 'deposit_due', 'open_amount', 'open_deposit', 'deposit_state'),
  '{"fee_due": 45, "deposit_due": 0, "open_amount": 45, "open_deposit": 0, "deposit_state": "none"}', 'Familie: 45 €, keine Kaution');
select throws_ok($$ select public.ma_save_loan(null, 'family', null, 'Frieda Familie', null, pg_temp.d(3), pg_temp.d(4), array[pg_temp.piece('he', 1)], null) $$,
  'P0001', 'MA_BORROWER_REQUIRED', 'Familie: E-Mail ist Pflicht');
select lives_ok($$ select pg_temp.mk('b3', 'active', 3, 10, pg_temp.trio(3)) $$, 'Reservierung für Aktive:n');
select is(pg_temp.fin('b3', 'fee_due', 'deposit_due', 'open_amount', 'open_deposit', 'deposit_state', 'is_settled'),
  '{"fee_due": 0, "deposit_due": 0, "open_amount": 0, "open_deposit": 0, "deposit_state": "none", "is_settled": false}', 'Aktive:r: kostenfrei');
select lives_ok($$ select pg_temp.mk('b4', 'member', 3, 10, array[pg_temp.piece('he', 2), pg_temp.piece('ohne', 2)]) $$, 'Reservierung ohne Ausleihgebühr geht');
select is(pg_temp.fin('b4', 'fee_calc', 'fee_due', 'fee_missing'), '{"fee_calc": null, "fee_due": null, "fee_missing": true}', 'Ausleihgebühr fehlt an der Ausleihe');
select is(pg_temp.val($$ select count(*) from public.ma_loan_finance(array[pg_temp.id('b1'), pg_temp.id('b2'), pg_temp.id('b4')]) $$), '3', 'mehrere Ausleihen auf einmal');
select pg_temp.price('lvs', 30, 250);
select is(pg_temp.fin('b1', 'fee_due', 'deposit_due'), '{"fee_due": 50, "deposit_due": 370}', 'reserviert: neuer Preis gilt sofort (R36)');
select pg_temp.price('lvs', 25, 240);

-- Beträge von Hand (US-MA-25 AK4–AK6, C5.1, A38, A51) -------------------------------------------------------------------
select lives_ok($$ select pg_temp.mk('h1', 'member', 3, 10, array[pg_temp.piece('gu', 1), pg_temp.piece('ks', 1), pg_temp.piece('he', 3)]) $$, 'Komplettset reserviert');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), 25, null, null, null) $$, 'P0001', 'MA_REASON_REQUIRED', 'Gebühr ohne Grund');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), 25, '  ', null, null) $$, 'P0001', 'MA_REASON_REQUIRED', 'Gebühr mit leerem Grund');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), -1, 'x', null, null) $$, 'P0001', 'MA_VALUE_INVALID', 'negative Gebühr');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), 25, repeat('x', 501), null, null) $$, 'P0001', 'MA_VALUE_INVALID', 'Grund über 500 Zeichen');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), 25, 'Komplettset', null, null) $$, 'Gebühr von Hand');
select is(pg_temp.fin('h1', 'fee_calc', 'fee_due', 'fee_is_manual', 'open_amount'),
  '{"fee_calc": 35, "fee_due": 25, "fee_is_manual": true, "open_amount": 25}', '35 € berechnet, 25 € von Hand');
select is(pg_temp.loan('h1', 'fee_manual', 'fee_manual_base', 'fee_reason'),
  '{"fee_manual": 25, "fee_manual_base": 35, "fee_reason": "Komplettset"}', 'Betrag, berechneter Betrag und Grund bleiben sichtbar');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('h1'), null, null, null, null) $$, 'wieder berechnen');
select is(pg_temp.fin('h1', 'fee_due', 'fee_is_manual'), '{"fee_due": 35, "fee_is_manual": false}', 'null = wieder berechnet');
select is(pg_temp.loan('h1', 'fee_manual', 'fee_reason'), '{"fee_manual": null, "fee_reason": null}', 'Grund mit geleert');

select is(pg_temp.err($$ select public.ma_set_loan_amounts(pg_temp.id('b1'), null, null, 360.01, 'mehr') $$),
  '{"code": "MA_DEPOSIT_TOO_HIGH", "detail": {"amount": 360}}', 'Kaution höchstens der berechnete Betrag (R39)');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('b1'), null, null, 200, null) $$, 'P0001', 'MA_REASON_REQUIRED', 'Kaution ohne Grund');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('b2'), null, null, 1, 'x') $$, 'P0001', 'MA_DEPOSIT_TOO_HIGH', 'Familie: keine Kaution von Hand');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('b1'), 40, 'Kulanz', 200, 'langjährig') $$, 'Gebühr und Kaution von Hand');
select is(pg_temp.fin('b1', 'fee_due', 'deposit_calc', 'deposit_due', 'deposit_is_manual', 'open_deposit'),
  '{"fee_due": 40, "deposit_calc": 360, "deposit_due": 200, "deposit_is_manual": true, "open_deposit": 200}', 'Kaution 200 € statt 360 €');
select lives_ok($$ select pg_temp.save(pg_temp.id('b1'), 'member', 5, 12, pg_temp.trio(1)) $$, 'verschoben, gleiche Dauer');
select is(pg_temp.fin('b1', 'fee_due', 'deposit_due'), '{"fee_due": 40, "deposit_due": 200}', 'Beträge von Hand bleiben bei gleicher Dauer (A51)');
select lives_ok($$ select pg_temp.save(pg_temp.id('b1'), 'member', 5, 26, pg_temp.trio(1)) $$, 'länger, aber noch 21 Tage');
select is(pg_temp.fin('b1', 'fee_due', 'deposit_due'), '{"fee_due": 40, "deposit_due": 200}', 'Beträge von Hand bleiben bei gleichem berechneten Betrag');
select lives_ok($$ select pg_temp.save(pg_temp.id('b1'), 'member', 5, 27, pg_temp.trio(1)) $$, 'auf 22 Tage verlängert');
select is(pg_temp.fin('b1', 'fee_due', 'fee_is_manual', 'deposit_due', 'deposit_is_manual'),
  '{"fee_due": 90, "fee_is_manual": false, "deposit_due": 200, "deposit_is_manual": true}',
  'Gebühr von Hand verfällt, die Kaution bleibt (ihr berechneter Betrag ist gleich)');
select is(pg_temp.loan('b1', 'fee_manual', 'fee_manual_base', 'fee_reason'), '{"fee_manual": null, "fee_manual_base": null, "fee_reason": null}', 'verfallener Betrag ist geleert');
select lives_ok($$ select pg_temp.save(pg_temp.id('b1'), 'member', 5, 12, array[pg_temp.piece('lvs', 1), pg_temp.piece('ls', 1)]) $$, 'ein Stück weniger');
select is(pg_temp.fin('b1', 'fee_due', 'deposit_due', 'deposit_is_manual'), '{"fee_due": 35, "deposit_due": 300, "deposit_is_manual": false}', 'andere Stücke: Kaution von Hand verfällt');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('b1'), 30, 'Kulanz', null, null) $$, 'Gebühr wieder von Hand');
select lives_ok($$ select pg_temp.save(pg_temp.id('b1'), 'active', 5, 12, array[pg_temp.piece('lvs', 1), pg_temp.piece('ls', 1)]) $$, 'andere Art');
select is(pg_temp.fin('b1', 'fee_due', 'deposit_due', 'fee_is_manual'), '{"fee_due": 0, "deposit_due": 0, "fee_is_manual": false}', 'andere Art: Betrag von Hand verfällt');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('b2'), 30, 'Kulanz', null, null) $$, 'Familie: Gebühr von Hand');
select pg_temp.price('lvs', 30, 240);
select is(pg_temp.fin('b2', 'fee_calc', 'fee_due', 'fee_is_manual'), '{"fee_calc": 50, "fee_due": 50, "fee_is_manual": false}', 'neuer Preis: Betrag von Hand gilt nicht mehr (C5.1)');
select pg_temp.price('lvs', 25, 240);

-- Eingänge (C2.3, US-MA-26 AK11) ----------------------------------------------------------------------------------------
select lives_ok($$ select pg_temp.mk('e1', 'member', 3, 10, pg_temp.trio(4)) $$, 'Reservierung für Eingänge');
select throws_ok($$ select public.ma_confirm_receipt(pg_temp.id('e1'), 'fee', pg_temp.d(1)) $$, 'P0001', 'MA_DATE_FUTURE', 'Eingang morgen');
select throws_ok($$ select public.ma_confirm_receipt(pg_temp.id('e1'), 'x', pg_temp.d(0)) $$, 'P0001', 'MA_VALUE_INVALID', 'unbekannte Art des Eingangs');
select throws_ok($$ select public.ma_confirm_receipt(gen_random_uuid(), 'fee', pg_temp.d(0)) $$, 'P0001', 'MA_NOT_FOUND', 'Eingang: unbekannte Ausleihe');
select throws_ok($$ select public.ma_confirm_receipt(pg_temp.id('b4'), 'fee', pg_temp.d(0)) $$, 'P0001', 'MA_FEE_MISSING', 'Eingang ohne Ausleihgebühr');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('e1'), 'fee', pg_temp.d(-5)) $$, 'Gebühr vor 5 Tagen eingegangen');
select is(pg_temp.loan('e1', 'fee_paid', 'fee_paid_on', 'deposit_paid', 'deposit_paid_on'),
  jsonb_build_object('fee_paid', 45, 'fee_paid_on', pg_temp.d(-5), 'deposit_paid', 0, 'deposit_paid_on', null), 'nur die Gebühr ist bestätigt');
select is(pg_temp.fin('e1', 'open_amount', 'open_deposit', 'deposit_state'), '{"open_amount": 0, "open_deposit": 360, "deposit_state": "open"}', 'Kaution noch offen');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('e1'), 'deposit', pg_temp.d(0)) $$, 'Kaution eingegangen');
select is(pg_temp.fin('e1', 'open_amount', 'open_deposit', 'deposit_state', 'refund_amount', 'refund_ready'),
  '{"open_amount": 0, "open_deposit": 0, "deposit_state": "received", "refund_amount": 0, "refund_ready": false}', 'Kaution erhalten, noch nichts zurückzuzahlen');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('e1'), 30, 'Kulanz', null, null) $$, 'Gebühr nach dem Eingang gesenkt');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('e1'), 'fee', pg_temp.d(0)) $$, 'nochmals bestätigt');
select is(pg_temp.loan('e1', 'fee_paid'), '{"fee_paid": 45}', 'Eingang wird nie niedriger als bisher');
select is(pg_temp.fin('e1', 'open_amount'), '{"open_amount": 0}', 'offener Betrag ist mindestens 0');
select lives_ok($$ select public.ma_undo_receipt(pg_temp.id('e1'), 'fee') $$, 'Eingang der Gebühr zurückgenommen');
select is(pg_temp.loan('e1', 'fee_paid', 'fee_paid_on', 'deposit_paid'), '{"fee_paid": 0, "fee_paid_on": null, "deposit_paid": 360}', 'nur die Gebühr zurückgenommen');
select lives_ok($$ select public.ma_undo_receipt(pg_temp.id('e1'), 'deposit') $$, 'Eingang der Kaution zurückgenommen');
select is(pg_temp.loan('e1', 'deposit_paid', 'deposit_paid_on'), '{"deposit_paid": 0, "deposit_paid_on": null}', 'Kaution wieder offen');

-- Ausgabe: Fehler (US-MA-26 AK2, AK5–AK7, C5.3) -------------------------------------------------------------------------
select lives_ok($$ select pg_temp.mk('a1', 'member', 0, 7, pg_temp.trio(5)) $$, 'heute auszugeben');
select throws_ok($$ select pg_temp.issue('a1', 0) $$, 'P0001', 'MA_PAYMENT_MISSING', 'nichts eingegangen');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('a1'), 'fee', pg_temp.d(0)) $$, 'nur Gebühr bestätigt');
select throws_ok($$ select pg_temp.issue('a1', 0) $$, 'P0001', 'MA_PAYMENT_MISSING', 'Kaution fehlt');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('a1'), 'deposit', pg_temp.d(0)) $$, 'Kaution bestätigt');
select throws_ok($$ select pg_temp.issue('a1', 1) $$, 'P0001', 'MA_DATE_FUTURE', 'Ausgabe morgen');
select throws_ok($$ select public.ma_issue_loan(pg_temp.id('a1'), pg_temp.d(0), (pg_temp.trio(5))[1:2]) $$, 'P0001', 'MA_PIECES_UNCHECKED', 'ein Stück nicht abgehakt');
select throws_ok($$ select public.ma_issue_loan(pg_temp.id('a1'), pg_temp.d(0), '{}') $$, 'P0001', 'MA_PIECES_UNCHECKED', 'kein Stück abgehakt');
select throws_ok($$ select public.ma_issue_loan(pg_temp.id('a1'), pg_temp.d(0), null) $$, 'P0001', 'MA_PIECES_UNCHECKED', 'Stücke null');
select throws_ok($$ select public.ma_issue_loan(pg_temp.id('a1'), pg_temp.d(0), (pg_temp.trio(5))[1:2] || pg_temp.piece('so', 6)) $$, 'P0001', 'MA_PIECES_UNCHECKED', 'fremdes Stück statt des eigenen');
select throws_ok($$ select public.ma_issue_loan(gen_random_uuid(), pg_temp.d(0), pg_temp.trio(5)) $$, 'P0001', 'MA_NOT_FOUND', 'unbekannte Ausleihe');
select is(pg_temp.loan('a1', 'status', 'issued_on', 'fee', 'deposit'), '{"status": "reserved", "issued_on": null, "fee": null, "deposit": null}', 'nach allen Fehlern unverändert reserviert');

select lives_ok($$ select pg_temp.mk('a2', 'member', -10, -3, pg_temp.trio(6)); select pg_temp.pay('a2') $$, 'nicht abgeholt, Zeitraum vorbei');
select throws_ok($$ select pg_temp.issue('a2', 0) $$, 'P0001', 'MA_LOAN_EXPIRED', 'Ausgabe nach dem Rückgabedatum');
select lives_ok($$ select pg_temp.issue('a2', -3) $$, 'nachgetragene Ausgabe am Rückgabetag selbst geht');

select lives_ok($$ select pg_temp.mk('a3', 'member', 0, 7, pg_temp.trio(7)); select pg_temp.pay('a3') $$, 'bezahlt, Schaufel wird defekt');
select public.ma_set_condition(array[pg_temp.piece('ls', 7)], 'defective', 'Riss');
select is(pg_temp.err($$ select pg_temp.issue('a3', 0) $$) ->> 'code', 'MA_PIECE_UNAVAILABLE', 'defektes Stück');
select is(pg_temp.err($$ select pg_temp.issue('a3', 0) $$) -> 'detail' ->> 'number', 'ls-7', 'Meldung nennt das defekte Stück');
select public.ma_set_condition(array[pg_temp.piece('ls', 7)], 'retired', 'verbogen');
select throws_ok($$ select pg_temp.issue('a3', 0) $$, 'P0001', 'MA_PIECE_UNAVAILABLE', 'ausgesondertes Stück');
select lives_ok($$ select pg_temp.save(pg_temp.id('a3'), 'member', 0, 7, array[pg_temp.piece('lvs', 7), pg_temp.piece('ls', 8), pg_temp.piece('so', 7)]) $$, 'Stück getauscht');
select lives_ok($$ select pg_temp.issue('a3', 0) $$, 'nach dem Tausch ausgegeben, Eingänge gelten weiter');

select lives_ok($$ select pg_temp.mk('a4', 'member', 5, 12, pg_temp.trio(9)); select pg_temp.pay('a4') $$, 'ab in 5 Tagen reserviert');
select lives_ok($$ select pg_temp.mk('a5', 'active', 2, 4, array[pg_temp.piece('lvs', 9)]) $$, 'Stück vorher anderweitig reserviert');
select is(pg_temp.err($$ select pg_temp.issue('a4', 0) $$),
  jsonb_build_object('code', 'MA_PIECE_TAKEN', 'detail', jsonb_build_object('material', 'LVS 950', 'number', 'lvs-9', 'starts_on', pg_temp.d(2), 'ends_on', pg_temp.d(4))),
  'frühere Ausgabe: Stück im neuen Zeitraum belegt (AK6)');
select lives_ok($$ select public.ma_cancel_loan(pg_temp.id('a5'), null) $$, 'andere Reservierung abgesagt');
select lives_ok($$ select pg_temp.issue('a4', 0) $$, 'frühere Ausgabe, Stücke frei');
select is(pg_temp.loan('a4', 'status', 'issued_on', 'starts_on', 'ends_on', 'fee', 'issued_by'),
  jsonb_build_object('status', 'issued', 'issued_on', pg_temp.d(0), 'starts_on', pg_temp.d(0), 'ends_on', pg_temp.d(12), 'fee', 45,
                     'issued_by', 'e0000000-0000-4000-8000-000000000951'), 'Ausleihe beginnt am tatsächlichen Tag (R47)');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('a4') and starts_on = pg_temp.d(0) and ends_on = pg_temp.d(12) and is_active), 3, 'Stücke ab heute belegt');

select lives_ok($$ select pg_temp.mk('a6', 'member', 0, 7, array[pg_temp.piece('he', 4), pg_temp.piece('ohne', 4)]) $$, 'Ausleihgebühr fehlt');
select is(pg_temp.err($$ select pg_temp.issue('a6', 0) $$), '{"code": "MA_FEE_MISSING", "detail": {"material": "Ohne Gebühr 950"}}', 'Ausgabe gesperrt, Material genannt');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('a6'), 12, 'geschätzt', null, null) $$, 'Betrag von Hand statt fehlender Gebühr');
select lives_ok($$ select pg_temp.pay('a6'); select pg_temp.issue('a6', 0) $$, 'mit Betrag von Hand ausgegeben');
select is(pg_temp.loan('a6', 'fee', 'deposit'), '{"fee": 12, "deposit": 0}', 'Betrag von Hand festgehalten');
select is((select sum(income) from public.ma_loan_charges where loan_id = pg_temp.id('a6')), 12.00, 'Einnahmen verteilt, auch wenn ein Preis fehlt');
select lives_ok($$ select pg_temp.mk('a7', 'active', 0, 7, array[pg_temp.piece('ohne', 5)]); select pg_temp.issue('a7', 0) $$, 'Aktive:r: ohne Ausleihgebühr und ohne Eingang');
select is(pg_temp.loan('a7', 'status', 'fee', 'deposit'), '{"status": "issued", "fee": 0, "deposit": 0}', 'Aktive:r: 0 € festgehalten');
select lives_ok($$ select pg_temp.mk('a8', 'family', 0, 7, pg_temp.trio(10)) $$, 'Familie, heute');
select throws_ok($$ select pg_temp.issue('a8', 0) $$, 'P0001', 'MA_PAYMENT_MISSING', 'Familie: Gebühr muss eingegangen sein');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('a8'), 'fee', pg_temp.d(0)); select pg_temp.issue('a8', 0) $$, 'Familie: ohne Kaution ausgegeben (AK3)');

-- Ausgabe: Ergebnis (US-MA-26 AK1, AK8, AK9, R36)
select lives_ok($$ select pg_temp.issue('a1', 0) $$, 'Paulas Ausleihe ausgegeben');
select is(pg_temp.loan('a1', 'status', 'issued_on', 'issued_by', 'fee', 'deposit', 'fee_paid', 'deposit_paid'),
  jsonb_build_object('status', 'issued', 'issued_on', pg_temp.d(0), 'issued_by', 'e0000000-0000-4000-8000-000000000951', 'fee', 45, 'deposit', 360,
                     'fee_paid', 45, 'deposit_paid', 360), 'Datum, Person und Beträge festgehalten');
select results_eq($$ select split_part(p.number, '-', 1), c.unit_fee, c.fee_calc, c.income from public.ma_loan_charges c
                       join public.ma_pieces p on p.id = c.piece_id where c.loan_id = pg_temp.id('a1') order by 1 $$,
  $$ values ('ls'::text, 10.00, 10.00, 10.00), ('lvs', 25.00, 25.00, 25.00), ('so', 10.00, 10.00, 10.00) $$, 'Beträge je Stück');
select throws_ok($$ select pg_temp.issue('a1', 0) $$, 'P0001', 'MA_LOAN_LOCKED', 'zweiter Klick gibt nicht noch einmal aus');
select throws_ok($$ select pg_temp.save(pg_temp.id('a1'), 'member', 0, 7, pg_temp.trio(5)) $$, 'P0001', 'MA_LOAN_LOCKED', 'ausgegeben: nicht mehr ändern');
select throws_ok($$ select public.ma_cancel_loan(pg_temp.id('a1'), null) $$, 'P0001', 'MA_LOAN_LOCKED', 'ausgegeben: nicht mehr absagen');
select throws_ok($$ select public.ma_undo_receipt(pg_temp.id('a1'), 'fee') $$, 'P0001', 'MA_LOAN_LOCKED', 'ausgegeben: Eingang nicht zurücknehmen');
select pg_temp.price('lvs', 100, 500);
select is(pg_temp.fin('a1', 'fee_due', 'deposit_due', 'open_amount', 'open_deposit'), '{"fee_due": 45, "deposit_due": 360, "open_amount": 0, "open_deposit": 0}', 'feste Beträge trotz neuer Preise');
select is(pg_temp.val($$ public.ma_extension_preview(pg_temp.id('a1'), pg_temp.d(28)) $$), '45', 'Verlängern rechnet mit dem Preis der Ausgabe');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('a1'), pg_temp.d(28)) $$, 'verlängert nach Preisänderung');
select is(pg_temp.loan('a1', 'fee'), '{"fee": 90}', 'Gebühr 90 €, nicht mit dem neuen Preis');
select pg_temp.price('lvs', 25, 240);

-- früher oder später als geplant (A35, A52)
select lives_ok($$ select pg_temp.mk('p1', 'member', 5, 26, pg_temp.trio(11)); select pg_temp.pay('p1') $$, '21 Tage geplant und bezahlt');
select throws_ok($$ select pg_temp.issue('p1', 0) $$, 'P0001', 'MA_PAYMENT_MISSING', 'früher ausgegeben: 26 Tage kosten 90 €, bezahlt sind 45 €');
select lives_ok($$ select pg_temp.save(pg_temp.id('p1'), 'member', 0, 26, pg_temp.trio(11)); select pg_temp.pay('p1'); select pg_temp.issue('p1', 0) $$, 'Beginn auf heute gelegt, Unterschied bestätigt, ausgegeben');
select is(pg_temp.loan('p1', 'fee', 'fee_paid'), '{"fee": 90, "fee_paid": 90}', '26 Tage: 90 €');
select lives_ok($$ select pg_temp.mk('p2', 'member', -3, 19, pg_temp.trio(12)); select pg_temp.pay('p2') $$, '22 Tage geplant, 90 € bezahlt');
select is(pg_temp.loan('p2', 'fee_paid'), '{"fee_paid": 90}', '90 € eingegangen');
select lives_ok($$ select pg_temp.issue('p2', 0) $$, '3 Tage später abgeholt');
select is(pg_temp.loan('p2', 'fee', 'starts_on', 'fee_paid'), jsonb_build_object('fee', 45, 'starts_on', pg_temp.d(0), 'fee_paid', 90), 'Gebühr sinkt auf 45 € (19 Tage)');
select lives_ok($$ select pg_temp.mk('p3', 'member', 0, 7, array[pg_temp.piece('gu', 2), pg_temp.piece('ks', 2), pg_temp.piece('he', 5)]);
  select public.ma_set_loan_amounts(pg_temp.id('p3'), 25, 'Komplettset', null, null); select pg_temp.pay('p3'); select pg_temp.issue('p3', 0) $$, 'Komplettset ausgegeben');
select is(pg_temp.loan('p3', 'fee', 'fee_paid'), '{"fee": 25, "fee_paid": 25}', 'Betrag von Hand gilt bei der Ausgabe');
select is((select sum(income) from public.ma_loan_charges where loan_id = pg_temp.id('p3')), 25.00, 'Anteile ergeben genau den Betrag (A45)');
select ok((select bool_and(abs(income - 25 * fee_calc / 35) <= 0.02) from public.ma_loan_charges where loan_id = pg_temp.id('p3')), 'verteilt im Verhältnis der berechneten Beträge');
select lives_ok($$ select pg_temp.mk('p4', 'member', 0, 7, pg_temp.trio(13));
  select public.ma_set_loan_amounts(pg_temp.id('p4'), null, null, 200, 'langjährig'); select pg_temp.pay('p4'); select pg_temp.issue('p4', 0) $$, 'Kaution 200 € ausgegeben');
select is(pg_temp.loan('p4', 'fee', 'deposit', 'deposit_paid'), '{"fee": 45, "deposit": 200, "deposit_paid": 200}', 'Kaution von Hand festgehalten');
select lives_ok($$ select pg_temp.mk('p5', 'member', -2, 5, pg_temp.trio(14)); select pg_temp.pay('p5');
  select pg_temp.save(pg_temp.id('p5'), 'member', -2, 5, array[pg_temp.piece('lvs', 15), pg_temp.piece('ls', 14), pg_temp.piece('so', 14)]) $$, 'nicht abgeholt: Tausch ohne neuen Zeitraum (C5.3)');
select lives_ok($$ select pg_temp.issue('p5', -1) $$, 'Ausgabe mit gestrigem Datum nachgetragen (A34)');
select is(pg_temp.loan('p5', 'issued_on', 'starts_on'), jsonb_build_object('issued_on', pg_temp.d(-1), 'starts_on', pg_temp.d(-1)), 'gestern ausgegeben');

-- Ausgabe vor dem geplanten Beginn nachtragen, Gebühr steigt (R47): Beginn setzen, Rest bestätigen, ausgeben
select lives_ok($$ select pg_temp.mk('n1', 'member', 2, 20, pg_temp.trio(58)); select public.ma_set_loan_amounts(pg_temp.id('n1'), 40, 'Kulanz', null, null);
  select pg_temp.pay('n1') $$, '18 Tage geplant, 40 € von Hand, bezahlt');
select throws_ok($$ select pg_temp.issue('n1', -2) $$, 'P0001', 'MA_PAYMENT_MISSING', 'vorgestern ausgegeben: 22 Tage kosten 90 €');
select throws_ok($$ select public.ma_set_issue_day(pg_temp.id('n1'), pg_temp.d(1)) $$, 'P0001', 'MA_DATE_FUTURE', 'Beginn nicht in der Zukunft');
select throws_ok($$ select public.ma_set_issue_day(pg_temp.id('n1'), null) $$, 'P0001', 'MA_VALUE_INVALID', 'Beginn ist Pflicht');
select throws_ok($$ select public.ma_set_issue_day(gen_random_uuid(), pg_temp.d(0)) $$, 'P0001', 'MA_NOT_FOUND', 'Beginn: unbekannte Ausleihe');
select lives_ok($$ select public.ma_set_issue_day(pg_temp.id('n1'), pg_temp.d(-2)) $$, 'Beginn auf vorgestern gesetzt');
select is(pg_temp.loan('n1', 'status', 'starts_on', 'fee_manual', 'fee_paid'), jsonb_build_object('status', 'reserved', 'starts_on', pg_temp.d(-2), 'fee_manual', null, 'fee_paid', 40), 'weiter reserviert, Betrag von Hand verfallen, Eingang bleibt');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('n1') and starts_on = pg_temp.d(-2)), 3, 'Stücke ab vorgestern belegt');
select is(pg_temp.fin('n1', 'fee_due', 'open_amount'), '{"fee_due": 90, "open_amount": 50}', '50 € sind noch offen');
select lives_ok($$ select pg_temp.pay('n1'); select pg_temp.issue('n1', -2) $$, 'Rest bestätigt und nachgetragen');
select is(pg_temp.loan('n1', 'status', 'issued_on', 'fee', 'fee_paid'), jsonb_build_object('status', 'issued', 'issued_on', pg_temp.d(-2), 'fee', 90, 'fee_paid', 90), 'mit 90 € ausgegeben');
select throws_ok($$ select public.ma_set_issue_day(pg_temp.id('n1'), pg_temp.d(-3)) $$, 'P0001', 'MA_LOAN_LOCKED', 'nach der Ausgabe bleibt der Beginn');
select lives_ok($$ select pg_temp.mk('n2', 'member', 21, 30, pg_temp.trio(58)) $$, 'Anschluss mit denselben Stücken');
select is(pg_temp.err($$ select public.ma_set_issue_day(pg_temp.id('n2'), pg_temp.d(0)) $$) ->> 'code', 'MA_PIECE_TAKEN', 'Stücke in der Zeit davor belegt');
select lives_ok($$ select pg_temp.mk('n3', 'member', -9, -3, pg_temp.trio(59)) $$, 'nicht abgeholt, Zeitraum vorbei');
select throws_ok($$ select public.ma_set_issue_day(pg_temp.id('n3'), pg_temp.d(-2)) $$, 'P0001', 'MA_LOAN_EXPIRED', 'Beginn nicht nach der Rückgabe');

-- Gebühr nach der Ausgabe ändern (C2.3)
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('p4'), 30, 'Kulanz', 50, 'wird nicht beachtet') $$, 'Gebühr nach der Ausgabe');
select is(pg_temp.fin('p4', 'fee_due', 'deposit_due', 'open_amount'), '{"fee_due": 30, "deposit_due": 200, "open_amount": 0}', 'nur die Gebühr ändert sich');
select is((select sum(income) from public.ma_loan_charges where loan_id = pg_temp.id('p4')), 30.00, 'Einnahmen folgen der geänderten Gebühr');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('p4'), 20, null, null, null) $$, 'P0001', 'MA_REASON_REQUIRED', 'auch nach der Ausgabe mit Grund');
select lives_ok($$ select public.ma_set_loan_amounts(pg_temp.id('p4'), null, null, null, null) $$, 'nach der Ausgabe wieder berechnet');
select is(pg_temp.fin('p4', 'fee_due', 'deposit_due'), '{"fee_due": 45, "deposit_due": 200}', 'berechnete Gebühr gilt wieder, Kaution bleibt');

-- Verlängern (US-MA-27) -------------------------------------------------------------------------------------------------
select lives_ok($$ select pg_temp.out('v1', 'member', -5, 2, pg_temp.trio(16)) $$, 'vor 5 Tagen ausgegeben');
select is(pg_temp.val($$ public.ma_extension_preview(pg_temp.id('v1'), pg_temp.d(16)) $$), '0', 'bis 21 Tage keine weiteren Kosten');
select is(pg_temp.val($$ public.ma_extension_preview(pg_temp.id('v1'), pg_temp.d(17)) $$), '45', 'ab 22 Tagen zusätzlich 45 €');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(16)) $$, 'auf 21 Tage verlängert (AK1)');
select is(pg_temp.loan('v1', 'status', 'ends_on', 'fee'), jsonb_build_object('status', 'issued', 'ends_on', pg_temp.d(16), 'fee', 45), 'Gebühr bleibt 45 €');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('v1') and ends_on = pg_temp.d(16)), 3, 'Stücke bis zum neuen Datum belegt');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(23)) $$, 'auf 28 Tage verlängert (AK2)');
select is(pg_temp.fin('v1', 'fee_due', 'open_amount'), '{"fee_due": 90, "open_amount": 45}', 'zusätzliche 45 € sind offen');
select is((select sum(income) from public.ma_loan_charges where loan_id = pg_temp.id('v1')), 90.00, 'Einnahmen je Stück wachsen mit');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('v1'), 'fee', pg_temp.d(0)) $$, 'zusätzlicher Eingang bestätigt');
select is(pg_temp.loan('v1', 'fee_paid'), '{"fee_paid": 90}', '90 € eingegangen');
select throws_ok($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(23)) $$, 'P0001', 'MA_DATE_ORDER', 'gleiches Datum');
select throws_ok($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(10)) $$, 'P0001', 'MA_DATE_ORDER', 'früheres Datum');
select lives_ok($$ select pg_temp.mk('v2', 'active', 30, 35, array[pg_temp.piece('lvs', 16)]) $$, 'LVS danach reserviert');
select is(pg_temp.err($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(31)) $$),
  jsonb_build_object('code', 'MA_PIECE_TAKEN', 'detail', jsonb_build_object('material', 'LVS 950', 'number', 'lvs-16', 'starts_on', pg_temp.d(30), 'ends_on', pg_temp.d(35))),
  'Stück danach belegt, Meldung nennt Stück und Zeitraum (AK3)');
select is(pg_temp.loan('v1', 'ends_on', 'fee'), jsonb_build_object('ends_on', pg_temp.d(23), 'fee', 90), 'abgelehnt: nichts geändert');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('v1'), pg_temp.d(30)) $$, 'bis zum Ausgabetag der nächsten Ausleihe geht');
select lives_ok($$ select pg_temp.out('v3', 'member', -7, 0, pg_temp.trio(17)) $$, 'Rückgabe heute');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('v3'), pg_temp.d(7)) $$, 'am Rückgabetag geht es noch (A39)');
select lives_ok($$ select pg_temp.out('v4', 'member', -8, -1, pg_temp.trio(18)) $$, 'seit gestern überfällig');
select throws_ok($$ select public.ma_extend_loan(pg_temp.id('v4'), pg_temp.d(7)) $$, 'P0001', 'MA_LOAN_OVERDUE', 'überfällig: nicht mehr verlängern (AK4)');
select throws_ok($$ select public.ma_extend_loan(pg_temp.id('b2'), pg_temp.d(20)) $$, 'P0001', 'MA_LOAN_LOCKED', 'reserviert: nicht verlängern');
select throws_ok($$ select public.ma_extend_loan(gen_random_uuid(), pg_temp.d(20)) $$, 'P0001', 'MA_NOT_FOUND', 'unbekannte Ausleihe verlängern');
select is(pg_temp.val($$ public.ma_extension_preview(pg_temp.id('p3'), pg_temp.d(22)) $$), '35', 'Vorschau rechnet mit den berechneten Beträgen');
select lives_ok($$ select public.ma_extend_loan(pg_temp.id('p3'), pg_temp.d(22)) $$, 'Ausleihe mit Betrag von Hand verlängert');
select is(pg_temp.fin('p3', 'fee_due', 'open_amount'), '{"fee_due": 60, "open_amount": 35}', 'Betrag von Hand bleibt: 25 € + 35 €');
select is((select sum(income) from public.ma_loan_charges where loan_id = pg_temp.id('p3')), 60.00, 'Einnahmen ergeben die ganze Gebühr');

-- Rechte (C3, US-MA-25 AK8, US-MA-26 AK10) ------------------------------------------------------------------------------
create function pg_temp.calls() returns setof text language sql as $$
  select unnest(array[
    $q$ select public.ma_loan_quote('member', pg_temp.d(0), pg_temp.d(1), '{}') $q$,
    $q$ select public.ma_loan_finance(array[pg_temp.id('a1')]) $q$,
    $q$ select public.ma_extension_preview(pg_temp.id('a1'), pg_temp.d(40)) $q$,
    $q$ select public.ma_loan_todo() $q$,
    $q$ select public.ma_failed_loans() $q$,
    $q$ select public.ma_loan_labels(array[pg_temp.id('a1')]) $q$,
    $q$ select pg_temp.save(null, 'family', 1, 2, array[pg_temp.piece('he', 60)]) $q$,
    $q$ select public.ma_cancel_loan(pg_temp.id('b2'), null) $q$,
    $q$ select public.ma_set_loan_amounts(pg_temp.id('b2'), 1, 'x', null, null) $q$,
    $q$ select public.ma_confirm_receipt(pg_temp.id('b2'), 'fee', pg_temp.d(0)) $q$,
    $q$ select public.ma_undo_receipt(pg_temp.id('b2'), 'fee') $q$,
    $q$ select public.ma_issue_loan(pg_temp.id('b2'), pg_temp.d(0), pg_temp.trio(2)) $q$,
    $q$ select public.ma_extend_loan(pg_temp.id('a1'), pg_temp.d(40)) $q$,
    $q$ select public.ma_return_loan(pg_temp.id('a1'), pg_temp.d(0), '[]', null, null) $q$,
    $q$ select public.ma_release_deposit(pg_temp.id('a1'), 0, null) $q$,
    $q$ select public.ma_confirm_refund(pg_temp.id('a1'), pg_temp.d(0)) $q$,
    $q$ select public.ma_reset_issue(pg_temp.id('a1')) $q$,
    $q$ select public.ma_reset_return(pg_temp.id('a1')) $q$,
    $q$ select public.ma_save_settings(1, 'x', 'x@example.test') $q$])
$$;
select isnt((select count(*)::int from public.ma_loan_charges), 0, 'bearbeiten: Beträge je Stück lesbar');
select is((select count(*)::int from public.ma_settings), 1, 'bearbeiten: Einstellungen lesbar');
select throws_ok($$ select public.ma_save_settings(1, 'x', 'x@example.test') $$, 'P0001', 'MA_FORBIDDEN', 'bearbeiten: Einstellungen nicht ändern');
select throws_ok($$ insert into public.ma_settings (id) values (true) $$, '42501', null, 'Einstellungen nicht direkt schreiben');
select throws_ok($$ update public.ma_loans set fee = 0 where id = pg_temp.id('a1') $$, '42501', null, 'Beträge nicht direkt ändern');
select throws_ok($$ insert into public.ma_loan_mails (loan_id, reference_on, step, result) values (pg_temp.id('a1'), pg_temp.d(0), 'overdue_1', 'queued') $$, '42501', null, 'Erinnerungen nicht direkt schreiben');
select pg_temp.vorstand();
select is((select count(*)::int from public.ma_loans), 0, 'lesen: keine Ausleihen, keine Beträge');
select is((select count(*)::int from public.ma_loan_charges), 0, 'lesen: keine Beträge je Stück');
select is((select count(*)::int from public.ma_settings), 0, 'lesen: keine Einstellungen');
select is((select count(*)::int from public.ma_loan_mails), 0, 'lesen: keine Erinnerungen');
select throws_ok(c, 'P0001', 'MA_FORBIDDEN', 'lesen:' || c) from pg_temp.calls() c;
select pg_temp.as_user('00000000-0000-4000-8000-0000000009ff');
select throws_ok(c, 'P0001', 'MA_FORBIDDEN', 'ohne MA:' || c) from pg_temp.calls() c;
select is((select count(*)::int from public.ma_settings), 0, 'ohne MA: keine Einstellungen');

-- Einstellungen (A54, US-MA-35 AK1)
select pg_temp.as_owner();
select is((select to_jsonb(s) - 'id' from public.ma_settings s),
  '{"late_fee_rate": 5, "handover_text": "mittwochs in der Geschäftsstelle", "office_email": "geschaeftsstelle@dav-leipzig.de",
    "public_enabled": false, "public_lead_days": 3, "public_max_weeks": 6, "public_closed_days": [],
    "bank_recipient": null, "bank_iban": null, "rules_url": null, "privacy_url": null}', 'Startwerte');
select throws_ok($$ insert into public.ma_settings (id) values (false) $$, '23514', null, 'nur eine Zeile');
select pg_temp.gerd();
select throws_ok($$ select public.ma_save_settings(5, 'mittwochs', 'keine-adresse') $$, 'P0001', 'MA_EMAIL_INVALID', 'ungültige Adresse');
select throws_ok($$ select public.ma_save_settings(-1, 'mittwochs', 'buero@example.test') $$, 'P0001', 'MA_VALUE_INVALID', 'negativer Satz');
select throws_ok($$ select public.ma_save_settings(5, ' ', 'buero@example.test') $$, 'P0001', 'MA_VALUE_INVALID', 'Übergabezeit leer');
select throws_ok($$ select public.ma_save_settings(5, repeat('x', 121), 'buero@example.test') $$, 'P0001', 'MA_VALUE_INVALID', 'Übergabezeit zu lang');
select is(pg_temp.fin('v4', 'late_fee_preview'), '{"late_fee_preview": 15}', '1 Tag × 3 Stücke × 5 €');
select lives_ok($$ select public.ma_save_settings(6.5, 'donnerstags', 'buero@example.test') $$, 'verwalten: Einstellungen ändern');
select is((select to_jsonb(s) - 'id' from public.ma_settings s),
  '{"late_fee_rate": 6.5, "handover_text": "donnerstags", "office_email": "buero@example.test",
    "public_enabled": false, "public_lead_days": 3, "public_max_weeks": 6, "public_closed_days": [],
    "bank_recipient": null, "bank_iban": null, "rules_url": null, "privacy_url": null}', 'gespeichert');
select is(pg_temp.fin('v4', 'late_fee_preview'), '{"late_fee_preview": 19.5}', 'neuer Satz gilt für die Überziehungsgebühr');

select * from finish();
rollback;
