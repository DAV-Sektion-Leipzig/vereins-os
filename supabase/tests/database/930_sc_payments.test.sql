-- Schnittstellen-Connector, Bezahldienst Stripe (spec.md SC Abschnitt 12, R19–R27): Anbindung, Zahlungen eines
-- Fachmoduls (Beispiel Materialausleihe), Zustände, doppelte und verspätete Meldungen, Rechte.
-- Seed: b…01 Admin, b…02 Geschäftsstelle (MA verwalten), b…09 Referent:in (MA lesen).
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

-- So greift die Materialausleihe zu: eigene Funktion mit eigener Rechteprüfung ruft sc_payment_request auf
create function public.ma_test_payment(p_loan text, p_cents int) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform public.ma_require('edit');
  return public.sc_payment_request('MA', 'ma_loan:' || p_loan, 'Leihgebühr', p_cents);
end $$;
grant execute on function public.ma_test_payment(text, int) to authenticated;

-- Struktur und Grants
select ok((select relrowsecurity from pg_class where oid = 'public.sc_payments'::regclass), 'RLS auf sc_payments');
select ok(not has_table_privilege('anon', 'public.sc_payments', 'SELECT'), 'anon liest keine Zahlungen');
select ok(not has_table_privilege('authenticated', 'public.sc_payments', 'INSERT, UPDATE, DELETE'), 'kein direktes Schreiben');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
            and (p.proname like 'sc_payment%' or p.proname = 'sc_webhook_secret') and p.proname <> 'sc_payment_create_test'
            and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))),
  0, 'Zahlungsfunktionen nicht direkt für Nutzer');
select ok(not has_function_privilege('anon', 'public.sc_payment_create_test()', 'EXECUTE'), 'anon: keine Testzahlung');

-- Anbindung
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
create temp table conn on commit drop as
  select public.sc_save_connection(null, 'payment_stripe', 'Stripe Test', null, null, null) as id;
grant select on conn to authenticated, service_role;
select is((select sender_email::text from public.sc_connections where id = (select id from conn)), null, 'Bezahldienst ohne Absender');
select throws_ok($$ select public.sc_save_connection(null, 'email_brevo', 'Ohne Absender', null, 'X', null) $$,
  'P0001', 'SC_EMAIL_INVALID', 'E-Mail braucht weiter einen Absender');
select throws_ok($$ select public.sc_set_key((select id from conn), 'pk_test_oeffentlich1234', null) $$,
  'P0001', 'SC_STRIPE_KEY_INVALID', 'öffentlicher Key abgelehnt');
select lives_ok($$ select public.sc_set_key((select id from conn), 'rk_test_geheim0000k3x9', null) $$, 'eingeschränkter Test-Key');
select is((select key_mode from public.sc_connections where id = (select id from conn)), 'test', 'Testmodus erkannt');
select throws_ok($$ select public.sc_set_key((select id from conn), 'sk_live_geheim0000k3x9', null) $$,
  'P0001', 'SC_MODE_FIXED', 'Live-Key braucht eine eigene Anbindung (R21)');
select throws_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'P0001', 'SC_WEBHOOK_MISSING',
  'nicht aktiv ohne Signaturschlüssel (R22)');
select throws_ok($$ select public.sc_set_webhook_secret((select id from conn), 'falsch') $$, 'P0001', 'SC_WEBHOOK_INVALID', 'Form geprüft');
select lives_ok($$ select public.sc_set_webhook_secret((select id from conn), 'whsec_geheim12345678') $$, 'Signaturschlüssel hinterlegt');
select throws_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'P0001', 'SC_TEST_REQUIRED', 'Test nötig (R3)');
select pg_temp.as_owner();
select is(public.sc_webhook_secret((select id from conn)), 'whsec_geheim12345678', 'Signaturschlüssel in Vault');
select is((select count(*)::int from public.sc_log where message like '%geheim%'), 0, 'keine Geheimnisse im Protokoll');
select throws_ok($$ select * from public.sc_test_prepare((select id from conn), 'b0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'SC_KIND_FIXED', 'keine Test-E-Mail über den Bezahldienst');
select throws_ok($$ select public.sc_payment_test_prepare((select id from conn), 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SC_FORBIDDEN', 'Verbindungstest nur mit SC bearbeiten');
select lives_ok($$ select public.sc_test_report((select id from conn), 'b0000000-0000-4000-8000-000000000001', true, null) $$, 'Test ok');

-- Zahlung aus der Materialausleihe
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.sc_set_webhook_secret((select id from conn), 'whsec_geheim12345678') $$, 'P0001', 'SC_FORBIDDEN',
  'Geschäftsstelle hinterlegt keinen Signaturschlüssel');
select throws_ok($$ select public.ma_test_payment('1', 1200) $$, 'P0001', 'SC_PAYMENT_UNAVAILABLE', 'ohne aktive Anbindung');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'aktiviert');
select throws_ok($$ select public.sc_payment_create_test() $$, 'P0001', 'SC_MODULE_NOT_ALLOWED', 'Testzahlung braucht Freigabe für SC');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.ma_test_payment('1', 1200) $$, 'P0001', 'SC_MODULE_NOT_ALLOWED', 'MA nicht freigegeben (R2)');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.sc_set_modules((select id from conn), '{MA,SC}') $$, 'MA und SC freigegeben');
select lives_ok($$ select public.sc_payment_create_test() $$, 'Testzahlung im Testmodus');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select throws_ok($$ select public.ma_test_payment('1', 1200) $$, 'P0001', 'MA_FORBIDDEN', 'Referent:in ohne MA bearbeiten');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
create temp table pay on commit drop as select public.ma_test_payment('1', 1200) as id;
grant select on pay to authenticated, service_role;
select is(public.ma_test_payment('1', 1200), (select id from pay), 'gleiche Referenz: gleiche Zahlung (R20)');
select throws_ok($$ select public.ma_test_payment('1', 1300) $$, 'P0001', 'SC_PAYMENT_CONFLICT', 'anderer Betrag abgelehnt');
select throws_ok($$ select public.ma_test_payment('2', 49) $$, 'P0001', 'SC_AMOUNT_INVALID', 'unter 0,50 €');
select throws_ok($$ select public.ma_test_payment('2', 100001) $$, 'P0001', 'SC_AMOUNT_INVALID', 'über 1.000 €');
select is((select count(*)::int from public.sc_payments where module_code = 'MA'), 1, 'Geschäftsstelle liest die Zahlung');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select is((select count(*)::int from public.sc_payments), 0, 'Referent:in liest keine Zahlungen');

-- Zahlungslink
select pg_temp.as_owner();
set local role service_role;
select throws_ok($$ select * from public.sc_payment_prepare((select id from pay), 'b0000000-0000-4000-8000-000000000009') $$,
  'P0001', 'SC_FORBIDDEN', 'kein Link ohne MA bearbeiten');
select results_eq($$ select attempt, amount_cents, description from public.sc_payment_prepare((select id from pay),
                     'b0000000-0000-4000-8000-000000000002') $$, $$ values (1, 1200, 'Leihgebühr'::text) $$, 'Angaben für Stripe');
select public.sc_payment_link_report((select id from pay), 1, null, null, null, 'server', 'Zeitüberschreitung');
select is((select attempt from public.sc_payments where id = (select id from pay)), 1, 'unklarer Ausgang: gleicher Idempotency-Key');
select public.sc_payment_link_report((select id from pay), 1, null, null, null, 'request', '400 abgelehnt');
select is((select attempt from public.sc_payments where id = (select id from pay)), 2, 'klare Ablehnung: neuer Versuch');
select public.sc_payment_link_report((select id from pay), 1, 'cs_alt', 'https://x.test', now(), null, null);
select is((select state::text from public.sc_payments where id = (select id from pay)), 'requested', 'veralteter Versuch ignoriert');
select public.sc_payment_link_report((select id from pay), 2, 'cs_2', 'https://checkout.stripe.test/2', now() + interval '1 day', null, null);
select is((select state::text from public.sc_payments where id = (select id from pay)), 'open', 'offen');
select throws_ok($$ select * from public.sc_payment_prepare((select id from pay), 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SC_PAYMENT_STATE', 'kein zweiter Link neben einem offenen');

-- Meldungen
select is(public.sc_payment_apply((select id from pay), gen_random_uuid(), 'paid', 'cs_2', 'pi_1', 1200, 'eur', false),
  'ignored', 'fremde Anbindung');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'paid', 'cs_2', 'pi_1', 1200, 'eur', true),
  'ignored', 'Live-Meldung an Test-Anbindung');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'paid', 'cs_2', 'pi_1', 100, 'eur', false),
  'rejected', 'falscher Betrag (R23)');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'expired', 'cs_alt', null, 1200, 'eur', false),
  'ignored', 'alter Link läuft ab');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'expired', 'cs_2', null, 1200, 'eur', false),
  'applied', 'Link abgelaufen');
select results_eq($$ select state::text, attempt, checkout_url from public.sc_payments where id = (select id from pay) $$,
  $$ values ('expired'::text, 3, null::text) $$, 'neuer Link möglich');
select public.sc_payment_prepare((select id from pay), 'b0000000-0000-4000-8000-000000000002');
select public.sc_payment_link_report((select id from pay), 3, 'cs_3', 'https://checkout.stripe.test/3', now() + interval '1 day', null, null);
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'processing', 'cs_3', 'pi_3', 1200, 'eur', false),
  'applied', 'in Bearbeitung (z. B. Lastschrift)');
select throws_ok($$ select public.sc_payment_cancel((select id from pay), 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SC_PAYMENT_STATE', 'kein Storno während der Bearbeitung');
select is(public.sc_payment_refunded((select id from pay), (select id from conn), 'pi_3', 100, false), 'retry', 'Erstattung vor bezahlt');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'paid', 'cs_3', 'pi_3', 1200, 'eur', false), 'applied', 'bezahlt');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'paid', 'cs_3', 'pi_3', 1200, 'eur', false), 'ignored', 'doppelte Meldung');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'expired', 'cs_3', 'pi_3', 1200, 'eur', false), 'ignored', 'bezahlt bleibt bezahlt');
select is(public.sc_payment_apply((select id from pay), (select id from conn), 'paid', 'cs_9', 'pi_9', 1200, 'eur', false), 'rejected', 'zweite Zahlung gemeldet');
select ok((select paid_at is not null from public.sc_payments where id = (select id from pay)), 'bezahlt am');

-- Erstattung im Stripe-Konto
select is(public.sc_payment_refunded((select id from pay), (select id from conn), 'pi_9', 1200, false), 'ignored',
  'Erstattung der doppelten Zahlung ändert die gültige nicht');
select is(public.sc_payment_refunded((select id from pay), (select id from conn), 'pi_3', 500, false), 'applied', 'Teil erstattet');
select is((select state::text from public.sc_payments where id = (select id from pay)), 'partially_refunded', 'teilweise erstattet');
select is(public.sc_payment_refunded((select id from pay), (select id from conn), 'pi_3', 1200, false), 'applied', 'Rest erstattet');
select is(public.sc_payment_refunded((select id from pay), (select id from conn), 'pi_3', 500, false), 'ignored', 'verspätete Meldung');
select is((select state::text from public.sc_payments where id = (select id from pay)), 'refunded', 'erstattet');

-- Storno gibt die Referenz frei; 3 Fehler stören die Anbindung
select pg_temp.as_owner();
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
create temp table pay2 on commit drop as select public.ma_test_payment('2', 500) as id;
grant select on pay2 to service_role;
select pg_temp.as_owner();
set local role service_role;
select lives_ok($$ select public.sc_payment_cancel((select id from pay2), 'b0000000-0000-4000-8000-000000000002') $$, 'storniert');
select pg_temp.as_owner();
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
create temp table pay3 on commit drop as select public.ma_test_payment('2', 700) as id;
grant select on pay3 to service_role;
select isnt((select id from pay3), (select id from pay2), 'nach Storno neue Zahlung mit neuem Betrag');
select pg_temp.as_owner();
set local role service_role;
select public.sc_payment_prepare((select id from pay3), 'b0000000-0000-4000-8000-000000000002');
select public.sc_payment_link_report((select id from pay3), 1, null, null, null, 'server', 'x') from generate_series(1, 3);
select is((select state::text from public.sc_connections where id = (select id from conn)), 'disturbed', 'gestört nach 3 Fehlern (R7)');

-- Löschlauf
select pg_temp.as_owner();
update public.sc_payments set state_changed_at = now() - interval '6 years' where id = (select id from pay);
select public.sc_payments_cleanup();
select is((select count(*)::int from public.sc_payments where id = (select id from pay)), 0, 'nach 5 Jahren gelöscht');

select * from finish();
rollback;
