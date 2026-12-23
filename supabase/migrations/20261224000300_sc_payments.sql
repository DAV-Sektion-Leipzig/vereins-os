-- Schnittstellen-Connector, Zahlungen über den Bezahldienst (spec.md SC Abschnitt 12, R19–R27).
-- Ein Fachmodul legt eine Zahlung über sc_payment_request aus einer eigenen security-definer-Funktion an; den
-- Zahlungslink erzeugt die Edge Function sc-pay, den Stand meldet Stripe an sc-stripe-webhook.
-- Keine Personendaten: Zahlungen kennen nur Modul, Referenz, Zweck und Betrag (R25).

create type public.sc_payment_state as enum (
  'requested', 'open', 'processing', 'paid', 'failed', 'expired', 'canceled', 'partially_refunded', 'refunded'
);
grant usage on type public.sc_payment_state to authenticated, service_role;

create table public.sc_payments (
  id uuid primary key default gen_random_uuid(),
  module_code text not null references public.ad_modules (code),
  reference text not null,
  description text not null,
  amount_cents int not null,
  currency text not null default 'eur',
  state public.sc_payment_state not null default 'requested',
  connection_id uuid references public.sc_connections (id),
  attempt int not null default 1,
  session_id text,
  payment_intent_id text,
  checkout_url text,
  url_expires_at timestamptz,
  refunded_cents int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  paid_at timestamptz,
  state_changed_at timestamptz not null default now(),
  constraint sc_payments_reference check (char_length(btrim(reference)) between 1 and 120),
  constraint sc_payments_description check (char_length(btrim(description)) between 1 and 120),
  constraint sc_payments_amount check (amount_cents between 50 and 100000),
  constraint sc_payments_currency check (currency = 'eur'),
  constraint sc_payments_refunded check (refunded_cents between 0 and amount_cents)
);

comment on table public.sc_payments is
  'Zahlung eines Fachmoduls über den Bezahldienst. reference = Schlüssel des Moduls (z. B. ma_loan:<id>), ohne Personendaten.';
comment on column public.sc_payments.attempt is
  'Teil des Idempotency-Key bei Stripe; steigt erst, wenn der vorige Zahlungslink sicher nicht mehr bezahlbar ist.';

-- R20: je Modul und Referenz höchstens eine nicht stornierte Zahlung
create unique index sc_payments_reference_key on public.sc_payments (module_code, reference) where state <> 'canceled';
create index sc_payments_created on public.sc_payments (created_at desc);

alter table public.sc_payments enable row level security;
create policy sc_payments_select on public.sc_payments
  for select to authenticated
  using (public.ad_has_level('SC', 'read') or public.ad_has_level(module_code, 'edit'));
revoke all on public.sc_payments from anon, authenticated;
grant select on public.sc_payments to authenticated;

-- Aktive, für das Modul freigegebene Anbindung (R2)
create function public.sc_payment_connection(p_module text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select c.id into v_id from public.sc_connections c where c.kind = 'payment_stripe' and c.state = 'active';
  if v_id is null then
    raise exception 'SC_PAYMENT_UNAVAILABLE' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.sc_connection_modules m where m.connection_id = v_id and m.module_code = p_module) then
    raise exception 'SC_MODULE_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

-- Einstieg für Fachmodule (nicht für authenticated): Zahlung anlegen; Rückgabe: id der neuen oder vorhandenen Zahlung.
-- Das Recht auf den Vorgang prüft das aufrufende Modul.
create function public.sc_payment_request(p_module text, p_reference text, p_description text, p_amount_cents int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
  v_id uuid;
begin
  perform public.sc_payment_connection(p_module);
  if coalesce(p_amount_cents, 0) not between 50 and 100000 then
    raise exception 'SC_AMOUNT_INVALID' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_reference, ''))) not between 1 and 120
     or char_length(btrim(coalesce(p_description, ''))) not between 1 and 120 then
    raise exception 'SC_TEXT_REQUIRED' using errcode = 'P0001';
  end if;

  insert into public.sc_payments (module_code, reference, description, amount_cents)
  values (p_module, btrim(p_reference), btrim(p_description), p_amount_cents)
  on conflict (module_code, reference) where state <> 'canceled' do nothing
  returning id into v_id;
  if v_id is not null then
    perform public.sc_log_write(null, p_module, 'payment', 'ok',
      format('angelegt: %s €', replace(to_char(p_amount_cents / 100.0, 'FM99990.00'), '.', ',')));
    return v_id;
  end if;

  select * into v_row from public.sc_payments p
   where p.module_code = p_module and p.reference = btrim(p_reference) and p.state <> 'canceled';
  if v_row.amount_cents <> p_amount_cents then
    raise exception 'SC_PAYMENT_CONFLICT' using errcode = 'P0001';
  end if;
  return v_row.id;
end;
$$;

-- Testzahlung über 1,00 € für den ganzen Weg mit Meldung von Stripe; nur im Testmodus
create function public.sc_payment_create_test()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn uuid;
begin
  perform public.sc_require('edit');
  v_conn := public.sc_payment_connection('SC');
  if (select key_mode from public.sc_connections where id = v_conn) is distinct from 'test' then
    raise exception 'SC_TEST_MODE_ONLY' using errcode = 'P0001';
  end if;
  return public.sc_payment_request('SC', 'sc_test:' || gen_random_uuid(), 'Testzahlung Vereins OS', 100);
end;
$$;

-- Zustand setzen und protokollieren (nur intern)
create function public.sc_payment_set_state(
  p_payment public.sc_payments, p_state public.sc_payment_state, p_result public.sc_log_result default 'ok',
  p_actor uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sc_payments
     set state = p_state,
         state_changed_at = now(),
         paid_at = case when p_state = 'paid' then coalesce(paid_at, now()) else paid_at end,
         checkout_url = case when p_state = 'open' then checkout_url end,
         -- Der alte Zahlungslink ist nicht mehr bezahlbar: ein neuer Link ist ein neuer Versuch
         attempt = case when p_state in ('failed', 'expired') then attempt + 1 else attempt end
   where id = p_payment.id;
  perform public.sc_log_write(p_payment.connection_id, p_payment.module_code, 'payment', p_result,
    format('%s → %s', p_payment.state, p_state), null, p_actor);
end;
$$;

-- Zahlung für die Edge Function sc-pay; nur mit „bearbeiten“ im Modul der Zahlung oder in SC
create function public.sc_payment_context(p_payment uuid, p_user uuid)
returns table (connection_id uuid, state text, session_id text, checkout_url text, url_valid boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
  v_person uuid;
begin
  select a.person_id into v_person from public.ad_accesses a where a.auth_user_id = p_user and a.status = 'active';
  select * into v_row from public.sc_payments where id = p_payment;
  -- Unbekannt und nicht erlaubt nicht unterscheidbar
  if v_person is null or v_row.id is null
     or not (v_person in (select public.sc_persons_with_level(v_row.module_code, 'edit'))
             or v_person in (select public.sc_persons_with_level('SC', 'edit'))) then
    raise exception 'SC_FORBIDDEN' using errcode = 'P0001';
  end if;
  return query select v_row.connection_id, v_row.state::text, v_row.session_id, v_row.checkout_url,
                      coalesce(v_row.url_expires_at > now() + interval '5 minutes', false);
end;
$$;

-- Zahlungslink vorbereiten: aktive Anbindung zuordnen, Angaben für Stripe liefern
create function public.sc_payment_prepare(p_payment uuid, p_user uuid)
returns table (connection_id uuid, attempt int, description text, amount_cents int, currency text, app_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
  v_conn uuid;
begin
  perform public.sc_payment_context(p_payment, p_user);
  select * into v_row from public.sc_payments where id = p_payment for update;
  if v_row.state not in ('requested', 'failed', 'expired') then
    raise exception 'SC_PAYMENT_STATE' using errcode = 'P0001';
  end if;
  v_conn := public.sc_payment_connection(v_row.module_code);
  update public.sc_payments p set connection_id = v_conn where p.id = p_payment;
  return query select v_conn, v_row.attempt, v_row.description, v_row.amount_cents, v_row.currency, public.sc_app_url();
end;
$$;

-- Ergebnis der Erzeugung. p_error_kind: auth, request (Stripe lehnt ab), rate, server (Ausgang unklar)
create function public.sc_payment_link_report(
  p_payment uuid, p_attempt int, p_session text, p_url text, p_expires_at timestamptz,
  p_error_kind text default null, p_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
  v_conn public.sc_connections;
  v_failures int;
begin
  select * into v_row from public.sc_payments where id = p_payment for update;
  if not found or v_row.attempt <> p_attempt or v_row.state not in ('requested', 'failed', 'expired') then
    return;
  end if;
  if p_error_kind is null then
    update public.sc_payments
       set session_id = p_session, checkout_url = p_url, url_expires_at = p_expires_at, last_error = null
     where id = p_payment;
    perform public.sc_payment_set_state(v_row, 'open');
    update public.sc_connections set last_success_at = now(), consecutive_failures = 0 where id = v_row.connection_id;
    return;
  end if;

  -- Nur bei klarer Ablehnung neuer Idempotency-Key; bei unklarem Ausgang liefert Stripe sonst einen zweiten Link
  update public.sc_payments
     set last_error = left(p_message, 300),
         attempt = case when p_error_kind = 'server' then attempt else attempt + 1 end
   where id = p_payment;
  perform public.sc_log_write(v_row.connection_id, v_row.module_code, 'payment', 'error', p_message, null, null);

  select * into v_conn from public.sc_connections where id = v_row.connection_id for update;
  v_failures := v_conn.consecutive_failures + case when p_error_kind in ('auth', 'server') then 1 else 0 end;
  update public.sc_connections
     set last_error_at = now(), last_error = left(p_message, 300), consecutive_failures = v_failures,
         state = case when v_failures >= 3 and state = 'active' then 'disturbed'::public.sc_connection_state else state end
   where id = v_conn.id;
  if v_failures >= 3 and v_conn.state = 'active' then
    perform public.sc_log_write(v_conn.id, null, 'state_changed', 'error', 'active → disturbed (3 Fehler in Folge)', null, null);
  end if;
end;
$$;

-- Stand von Stripe übernehmen (Meldung oder Abgleich). Mehrfache und verspätete Meldungen ändern nichts.
-- p_event: paid, processing, failed, expired
create function public.sc_payment_apply(
  p_payment uuid, p_connection uuid, p_event text, p_session text, p_intent text,
  p_amount_cents int, p_currency text, p_live boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
begin
  select * into v_row from public.sc_payments where id = p_payment for update;
  if not found or v_row.connection_id is distinct from p_connection
     or p_live is distinct from (select c.key_mode = 'live' from public.sc_connections c where c.id = p_connection) then
    return 'ignored';
  end if;

  if p_event = 'paid' then
    if p_amount_cents is distinct from v_row.amount_cents or lower(p_currency) is distinct from v_row.currency then
      perform public.sc_log_write(p_connection, v_row.module_code, 'payment', 'error',
        'Betrag der Meldung passt nicht zur Zahlung. Bitte im Stripe-Konto prüfen.', null, null);
      return 'rejected';
    end if;
    if v_row.state in ('requested', 'open', 'processing', 'failed', 'expired') then
      update public.sc_payments set session_id = p_session, payment_intent_id = p_intent, last_error = null where id = p_payment;
      perform public.sc_payment_set_state(v_row, 'paid');
      return 'applied';
    end if;
    if v_row.state = 'canceled' or v_row.session_id is distinct from p_session then
      perform public.sc_log_write(p_connection, v_row.module_code, 'payment', 'error',
        'Zahlung eingegangen, obwohl storniert oder schon bezahlt. Bitte im Stripe-Konto erstatten.', null, null);
      return 'rejected';
    end if;
    return 'ignored';
  end if;

  -- Alles andere gilt nur für den aktuellen Zahlungslink
  if v_row.session_id is distinct from p_session then
    return 'ignored';
  end if;
  if p_event = 'processing' and v_row.state = 'open' then
    perform public.sc_payment_set_state(v_row, 'processing');
  elsif p_event = 'failed' and v_row.state in ('open', 'processing') then
    perform public.sc_payment_set_state(v_row, 'failed', 'error');
  elsif p_event = 'expired' and v_row.state = 'open' then
    perform public.sc_payment_set_state(v_row, 'expired');
  else
    return 'ignored';
  end if;
  return 'applied';
end;
$$;

-- Erstattung aus dem Stripe-Konto übernehmen; p_refunded_cents ist die Summe aller Erstattungen
create function public.sc_payment_refunded(p_payment uuid, p_connection uuid, p_intent text, p_refunded_cents int, p_live boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
  v_sum int;
begin
  select * into v_row from public.sc_payments where id = p_payment for update;
  if not found or v_row.connection_id is distinct from p_connection
     or p_live is distinct from (select c.key_mode = 'live' from public.sc_connections c where c.id = p_connection) then
    return 'ignored';
  end if;
  if v_row.state = 'canceled' then
    return 'ignored';
  end if;
  -- Erstattung vor der Meldung „bezahlt“: Stripe soll es später erneut melden
  if v_row.state not in ('paid', 'partially_refunded', 'refunded') then
    return 'retry';
  end if;
  -- Erstattung einer doppelten Zahlung ändert die gültige Zahlung nicht
  if v_row.payment_intent_id is distinct from p_intent then
    return 'ignored';
  end if;
  v_sum := least(greatest(coalesce(p_refunded_cents, 0), v_row.refunded_cents), v_row.amount_cents);
  if v_sum = v_row.refunded_cents then
    return 'ignored';
  end if;
  update public.sc_payments set refunded_cents = v_sum where id = p_payment;
  perform public.sc_payment_set_state(v_row,
    (case when v_sum = v_row.amount_cents then 'refunded' else 'partially_refunded' end)::public.sc_payment_state);
  return 'applied';
end;
$$;

-- Stornieren; einen offenen Link hat sc-pay vorher bei Stripe ungültig gemacht
create function public.sc_payment_cancel(p_payment uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sc_payments;
begin
  perform public.sc_payment_context(p_payment, p_user);
  select * into v_row from public.sc_payments where id = p_payment for update;
  if v_row.state not in ('requested', 'open', 'failed', 'expired') then
    raise exception 'SC_PAYMENT_STATE' using errcode = 'P0001';
  end if;
  perform public.sc_payment_set_state(v_row, 'canceled', 'ok', p_user);
end;
$$;

-- Verbindungstest: Recht und Art prüfen
create function public.sc_payment_test_prepare(p_connection uuid, p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
begin
  if not exists (select 1 from public.ad_accesses a
                  where a.auth_user_id = p_user and a.status = 'active'
                    and a.person_id in (select public.sc_persons_with_level('SC', 'edit'))) then
    raise exception 'SC_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_conn from public.sc_connections where id = p_connection and kind = 'payment_stripe';
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_conn.key_last4 is null then
    raise exception 'SC_KEY_MISSING' using errcode = 'P0001';
  end if;
  return public.sc_app_url();
end;
$$;

-- Signaturschlüssel (nur für die Edge Function)
create function public.sc_webhook_secret(p_connection uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.sc_vault_get('sc_webhook_' || p_connection::text);
$$;

-- Löschlauf: 5 Jahre nach dem letzten Zustandswechsel (Constitution IV)
create function public.sc_payments_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.sc_payments where state_changed_at < now() - interval '5 years';
$$;
select cron.schedule('sc-payments-cleanup', '50 2 * * *', 'select public.sc_payments_cleanup()');

revoke all on function public.sc_payment_connection(text) from public, anon, authenticated;
revoke all on function public.sc_payment_request(text, text, text, int) from public, anon, authenticated;
revoke all on function public.sc_payment_create_test() from public, anon, authenticated;
revoke all on function public.sc_payment_set_state(public.sc_payments, public.sc_payment_state, public.sc_log_result, uuid)
  from public, anon, authenticated;
revoke all on function public.sc_payment_context(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sc_payment_prepare(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sc_payment_link_report(uuid, int, text, text, timestamptz, text, text)
  from public, anon, authenticated;
revoke all on function public.sc_payment_apply(uuid, uuid, text, text, text, int, text, boolean)
  from public, anon, authenticated;
revoke all on function public.sc_payment_refunded(uuid, uuid, text, int, boolean) from public, anon, authenticated;
revoke all on function public.sc_payment_cancel(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sc_payment_test_prepare(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sc_webhook_secret(uuid) from public, anon, authenticated;
revoke all on function public.sc_payments_cleanup() from public, anon, authenticated;

grant execute on function public.sc_payment_create_test() to authenticated;
grant execute on function public.sc_payment_context(uuid, uuid) to service_role;
grant execute on function public.sc_payment_prepare(uuid, uuid) to service_role;
grant execute on function public.sc_payment_link_report(uuid, int, text, text, timestamptz, text, text) to service_role;
grant execute on function public.sc_payment_apply(uuid, uuid, text, text, text, int, text, boolean) to service_role;
grant execute on function public.sc_payment_refunded(uuid, uuid, text, int, boolean) to service_role;
grant execute on function public.sc_payment_cancel(uuid, uuid) to service_role;
grant execute on function public.sc_payment_test_prepare(uuid, uuid) to service_role;
grant execute on function public.sc_webhook_secret(uuid) to service_role;
