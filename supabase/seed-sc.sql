-- Testdaten des Schnittstellen-Connectors (spec.md SC v0.2 Abschnitt 9, T12). Nur fiktiv, nur TEST, in CI erst nach den Datenbanktests
-- (die pgTAP-Tests legen ihre Daten selbst an). Aufruf über supabase/seed.sh mit SEED_WITH_SC=1 nach seed.sql.
-- Kein Key (R14): den TEST-Key von Brevo hinterlegt der Admin in der Oberfläche; danach Test-E-Mail und aktivieren.
-- Idempotent über feste UUIDs.

-- Anbindung 1: abgeschaltet, ohne Key, 50 E-Mails am Tag (TEST teilt sich das Brevo-Konto mit PROD, R13)
insert into public.sc_connections (id, kind, name, state, sender_email, sender_name, hourly_limit, daily_limit, created_by)
values ('f5c00000-0000-4000-8000-000000000001', 'email_brevo', 'E-Mail Test', 'disabled',
        'vereinsos.test@example.org', 'Vereins OS (TEST)', 100, 50, 'b0000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.sc_connection_modules (connection_id, module_code, granted_by)
values ('f5c00000-0000-4000-8000-000000000001', 'AD', 'b0000000-0000-4000-8000-000000000001'),
       ('f5c00000-0000-4000-8000-000000000001', 'SC', 'b0000000-0000-4000-8000-000000000001')
on conflict do nothing;

-- Postausgang 2–6 (Empfänger: Testzugang Admin, a…01)
insert into public.sc_outbox (id, occasion_code, module_code, recipient_person_id, recipient_email, subject, body,
                              dedupe_key, state, attempts, next_attempt_at, last_error, connection_id, provider_message_id,
                              created_at, sent_at, state_changed_at)
select v.id, v.occasion, v.module, 'a0000000-0000-4000-8000-000000000001', 'test.admin@dav-leipzig.de',
       o.subject, o.body, 'seed:' || v.id, v.state::public.sc_outbox_state, v.attempts, v.created,
       v.error, 'f5c00000-0000-4000-8000-000000000001', v.provider, v.created,
       case when v.state = 'sent' then v.created + interval '2 minutes' end, v.changed
  from (values
    ('f5c00000-0000-4000-8000-000000000102'::uuid, 'sc_test', 'SC', 'sent', 1, null::text, '<seed-1@brevo.test>',
     now() - interval '2 days', now() - interval '2 days'),
    ('f5c00000-0000-4000-8000-000000000103'::uuid, 'ad_emergency_login', 'AD', 'waiting', 1, 'Zeitüberschreitung', null,
     now() - interval '20 minutes', now() - interval '20 minutes'),
    ('f5c00000-0000-4000-8000-000000000104'::uuid, 'sc_key_expiry', 'SC', 'failed', 3, '401 unauthorized: Key not found', null,
     now() - interval '1 day', now() - interval '22 hours'),
    ('f5c00000-0000-4000-8000-000000000105'::uuid, 'ad_emergency_login', 'AD', 'discarded', 1, 'Zeitüberschreitung', null,
     now() - interval '5 days', now() - interval '4 days'),
    ('f5c00000-0000-4000-8000-000000000106'::uuid, 'sc_test', 'SC', 'sent', 1, null, '<seed-2@brevo.test>',
     now() - interval '95 days', now() - interval '95 days')
  ) as v (id, occasion, module, state, attempts, error, provider, created, changed)
  join public.sc_mail_occasions o on o.code = v.occasion
on conflict (id) do nothing;

-- Protokoll 7
insert into public.sc_log (created_at, connection_id, module_code, actor_user_id, kind, result, message)
select v.at, 'f5c00000-0000-4000-8000-000000000001', v.module, v.actor, v.kind::public.sc_log_kind,
       v.result::public.sc_log_result, v.message
  from (values
    (now() - interval '3 days', null::text, 'b0000000-0000-4000-8000-000000000001'::uuid, 'connection_created', 'ok', 'E-Mail Test'),
    (now() - interval '3 days', null, 'b0000000-0000-4000-8000-000000000001'::uuid, 'modules_changed', 'ok', '– → AD, SC'),
    (now() - interval '3 days', 'SC', 'b0000000-0000-4000-8000-000000000001'::uuid, 'test', 'error', '401 unauthorized: Key not found'),
    (now() - interval '2 days', 'SC', null, 'send', 'ok', 'sc_test'),
    (now() - interval '20 minutes', 'AD', null, 'send', 'error', 'ad_emergency_login: Zeitüberschreitung')
  ) as v (at, module, actor, kind, result, message)
 where not exists (select 1 from public.sc_log l where l.connection_id = 'f5c00000-0000-4000-8000-000000000001');

-- Bezahldienst (spec.md SC Abschnitt 12): abgeschaltet, ohne Key; Zahlungen in verschiedenen Zuständen, erfundene Vorgänge
insert into public.sc_connections (id, kind, name, state, created_by)
values ('f5c00000-0000-4000-8000-000000000002', 'payment_stripe', 'Stripe Test', 'disabled',
        'b0000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.sc_connection_modules (connection_id, module_code, granted_by)
values ('f5c00000-0000-4000-8000-000000000002', 'MA', 'b0000000-0000-4000-8000-000000000001'),
       ('f5c00000-0000-4000-8000-000000000002', 'SC', 'b0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.sc_payments (id, module_code, reference, description, amount_cents, state, connection_id, refunded_cents,
                                last_error, created_at, created_by, paid_at, state_changed_at)
select v.id, v.module, 'seed:' || v.id, v.description, v.cents, v.state::public.sc_payment_state,
       'f5c00000-0000-4000-8000-000000000002', v.refunded, v.error, v.created, 'b0000000-0000-4000-8000-000000000001', v.paid,
       coalesce(v.paid, v.created)
  from (values
    ('f5c00000-0000-4000-8000-000000000201'::uuid, 'SC', 'Testzahlung Vereins OS', 100, 'paid', 0, null::text,
     now() - interval '4 days', now() - interval '4 days' + interval '3 minutes'),
    ('f5c00000-0000-4000-8000-000000000202'::uuid, 'MA', 'Leihgebühr Klettersteigset', 1200, 'paid', 0, null,
     now() - interval '3 days', now() - interval '3 days' + interval '20 minutes'),
    ('f5c00000-0000-4000-8000-000000000203'::uuid, 'MA', 'Leihgebühr LVS-Gerät', 1800, 'partially_refunded', 600, null,
     now() - interval '2 days', now() - interval '2 days' + interval '5 minutes'),
    ('f5c00000-0000-4000-8000-000000000204'::uuid, 'MA', 'Leihgebühr Steigeisen', 900, 'expired', 0, null,
     now() - interval '1 day', null),
    ('f5c00000-0000-4000-8000-000000000205'::uuid, 'MA', 'Leihgebühr Klettergurt', 500, 'requested', 0, null,
     now() - interval '1 hour', null)
  ) as v (id, module, description, cents, state, refunded, error, created, paid)
on conflict (id) do nothing;

-- E-Mail an eine Adresse ohne Person (Abschnitt 14), schon versendet
insert into public.sc_outbox (id, occasion_code, module_code, recipient_email, subject, body, dedupe_key, state, attempts,
                              connection_id, provider_message_id, created_at, sent_at, state_changed_at)
select 'f5c00000-0000-4000-8000-000000000107', o.code, o.module_code, 'paula.probe@example.test', o.subject, o.body,
       'seed:f5c00000-0000-4000-8000-000000000107', 'sent', 1, 'f5c00000-0000-4000-8000-000000000001', '<seed-3@brevo.test>',
       now() - interval '3 days', now() - interval '3 days' + interval '2 minutes', now() - interval '3 days'
  from public.sc_mail_occasions o
 where o.code = 'ma_loan_before_return'
on conflict (id) do nothing;

-- Speicher für die wöchentlichen Abzüge (nachtrag-abzuege.md Abschnitt 9): abgeschaltet, ohne Zugangsdaten; erfundene
-- Account-ID. Läufe in den Zuständen erfolgreich und fehlgeschlagen; im Speicher liegt dazu nichts.
insert into public.sc_connections (id, kind, name, state, storage_account_id, storage_bucket, created_by)
values ('f5c00000-0000-4000-8000-000000000003', 'storage_r2', 'Abzüge Test', 'disabled',
        '00000000000000000000000000000abc', 'vereins-os-abzuege-test', 'b0000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.sc_backup_runs (id, connection_id, backup_date, trigger, state, started_at, started_by, finished_at,
                                   file_count, row_count, byte_count, schema_version, error)
select v.id, 'f5c00000-0000-4000-8000-000000000003', (v.started at time zone 'Europe/Berlin')::date, v.trigger,
       v.state::public.sc_backup_state, v.started, v.by, v.started + interval '40 seconds',
       v.files, v.rows, v.bytes, '20270104000200', v.error
  from (values
    ('f5c00000-0000-4000-8000-000000000301'::uuid, 'schedule', 'ok', now() - interval '15 days', null::uuid,
     94, 18250::bigint, 2400000::bigint, null::text),
    ('f5c00000-0000-4000-8000-000000000302'::uuid, 'schedule', 'failed', now() - interval '8 days', null,
     null, null, null, 'Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403 AccessDenied)'),
    ('f5c00000-0000-4000-8000-000000000303'::uuid, 'manual', 'ok', now() - interval '7 days',
     'b0000000-0000-4000-8000-000000000001'::uuid, 94, 18310, 2410000, null),
    ('f5c00000-0000-4000-8000-000000000304'::uuid, 'schedule', 'ok', now() - interval '1 day', null,
     94, 18420, 2430000, null)
  ) as v (id, trigger, state, started, by, files, rows, bytes, error)
on conflict (id) do nothing;
