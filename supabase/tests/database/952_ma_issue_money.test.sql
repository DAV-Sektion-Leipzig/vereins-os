-- Materialausleihe Iteration 1b (spec.md MA Teil C, C4, C5.2, C5.3, C5.5): überfällige Stücke, Rücknahme, Kaution und
-- Rückzahlung, Zurücksetzen, Verschieben, Auswertung, Löschfrist. Erwartungswerte aus der Spec, unabhängig von der Umsetzung.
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

-- Stand der Aufgaben vor den eigenen Ausleihen (Testdaten können schon welche enthalten)
create temp table ma_base (todo jsonb) on commit drop;
grant all on ma_base to authenticated;
insert into ma_base values (pg_temp.val($$ select to_jsonb(t) from public.ma_loan_todo() t $$));

-- Hinweise „heute“ (US-MA-29 AK1, AK5; C2.3, C4) ------------------------------------------------------------------------
select lives_ok($$ select pg_temp.out('t1', 'member', -10, -3, pg_temp.trio(1)) $$, '3 Tage überfällig');
select lives_ok($$ select pg_temp.out('t2', 'member', -7, 0, pg_temp.trio(2)) $$, 'heute zurück');
select lives_ok($$ select pg_temp.mk('t3', 'member', 0, 7, pg_temp.trio(3)) $$, 'heute auszugeben');
select lives_ok($$ select pg_temp.mk('t4', 'member', -2, 5, pg_temp.trio(4)) $$, 'nicht abgeholt');
select lives_ok($$ select pg_temp.mk('t5', 'member', -10, -3, pg_temp.trio(5)) $$, 'nicht abgeholt, Rückgabedatum vorbei');
select lives_ok($$ select pg_temp.mk('t6', 'member', 3, 10, pg_temp.trio(6)); select pg_temp.pay('t6'); select public.ma_cancel_loan(pg_temp.id('t6'), null) $$, 'bezahlt und abgesagt');
select lives_ok($$ select pg_temp.mk('t7', 'member', 3, 10, pg_temp.trio(6)); select public.ma_cancel_loan(pg_temp.id('t7'), null) $$, 'unbezahlt abgesagt');
select is((select jsonb_object_agg(k, (n.todo ->> k)::int - (b.todo ->> k)::int)
             from ma_base b, lateral (select pg_temp.val($$ select to_jsonb(t) from public.ma_loan_todo() t $$) as todo) n,
                  unnest(array['overdue', 'due_today', 'issue_today', 'not_collected', 'refunds']) k),
  '{"overdue": 1, "due_today": 1, "issue_today": 1, "not_collected": 2, "refunds": 1}', 'Anzahl je Hinweis');

-- Überfälliges Stück (C2.3 ma_taken_detail, US-MA-29 AK2, AK3) ----------------------------------------------------------
select is(pg_temp.val($$ select jsonb_agg(distinct jsonb_build_object('ends_on', o.ends_on, 'is_issued', o.is_issued, 'is_overdue', o.is_overdue, 'label', o.borrower_label))
                           from public.ma_occupancy(pg_temp.d(0), pg_temp.d(0)) o where o.loan_id = pg_temp.id('t1') $$),
  jsonb_build_array(jsonb_build_object('ends_on', pg_temp.d(0), 'is_issued', true, 'is_overdue', true, 'label', 'Paula Probe')), 'Belegung reicht bis heute');
select is(pg_temp.val($$ select jsonb_agg(distinct jsonb_build_object('is_issued', o.is_issued, 'is_overdue', o.is_overdue))
                           from public.ma_occupancy(pg_temp.d(-10), pg_temp.d(10)) o where o.loan_id in (pg_temp.id('t2')) $$),
  '[{"is_issued": true, "is_overdue": false}]', 'am Rückgabetag nicht überfällig');
select is(pg_temp.val($$ select jsonb_agg(distinct jsonb_build_object('is_issued', o.is_issued, 'is_overdue', o.is_overdue))
                           from public.ma_occupancy(pg_temp.d(-10), pg_temp.d(10)) o where o.loan_id in (pg_temp.id('t4'), pg_temp.id('t5')) $$),
  '[{"is_issued": false, "is_overdue": false}]', 'nicht abgeholt ist nicht überfällig');
select throws_ok($$ select pg_temp.save(null, 'active', 0, 5, array[pg_temp.piece('lvs', 1)]) $$, 'P0001', 'MA_PIECE_TAKEN', 'überfälliges Stück ist heute belegt');
select lives_ok($$ select pg_temp.mk('o1', 'active', 1, 5, array[pg_temp.piece('ls', 1)]) $$, 'ab morgen lässt es sich reservieren');
select lives_ok($$ select pg_temp.mk('o2', 'active', -1, 6, array[pg_temp.piece('lvs', 1), pg_temp.piece('he', 1)]) $$, 'Folgereservierung, inzwischen angelaufen');
select is(pg_temp.loan('o2', 'status'), '{"status": "reserved"}', 'Folgereservierung bleibt bestehen');
select is(pg_temp.err($$ select pg_temp.issue('o2', 0) $$) ->> 'code', 'MA_PIECE_NOT_BACK', 'Ausgabe gesperrt: Stück noch nicht zurück');
select is(pg_temp.err($$ select pg_temp.issue('o2', 0) $$) -> 'detail' ->> 'number', 'lvs-1', 'Meldung nennt das Stück');
select is(pg_temp.val($$ select jsonb_agg(jsonb_build_object('reason', f.reason, 'piece_ids', f.piece_ids)) from public.ma_failed_loans() f where f.loan_id = pg_temp.id('o2') $$),
  jsonb_build_array(jsonb_build_object('reason', 'not_back', 'piece_ids', array[pg_temp.piece('lvs', 1)])), 'Hinweis: nur das fehlende Stück');
select is(pg_temp.val($$ select f.pieces from public.ma_failed_loans() f where f.loan_id = pg_temp.id('o1') and f.reason = 'not_back' $$), '"Schaufel 950 Nr. ls-1"', 'Hinweis auch an der künftigen Reservierung');
select lives_ok($$ select pg_temp.mk('o3', 'active', 0, 7, array[pg_temp.piece('lvs', 2)]) $$, 'Reservierung ab dem Rückgabetag einer anderen');
select throws_ok($$ select pg_temp.issue('o3', 0) $$, 'P0001', 'MA_PIECE_NOT_BACK', 'heute fällig, aber noch nicht zurück');
select is(pg_temp.val($$ select count(*) from public.ma_failed_loans() f where f.loan_id = pg_temp.id('o3') $$), '0', 'kein Hinweis, solange die andere Ausleihe nicht überfällig ist');
select pg_temp.vorstand();
select is(pg_temp.val($$ select jsonb_agg(distinct jsonb_build_object('ends_on', o.ends_on, 'is_issued', o.is_issued, 'is_overdue', o.is_overdue, 'label', o.borrower_label))
                           from public.ma_occupancy(pg_temp.d(0), pg_temp.d(0)) o where o.loan_id = pg_temp.id('t1') $$),
  jsonb_build_array(jsonb_build_object('ends_on', pg_temp.d(0), 'is_issued', null, 'is_overdue', null, 'label', null)), 'lesen: nur belegt, ohne Zustand und Name');
select pg_temp.mia();

-- Rücknahme (US-MA-28, C5.3) --------------------------------------------------------------------------------------------
select is(pg_temp.fin('t1', 'late_fee_preview', 'open_amount', 'deposit_state'), '{"late_fee_preview": 45, "open_amount": 0, "deposit_state": "received"}', 'Vorschau: 3 Tage × 3 Stücke × 5 €');
select throws_ok($$ select pg_temp.ret('t1', 1) $$, 'P0001', 'MA_DATE_FUTURE', 'Rücknahme morgen');
select throws_ok($$ select pg_temp.ret('t1', -11) $$, 'P0001', 'MA_DATE_ORDER', 'Rücknahme vor der Ausgabe');
select throws_ok($$ select public.ma_return_loan(pg_temp.id('t1'), pg_temp.d(0), jsonb_build_array(
    jsonb_build_object('piece_id', pg_temp.piece('lvs', 1)), jsonb_build_object('piece_id', pg_temp.piece('ls', 1))), null, null) $$,
  'P0001', 'MA_PIECES_UNCHECKED', 'ein Stück fehlt');
select throws_ok($$ select public.ma_return_loan(pg_temp.id('t1'), pg_temp.d(0), jsonb_build_array(
    jsonb_build_object('piece_id', pg_temp.piece('lvs', 1)), jsonb_build_object('piece_id', pg_temp.piece('ls', 1)), jsonb_build_object('piece_id', pg_temp.piece('ls', 1))), null, null) $$,
  'P0001', 'MA_PIECES_UNCHECKED', 'ein Stück doppelt, eines fehlt');
select throws_ok($$ select public.ma_return_loan(pg_temp.id('t1'), pg_temp.d(0),
    (select jsonb_agg(jsonb_build_object('piece_id', x)) from unnest(pg_temp.trio(1) || pg_temp.piece('ls', 1)) x), null, null) $$,
  'P0001', 'MA_PIECES_UNCHECKED', 'je Stück genau ein Eintrag');
select throws_ok($$ select public.ma_return_loan(pg_temp.id('t1'), pg_temp.d(0), jsonb_build_array(
    jsonb_build_object('piece_id', pg_temp.piece('lvs', 1)), jsonb_build_object('piece_id', pg_temp.piece('ls', 1)), jsonb_build_object('piece_id', pg_temp.piece('so', 9))), null, null) $$,
  'P0001', 'MA_PIECES_UNCHECKED', 'fremdes Stück');
select throws_ok($$ select public.ma_return_loan(pg_temp.id('t1'), pg_temp.d(0), '[]', null, null) $$, 'P0001', 'MA_PIECES_UNCHECKED', 'keine Stücke geprüft');
select throws_ok($$ select pg_temp.ret('t1', 0, '{"ls-1": ["defective", null]}') $$, 'P0001', 'MA_NOTE_REQUIRED', 'defekt ohne Bemerkung');
select throws_ok($$ select pg_temp.ret('t1', 0, '{"ls-1": ["retired", " "]}') $$, 'P0001', 'MA_NOTE_REQUIRED', 'ausgesondert ohne Bemerkung');
select throws_ok($$ select pg_temp.ret('t1', 0, '{}', 0, null) $$, 'P0001', 'MA_REASON_REQUIRED', 'Erlass ohne Grund');
select throws_ok($$ select pg_temp.ret('t1', 0, '{}', -1, 'x') $$, 'P0001', 'MA_VALUE_INVALID', 'negative Überziehungsgebühr');
select throws_ok($$ select pg_temp.ret('t3', 0) $$, 'P0001', 'MA_LOAN_LOCKED', 'reservierte Ausleihe nicht zurücknehmen');
select throws_ok($$ select public.ma_return_loan(gen_random_uuid(), pg_temp.d(0), '[]', null, null) $$, 'P0001', 'MA_NOT_FOUND', 'unbekannte Ausleihe zurücknehmen');
select is(pg_temp.loan('t1', 'status', 'returned_on'), '{"status": "issued", "returned_on": null}', 'nach allen Fehlern unverändert');

-- verspätet
select lives_ok($$ select pg_temp.ret('t1', 0) $$, 'verspätet zurück');
select is(pg_temp.loan('t1', 'status', 'returned_on', 'returned_by', 'ends_on', 'fee', 'late_fee_calc', 'late_fee', 'late_fee_reason'),
  jsonb_build_object('status', 'returned', 'returned_on', pg_temp.d(0), 'returned_by', 'e0000000-0000-4000-8000-000000000951', 'ends_on', pg_temp.d(-3),
                     'fee', 45, 'late_fee_calc', 45, 'late_fee', 45, 'late_fee_reason', null), 'Überziehungsgebühr 45 € festgehalten');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('t1') and ends_on = pg_temp.d(-3)), 3, 'Stücke behalten das geplante Datum');
select is((select count(*)::int from public.ma_pieces where id = any (pg_temp.trio(1)) and condition = 'new'), 3, 'Zustand unverändert');
select is((select count(*)::int from public.ma_piece_conditions where piece_id = any (pg_temp.trio(1))), 3, 'kein neuer Eintrag im Verlauf');
select is(pg_temp.fin('t1', 'open_amount', 'open_deposit', 'deposit_state', 'refund_ready', 'retain_max', 'is_settled'),
  '{"open_amount": 45, "open_deposit": 0, "deposit_state": "received", "refund_ready": false, "retain_max": 315, "is_settled": false}', '45 € offen, höchstens 315 € einzubehalten');
select throws_ok($$ select pg_temp.ret('t1', 0) $$, 'P0001', 'MA_LOAN_LOCKED', 'zweite Rücknahme');
select lives_ok($$ select pg_temp.issue('o2', 0) $$, 'Folgereservierung lässt sich jetzt ausgeben');
select is(pg_temp.val($$ select count(*) from public.ma_failed_loans() f where f.loan_id in (pg_temp.id('o1'), pg_temp.id('o2')) $$), '0', 'Hinweise verschwinden');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('t1'), 'fee', pg_temp.d(0)) $$, 'Überziehungsgebühr eingegangen');
select is(pg_temp.loan('t1', 'fee_paid'), '{"fee_paid": 90}', 'Eingang umfasst Ausleih- und Überziehungsgebühr');
select is(pg_temp.fin('t1', 'open_amount', 'retain_max'), '{"open_amount": 0, "retain_max": 360}', 'nichts mehr offen');

-- pünktlich
select lives_ok($$ select pg_temp.ret('t2', 0) $$, 'pünktlich zurück');
select is(pg_temp.loan('t2', 'status', 'fee', 'late_fee'), '{"status": "returned", "fee": 45, "late_fee": 0}', 'keine Überziehungsgebühr');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('t2') and ends_on = pg_temp.d(0)), 3, 'Stücke bis heute');
select lives_ok($$ select pg_temp.issue('o3', 0) $$, 'am selben Tag wieder ausgegeben');

-- früher
select lives_ok($$ select pg_temp.out('r1', 'member', -3, 10, pg_temp.trio(7)) $$, 'bis in 10 Tagen ausgegeben');
select lives_ok($$ select pg_temp.ret('r1', -1) $$, 'schon gestern zurück');
select is(pg_temp.loan('r1', 'returned_on', 'ends_on', 'fee', 'late_fee'), jsonb_build_object('returned_on', pg_temp.d(-1), 'ends_on', pg_temp.d(10), 'fee', 45, 'late_fee', 0), 'keine Erstattung (AK7)');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('r1') and ends_on = pg_temp.d(-1)), 3, 'Stücke ab der Rückgabe frei');
select lives_ok($$ select pg_temp.mk('r2', 'active', 0, 5, array[pg_temp.piece('lvs', 7)]) $$, 'Stück gleich neu vergeben');

-- defekt und verloren
select lives_ok($$ select pg_temp.out('r3', 'member', -7, 0, pg_temp.trio(8)) $$, 'Ausleihe mit Schaden');
select lives_ok($$ select pg_temp.mk('r4', 'active', 3, 5, array[pg_temp.piece('ls', 8)]) $$, 'Schaufel danach reserviert');
select lives_ok($$ select pg_temp.ret('r3', 0, '{"ls-8": ["defective", "Blatt verbogen"], "so-8": ["retired", "verloren"], "lvs-8": ["new", null]}') $$, 'defekt und verloren');
select results_eq($$ select p.number, p.condition::text, p.retired_at is not null from public.ma_pieces p where p.id = any (pg_temp.trio(8)) order by 1 $$,
  $$ values ('ls-8'::text, 'defective'::text, false), ('lvs-8', 'new', false), ('so-8', 'retired', true) $$, 'Zustände gesetzt');
select results_eq($$ select p.number, c.condition::text, c.note, c.recorded_by from public.ma_piece_conditions c join public.ma_pieces p on p.id = c.piece_id
                      where p.id = any (pg_temp.trio(8)) and c.condition <> 'new' order by 1 $$,
  $$ values ('ls-8'::text, 'defective'::text, 'Blatt verbogen'::text, 'e0000000-0000-4000-8000-000000000951'::uuid),
            ('so-8', 'retired', 'verloren', 'e0000000-0000-4000-8000-000000000951') $$, 'Verlauf mit Bemerkung und Person');
select is(pg_temp.val($$ select jsonb_agg(f.reason) from public.ma_failed_loans() f where f.loan_id = pg_temp.id('r4') $$), '["condition"]', 'künftige Ausleihe: Stück fällt aus');

-- Überziehungsgebühr auch für Aktive und Familie (Q-MA52), Erlass (AK4)
select lives_ok($$ select pg_temp.out('r5', 'active', -9, -2, array[pg_temp.piece('he', 5)]); select pg_temp.ret('r5', 0) $$, 'Aktive:r, 2 Tage zu spät');
select is(pg_temp.fin('r5', 'fee_due', 'open_amount', 'deposit_state', 'refund_ready', 'is_settled'),
  '{"fee_due": 0, "open_amount": 10, "deposit_state": "none", "refund_ready": false, "is_settled": false}', 'Aktive:r: 10 € offen');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('r5'), 'fee', pg_temp.d(0)) $$, 'bezahlt');
select is(pg_temp.fin('r5', 'open_amount', 'refund_amount', 'is_settled'), '{"open_amount": 0, "refund_amount": 0, "is_settled": true}', 'ohne Kaution damit erledigt');
select lives_ok($$ select pg_temp.out('r6', 'family', -9, -1, pg_temp.trio(10)); select pg_temp.ret('r6', 0, '{}', 5, 'war krank') $$, 'Familie, teilweise erlassen');
select is(pg_temp.loan('r6', 'late_fee_calc', 'late_fee', 'late_fee_reason'), '{"late_fee_calc": 15, "late_fee": 5, "late_fee_reason": "war krank"}', 'berechneter, festgesetzter Betrag und Grund');
select lives_ok($$ select pg_temp.out('r7', 'active', -9, -1, array[pg_temp.piece('he', 6)]); select pg_temp.ret('r7', 0, '{}', 0, 'Kulanz') $$, 'ganz erlassen');
select is(pg_temp.fin('r7', 'open_amount', 'is_settled'), '{"open_amount": 0, "is_settled": true}', 'erlassen: nichts offen');
select lives_ok($$ select pg_temp.out('r8', 'active', -9, -1, array[pg_temp.piece('he', 7)]); select pg_temp.ret('r8', 0, '{}', 5, null) $$, 'berechneter Betrag ohne Grund');
select lives_ok($$ select pg_temp.out('r9', 'member', -9, -4, array[pg_temp.piece('he', 8)]); select pg_temp.ret('r9', -2) $$, 'Rücknahme nachgetragen');
select is(pg_temp.loan('r9', 'late_fee', 'returned_on'), jsonb_build_object('late_fee', 10, 'returned_on', pg_temp.d(-2)), 'gerechnet bis zum tatsächlichen Tag, nicht bis heute');

-- Kaution und Rückzahlung (US-MA-30, C5.2) ------------------------------------------------------------------------------
-- 360 €: pünktlich, alles in Ordnung
select throws_ok($$ select public.ma_release_deposit(pg_temp.id('o3'), 0, null) $$, 'P0001', 'MA_LOAN_LOCKED', 'noch ausgegeben: Kaution nicht freigeben');
select throws_ok($$ select public.ma_release_deposit(pg_temp.id('t2'), -1, 'x') $$, 'P0001', 'MA_VALUE_INVALID', 'negativer Einbehalt');
select throws_ok($$ select public.ma_release_deposit(pg_temp.id('t2'), 20, ' ') $$, 'P0001', 'MA_REASON_REQUIRED', 'Einbehalt ohne Grund');
select is(pg_temp.err($$ select public.ma_release_deposit(pg_temp.id('t2'), 360.01, 'x') $$), '{"code": "MA_RETAINED_TOO_HIGH", "detail": {"amount": 360}}', 'Einbehalt höher als die Kaution');
select lives_ok($$ select public.ma_release_deposit(pg_temp.id('t2'), 0, null) $$, 'Kaution freigegeben');
select is(pg_temp.fin('t2', 'refund_amount', 'refund_ready', 'deposit_state', 'open_amount', 'is_settled'),
  '{"refund_amount": 360, "refund_ready": true, "deposit_state": "released", "open_amount": 0, "is_settled": false}', 'zurückzuzahlen 360 €');
select ok((select released_at is not null and released_by = 'e0000000-0000-4000-8000-000000000951' from public.ma_loans where id = pg_temp.id('t2')), 'Freigabe mit Person');
select throws_ok($$ select public.ma_release_deposit(pg_temp.id('t2'), 0, null) $$, 'P0001', 'MA_LOAN_LOCKED', 'zweite Freigabe');
-- 340 €: Schaden
select lives_ok($$ select public.ma_release_deposit(pg_temp.id('r3'), 20, 'Blatt verbogen') $$, '20 € einbehalten');
select is(pg_temp.fin('r3', 'refund_amount', 'refund_ready'), '{"refund_amount": 340, "refund_ready": true}', 'zurückzuzahlen 340 €');
select is(pg_temp.loan('r3', 'retained', 'retained_reason'), '{"retained": 20, "retained_reason": "Blatt verbogen"}', 'Einbehalt und Grund bleiben sichtbar');
-- 315 €: verspätet, nicht überwiesen
select lives_ok($$ select pg_temp.out('k1', 'member', -10, -3, pg_temp.trio(11)); select pg_temp.ret('k1', 0) $$, 'verspätet, 45 € offen');
select is(pg_temp.err($$ select public.ma_release_deposit(pg_temp.id('k1'), 315.01, 'x') $$), '{"code": "MA_RETAINED_TOO_HIGH", "detail": {"amount": 315}}', 'Einbehalt nach Abzug der offenen Gebühr');
select lives_ok($$ select public.ma_release_deposit(pg_temp.id('k1'), 0, null) $$, 'freigegeben mit offenem Betrag');
select is(pg_temp.fin('k1', 'refund_amount', 'open_amount', 'refund_ready'), '{"refund_amount": 315, "open_amount": 0, "refund_ready": true}', 'verrechnet: zurückzuzahlen 315 € (A50)');
-- 405 €: vor der Ausgabe abgesagt
select is(pg_temp.fin('t6', 'refund_amount', 'refund_ready', 'open_amount', 'is_settled'), '{"refund_amount": 405, "refund_ready": true, "open_amount": 0, "is_settled": false}', 'abgesagt: Gebühr und Kaution zurück (A49)');
select is(pg_temp.fin('t7', 'refund_amount', 'refund_ready', 'open_amount', 'is_settled'), '{"refund_amount": 0, "refund_ready": false, "open_amount": 0, "is_settled": true}', 'unbezahlt abgesagt: erledigt');
-- ganze Kaution einbehalten
select lives_ok($$ select pg_temp.out('k9', 'member', -7, 0, pg_temp.trio(11)); select pg_temp.ret('k9', 0);
  select public.ma_set_loan_amounts(pg_temp.id('k9'), 10, 'Kulanz', null, null) $$, 'Gebühr nach dem Eingang gesenkt');
select is(pg_temp.err($$ select public.ma_release_deposit(pg_temp.id('k9'), 360.01, 'x') $$), '{"code": "MA_RETAINED_TOO_HIGH", "detail": {"amount": 360}}', 'zu viel gezahlte Gebühr: Einbehalt trotzdem höchstens die Kaution (R49)');
select lives_ok($$ select pg_temp.out('k2', 'member', -7, 0, pg_temp.trio(12)); select pg_temp.ret('k2', 0); select public.ma_release_deposit(pg_temp.id('k2'), 360, 'alles verloren') $$, 'ganze Kaution einbehalten');
select is(pg_temp.fin('k2', 'refund_amount', 'refund_ready', 'is_settled'), '{"refund_amount": 0, "refund_ready": false, "is_settled": true}', 'sofort erledigt, kein Eintrag in der Liste (AK6)');
-- später abgeholt, dadurch niedrigere Gebühr (A52)
select lives_ok($$ select pg_temp.mk('k3', 'member', -23, -1, pg_temp.trio(13)); select pg_temp.pay('k3'); select pg_temp.issue('k3', -20); select pg_temp.ret('k3', -1);
  select public.ma_release_deposit(pg_temp.id('k3'), 0, null) $$, '22 Tage bezahlt, 19 Tage ausgeliehen');
select is(pg_temp.fin('k3', 'fee_due', 'refund_amount'), '{"fee_due": 45, "refund_amount": 405}', 'Kaution und zu viel bezahlte 45 € zurück');
-- Forderung höher als alle Eingänge
select lives_ok($$ select pg_temp.out('k4', 'member', -30, -20, array[pg_temp.piece('ls', 14)]); select pg_temp.ret('k4', 0) $$, '20 Tage zu spät, Kaution nur 60 €');
select is(pg_temp.fin('k4', 'open_amount', 'retain_max'), '{"open_amount": 100, "retain_max": 0}', 'kein Einbehalt mehr möglich');
select lives_ok($$ select public.ma_release_deposit(pg_temp.id('k4'), 0, null) $$, 'Kaution verrechnet');
select is(pg_temp.fin('k4', 'open_amount', 'refund_amount', 'refund_ready', 'is_settled'), '{"open_amount": 40, "refund_amount": 0, "refund_ready": false, "is_settled": false}', '110 € Forderung − 70 € Eingänge = 40 € offen');
select lives_ok($$ select public.ma_confirm_receipt(pg_temp.id('k4'), 'fee', pg_temp.d(0)) $$, 'die offenen 40 € sind eingegangen');
select is(pg_temp.fin('k4', 'open_amount', 'refund_amount', 'is_settled'), '{"open_amount": 0, "refund_amount": 0, "is_settled": true}', 'damit erledigt, ohne Rückzahlung');

-- Rückzahlung bestätigen: nur MA verwalten (AK5, AK7)
select throws_ok($$ select public.ma_confirm_refund(pg_temp.id('t2'), pg_temp.d(0)) $$, 'P0001', 'MA_FORBIDDEN', 'bearbeiten: Rückzahlung nicht bestätigen');
select pg_temp.gerd();
select throws_ok($$ select public.ma_confirm_refund(pg_temp.id('t2'), pg_temp.d(1)) $$, 'P0001', 'MA_DATE_FUTURE', 'Rückzahlung morgen');
select throws_ok($$ select public.ma_confirm_refund(pg_temp.id('k2'), pg_temp.d(0)) $$, 'P0001', 'MA_NOTHING_TO_REFUND', 'nichts zurückzuzahlen');
select throws_ok($$ select public.ma_confirm_refund(pg_temp.id('t1'), pg_temp.d(0)) $$, 'P0001', 'MA_NOTHING_TO_REFUND', 'Kaution noch nicht freigegeben');
select lives_ok($$ select public.ma_confirm_refund(pg_temp.id('t2'), pg_temp.d(0)) $$, 'verwalten: zurückgezahlt');
select is(pg_temp.loan('t2', 'refund_amount', 'refunded_on', 'refunded_by'),
  jsonb_build_object('refund_amount', 360, 'refunded_on', pg_temp.d(0), 'refunded_by', 'b0000000-0000-4000-8000-000000000002'), 'Betrag, Datum und Person festgehalten');
select is(pg_temp.fin('t2', 'refund_amount', 'refund_ready', 'deposit_state', 'is_settled'), '{"refund_amount": 360, "refund_ready": false, "deposit_state": "refunded", "is_settled": true}', 'erledigt');
select throws_ok($$ select public.ma_confirm_refund(pg_temp.id('t2'), pg_temp.d(0)) $$, 'P0001', null, 'zweite Bestätigung');
select throws_ok($$ select public.ma_set_loan_amounts(pg_temp.id('t2'), 1, 'x', null, null) $$, 'P0001', 'MA_LOAN_LOCKED', 'nach der Rückzahlung keine Änderung mehr');
select lives_ok($$ select public.ma_confirm_refund(pg_temp.id('t6'), pg_temp.d(0)) $$, 'abgesagte Ausleihe zurückgezahlt');
select is(pg_temp.loan('t6', 'refund_amount', 'status'), '{"refund_amount": 405, "status": "cancelled"}', '405 € zurückgezahlt');
select is(pg_temp.val($$ select jsonb_build_object('i', n.issued_by_name, 'r', n.returned_by_name, 'l', n.released_by_name, 'z', n.refunded_by_name is not null) from public.ma_loan_labels(array[pg_temp.id('t2')]) n $$),
  '{"i": "Mia Test", "r": "Mia Test", "l": "Mia Test", "z": true}', 'Namen zu Ausgabe, Rücknahme, Freigabe und Rückzahlung');
select is(pg_temp.val($$ select jsonb_build_object('i', n.issued_by_name, 'r', n.returned_by_name, 'l', n.released_by_name, 'z', n.refunded_by_name) from public.ma_loan_labels(array[pg_temp.id('t3')]) n $$),
  '{"i": null, "r": null, "l": null, "z": null}', 'reserviert: noch keine Namen');
select pg_temp.mia();

-- Zurücksetzen (US-MA-34, C4) -------------------------------------------------------------------------------------------
select throws_ok($$ select public.ma_reset_return(pg_temp.id('t2')) $$, 'P0001', 'MA_RESET_LOCKED', 'Rückzahlung bestätigt: gesperrt');
select throws_ok($$ select public.ma_reset_return(pg_temp.id('r1')) $$, 'P0001', 'MA_RESET_LOCKED', 'Stück neu vergeben: gesperrt');
select throws_ok($$ select public.ma_reset_issue(pg_temp.id('t3')) $$, 'P0001', null, 'reservierte Ausleihe: keine Ausgabe zurückzusetzen');
select throws_ok($$ select public.ma_reset_return(pg_temp.id('t3')) $$, 'P0001', null, 'reservierte Ausleihe: keine Rücknahme zurückzusetzen');
select throws_ok($$ select public.ma_reset_issue(pg_temp.id('t2')) $$, 'P0001', null, 'zurückgegebene Ausleihe: Ausgabe nicht zurücksetzen');
select lives_ok($$ select public.ma_reset_return(pg_temp.id('r3')) $$, 'Rücknahme zurückgesetzt');
select is(pg_temp.loan('r3', 'status', 'returned_on', 'returned_by', 'late_fee_calc', 'late_fee', 'retained', 'retained_reason', 'released_at', 'released_by', 'fee', 'fee_paid', 'deposit_paid'),
  '{"status": "issued", "returned_on": null, "returned_by": null, "late_fee_calc": null, "late_fee": null, "retained": 0, "retained_reason": null,
    "released_at": null, "released_by": null, "fee": 45, "fee_paid": 45, "deposit_paid": 360}', 'Einbehalt und Freigabe geleert, Eingänge bleiben (A56)');
select is((select condition::text from public.ma_pieces where id = pg_temp.piece('ls', 8)), 'defective', 'geänderter Zustand bleibt (AK3)');
select lives_ok($$ select public.ma_cancel_loan(pg_temp.id('r2'), null); select public.ma_reset_return(pg_temp.id('r1')) $$, 'Stück wieder frei: Rücknahme zurücksetzen geht');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('r1') and ends_on = pg_temp.d(10)), 3, 'wieder bis zum geplanten Datum belegt');
select lives_ok($$ select pg_temp.mk('z1', 'active', 0, 3, array[pg_temp.piece('lvs', 11)]); select public.ma_reset_return(pg_temp.id('k1')) $$,
  'neue Reservierung erst nach dem geplanten Rückgabedatum sperrt nicht (C4)');
select is(pg_temp.loan('k1', 'status', 'late_fee'), '{"status": "issued", "late_fee": null}', 'Überziehungsgebühr geleert');
select lives_ok($$ select public.ma_reset_issue(pg_temp.id('r1')) $$, 'Ausgabe zurückgesetzt');
select is(pg_temp.loan('r1', 'status', 'issued_on', 'issued_by', 'fee', 'deposit', 'fee_paid', 'deposit_paid'),
  '{"status": "reserved", "issued_on": null, "issued_by": null, "fee": null, "deposit": null, "fee_paid": 45, "deposit_paid": 360}', 'Beträge verworfen, Eingänge bleiben');
select is((select count(*)::int from public.ma_loan_charges where loan_id = pg_temp.id('r1')), 0, 'Beträge je Stück verworfen');
select lives_ok($$ select pg_temp.issue('r1', 0) $$, 'danach neu ausgegeben');
select is((select count(*)::int from public.ma_loan_charges where loan_id = pg_temp.id('r1')), 3, 'Beträge je Stück neu festgehalten');

-- Verschieben und absagen (US-MA-36, R51) -------------------------------------------------------------------------------
select lives_ok($$ select pg_temp.pay('t5') $$, 'nicht abgeholt, Zeitraum vorbei, bezahlt');
select throws_ok($$ select pg_temp.save(pg_temp.id('t5'), 'member', -10, -3, pg_temp.trio(5)) $$, 'P0001', 'MA_LOAN_EXPIRED', 'ändern nur mit neuem Zeitraum');
select throws_ok($$ select pg_temp.save(pg_temp.id('t5'), 'member', -1, 6, pg_temp.trio(5)) $$, 'P0001', 'MA_DATE_PAST', 'nicht in die Vergangenheit verschieben');
select throws_ok($$ select pg_temp.save(pg_temp.id('t5'), 'member', 0, 7, array[pg_temp.piece('lvs', 3), pg_temp.piece('ls', 5), pg_temp.piece('so', 5)]) $$, 'P0001', 'MA_PIECE_TAKEN', 'im neuen Zeitraum belegt (AK5)');
select lives_ok($$ select pg_temp.save(pg_temp.id('t5'), 'member', 2, 9, pg_temp.trio(5)) $$, 'nach dem Rückgabedatum verschoben (AK6)');
select is(pg_temp.loan('t5', 'status', 'starts_on', 'ends_on', 'fee_paid', 'deposit_paid'),
  jsonb_build_object('status', 'reserved', 'starts_on', pg_temp.d(2), 'ends_on', pg_temp.d(9), 'fee_paid', 45, 'deposit_paid', 360), 'bleibt reserviert, Eingänge gelten weiter');
select is(pg_temp.fin('t5', 'open_amount', 'open_deposit'), '{"open_amount": 0, "open_deposit": 0}', 'gleiche Dauer: keine weiteren Kosten');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('t5') and starts_on < pg_temp.d(2)), 0, 'alter Zeitraum ist frei');
select lives_ok($$ select pg_temp.save(pg_temp.id('t5'), 'member', 2, 24, pg_temp.trio(5)) $$, 'länger verschoben');
select is(pg_temp.fin('t5', 'fee_due', 'open_amount', 'open_deposit'), '{"fee_due": 90, "open_amount": 45, "open_deposit": 0}', 'nur der Unterschied ist offen (AK4)');
select lives_ok($$ select pg_temp.mk('x1', 'member', -10, -3, pg_temp.trio(15)); select pg_temp.pay('x1'); select public.ma_cancel_loan(pg_temp.id('x1'), 'nicht mehr gebraucht') $$, 'nach dem Rückgabedatum abgesagt (AK7)');
select is(pg_temp.fin('x1', 'refund_amount', 'refund_ready'), '{"refund_amount": 405, "refund_ready": true}', '405 € zurückzuzahlen');
select throws_ok($$ select pg_temp.save(pg_temp.id('t2'), 'member', 2, 9, pg_temp.trio(2)) $$, 'P0001', 'MA_LOAN_LOCKED', 'zurückgegebene Ausleihe nicht verschieben');

-- Auswertung (US-MA-32, R31, A45, A53, A55) -----------------------------------------------------------------------------
create function pg_temp.stats(p_piece uuid, p_from int, p_to int) returns jsonb language plpgsql as $$
begin
  return (select jsonb_build_object('n', s.loan_count, 'days', s.loan_days, 'income', s.income, 'total', s.income_total)
            from public.ma_piece_stats(pg_temp.d(p_from), pg_temp.d(p_to)) s where s.piece_id = p_piece);
exception when others then
  return jsonb_build_object('fehler', sqlerrm);
end $$;
select lives_ok(format($$ select pg_temp.out('s%s', 'member', %s, %s, array[pg_temp.piece('he', 20)]); select pg_temp.ret('s%s', %s) $$, g, -70 + g * 8, -63 + g * 8, g, -63 + g * 8), 'Helm ausgeliehen, ' || g || '. Mal')
  from generate_series(1, 5) g;
select is(pg_temp.stats(pg_temp.piece('he', 20), -90, 0), '{"n": 5, "days": 40, "income": 50, "total": 50}', '5-mal für 10 €: 50 € (AK1)');
select is(pg_temp.stats(pg_temp.piece('he', 20), -38, 0), '{"n": 2, "days": 16, "income": 20, "total": 50}', 'Zeitraum nach Ausgabedatum, gesamt bleibt');
select lives_ok($$ select pg_temp.out('s10', 'member', -4, 10, array[pg_temp.piece('he', 21)]) $$, 'läuft noch');
select is(pg_temp.stats(pg_temp.piece('he', 21), -90, 30), '{"n": 1, "days": 5, "income": 10, "total": 10}', 'ausgegeben: Tage bis heute');
select lives_ok($$ select pg_temp.out('s11', 'member', -10, -3, array[pg_temp.piece('he', 22)]); select pg_temp.ret('s11', 0) $$, 'verspätet zurück');
select is(pg_temp.stats(pg_temp.piece('he', 22), -90, 0), '{"n": 1, "days": 11, "income": 10, "total": 10}', 'Tage bis zur tatsächlichen Rückgabe, ohne Überziehungsgebühr (AK3)');
select lives_ok($$ select pg_temp.out('s12', 'member', -10, 5, array[pg_temp.piece('he', 23)]); select pg_temp.ret('s12', -8) $$, 'früher zurück');
select is(pg_temp.stats(pg_temp.piece('he', 23), -90, 0), '{"n": 1, "days": 3, "income": 10, "total": 10}', 'früher zurück: 3 Tage');
select lives_ok($$ select pg_temp.mk('s13', 'member', -2, 5, array[pg_temp.piece('he', 24)]); select pg_temp.pay('s13') $$, 'nur reserviert, auch bezahlt');
select is(pg_temp.stats(pg_temp.piece('he', 24), -90, 30), '{"n": 0, "days": 0, "income": 0, "total": 0}', 'reserviert zählt nicht (AK4)');
select lives_ok($$ select public.ma_cancel_loan(pg_temp.id('s13'), null) $$, 'abgesagt');
select is(pg_temp.stats(pg_temp.piece('he', 24), -90, 30), '{"n": 0, "days": 0, "income": 0, "total": 0}', 'abgesagt zählt nicht (AK4)');
select pg_temp.vorstand();
select is(pg_temp.stats(pg_temp.piece('he', 20), -90, 0), '{"n": 5, "days": 40, "income": 50, "total": 50}', 'lesen: Summen sichtbar (AK6)');
select pg_temp.as_user('00000000-0000-4000-8000-0000000009ff');
select throws_ok($$ select public.ma_piece_stats(pg_temp.d(-1), pg_temp.d(0)) $$, 'P0001', 'MA_FORBIDDEN', 'ohne MA: keine Auswertung');
select throws_ok($$ select public.ma_occupancy(pg_temp.d(-1), pg_temp.d(0)) $$, 'P0001', 'MA_FORBIDDEN', 'ohne MA: keine Belegung');

-- Löschfrist (US-MA-33, C5.5) -------------------------------------------------------------------------------------------
-- c = heute − 6 Monate: genau 6 Monate bleibt, ein Tag mehr wird geleert (wie Teil B)
select pg_temp.as_owner();
create function pg_temp.c(p_days int default 0) returns date language sql as $$ select (public.ma_today() - interval '6 months')::date + p_days $$;
create temp table ma_del (nr int primary key, id uuid not null default gen_random_uuid(), erased boolean, info text) on commit drop;
insert into ma_del (nr, erased, info) values
  (1, false, 'Rückzahlung genau vor 6 Monaten: Frist zählt ab dem spätesten Datum'),
  (2, true, 'Rückzahlung vor mehr als 6 Monaten'),
  (3, false, 'Kaution nicht freigegeben'),
  (4, false, 'freigegeben, Rückzahlung nicht bestätigt'),
  (5, false, 'Betrag offen'),
  (6, false, 'noch nicht zurück'),
  (7, false, 'letzter Eingang genau vor 6 Monaten'),
  (8, true, 'letzter Eingang vor mehr als 6 Monaten'),
  (9, false, 'Freigabe genau vor 6 Monaten (Tag in Berlin, nicht UTC)'),
  (10, true, 'Freigabe vor mehr als 6 Monaten'),
  (11, true, 'aus Iteration 1a übernommen, ohne Beträge'),
  (12, false, 'aus Iteration 1a übernommen, genau 6 Monate'),
  (13, true, 'zurückgegeben: das geplante Rückgabedatum zählt nicht'),
  (14, true, 'abgesagt, nichts bezahlt'),
  (15, false, 'abgesagt, Rückzahlung nicht bestätigt'),
  (16, false, 'abgesagt, Rückzahlung genau vor 6 Monaten'),
  (17, false, 'abgesagt und zurückgezahlt, geplantes Rückgabedatum genau vor 6 Monaten'),
  (18, true, 'abgesagt und zurückgezahlt vor mehr als 6 Monaten'),
  (19, true, 'nie abgeholt, ohne Eingang'),
  (20, false, 'nie abgeholt, mit bestätigtem Eingang'),
  (21, false, 'nie abgeholt, genau 6 Monate');
insert into public.ma_loans (id, borrower_kind, borrower_name, borrower_email, starts_on, ends_on, status, note, cancelled_at, cancel_reason,
  issued_on, returned_on, fee, deposit, fee_paid, fee_paid_on, deposit_paid, deposit_paid_on, late_fee_calc, late_fee, late_fee_reason,
  retained, retained_reason, released_at, refund_amount, refunded_on, fee_manual, fee_manual_base, fee_reason, deposit_manual, deposit_manual_base, deposit_reason)
select x.id, 'member', 'Alt Probe', 'alt@example.test', pg_temp.c(-60), pg_temp.c(v.ends), v.status::public.ma_loan_status, 'Notiz',
       case when v.status = 'cancelled' then now() - interval '7 months' end, case when v.status = 'cancelled' then 'krank' end,
       case when v.status in ('issued', 'returned') then pg_temp.c(-60) end, pg_temp.c(v.returned),
       v.fee, v.deposit, v.fee_paid, case when v.fee_paid > 0 then pg_temp.c(coalesce(v.paid_on, -61)) end,
       v.deposit_paid, case when v.deposit_paid > 0 then pg_temp.c(-61) end,
       case when v.status = 'returned' and v.late is not null then v.late end, v.late, case when v.late is not null then 'Grund Überziehung' end,
       v.retained, case when v.retained > 0 then 'Grund Einbehalt' end,
       case when v.released is not null then (pg_temp.c(v.released) + time '00:30') at time zone 'Europe/Berlin' end,
       v.refund, pg_temp.c(v.refunded),
       case when v.nr = 2 then 45 end, case when v.nr = 2 then 50 end, case when v.nr = 2 then 'Grund Gebühr' end,
       case when v.nr = 2 then 360 end, case when v.nr = 2 then 370 end, case when v.nr = 2 then 'Grund Kaution' end
  from (values
    --  nr status      ends returned fee   deposit fee_paid paid_on dep_paid late retained released refund refunded
    (1,  'returned',  -40, -40,  45::numeric, 360::numeric, 45, null::int, 360, 0::numeric, 20, -30, 340::numeric, 0),
    (2,  'returned',  -40, -40,  45,  360, 45, null, 360, 0,    20, -30,  340,  -1),
    (3,  'returned',  -40, -40,  45,  360, 45, null, 360, 0,    0,  null, null, null),
    (4,  'returned',  -40, -40,  45,  360, 45, null, 360, 0,    0,  -30,  null, null),
    (5,  'returned',  -40, -30,  45,  0,   45, null, 0,   50,   0,  null, null, null),
    (6,  'issued',    -40, null, 45,  360, 45, null, 360, null, 0,  null, null, null),
    (7,  'returned',  -40, -30,  45,  0,   95, 0,    0,   50,   0,  null, null, null),
    (8,  'returned',  -40, -30,  45,  0,   95, -1,   0,   50,   0,  null, null, null),
    (9,  'returned',  -40, -40,  45,  360, 45, null, 360, 0,    360, 0,   null, null),
    (10, 'returned',  -40, -40,  45,  360, 45, null, 360, 0,    360, -1,  null, null),
    (11, 'returned',  -1,  -1,   0,   0,   0,  null, 0,   null, 0,  null, null, null),
    (12, 'returned',  0,   0,    0,   0,   0,  null, 0,   null, 0,  null, null, null),
    (13, 'returned',  5,   -20,  45,  0,   45, null, 0,   0,    0,  null, null, null),
    (14, 'cancelled', -1,  null, null, null, 0, null, 0,  null, 0,  null, null, null),
    (15, 'cancelled', -40, null, null, null, 45, null, 360, null, 0, null, null, null),
    (16, 'cancelled', -40, null, null, null, 45, null, 360, null, 0, null, 405, 0),
    (17, 'cancelled', 0,   null, null, null, 45, null, 360, null, 0, null, 405, -30),
    (18, 'cancelled', -40, null, null, null, 45, null, 360, null, 0, null, 405, -1),
    (19, 'reserved',  -1,  null, null, null, 0, null, 0,  null, 0,  null, null, null),
    (20, 'reserved',  -40, null, null, null, 45, null, 360, null, 0, null, null, null),
    (21, 'reserved',  0,   null, null, null, 0, null, 0,  null, 0,  null, null, null)
  ) v(nr, status, ends, returned, fee, deposit, fee_paid, paid_on, deposit_paid, late, retained, released, refund, refunded)
  join ma_del x on x.nr = v.nr;
select lives_ok($$ select public.ma_daily() $$, 'täglicher Lauf');
select is((select l.anonymized_at is not null and coalesce(l.borrower_name, l.borrower_email, l.person_id::text) is null
             from public.ma_loans l where l.id = x.id), x.erased, 'Löschfrist: ' || x.info)
  from ma_del x order by x.nr;
select is((select pg_temp.pick(to_jsonb(l), array['note', 'fee_reason', 'deposit_reason', 'late_fee_reason', 'retained_reason']) from public.ma_loans l join ma_del x on x.id = l.id and x.nr = 2),
  '{"note": null, "fee_reason": null, "deposit_reason": null, "late_fee_reason": null, "retained_reason": null}', 'Gründe geleert (AK4)');
select is((select l.cancel_reason from public.ma_loans l join ma_del x on x.id = l.id and x.nr = 18), null, 'Grund der Absage geleert');
select is((select pg_temp.pick(to_jsonb(l), array['status', 'fee', 'deposit', 'fee_paid', 'deposit_paid', 'late_fee', 'retained', 'refund_amount']) from public.ma_loans l join ma_del x on x.id = l.id and x.nr = 2),
  '{"status": "returned", "fee": 45, "deposit": 360, "fee_paid": 45, "deposit_paid": 360, "late_fee": 0, "retained": 20, "refund_amount": 340}', 'Beträge bleiben');
select is((select pg_temp.pick(to_jsonb(l), array['borrower_name', 'note', 'retained_reason']) from public.ma_loans l join ma_del x on x.id = l.id and x.nr = 1),
  '{"borrower_name": "Alt Probe", "note": "Notiz", "retained_reason": "Grund Einbehalt"}', 'vor Ablauf der Frist bleibt alles');
select is((select count(*)::int from public.ma_loan_charges c where c.loan_id = pg_temp.id('t2')), 3, 'Beträge je Stück bleiben');

-- Person gelöscht: auch die neuen Gründe werden geleert (C5.5)
update public.ma_loans set fee_reason = 'x', deposit_reason = 'x', retained_reason = 'x', note = 'x' where id = pg_temp.id('r7');
select lives_ok($$ delete from public.ea_persons where id = 'c0000000-0000-4000-8000-000000000952' $$, 'Person mit Ausleihen gelöscht');
select is(pg_temp.loan('r7', 'person_id', 'note', 'fee_reason', 'deposit_reason', 'late_fee_reason', 'retained_reason', 'late_fee_calc'),
  '{"person_id": null, "note": null, "fee_reason": null, "deposit_reason": null, "late_fee_reason": null, "retained_reason": null, "late_fee_calc": 5}',
  'Gründe geleert, Beträge bleiben');

select * from finish();
rollback;
