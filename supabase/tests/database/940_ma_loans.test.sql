-- Materialausleihe Iteration 1a (spec.md MA v0.5 Teil B, B-T4; tasks.md T101–T110): Ausleihen, Doppelbelegung, Rechte
-- und Namen, Hinweise, Anschaffungspreis, Zählung, Löschung der Personendaten.
-- Seed: b…02 Geschäftsstelle (verwalten), b…03 Vorstand (lesen).
-- Im Test angelegt: e…841 Mia Test (Vorlage Materialausleihe, bearbeiten), c…842–845 Personen für die Auswahl.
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
create function pg_temp.mia() returns void language sql as $$ select pg_temp.as_user('e0000000-0000-4000-8000-000000000841') $$;
create function pg_temp.vorstand() returns void language sql as $$ select pg_temp.as_user('b0000000-0000-4000-8000-000000000003') $$;
create function pg_temp.d(p_days int) returns date language sql as $$ select public.ma_today() + p_days $$;

insert into public.ea_persons (id, first_name, last_name, preferred_name, kind) values
  ('c0000000-0000-4000-8000-000000000841', 'Maria', 'Test', 'Mia', 'human'),
  ('c0000000-0000-4000-8000-000000000842', 'Friedrich', 'Neunvierzig', 'Fritz', 'human'),
  ('c0000000-0000-4000-8000-000000000843', 'Frieda', 'Neunvierzig', null, 'human'),
  ('c0000000-0000-4000-8000-000000000844', 'Franz', 'Neunvierzig', null, 'human');
update public.ea_persons set volunteer_status = 'active', volunteer_status_since = '2024-01-01'
 where id in ('c0000000-0000-4000-8000-000000000842', 'c0000000-0000-4000-8000-000000000844');
update public.ea_persons set volunteer_status = 'left', volunteer_status_since = '2025-01-01'
 where id = 'c0000000-0000-4000-8000-000000000843';
insert into public.ea_properties (person_id, property_type_id, field_values, valid_from, valid_to)
select 'c0000000-0000-4000-8000-000000000842', t.id, jsonb_build_object('function', v.f), v.a, v.b
  from public.ea_property_types t,
       (values ('Trainer:in', date '2024-01-01', null::date), ('Helfer:in', date '2020-01-01', date '2021-01-01')) v(f, a, b)
 where t.system_key = 'function';
insert into public.ad_accesses (person_id, login_email) values
  ('c0000000-0000-4000-8000-000000000841', 'mia.test940@dav-leipzig.de');
insert into auth.users (id, email, encrypted_password, aud, role) values
  ('e0000000-0000-4000-8000-000000000841', 'mia.test940@dav-leipzig.de', '', 'authenticated', 'authenticated');
update public.ad_accesses set status = 'active' where person_id = 'c0000000-0000-4000-8000-000000000841';
insert into public.ad_template_assignments (person_id, template_id)
select 'c0000000-0000-4000-8000-000000000841', id from public.ad_templates where name = 'Materialausleihe';

create temp table ma_ids (key text primary key, id uuid) on commit drop;
grant all on ma_ids to authenticated;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from ma_ids where key = p_key $$;
create function pg_temp.piece(p_key text, p_number int) returns uuid language sql as $$
  select p.id from public.ma_pieces p where p.material_id = pg_temp.id(p_key) and p.number = p_key || '-' || p_number
$$;
create function pg_temp.n(p_number text) returns int language sql as $$ select split_part(p_number, '-', 2)::int $$;
-- Ausleihe für ein Mitglied mit Stücken der Helme (Nummern) von heute + a bis heute + b
create function pg_temp.loan(p_id uuid, p_a int, p_b int, variadic p_numbers int[]) returns uuid language sql as $$
  select public.ma_save_loan(p_id, 'member', null, 'Paula Probe', 'paula.probe@example.test', pg_temp.d(p_a), pg_temp.d(p_b),
                             array(select pg_temp.piece('helm', n) from unnest(p_numbers) n), null)
$$;

-- Struktur und Rechte (T101, T102)
select is((select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace
            and c.relname in ('ma_loans', 'ma_loan_pieces') and c.relrowsecurity), 2, 'RLS auf beiden Tabellen');
select ok(not has_table_privilege('anon', 'public.' || t, 'SELECT'), 'anon liest nicht: ' || t)
  from unnest(array['ma_loans', 'ma_loan_pieces', 'ma_pieces_v']) t;
select ok(not has_table_privilege('authenticated', 'public.' || t, p), 'kein Schreibrecht: ' || t || ' ' || p)
  from unnest(array['ma_loans', 'ma_loan_pieces']) t, unnest(array['INSERT', 'UPDATE', 'DELETE']) p;
select ok(not has_function_privilege('anon', p.oid, 'EXECUTE'), 'anon führt nicht aus: ' || p.proname)
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'ma\_%';
select ok(not has_function_privilege('authenticated', p.oid, 'EXECUTE'), 'nur intern: ' || p.proname)
  from pg_proc p where p.pronamespace = 'public'::regnamespace
   and p.proname in ('ma_loan_range', 'ma_person_name', 'ma_borrower_label', 'ma_taken_detail', 'ma_loans_person_removed', 'ma_daily',
                     'ma_check_numbers');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname = 'ma_add_pieces'), 1,
  'ma_add_pieces: nur eine Signatur');
select ok((select 'security_invoker=true' = any (reloptions) from pg_class where oid = 'public.ma_pieces_v'::regclass),
  'ma_pieces_v bleibt security_invoker');

-- Bestand mit Anschaffungspreis (T108)
select pg_temp.mia();
insert into ma_ids values ('cat', public.ma_save_category(null, 'Kategorie 940'));
insert into ma_ids values ('helm', public.ma_save_material(null, pg_temp.id('cat'), 'Helm 940', null, 4, null, null,
  '[{"name": null, "numbers": ["helm-1", "helm-2", "helm-3", "helm-4", "helm-5", "helm-6"], "purchase_price": 40.5}]'));
insert into ma_ids values ('sonde', public.ma_save_material(null, pg_temp.id('cat'), 'Sonde 940', null, 4, null, null,
  '[{"name": null, "numbers": ["sonde-1", "sonde-2"]}]'));
select is((select count(*)::int from public.ma_pieces_v where material_id = pg_temp.id('helm') and purchase_price = 40.50), 6,
  'Anschaffungspreis beim Anlegen für alle Stücke');
select is((select count(*)::int from public.ma_pieces where material_id = pg_temp.id('sonde') and purchase_price is null), 2,
  'ohne Angabe leer (bisherige Oberfläche)');
select throws_ok($$ select public.ma_save_material(null, pg_temp.id('cat'), 'X', null, 4, null, null,
  '[{"name": null, "numbers": ["x-1"], "purchase_price": -1}]') $$, 'P0001', 'MA_VALUE_INVALID', 'negativer Preis beim Anlegen');
select is(public.ma_add_pieces(pg_temp.id('sonde'), null, array['sonde-3'], 12.3), array['sonde-3'], 'Stück mit Preis ergänzt');
select is((select purchase_price from public.ma_pieces where id = pg_temp.piece('sonde', 3)), 12.30, 'Preis gespeichert');
select lives_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('sonde', 1), pg_temp.piece('sonde', 2)], 20) $$, 'Preis eintragen');
select is((select sum(purchase_price) from public.ma_pieces where material_id = pg_temp.id('sonde')), 52.30, 'Preise der Stücke');
select lives_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('sonde', 1)], null) $$, 'Preis leeren');
select throws_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('sonde', 1)], 1.234) $$, 'P0001', 'MA_VALUE_INVALID', 'drei Nachkommastellen');
select throws_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('sonde', 1)], -0.01) $$, 'P0001', 'MA_VALUE_INVALID', 'negativ');
select throws_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('sonde', 1), pg_temp.piece('helm', 1)], 1) $$,
  'P0001', 'MA_VALUE_INVALID', 'Stücke zweier Materialien');
select throws_ok($$ select public.ma_set_purchase_price('{}', 1) $$, 'P0001', 'MA_VALUE_INVALID', 'keine Stücke');

-- Aktive suchen (T104)
select results_eq($$ select person_id, display_name, functions from public.ma_active_persons('neunvier') $$,
  $$ values ('c0000000-0000-4000-8000-000000000844'::uuid, 'Franz Neunvierzig'::text, null::text),
            ('c0000000-0000-4000-8000-000000000842', 'Fritz Neunvierzig', 'Trainer:in') $$,
  'nur Aktive, Rufname, nur heute gültige Funktion');
select is((select count(*)::int from public.ma_active_persons('Friedrich  Neun')), 1, 'Suche über Vor- und Nachname');
select is((select count(*)::int from public.ma_active_persons('n')), 0, 'unter 2 Zeichen kein Treffer');
select is((select count(*)::int from public.ma_active_persons('%_')), 0, 'Platzhalter wirken nicht');
select is((select count(*)::int from public.ea_persons), 0, 'Personen selbst bleiben für die Vorlage unlesbar');

-- Ausleihe anlegen (T105)
insert into ma_ids values ('l1', pg_temp.loan(null, 7, 14, 1, 2));
select results_eq($$ select borrower_kind::text, borrower_name, borrower_email, status::text, ends_on - starts_on, created_by
                       from public.ma_loans where id = pg_temp.id('l1') $$,
  $$ values ('member'::text, 'Paula Probe'::text, 'paula.probe@example.test'::text, 'reserved'::text, 7,
             'e0000000-0000-4000-8000-000000000841'::uuid) $$, 'Ausleihe für ein Mitglied');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('l1') and is_active), 2, 'zwei Stücke');
insert into ma_ids values ('l2', public.ma_save_loan(null, 'active', 'c0000000-0000-4000-8000-000000000842', 'wird ignoriert',
  'x@example.test', pg_temp.d(7), pg_temp.d(9), array[pg_temp.piece('helm', 3), pg_temp.piece('helm', 3)], '  Kurs  '));
select results_eq($$ select person_id, borrower_name, borrower_email, note from public.ma_loans where id = pg_temp.id('l2') $$,
  $$ values ('c0000000-0000-4000-8000-000000000842'::uuid, null::text, null::text, 'Kurs'::text) $$,
  'Aktive:r als Verweis, keine Kopie des Namens');

create function pg_temp.save(p_kind text, p_person uuid, p_name text, p_email text, p_a int, p_b int, p_pieces uuid[])
returns uuid language sql as $$
  select public.ma_save_loan(null, p_kind::public.ma_borrower_kind, p_person, p_name, p_email, pg_temp.d(p_a), pg_temp.d(p_b), p_pieces, null)
$$;
select throws_ok($$ select pg_temp.save('member', null, ' ', 'a@example.test', 1, 2, array[pg_temp.piece('helm', 4)]) $$, 'P0001', 'MA_BORROWER_REQUIRED', 'Name fehlt');
select throws_ok($$ select pg_temp.save('member', null, 'Paul', null, 1, 2, array[pg_temp.piece('helm', 4)]) $$, 'P0001', 'MA_BORROWER_REQUIRED', 'E-Mail fehlt');
select throws_ok($$ select pg_temp.save('active', null, 'Paul', null, 1, 2, array[pg_temp.piece('helm', 4)]) $$, 'P0001', 'MA_BORROWER_REQUIRED', 'Person fehlt');
select throws_ok(format('select pg_temp.save(%L, null, %L, %L, 1, 2, array[pg_temp.piece(%L, 4)])', 'member', 'Paul', e, 'helm'),
  'P0001', 'MA_EMAIL_INVALID', 'E-Mail ungültig: ' || e) from unnest(array['paul', 'paul@example', 'pa ul@example.test', '@example.test']) e;
select throws_ok($$ select pg_temp.save('active', 'c0000000-0000-4000-8000-000000000843', null, null, 1, 2, array[pg_temp.piece('helm', 4)]) $$, 'P0001', 'MA_PERSON_NOT_ACTIVE', 'ausgeschiedene Person');
select throws_ok($$ select pg_temp.save('member', null, 'Paul', 'p@example.test', 1, 2, '{}') $$, 'P0001', 'MA_PIECES_REQUIRED', 'keine Stücke');
select throws_ok($$ select pg_temp.save('member', null, 'Paul', 'p@example.test', 1, 2, null) $$, 'P0001', 'MA_PIECES_REQUIRED', 'Stücke null');
select throws_ok($$ select pg_temp.loan(null, 3, 2, 4) $$, 'P0001', 'MA_DATE_ORDER', 'Rückgabe vor Ausgabe');
select throws_ok($$ select pg_temp.loan(null, -1, 2, 4) $$, 'P0001', 'MA_DATE_PAST', 'Ausgabe gestern');
select throws_ok($$ select pg_temp.save('member', null, 'Paul', 'p@example.test', 1, 2, array[gen_random_uuid()]) $$, 'P0001', 'MA_NOT_FOUND', 'unbekanntes Stück');

-- Doppelbelegung (R21, R27, Q-MA31)
select throws_ok($$ select pg_temp.loan(null, 13, 20, 4, 2) $$, 'P0001', 'MA_PIECE_TAKEN', 'überschneidet sich um einen Tag');
create function pg_temp.detail(p_sql text) returns jsonb language plpgsql as $$
declare v text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v = pg_exception_detail;
  return v::jsonb;
end $$;
select is(pg_temp.detail('select pg_temp.loan(null, 13, 20, 4, 2)'),
  jsonb_build_object('material', 'Helm 940', 'number', 'helm-2', 'starts_on', pg_temp.d(7), 'ends_on', pg_temp.d(14)),
  'Meldung nennt Stück und Zeitraum, keinen Namen');
select is((select count(*)::int from public.ma_loans), 2, 'abgelehnte Ausleihe hinterlässt nichts');
insert into ma_ids values ('l3', pg_temp.loan(null, 14, 21, 2));
select pass('Ausgabe am Rückgabetag der vorigen Ausleihe erlaubt');
select throws_ok($$ select pg_temp.loan(null, 14, 14, 2) $$, 'P0001', 'MA_PIECE_TAKEN', 'eintägig am Ausgabetag einer anderen');
insert into ma_ids values ('l4', pg_temp.loan(null, 30, 30, 2));
select throws_ok($$ select pg_temp.loan(null, 30, 31, 2) $$, 'P0001', 'MA_PIECE_TAKEN', 'eintägige Ausleihe belegt ihren Tag');
select lives_ok($$ select pg_temp.loan(null, 28, 30, 2) $$, 'Rückgabe am Tag der eintägigen Ausleihe erlaubt');
select lives_ok($$ select pg_temp.loan(null, 0, 1, 5) $$, 'Ausgabe heute erlaubt');
select pg_temp.as_owner();
select throws_ok($$ insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on)
  values (pg_temp.id('l2'), pg_temp.piece('helm', 1), pg_temp.d(8), pg_temp.d(9)) $$, '23P01', null, 'Ausschlussbedingung greift ohne Funktion');

-- Ändern (T105, R28)
select pg_temp.mia();
select is(pg_temp.loan(pg_temp.id('l1'), 5, 14, 1, 2, 4), pg_temp.id('l1'), 'Zeitraum und Stücke geändert, eigene Belegung stört nicht');
select is((select count(*)::int from public.ma_loan_pieces where loan_id = pg_temp.id('l1') and starts_on = pg_temp.d(5)), 3, 'Kopien des Zeitraums gepflegt');
select throws_ok($$ select pg_temp.loan(pg_temp.id('l1'), 5, 15, 1, 2, 4) $$, 'P0001', 'MA_PIECE_TAKEN', 'Verlängern in die nächste Ausleihe');
select is((select ends_on from public.ma_loans where id = pg_temp.id('l1')), pg_temp.d(14), 'Ausleihe unverändert');
select public.ma_set_condition(array[pg_temp.piece('helm', 4)], 'defective', 'Riss');
select lives_ok($$ select pg_temp.loan(pg_temp.id('l1'), 6, 14, 1, 2, 4) $$, 'defektes Stück darf in bestehender Ausleihe bleiben');
select throws_ok($$ select pg_temp.loan(pg_temp.id('l3'), 14, 21, 4) $$, 'P0001', 'MA_PIECE_UNAVAILABLE', 'defektes Stück neu wählen');
select is(pg_temp.detail('select pg_temp.loan(pg_temp.id(''l3''), 14, 21, 4)'), '{"material": "Helm 940", "number": "helm-4"}'::jsonb, 'Meldung nennt das Stück');
select throws_ok($$ select pg_temp.loan(gen_random_uuid(), 14, 21, 1) $$, 'P0001', 'MA_NOT_FOUND', 'unbekannte Ausleihe');
select lives_ok($$ select public.ma_save_loan(pg_temp.id('l2'), 'member', null, 'Paul Muster', 'paul@example.test', pg_temp.d(7), pg_temp.d(9),
  array[pg_temp.piece('helm', 3)], null) $$, 'Wechsel von Aktive:r zu Mitglied');
select is((select anonymized_at from public.ma_loans where id = pg_temp.id('l2')), null, 'Wechsel macht nicht unkenntlich');
select lives_ok($$ select public.ma_save_loan(pg_temp.id('l2'), 'active', 'c0000000-0000-4000-8000-000000000842', null, null, pg_temp.d(7), pg_temp.d(9),
  array[pg_temp.piece('helm', 3)], 'Kurs') $$, 'und zurück');

-- Laufende und vergangene Ausleihe
select pg_temp.as_owner();
update public.ma_loans set starts_on = pg_temp.d(-3) where id = pg_temp.id('l4');
update public.ma_loan_pieces set starts_on = pg_temp.d(-3), ends_on = pg_temp.d(2) where loan_id = pg_temp.id('l4');
update public.ma_loans set ends_on = pg_temp.d(2) where id = pg_temp.id('l4');
select pg_temp.mia();
select lives_ok($$ select pg_temp.loan(pg_temp.id('l4'), -3, 3, 2) $$, 'laufende Ausleihe verlängern, Ausgabe unverändert');
select throws_ok($$ select pg_temp.loan(pg_temp.id('l4'), -2, 3, 2) $$, 'P0001', 'MA_DATE_PAST', 'Ausgabedatum in die Vergangenheit ändern');
select pg_temp.as_owner();
insert into public.ma_loans (id, borrower_kind, borrower_name, borrower_email, starts_on, ends_on) values
  ('d0000000-0000-4000-8000-000000000941', 'member', 'Alt Probe', 'alt@example.test', pg_temp.d(-10), pg_temp.d(-1));
insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on) values
  ('d0000000-0000-4000-8000-000000000941', pg_temp.piece('helm', 6), pg_temp.d(-10), pg_temp.d(-1));
select pg_temp.mia();
select throws_ok($$ select pg_temp.loan('d0000000-0000-4000-8000-000000000941', -10, -1, 6) $$, 'P0001', 'MA_LOAN_EXPIRED', 'Zeitraum vorbei: nur mit neuem Zeitraum');
select pg_temp.as_owner();
update public.ma_loans set status = 'returned', issued_on = starts_on, returned_on = ends_on, fee = 0, deposit = 0
 where id = 'd0000000-0000-4000-8000-000000000941';
update public.ma_loans set status = 'issued', issued_on = starts_on, fee = 0, deposit = 0 where id = pg_temp.id('l4');
select pg_temp.mia();
select throws_ok($$ select pg_temp.loan('d0000000-0000-4000-8000-000000000941', -10, 3, 6) $$, 'P0001', 'MA_LOAN_LOCKED', 'zurückgegebene Ausleihe ändern');
select throws_ok($$ select public.ma_cancel_loan('d0000000-0000-4000-8000-000000000941', null) $$, 'P0001', 'MA_LOAN_LOCKED', 'zurückgegebene Ausleihe absagen');

-- Absagen (T106)
select lives_ok($$ select public.ma_cancel_loan(pg_temp.id('l3'), ' Tour fällt aus ') $$, 'absagen');
select results_eq($$ select status::text, cancel_reason, cancelled_by, cancelled_at is not null from public.ma_loans where id = pg_temp.id('l3') $$,
  $$ values ('cancelled'::text, 'Tour fällt aus'::text, 'e0000000-0000-4000-8000-000000000841'::uuid, true) $$, 'Grund und Stempel');
select throws_ok($$ select public.ma_cancel_loan(pg_temp.id('l3'), null) $$, 'P0001', 'MA_LOAN_LOCKED', 'zweite Absage');
select throws_ok($$ select pg_temp.loan(pg_temp.id('l3'), 14, 21, 2) $$, 'P0001', 'MA_LOAN_LOCKED', 'abgesagte Ausleihe ändern');
select throws_ok($$ select public.ma_cancel_loan(gen_random_uuid(), null) $$, 'P0001', 'MA_NOT_FOUND', 'unbekannte Ausleihe absagen');
insert into ma_ids values ('l5', pg_temp.loan(null, 14, 21, 2));
select pass('Stück nach der Absage wieder frei');

-- Belegung, Hinweise, Namen (T107)
select results_eq($$ select borrower_label, piece_fails, count(*)::int from public.ma_occupancy(pg_temp.d(6), pg_temp.d(14))
                      where loan_id in (pg_temp.id('l1'), pg_temp.id('l2')) group by 1, 2 order by 1, 2 $$,
  $$ values ('Fritz Neunvierzig'::text, false, 1), ('Paula Probe', false, 2), ('Paula Probe', true, 1) $$,
  'bearbeiten: Namen und „Stück fällt aus“');
select is((select count(*)::int from public.ma_occupancy(pg_temp.d(14), pg_temp.d(21)) where loan_id = pg_temp.id('l3')), 0, 'abgesagte belegen nicht');
select lives_ok($$ select public.ma_occupancy(pg_temp.d(0), pg_temp.d(92)) $$, '93 Tage erlaubt');
select throws_ok($$ select public.ma_occupancy(pg_temp.d(0), pg_temp.d(93)) $$, 'P0001', 'MA_RANGE_TOO_LONG', '94 Tage zu lang');
select throws_ok($$ select public.ma_occupancy(pg_temp.d(1), pg_temp.d(0)) $$, 'P0001', 'MA_DATE_ORDER', 'Zeitraum verdreht');
select results_eq($$ select loan_id, pieces from public.ma_failed_loans() where loan_id = pg_temp.id('l1') $$,
  $$ values (pg_temp.id('l1'), 'Helm 940 Nr. helm-4'::text) $$, 'Ausleihe mit ausgefallenem Stück');
select results_eq($$ select borrower_label, created_by_name, updated_by_name from public.ma_loan_labels(array[pg_temp.id('l2')]) $$,
  $$ values ('Fritz Neunvierzig'::text, 'Mia Test'::text, 'Mia Test'::text) $$, 'Namen für Liste und Ansicht');

select pg_temp.vorstand();
select is((select count(*)::int from public.ma_loans), 0, 'lesen: keine Ausleihen (Personendaten)');
select ok((select count(*) from public.ma_loan_pieces) > 0, 'lesen: Belegung der Stücke sichtbar');
select is((select count(borrower_label)::int from public.ma_occupancy(pg_temp.d(0), pg_temp.d(30))), 0, 'lesen: Plan ohne Namen');
select ok((select count(*) from public.ma_occupancy(pg_temp.d(0), pg_temp.d(30))) > 0, 'lesen: Plan zeigt Belegung');
select throws_ok($$ select pg_temp.loan(null, 1, 2, 6) $$, 'P0001', 'MA_FORBIDDEN', 'lesen: nicht anlegen');
select throws_ok($$ select public.ma_cancel_loan(pg_temp.id('l1'), null) $$, 'P0001', 'MA_FORBIDDEN', 'lesen: nicht absagen');
select throws_ok($$ select public.ma_active_persons('neun') $$, 'P0001', 'MA_FORBIDDEN', 'lesen: keine Personensuche');
select throws_ok($$ select public.ma_failed_loans() $$, 'P0001', 'MA_FORBIDDEN', 'lesen: keine Hinweise');
select throws_ok($$ select public.ma_loan_labels('{}') $$, 'P0001', 'MA_FORBIDDEN', 'lesen: keine Namen');
select throws_ok($$ select public.ma_set_purchase_price(array[pg_temp.piece('helm', 1)], 1) $$, 'P0001', 'MA_FORBIDDEN', 'lesen: kein Preis');
select throws_ok($$ insert into public.ma_loan_pieces values (pg_temp.id('l1'), pg_temp.piece('helm', 6), public.ad_today(), public.ad_today()) $$, '42501', null, 'kein direktes Schreiben');

-- Zählung (T109, R31)
select results_eq($$ select pg_temp.n(p.number), s.loan_count, s.loan_days from public.ma_piece_stats(pg_temp.d(-30), pg_temp.d(60)) s
                       join public.ma_pieces p on p.id = s.piece_id where p.material_id = pg_temp.id('helm') order by 1 $$,
  $$ values (1, 0, 0), (2, 1, 4), (3, 0, 0), (4, 0, 0), (5, 0, 0), (6, 1, 10) $$,
  'ausgegebene (bis heute) und zurückgegebene zählen, reservierte und abgesagte nicht; alle Stücke gelistet');
select throws_ok($$ select public.ma_piece_stats(pg_temp.d(1), pg_temp.d(0)) $$, 'P0001', 'MA_DATE_ORDER', 'Auswertung: Zeitraum verdreht');

-- Ohne Recht auf MA
select pg_temp.as_user('00000000-0000-4000-8000-0000000009ff');
select throws_ok($$ select public.ma_occupancy(pg_temp.d(0), pg_temp.d(1)) $$, 'P0001', 'MA_FORBIDDEN', 'ohne MA: kein Plan');
select throws_ok($$ select public.ma_piece_stats(pg_temp.d(0), pg_temp.d(1)) $$, 'P0001', 'MA_FORBIDDEN', 'ohne MA: keine Auswertung');
select is((select count(*)::int from public.ma_loan_pieces), 0, 'ohne MA: keine Belegung');

-- Material löschen (R32, A33)
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_delete_material(pg_temp.id('helm')) $$, 'P0001', 'MA_HAS_LOANS', 'Material mit Ausleihen');
select is((select count(*)::int from public.ma_pieces where material_id = pg_temp.id('helm')), 6, 'nichts gelöscht');
select pg_temp.mia();
insert into ma_ids values ('ls', public.ma_save_loan(null, 'member', null, 'Paul', 'p@example.test', pg_temp.d(1), pg_temp.d(2), array[pg_temp.piece('sonde', 1)], null));
select public.ma_cancel_loan(pg_temp.id('ls'), null);
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_delete_material(pg_temp.id('sonde')) $$, 'P0001', 'MA_HAS_LOANS', 'auch eine abgesagte Ausleihe sperrt');

-- Person gelöscht (P18)
select pg_temp.as_owner();
delete from public.ea_properties where person_id = 'c0000000-0000-4000-8000-000000000842';
select lives_ok($$ delete from public.ea_persons where id = 'c0000000-0000-4000-8000-000000000842' $$, 'Person mit Ausleihe lässt sich löschen');
select results_eq($$ select person_id, note, anonymized_at is not null, status::text from public.ma_loans where id = pg_temp.id('l2') $$,
  $$ values (null::uuid, null::text, true, 'reserved'::text) $$, 'Ausleihe bleibt, unkenntlich');
select pg_temp.mia();
select is((select borrower_label from public.ma_occupancy(pg_temp.d(7), pg_temp.d(9)) where loan_id = pg_temp.id('l2')), 'unkenntlich', 'Plan zeigt „unkenntlich“');

-- Löschung nach 6 Monaten (T110, R24)
select pg_temp.as_owner();
insert into public.ma_loans (id, borrower_kind, person_id, borrower_name, borrower_email, starts_on, ends_on, status, cancelled_at, cancel_reason, note,
                             issued_on, returned_on, fee, deposit)
select v.id::uuid, v.kind::public.ma_borrower_kind, v.person::uuid, v.name, v.email, v.e - 3, v.e, v.status::public.ma_loan_status,
       case when v.status = 'cancelled' then now() end, v.reason, 'Notiz',
       case when v.status = 'returned' then v.e - 3 end, case when v.status = 'returned' then v.e end,
       case when v.status = 'returned' then 0 end, case when v.status = 'returned' then 0 end
  from (values
    ('d0000000-0000-4000-8000-000000000951', 'member', null, 'Genau', 'g@example.test', (public.ma_today() - interval '6 months')::date, 'reserved', null),
    ('d0000000-0000-4000-8000-000000000952', 'member', null, 'Drüber', 'd@example.test', (public.ma_today() - interval '6 months')::date - 1, 'returned', null),
    ('d0000000-0000-4000-8000-000000000953', 'active', 'c0000000-0000-4000-8000-000000000844', null, null, (public.ma_today() - interval '6 months')::date - 1, 'cancelled', 'krank')
  ) v(id, kind, person, name, email, e, status, reason);
insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on)
select id, pg_temp.piece('helm', 6), starts_on, ends_on from public.ma_loans where id = 'd0000000-0000-4000-8000-000000000952';
select is(public.ma_daily(), 0, 'ma_daily: Rückgabe bleibt die Zahl gelöschter Stücke');
select results_eq($$ select id, coalesce(borrower_name, borrower_email, person_id::text, note, cancel_reason) is null, anonymized_at is not null, status::text
                       from public.ma_loans where id between 'd0000000-0000-4000-8000-000000000951' and 'd0000000-0000-4000-8000-000000000953' order by id $$,
  $$ values ('d0000000-0000-4000-8000-000000000951'::uuid, false, false, 'reserved'::text),
            ('d0000000-0000-4000-8000-000000000952', true, true, 'returned'),
            ('d0000000-0000-4000-8000-000000000953', true, true, 'cancelled') $$, 'genau 6 Monate bleibt, danach leer, auch abgesagte');
select is((select loan_count from (select pg_temp.vorstand()) x, public.ma_piece_stats((public.ma_today() - interval '7 months')::date, public.ma_today()) s
            where s.piece_id = pg_temp.piece('helm', 6)), 2, 'unkenntliche Ausleihen zählen weiter');

select * from finish();
rollback;
