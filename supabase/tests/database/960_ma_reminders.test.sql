-- Materialausleihe Iteration 1b (spec.md MA Teil C, C5.4, C9; US-MA-31, US-MA-36 AK1): Erinnerungen per E-Mail, zweiter
-- Lauf, ausgefallener Tag, Verlängerung, fehlende Adresse und Freigabe, Hinweise an der Ausleihe.
-- Seed: b…03 Vorstand (MA lesen), a…12 Paul Nurgruppe (Kontakt-E-Mail), a…10 Karl Zweireferat (ohne Adresse).
-- Der Lauf rechnet mit dem heutigen Tag. „Ein Tag später“ heißt hier: alle Daten der Ausleihe einen Tag früher
-- (pg_temp.later), auch das Bezugsdatum der schon versendeten E-Mails.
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

-- Nur die Ausleihen dieses Tests
delete from public.ma_loans where true;
delete from public.sc_outbox where true;
delete from public.sc_connection_modules where module_code = 'MA';

insert into public.sc_connections (id, kind, name, sender_email)
values ('f9600000-0000-4000-8000-000000000001', 'email_brevo', 'E-Mail 960', 'vereinsos.test@example.org');
insert into public.sc_connection_modules (connection_id, module_code)
values ('f9600000-0000-4000-8000-000000000001', 'MA');

insert into public.ma_categories (id, name) values ('f9600000-0000-4000-8000-000000000002', 'Kategorie 960');
insert into public.ma_materials (id, category_id, name)
values ('f9600000-0000-4000-8000-000000000003', 'f9600000-0000-4000-8000-000000000002', 'Gurt 960');
insert into public.ma_sizes (id, material_id, name)
values ('f9600000-0000-4000-8000-000000000004', 'f9600000-0000-4000-8000-000000000003', 'M');
insert into public.ma_pieces (material_id, size_id, number)
select 'f9600000-0000-4000-8000-000000000003', 'f9600000-0000-4000-8000-000000000004', 'G960-' || n from generate_series(1, 2) n;

create temp table l960 (key text primary key, id uuid not null default gen_random_uuid()) on commit drop;
grant select on l960 to authenticated;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from l960 where key = p_key $$;
-- Ausleihe von heute + a bis heute + b; p_who: Adresse eines Mitglieds oder id einer Person
create function pg_temp.loan(p_key text, p_status text, p_a int, p_b int, p_who text default 'paula.probe@example.test')
returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_today date := public.ma_today();
  v_active boolean := p_who ~ '^[0-9a-f-]{36}$';
begin
  insert into l960 (key) values (p_key) returning id into v_id;
  insert into public.ma_loans (id, borrower_kind, person_id, borrower_name, borrower_email, starts_on, ends_on, status,
                               issued_on, returned_on, fee, deposit)
  values (v_id, case when v_active then 'active' else 'member' end::public.ma_borrower_kind,
          case when v_active then p_who::uuid end, case when not v_active then 'Paula Probe' end,
          case when not v_active then p_who end, v_today + p_a, v_today + p_b, p_status::public.ma_loan_status,
          case when p_status in ('issued', 'returned') then v_today + p_a end, case when p_status = 'returned' then v_today end,
          case when p_status in ('issued', 'returned') then 0 end, case when p_status in ('issued', 'returned') then 0 end);
  insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on, is_active)
  select v_id, p.id, v_today + p_a, v_today + p_b, false from public.ma_pieces p where p.number like 'G960-%';
  return v_id;
end $$;
create function pg_temp.later(p_key text, p_days int) returns void language sql as $$
  update public.ma_loans set starts_on = starts_on - p_days, ends_on = ends_on - p_days, issued_on = issued_on - p_days
   where id = pg_temp.id(p_key);
  update public.ma_loan_mails set reference_on = reference_on - p_days where loan_id = pg_temp.id(p_key);
$$;
-- Schritte einer Ausleihe mit Ergebnis, z. B. „before_return:queued, overdue_1:queued“
create function pg_temp.mails(p_key text) returns text language sql as $$
  select string_agg(step || ':' || result, ', ' order by step collate "C") from public.ma_loan_mails where loan_id = pg_temp.id(p_key)
$$;
create function pg_temp.mail(p_key text, p_step text) returns public.sc_outbox language sql as $$
  select o from public.sc_outbox o join public.ma_loan_mails lm on lm.outbox_id = o.id
   where lm.loan_id = pg_temp.id(p_key) and lm.step = p_step
$$;

-- Rechte und Zeitplan
select ok(not has_function_privilege('authenticated', p.oid, 'EXECUTE'), 'nur intern: ' || p.proname)
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ma_reminders', 'ma_send_reminder');
select ok(not has_function_privilege('anon', 'public.ma_loan_mail_state(uuid)', 'EXECUTE'), 'anon: keine Hinweise');
select is((select schedule from cron.job where jobname = 'ma_reminders'), '0 7 * * *', 'täglich um 07:00 UTC');

-- Vorlagen
select is((select count(*)::int from public.sc_mail_occasions where module_code = 'MA'), 7, 'sieben Anlässe, davon drei für die Homepage');
select lives_ok(format('select public.sc_check_template(%L, %L, %L)', placeholders, subject, body), 'Vorlage gültig: ' || code)
  from public.sc_mail_occasions where module_code = 'MA';
select is((select string_agg(code, ',' order by code) from public.sc_mail_occasions where module_code = 'MA' and 'link' = any (placeholders)),
  'ma_loan_confirm_request,ma_loan_overdue_office', 'Link nur an die Geschäftsstelle (AK8) und zum Bestätigen (SC Abschnitt 15)');

select is(public.ma_reminders(), 0, 'ohne Ausleihen keine E-Mail');

-- Ein Durchlauf von der Ausgabe bis 40 Tage nach der Rückgabe (US-MA-31 AK1 bis AK3)
select pg_temp.loan('paula', 'issued', -4, 3);
select is(public.ma_reminders(), 0, '3 Tage vor der Rückgabe: nichts');
select pg_temp.later('paula', 1);
select is(public.ma_reminders(), 1, '2 Tage vor der Rückgabe: Erinnerung (AK1)');
select is(pg_temp.mails('paula'), 'before_return:queued', 'Schritt festgehalten');
select results_eq($$ select recipient_person_id, recipient_email::text, occasion_code
                       from pg_temp.mail('paula', 'before_return') $$,
  $$ values (null::uuid, 'paula.probe@example.test'::text, 'ma_loan_before_return'::text) $$, 'an die Adresse der Ausleihe');
select ok((select body like '%' || to_char(public.ma_today() + 2, 'DD.MM.YYYY') || '%'
              and body like '%- Gurt 960 Nr. G960-1 (M)%- Gurt 960 Nr. G960-2 (M)%'
              and body like '%mittwochs in der Geschäftsstelle%' from pg_temp.mail('paula', 'before_return')),
  'Rückgabedatum, Stücke und Übergabezeit (AK1)');
select is(public.ma_reminders(), 0, 'zweiter Lauf am selben Tag: nichts (AK5)');
create temp table tage on commit drop as select 0 as tag, 0 as anzahl limit 0;
do $$
begin
  for v_tag in -1..40 loop
    perform pg_temp.later('paula', 1);
    insert into tage values (v_tag, public.ma_reminders());
  end loop;
end $$;
select results_eq($$ select tag, anzahl from tage where anzahl > 0 order by tag $$,
  $$ values (1, 1), (7, 1), (8, 1), (15, 1), (22, 1) $$, 'überfällig: Tag 1, 8, 15, 22 und an Tag 7 das Büro, dann keine mehr (AK2, AK3)');
select is(pg_temp.mails('paula'),
  'before_return:queued, office_7:queued, overdue_1:queued, overdue_15:queued, overdue_22:queued, overdue_8:queued', 'alle Schritte');
select ok((select body like '%Überziehungsgebühr von 5,00 €%' from pg_temp.mail('paula', 'overdue_1')), 'Überziehungsgebühr genannt (AK2)');
select ok((select o.recipient_email = 'geschaeftsstelle@dav-leipzig.de' and o.occasion_code = 'ma_loan_overdue_office'
              and o.body like '%/materialausleihe/ausleihen/' || pg_temp.id('paula') || '%' from pg_temp.mail('paula', 'office_7') o),
  'Büro: Adresse aus den Einstellungen, Link zur Ausleihe (AK3)');
select is((select count(*)::int from public.sc_outbox where subject || body ~* 'paula|probe'), 0, 'kein Name in den E-Mails (AK3, AK8)');
select is((select count(*)::int from public.sc_outbox where subject || body ~ '[{}]'), 0, 'alle Platzhalter ersetzt');
select is((select count(*)::int from public.sc_outbox where body ~ 'https?://' and occasion_code <> 'ma_loan_overdue_office'), 0,
  'kein Link an Ausleihende (AK8)');

-- Ausgefallener Tag (AK5): nur der letzte fällige Schritt; das Büro zusätzlich
select pg_temp.loan('vortag', 'issued', -7, 1);
select pg_temp.loan('heute', 'issued', -7, 0);
select pg_temp.loan('tag3', 'issued', -10, -3);
select pg_temp.loan('tag9', 'issued', -16, -9);
select pg_temp.loan('tag30', 'issued', -40, -30);
select is(public.ma_reminders(), 7, 'ausgefallene Tage nachgeholt');
select is(pg_temp.mails(k), e, 'nachgeholt: ' || k)
  from (values ('vortag', 'before_return:queued'), ('heute', 'before_return:queued'), ('tag3', 'overdue_1:queued'),
               ('tag9', 'office_7:queued, overdue_8:queued'), ('tag30', 'office_7:queued, overdue_22:queued')) v(k, e);
select is(public.ma_reminders(), 0, 'keine älteren Schritte im nächsten Lauf');

-- Nachfrage „nicht abgeholt“ (US-MA-36 AK1)
select pg_temp.loan('abholen0', 'reserved', 0, 7);
select pg_temp.loan('abholen1', 'reserved', -1, 6);
select pg_temp.loan('abholen5', 'reserved', -5, 0);
select pg_temp.loan('vorbei', 'reserved', -8, -1);
select pg_temp.loan('umstellung', 'reserved', -3, 4);
insert into public.ma_loan_mails (loan_id, reference_on, step, result)
select id, starts_on, 'not_collected', 'skipped' from public.ma_loans where id = pg_temp.id('umstellung');
select is(public.ma_reminders(), 2, 'nur nach dem Ausgabedatum und solange der Zeitraum läuft');
select is(pg_temp.mails(k), e, 'nicht abgeholt: ' || k)
  from (values ('abholen0', null), ('abholen1', 'not_collected:queued'), ('abholen5', 'not_collected:queued'), ('vorbei', null),
               ('umstellung', 'not_collected:skipped')) v(k, e);
select ok((select body like '%liegt noch bereit%geschaeftsstelle@dav-leipzig.de%' from pg_temp.mail('abholen1', 'not_collected')),
  'Material liegt bereit, Kontakt genannt');
select pg_temp.later('abholen1', 1);
select is(public.ma_reminders(), 0, 'Nachfrage nur einmal');
-- Verschoben und wieder nicht abgeholt: neues Bezugsdatum
update public.ma_loans set starts_on = public.ma_today() - 1, ends_on = public.ma_today() + 6 where id = pg_temp.id('abholen1');
select is(public.ma_reminders(), 1, 'nach dem Verschieben neue Nachfrage');

-- Verlängerung: neues Bezugsdatum, Schritte beginnen neu
update public.ma_loans set ends_on = public.ma_today() + 9 where id = pg_temp.id('vortag');
select is(public.ma_reminders(), 0, 'verlängert: vorerst nichts');
update public.ma_loans set ends_on = public.ma_today() + 2 where id = pg_temp.id('vortag');
select is(public.ma_reminders(), 1, 'verlängert: Erinnerung vor dem neuen Datum');
select is(pg_temp.mails('vortag'), 'before_return:queued, before_return:queued', 'je Rückgabedatum eine Erinnerung');

-- Kurze Ausleihe, zurückgegeben, abgesagt, ohne Personendaten
select pg_temp.loan('kurz0', 'issued', 0, 0);
select pg_temp.loan('kurz1', 'issued', 0, 1);
select pg_temp.loan('kurz2', 'issued', 0, 2);
select pg_temp.loan('zurueck', 'returned', -20, -8);
select pg_temp.loan('leer', 'issued', -20, -8);
update public.ma_loans set borrower_name = null, borrower_email = null, anonymized_at = now() where id = pg_temp.id('leer');
select is(public.ma_reminders(), 1, 'nur die Ausleihe über 2 Tage');
select is(pg_temp.mails('kurz2'), 'before_return:queued', '2 Tage: Erinnerung (AK4)');
select is(pg_temp.mails(k), null, 'keine E-Mail: ' || k) from unnest(array['kurz0', 'kurz1', 'zurueck', 'leer']) k;
select pg_temp.later('kurz1', 2);
select is(public.ma_reminders(), 1, 'kurze Ausleihe: überfällig wird erinnert');

-- Aktive (AK6)
select pg_temp.loan('aktiv', 'issued', -8, -1, 'a0000000-0000-4000-8000-000000000012');
select pg_temp.loan('ohne', 'issued', -14, -7, 'a0000000-0000-4000-8000-000000000010');
select pg_temp.loan('kaputt', 'issued', -8, -1, 'keine-adresse');
select is(public.ma_reminders(), 2, 'Aktive mit Adresse und Büro');
select results_eq($$ select recipient_person_id, recipient_email::text from pg_temp.mail('aktiv', 'overdue_1') $$,
  $$ values ('a0000000-0000-4000-8000-000000000012'::uuid, 'paul.nurgruppe@example.test'::text) $$, 'Adresse der Person');
select is(pg_temp.mails('ohne'), 'office_7:queued, overdue_1:no_email', 'ohne Adresse: festgehalten, Büro bekommt den Hinweis');
select is(pg_temp.mails('kaputt'), 'overdue_1:no_email', 'ungültige Adresse zählt als keine');
select is(public.ma_reminders(), 0, 'ohne Adresse kein neuer Versuch');

-- Keine Freigabe (C7): abgelehnt, am nächsten Tag erneut, solange der Schritt der letzte fällige ist
delete from public.sc_connection_modules where module_code = 'MA';
select pg_temp.loan('frei', 'issued', -8, -1);
select is(public.ma_reminders(), 0, 'ohne Freigabe nichts eingestellt');
select is(pg_temp.mails('frei'), 'overdue_1:rejected', 'Ablehnung festgehalten');
select pg_temp.later('frei', 1);
select is(public.ma_reminders(), 0, 'weiter ohne Freigabe');
insert into public.sc_connection_modules (connection_id, module_code) values ('f9600000-0000-4000-8000-000000000001', 'MA');
select is(public.ma_reminders(), 1, 'Freigabe erteilt: nachgeholt');
select is(pg_temp.mails('frei'), 'overdue_1:queued', 'jetzt eingestellt');
select ok((pg_temp.mail('frei', 'overdue_1')).id is not null, 'mit Eintrag im Postausgang');
delete from public.sc_connection_modules where module_code = 'MA';
select pg_temp.loan('spaet', 'issued', -8, -1);
select is(public.ma_reminders(), 0, 'abgelehnt');
insert into public.sc_connection_modules (connection_id, module_code) values ('f9600000-0000-4000-8000-000000000001', 'MA');
select pg_temp.later('spaet', 7);
select is(public.ma_reminders(), 2, 'inzwischen 8 Tage überfällig');
select is(pg_temp.mails('spaet'), 'office_7:queued, overdue_1:rejected, overdue_8:queued', 'nur der letzte Schritt, der alte bleibt abgelehnt');

-- Ein Fehler betrifft nur diese Ausleihe
select pg_temp.loan('fehler', 'issued', -9, -2);
select pg_temp.loan('danach', 'issued', -8, -1);
create function pg_temp.stoerung() returns trigger language plpgsql as $$
begin
  if new.loan_id = pg_temp.id('fehler') then raise exception 'Paula Probe paula.probe@example.test'; end if;
  return new;
end $$;
create trigger stoerung before insert on public.ma_loan_mails for each row execute function pg_temp.stoerung();
select is(public.ma_reminders(), 1, 'Lauf bricht nicht ab');
select is(pg_temp.mails('danach'), 'overdue_1:queued', 'die nächste Ausleihe wird erinnert');
select is((select count(*)::int from public.sc_outbox where dedupe_key like 'ma_loan:' || pg_temp.id('fehler') || '%'), 0,
  'fehlerhafte Ausleihe: nichts eingestellt');
select ok(exists (select 1 from public.sc_log where message = 'ma_loan_overdue: Fehler P0001 bei Ausleihe ' || pg_temp.id('fehler')),
  'Fehler im Protokoll');
select is((select count(*)::int from public.sc_log where message ~* '@|paula'), 0, 'keine Adresse und kein Name im Protokoll');
drop trigger stoerung on public.ma_loan_mails;
select is(public.ma_reminders(), 1, 'nächster Lauf holt nach');

-- Hinweise an der Ausleihe (AK6, AK7)
update public.sc_outbox set state = 'failed' where id = (pg_temp.mail('danach', 'overdue_1')).id;
update public.sc_outbox set state = 'sent', sent_at = now() where id = (pg_temp.mail('frei', 'overdue_1')).id;
update public.sc_outbox set state = 'discarded' where id = (pg_temp.mail('fehler', 'overdue_1')).id;
delete from public.sc_outbox where id = (pg_temp.mail('aktiv', 'overdue_1')).id;
select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select throws_ok($$ select * from public.ma_loan_mail_state(pg_temp.id('frei')) $$, 'P0001', 'MA_FORBIDDEN', 'MA lesen: keine Hinweise');
select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is((select string_agg(step || ':' || state || ':' || is_current, ', ' order by step collate "C") from public.ma_loan_mail_state(pg_temp.id(k))),
          e, 'Hinweis: ' || k)
  from (values ('danach', 'overdue_1:failed:true'), ('frei', 'overdue_1:sent:true'), ('fehler', 'overdue_1:failed:true'),
               ('aktiv', 'overdue_1:unknown:true'), ('ohne', 'office_7:queued:true, overdue_1:no_email:true'),
               ('spaet', 'office_7:queued:true, overdue_1:rejected:false, overdue_8:queued:true'), ('umstellung', null)) v(k, e);
select results_eq($$ select happened_on, reference_on = public.ma_today() + 2, is_current from public.ma_loan_mail_state(pg_temp.id('vortag'))
                      order by reference_on $$,
  $$ values (public.ma_today(), false, false), (public.ma_today(), true, true) $$, 'nach dem Verlängern gilt nur der neue Schritt');
select pg_temp.as_owner();

select * from finish();
rollback;
