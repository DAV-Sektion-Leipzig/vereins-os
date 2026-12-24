-- Schnittstellen-Connector, wöchentliche Abzüge (nachtrag-abzuege.md, R28 bis R41; Betriebskonzept BK-R1 bis BK-R8):
-- Struktur und Rechte, Anbindung der Art Speicher, Vollständigkeit der Tabellen, CSV (NULL, Sonderzeichen), inhalt.csv,
-- Läufe (anstoßen, abschließen, hängende Läufe, mehrfaches Auslösen), E-Mails, Zeitsteuerung.
-- Seed: b…01/a…01 Admin, b…02/a…02 Geschäftsstelle, b…08/a…08 Notfall-Admin, b…09/a…09 Referent:in.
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

-- Struktur, RLS, Grants ------------------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.sc_backup_runs'::regclass), 'RLS auf sc_backup_runs');
select ok(not has_table_privilege('anon', 'public.sc_backup_runs', 'SELECT'), 'anon liest keine Läufe');
select ok(has_table_privilege('authenticated', 'public.sc_backup_runs', 'SELECT'), 'Läufe lesbar (mit RLS)');
select ok(not has_table_privilege('authenticated', 'public.sc_backup_runs', 'INSERT, UPDATE, DELETE'), 'Läufe nicht direkt änderbar');
select ok(not has_function_privilege('anon', 'public.sc_backup_request()', 'EXECUTE'), 'anon stößt keinen Abzug an');
select ok(has_function_privilege('authenticated', 'public.sc_backup_request()', 'EXECUTE'), 'Abzug von Hand über Funktion');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_table_csv(uuid, text)', 'EXECUTE'),
  'Tabelleninhalt als CSV nicht für Nutzer');
select ok(not has_function_privilege('anon', 'public.sc_backup_table_csv(uuid, text)', 'EXECUTE'),
  'Tabelleninhalt als CSV nicht für anon');
select ok(has_function_privilege('service_role', 'public.sc_backup_table_csv(uuid, text)', 'EXECUTE'),
  'Tabelleninhalt als CSV für die Edge Function');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_start(uuid)', 'EXECUTE'), 'sc_backup_start nur service_role');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_finish(uuid, boolean, int, bigint, bigint, text)', 'EXECUTE'),
  'sc_backup_finish nur service_role');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_manifest(uuid, jsonb)', 'EXECUTE'),
  'sc_backup_manifest nur service_role');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_launch(text, uuid)', 'EXECUTE'), 'sc_backup_launch nur intern');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_dispatch()', 'EXECUTE'), 'sc_backup_dispatch nur Job');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_close(uuid, boolean, int, bigint, bigint, text)', 'EXECUTE'),
  'sc_backup_close nur intern');
select ok(not has_function_privilege('authenticated', 'public.sc_backup_test_prepare(uuid, uuid)', 'EXECUTE'),
  'sc_backup_test_prepare nur service_role');
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public'
                         and table_name in ('sc_connections', 'sc_backup_runs') and column_name ~ '(secret|key)$'),
  'keine Spalte für Key oder Secret');
select results_eq($$ select jobname::text, schedule::text from cron.job where jobname like 'sc-backup%' order by jobname $$,
  $$ values ('sc-backup'::text, '30 1 * * 1'::text), ('sc-backup-watch', '20 2 * * *') $$,
  'Zeitsteuerung: Nacht auf Montag, Überwachung täglich (BK-R1)');

-- Welche Tabellen (R30, R31) -------------------------------------------------------------------------------------------
select is_empty(
  $$ select c.relname::text from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition
        and c.relname::text not in (select public.sc_backup_tables())
        and c.relname::text not in (select table_name from public.sc_backup_excluded()) $$,
  'jede Tabelle in public ist im Abzug oder ausdrücklich ausgeschlossen (neue Tabelle ohne Modulkürzel? Dann hier entscheiden)');
select is_empty(
  $$ select table_name from public.sc_backup_excluded()
      where btrim(reason) = '' or to_regclass('public.' || table_name) is null $$,
  'Ausschlussliste: jeder Eintrag hat einen Grund und die Tabelle gibt es');
select results_eq($$ select table_name from public.sc_backup_excluded() order by 1 $$,
  $$ values ('sc_backup_runs'::text), ('sc_log'), ('sc_outbox') $$,
  'Ausschlussliste: Postausgang und Protokolle des SC (BK-R2); Änderungen nur bewusst');
select is_empty($$ select t from public.sc_backup_tables() t where t in (select table_name from public.sc_backup_excluded()) $$,
  'ausgeschlossene Tabellen sind nicht im Abzug');
select ok((select count(*) = 6 from public.sc_backup_tables() t
            where t in ('ea_persons', 'ea_properties', 'gr_health_notes', 'gr_emergency_contacts', 'fi_collections', 'ad_audit_log')),
  'Fachtabellen vollständig, auch Bankverbindungen (Eigenschaften, Einzug) und Hinweise zu Unverträglichkeiten (Q-BK11)');
select is_empty(
  $$ select t from public.sc_backup_tables() t join pg_class c on c.oid = to_regclass('public.' || t) where c.relkind = 'v' $$,
  'Sichten sind nicht im Abzug');

-- Anbindung der Art Speicher (R28, R29) --------------------------------------------------------------------------------
select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select throws_ok($$ select public.sc_save_storage(null, 'Speicher', repeat('a', 32), 'abzuege-test', null) $$,
  'P0001', 'SC_FORBIDDEN', 'Referent:in legt keinen Speicher an');
select throws_ok($$ select public.sc_backup_request() $$, 'P0001', 'SC_FORBIDDEN', 'Referent:in stößt keinen Abzug an');
select is((select count(*)::int from public.sc_backup_runs), 0, 'Referent:in sieht keine Läufe');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.sc_save_storage(null, 'Speicher', repeat('a', 32), 'abzuege-test', null) $$,
  'P0001', 'SC_FORBIDDEN', 'Geschäftsstelle legt keinen Speicher an');
select throws_ok($$ select public.sc_backup_request() $$, 'P0001', 'SC_FORBIDDEN', 'Geschäftsstelle stößt keinen Abzug an (BK-R7: Admin)');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.sc_save_storage(null, 'Speicher', 'keine-id', 'abzuege-test', null) $$,
  'P0001', 'SC_STORAGE_INVALID', 'Account-ID hat 32 Zeichen (0–9, a–f)');
select throws_ok($$ select public.sc_save_storage(null, 'Speicher', repeat('a', 32), 'Mit Leerzeichen', null) $$,
  'P0001', 'SC_STORAGE_INVALID', 'Name des Buckets ungültig');
select throws_ok($$ select public.sc_save_connection(null, 'storage_r2', 'Speicher', null, 'Vereins OS', null) $$,
  '23514', null, 'Speicher ohne Konto und Bucket lehnt die Datenbank ab');
create temp table conn on commit drop as
  select public.sc_save_storage(null, ' Speicher Test ', upper(repeat('0a', 16)), 'abzuege-test', null) as id;
grant select on conn to authenticated;
create temp table mail_conn on commit drop as
  select public.sc_save_connection(null, 'email_brevo', 'E-Mail Abzugstest', 'vereinsos.test@example.org', 'Vereins OS (TEST)', null) as id;
grant select on mail_conn to authenticated;
select results_eq(
  $$ select kind::text, name, state::text, storage_account_id, storage_bucket, sender_email::text, key_last4
       from public.sc_connections where id = (select id from conn) $$,
  $$ values ('storage_r2'::text, 'Speicher Test'::text, 'disabled'::text, repeat('0a', 16), 'abzuege-test'::text, null::text, null::text) $$,
  'neu: Art Speicher, abgeschaltet, ohne Key; Account-ID klein geschrieben');
select throws_ok($$ select public.sc_save_storage(null, 'speicher test', repeat('b', 32), 'anderer', null) $$,
  'P0001', 'SC_NAME_TAKEN', 'Name eindeutig');
select throws_ok(
  $$ select public.sc_save_storage((select id from mail_conn), 'X', repeat('b', 32), 'anderer', null) $$,
  'P0001', 'SC_KIND_FIXED', 'eine E-Mail-Anbindung wird kein Speicher');
select throws_ok($$ select public.sc_set_storage_key((select id from mail_conn), repeat('a', 32), repeat('c', 64), null) $$,
  'P0001', 'SC_KIND_FIXED', 'Zugangsdaten des Speichers nur für die Art Speicher');

select throws_ok($$ select public.sc_set_storage_key((select id from conn), 'kurz', repeat('c', 64), null) $$,
  'P0001', 'SC_STORAGE_KEY_INVALID', 'Access Key ID zu kurz');
select throws_ok($$ select public.sc_set_storage_key((select id from conn), repeat('a', 32), 'mit:doppelpunkt', null) $$,
  'P0001', 'SC_STORAGE_KEY_INVALID', 'Secret Access Key ungültig');
select throws_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'P0001', 'SC_KEY_MISSING',
  'aktivieren ohne Key');
select lives_ok($$ select public.sc_set_storage_key((select id from conn), repeat('a', 32), repeat('c', 60) || '9f3e', null) $$,
  'Zugangsdaten hinterlegen');
select is((select key_last4 from public.sc_connections where id = (select id from conn)), '9f3e',
  'nur die letzten 4 Zeichen sichtbar (R11)');
select is((select count(*)::int from public.sc_log where message like '%' || repeat('c', 20) || '%'), 0,
  'Zugangsdaten nicht im Protokoll');
select throws_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'P0001', 'SC_TEST_REQUIRED',
  'aktivieren ohne erfolgreichen Test (R3)');
select throws_ok($$ select public.sc_backup_request() $$, 'P0001', 'SC_BACKUP_UNAVAILABLE',
  'ohne Vault-Einträge (lokaler Stack) kein Abzug von Hand');

-- Verbindung testen (Funktionen der Edge Function; als Eigentümer wie in 900_sc.test.sql)
select pg_temp.as_owner();
select is(public.sc_vault_get('sc_connection_' || (select id from conn)), repeat('a', 32) || ':' || repeat('c', 60) || '9f3e',
  'Zugangsdaten liegen in Vault');
select throws_ok($$ select * from public.sc_backup_test_prepare((select id from conn), 'b0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'SC_FORBIDDEN', 'Test nur mit SC ≥ bearbeiten');
select throws_ok(
  $$ select * from public.sc_backup_test_prepare((select id from mail_conn), 'b0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'SC_KIND_FIXED', 'Speichertest nur für die Art Speicher');
select results_eq($$ select account_id, bucket from public.sc_backup_test_prepare((select id from conn),
                     'b0000000-0000-4000-8000-000000000001') $$,
  $$ values (repeat('0a', 16), 'abzuege-test'::text) $$, 'Test bekommt Konto und Bucket');
select lives_ok($$ select public.sc_test_report((select id from conn), 'b0000000-0000-4000-8000-000000000001', true, null) $$,
  'Test erfolgreich melden');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.sc_set_state((select id from conn), 'active') $$, 'aktivieren nach erfolgreichem Test');
create temp table conn2 on commit drop as
  select public.sc_save_storage(null, 'Zweiter Speicher', repeat('b', 32), 'zweiter', null) as id;
grant select on conn2 to authenticated;
select lives_ok($$ select public.sc_set_storage_key((select id from conn2), repeat('d', 32), repeat('e', 64), null) $$,
  'zweiter Speicher: Zugangsdaten');
select pg_temp.as_owner();
select public.sc_test_report((select id from conn2), 'b0000000-0000-4000-8000-000000000001', true, null);
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.sc_set_state((select id from conn2), 'active') $$, 'P0001', 'SC_ALREADY_ACTIVE',
  'höchstens ein aktiver Speicher (R4)');

-- Ohne Vault-Einträge tut der wöchentliche Lauf nichts (lokaler Stack, CI)
select pg_temp.as_owner();
select lives_ok($$ select public.sc_backup_dispatch() $$, 'wöchentlicher Lauf ohne Vault-Einträge');
select is((select count(*)::int from public.sc_backup_runs), 0, 'ohne Vault-Einträge kein Lauf');

-- Lauf anstoßen (R39) --------------------------------------------------------------------------------------------------
-- E-Mail-Anbindung für SC freigeben, damit die Hinweise in den Postausgang kommen
insert into public.sc_connection_modules (connection_id, module_code) values ((select id from mail_conn), 'SC');
select vault.create_secret('http://localhost:54321/functions/v1/sc-send', 'sc_dispatch_url');
select vault.create_secret('test-geheimnis-nur-lokal', 'sc_dispatch_secret');
select is(public.sc_backup_url(), 'http://localhost:54321/functions/v1/sc-backup', 'Adresse der Edge Function aus sc_dispatch_url');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
create temp table run1 on commit drop as select public.sc_backup_request() as id;
grant select on run1 to authenticated;
select results_eq(
  $$ select state::text, trigger, backup_date, started_by, connection_id = (select id from conn), finished_at is null
       from public.sc_backup_runs where id = (select id from run1) $$,
  $$ values ('running'::text, 'manual'::text, public.ad_today(), 'b0000000-0000-4000-8000-000000000001'::uuid, true, true) $$,
  'Abzug von Hand: Lauf angelegt, Ordner = heute');
select throws_ok($$ select public.sc_backup_request() $$, 'P0001', 'SC_BACKUP_RUNNING',
  'zweites Auslösen, solange einer läuft (R36)');
select pg_temp.as_owner();
select is(public.sc_backup_launch('schedule', null), null, 'zeitgesteuerter Lauf überspringt, solange einer läuft');
select is((select count(*)::int from public.sc_backup_runs), 1, 'kein zweiter Lauf');

-- CSV (R32) ------------------------------------------------------------------------------------------------------------
create table public.sc_backup_probe (
  id int primary key,
  label text,
  amount numeric(10, 2),
  happened_at timestamptz,
  day date,
  flag boolean,
  tags text[],
  extra jsonb
);
insert into public.sc_backup_probe values
  (2, 'Müller; "Gäste" & Söhne', 1250.50, '2026-12-24 23:30:00+01', '2026-12-24', true, '{a,"b,c",d;e}', '{"k": "v"}'),
  (1, e'Zeile 1\nZeile 2', null, null, null, false, null, null),
  (3, '', 0, '2026-07-01 00:15:00+02', '2026-07-01', null, '{}', '[]'),
  (10, null, -3.10, null, null, null, null, null);
create table public.sc_backup_nokey (b text, a int);
insert into public.sc_backup_nokey values ('z', 1), (null, 2), ('ä', 3), ('a', 4);

select ok('sc_backup_probe' in (select public.sc_backup_tables()), 'neue Tabelle mit Modulkürzel kommt von selbst in den Abzug');

select pg_temp.as_owner();
select results_eq(
  $$ select content, row_count from public.sc_backup_table_csv((select id from run1), 'sc_backup_probe') $$,
  $$ values (
    '"id";"label";"amount";"happened_at";"day";"flag";"tags";"extra"' || e'\n' ||
    '"1";"Zeile 1' || e'\n' || 'Zeile 2";;;;"false";;' || e'\n' ||
    '"2";"Müller; ""Gäste"" & Söhne";"1250.50";"2026-12-24 22:30:00+00";"2026-12-24";"true";"{a,""b,c"",d;e}";"{""k"": ""v""}"' || e'\n' ||
    '"3";"";"0.00";"2026-06-30 22:15:00+00";"2026-07-01";;"{}";"[]"' || e'\n' ||
    '"10";;"-3.10";;;;;' || e'\n', 4::bigint) $$,
  'CSV: Kopfzeile, Semikolon, Anführungszeichen verdoppelt, Zeilenumbruch und Umlaute erhalten, NULL leer, leerer Text "", '
  || 'Zeit in UTC, sortiert nach Primärschlüssel (Zahl, nicht Text)');
select results_eq(
  $$ select content, row_count from public.sc_backup_table_csv((select id from run1), 'sc_backup_nokey') $$,
  $$ values ('"b";"a"' || e'\n' || ';"2"' || e'\n' || '"a";"4"' || e'\n' || '"z";"1"' || e'\n' || '"ä";"3"' || e'\n', 4::bigint) $$,
  'CSV ohne Primärschlüssel: feste Sortierung nach allen Spalten');
select throws_ok($$ select * from public.sc_backup_table_csv((select id from run1), 'sc_outbox') $$,
  'P0001', 'SC_BACKUP_TABLE_UNKNOWN', 'ausgeschlossene Tabelle wird nicht geliefert');
select throws_ok($$ select * from public.sc_backup_table_csv((select id from run1), 'ea_v_persons') $$,
  'P0001', 'SC_BACKUP_TABLE_UNKNOWN', 'Sicht wird nicht geliefert');
select throws_ok($$ select * from public.sc_backup_table_csv((select id from run1), 'ea_persons; drop table x') $$,
  'P0001', 'SC_BACKUP_TABLE_UNKNOWN', 'nur bekannte Tabellennamen');
select throws_ok($$ select * from public.sc_backup_table_csv(gen_random_uuid(), 'ea_persons') $$,
  'P0001', 'SC_BACKUP_STATE', 'Tabelleninhalt nur für einen laufenden Abzug');
select ok((select row_count > 0 and content like '"id";%' from public.sc_backup_table_csv((select id from run1), 'ea_persons')),
  'Fachtabelle ea_persons mit Kopfzeile und Zeilen');
select is(
  (select array_agg(t order by t) from public.sc_backup_tables() t
    where (select count(*) from public.sc_backup_table_csv((select id from run1), t)) <> 1),
  null, 'jede Tabelle des Abzugs lässt sich als CSV erzeugen');

-- Start, inhalt.csv, Abschluss -----------------------------------------------------------------------------------------
select pg_temp.as_owner();
select results_eq(
  $$ select connection_id = (select id from conn), backup_date, account_id, bucket,
            'ea_persons' = any (tables), 'sc_outbox' = any (tables), array_length(tables, 1) = (select count(*)::int from public.sc_backup_tables())
       from public.sc_backup_start((select id from run1)) $$,
  $$ values (true, public.ad_today(), repeat('0a', 16), 'abzuege-test'::text, true, false, true) $$,
  'Start: Konto, Bucket und Tabellen für die Edge Function');
select throws_ok($$ select * from public.sc_backup_start(gen_random_uuid()) $$, 'P0001', 'SC_BACKUP_STATE', 'unbekannter Lauf');
select is(public.sc_backup_manifest((select id from run1), '[]'),
  '"datei";"zeilen";"abzug_vom";"gestartet_am";"stand_migrationen"' || e'\n', 'inhalt.csv ohne Dateien: nur Kopfzeile (R34)');
select matches(
  public.sc_backup_manifest((select id from run1),
    '[{"file": "tabellen/ea_persons.csv", "rows": 12}, {"file": "tabellen/ad_rates.csv", "rows": 0}]'),
  '^"datei";"zeilen";"abzug_vom";"gestartet_am";"stand_migrationen"\n'
  || '"tabellen/ea_persons.csv";"12";"\d{4}-\d\d-\d\d";"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ";("\d{14}")?\n'
  || '"tabellen/ad_rates.csv";"0";"\d{4}-\d\d-\d\d";"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ";("\d{14}")?\n$',
  'inhalt.csv: je Datei Zeilenzahl, Tag, Zeitpunkt, Stand der Migrationen (BK-R8)');

select lives_ok($$ select public.sc_backup_finish((select id from run1), true, 94, 18250, 1234567, null) $$, 'Abzug erfolgreich abschließen');
select results_eq(
  $$ select state::text, file_count, row_count, byte_count, error, finished_at is not null
       from public.sc_backup_runs where id = (select id from run1) $$,
  $$ values ('ok'::text, 94, 18250::bigint, 1234567::bigint, null::text, true) $$, 'Lauf: Ergebnis und Zahlen (R35)');
select lives_ok($$ select public.sc_backup_finish((select id from run1), false, null, null, null, 'zu spät') $$,
  'zweiter Abschluss ändert nichts');
select is((select state::text from public.sc_backup_runs where id = (select id from run1)), 'ok', 'abgeschlossener Lauf bleibt');
select throws_ok($$ select * from public.sc_backup_table_csv((select id from run1), 'ea_persons') $$,
  'P0001', 'SC_BACKUP_STATE', 'nach dem Abschluss kein Tabelleninhalt mehr');

select pg_temp.as_owner();
select is((select count(*)::int from public.sc_log where kind = 'backup' and result = 'ok'
            and message ~ '^Abzug vom \d\d\.\d\d\.\d{4}: 94 Tabellen, 18250 Zeilen$'), 1, 'Protokoll: Abzug erfolgreich');
select ok((select last_success_at is not null from public.sc_connections where id = (select id from conn)), 'Anbindung: letzter Erfolg');
-- R37: Admin (a…01) und Geschäftsstelle (a…02) haben Schnittstellen lesen; der Notfall-Admin (a…08) bekommt nichts
select results_eq(
  $$ select recipient_person_id from public.sc_outbox where occasion_code = 'sc_backup_ready'
      and recipient_person_id in ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
                                  'a0000000-0000-4000-8000-000000000008') order by 1 $$,
  $$ values ('a0000000-0000-4000-8000-000000000001'::uuid), ('a0000000-0000-4000-8000-000000000002') $$,
  '„Abzug liegt bereit“ an Admin und Geschäftsstelle, nicht an den Notfall-Admin (R37)');
select ok((select bool_and(body like '%94 Tabellen mit 18.250 Zeilen%' and body like '%Bucket „abzuege-test“%'
                           and body like '%https://dash.cloudflare.com/?to=/:account/r2/overview%'
                           and body like '%http://localhost:5173/schnittstellen%'
                           and body like e'Hallo,\n%' and body not like '%{%')
             from public.sc_outbox where occasion_code = 'sc_backup_ready'),
  'E-Mail: Hinweis und Link, Anrede ohne Namen, alle Platzhalter ersetzt (SC R8, BK-R3)');
select ok((select bool_and(body !~* '(Testadmin|Beispiel|@)') from public.sc_outbox where occasion_code = 'sc_backup_ready'),
  'E-Mail ohne Namen und Adressen');

-- Fehlschlag (R34, R38) ------------------------------------------------------------------------------------------------
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
create temp table run2 on commit drop as select public.sc_backup_request() as id;
grant select on run2 to authenticated;
select isnt((select id from run2), (select id from run1), 'erneutes Auslösen am selben Tag: neuer Lauf, gleicher Ordner (R36)');
select pg_temp.as_owner();
select lives_ok($$ select public.sc_backup_finish((select id from run2), false, 12, 500, 1000,
                     e'Hochladen fehlgeschlagen:\n  tabellen/ea_persons.csv (HTTP 403 AccessDenied)') $$, 'Abzug fehlgeschlagen melden');
select results_eq(
  $$ select state::text, file_count, row_count, error from public.sc_backup_runs where id = (select id from run2) $$,
  $$ values ('failed'::text, null::int, null::bigint, 'Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403 AccessDenied)'::text) $$,
  'fehlgeschlagen: kein Teilergebnis in den Zahlen, Fehlertext in einer Zeile (R34)');
select ok((select last_error like 'Hochladen fehlgeschlagen%' from public.sc_connections where id = (select id from conn)),
  'Anbindung: letzter Fehler');
select is((select count(*)::int from public.sc_log where kind = 'backup' and result = 'error'), 1, 'Protokoll: Abzug fehlgeschlagen');
select results_eq(
  $$ select recipient_person_id from public.sc_outbox where occasion_code = 'sc_backup_failed'
      and recipient_person_id in ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
                                  'a0000000-0000-4000-8000-000000000008') $$,
  $$ values ('a0000000-0000-4000-8000-000000000001'::uuid) $$,
  '„Abzug fehlgeschlagen“ nur an den Admin (R38)');
select ok((select body like '%Grund: Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403 AccessDenied)%'
             from public.sc_outbox where occasion_code = 'sc_backup_failed' limit 1), 'E-Mail nennt den Grund');

-- Hängender Lauf (R36) -------------------------------------------------------------------------------------------------
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
create temp table run3 on commit drop as select public.sc_backup_request() as id;
grant select on run3 to authenticated;
select pg_temp.as_owner();
select lives_ok($$ select public.sc_backup_watch() $$, 'Überwachung: frischer Lauf bleibt');
select is((select state::text from public.sc_backup_runs where id = (select id from run3)), 'running', 'frischer Lauf läuft weiter');
update public.sc_backup_runs set started_at = now() - interval '16 minutes' where id = (select id from run3);
select lives_ok($$ select public.sc_backup_watch() $$, 'Überwachung schließt hängende Läufe');
select results_eq($$ select state::text, error from public.sc_backup_runs where id = (select id from run3) $$,
  $$ values ('failed'::text, 'Keine Rückmeldung der Edge Function sc-backup (Zeitlimit oder nicht erreichbar)'::text) $$,
  'nach 15 Minuten ohne Abschluss: fehlgeschlagen');

-- Zeitgesteuerter Lauf (BK-R1) -----------------------------------------------------------------------------------------
select lives_ok($$ select public.sc_backup_dispatch() $$, 'wöchentlicher Lauf mit aktiver Anbindung');
select results_eq(
  $$ select trigger, state::text, started_by from public.sc_backup_runs order by started_at desc limit 1 $$,
  $$ values ('schedule'::text, 'running'::text, null::uuid) $$, 'zeitgesteuerter Lauf angelegt');
select public.sc_backup_finish((select id from public.sc_backup_runs where state = 'running'), true, 1, 1, 1, null);

-- Anbindung abgeschaltet: Der ausgebliebene Abzug fällt auf
update public.sc_connections set state = 'disabled' where id = (select id from conn);
select lives_ok($$ select public.sc_backup_dispatch() $$, 'wöchentlicher Lauf ohne aktive Anbindung');
select results_eq(
  $$ select trigger, state::text, connection_id, error from public.sc_backup_runs order by started_at desc limit 1 $$,
  $$ values ('schedule'::text, 'failed'::text, null::uuid, 'Keine aktive Anbindung für den Speicher'::text) $$,
  'ohne aktive Anbindung: fehlgeschlagener Lauf statt Schweigen');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.sc_backup_request() $$, 'P0001', 'SC_BACKUP_NO_STORAGE', 'von Hand ohne aktive Anbindung');

-- Sichtbarkeit und Löschlauf -------------------------------------------------------------------------------------------
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select ok((select count(*) >= 5 from public.sc_backup_runs), 'Geschäftsstelle sieht die Läufe (Schnittstellen lesen)');
select pg_temp.as_owner();
update public.sc_backup_runs set started_at = now() - interval '91 days' where id = (select id from run1);
select public.sc_backup_watch();
select is((select count(*)::int from public.sc_backup_runs where id = (select id from run1)), 0, 'Läufe werden nach 90 Tagen gelöscht');

-- Vorschau der Vorlagen kennt die Platzhalter
select ok((select public.sc_sample_values('{datum,grund,link}', '/schnittstellen') ->> 'grund') like 'Hochladen fehlgeschlagen%',
  'Beispielwerte für die Vorschau');

select * from finish();
rollback;
