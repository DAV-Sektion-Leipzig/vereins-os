-- Schnittstellen-Connector, Bezahldienst Stripe (Auftrag Product Owner 22.12.2026; spec.md SC Abschnitt 12, R19–R27):
-- Art „Bezahldienst (Stripe)“ im Rahmen der Anbindungen. API-Key und Signaturschlüssel liegen nur in Vault
-- (sc_connection_<id>, sc_webhook_<id>). Die Funktionen sind Fassungen aus 20261109000200/…0400 mit Fall je Art.

alter table public.sc_connections
  alter column sender_email drop not null,
  add column key_mode text,
  add column webhook_set_at timestamptz,
  add constraint sc_connections_sender_required check (kind <> 'email_brevo' or sender_email is not null),
  add constraint sc_connections_key_mode check (key_mode in ('test', 'live'));

comment on column public.sc_connections.key_mode is 'Nur Bezahldienst: test oder live, aus dem Anfang des API-Keys; danach fest.';
comment on column public.sc_connections.webhook_set_at is 'Nur Bezahldienst: Signaturschlüssel für eingehende Meldungen hinterlegt am.';

create or replace function public.sc_save_connection(
  p_id uuid, p_kind public.sc_connection_kind, p_name text, p_sender_email text, p_sender_name text,
  p_key_expires_on date, p_hourly_limit int default 100, p_daily_limit int default 300
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_old public.sc_connections;
  v_mail boolean := p_kind = 'email_brevo';
  -- Absender gibt es nur bei E-Mail
  v_sender_email text := case when p_kind = 'email_brevo' then btrim(p_sender_email) end;
  v_sender_name text := case when p_kind = 'email_brevo' then btrim(p_sender_name) else 'Vereins OS' end;
begin
  perform public.sc_require('manage');
  if coalesce(btrim(p_name), '') = '' or char_length(btrim(p_name)) > 80
     or coalesce(v_sender_name, '') = '' or char_length(v_sender_name) > 80 then
    raise exception 'SC_NAME_INVALID' using errcode = 'P0001';
  end if;
  if v_mail and coalesce(v_sender_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'SC_EMAIL_INVALID' using errcode = 'P0001';
  end if;
  if coalesce(p_hourly_limit, 0) not between 1 and 100 or coalesce(p_daily_limit, 0) not between 1 and 300 then
    raise exception 'SC_LIMIT_INVALID' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.sc_connections c
              where lower(c.name) = lower(btrim(p_name)) and c.id is distinct from p_id) then
    raise exception 'SC_NAME_TAKEN' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.sc_connections (kind, name, sender_email, sender_name, key_expires_on, hourly_limit, daily_limit)
    values (p_kind, btrim(p_name), v_sender_email, v_sender_name, p_key_expires_on,
            p_hourly_limit, p_daily_limit)
    returning id into v_id;
    perform public.sc_log_write(v_id, null, 'connection_created', 'ok', btrim(p_name));
  else
    select * into v_old from public.sc_connections where id = p_id for update;
    if not found then
      raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
    end if;
    if v_old.kind <> p_kind then
      raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
    end if;
    update public.sc_connections
       set name = btrim(p_name),
           sender_email = v_sender_email,
           sender_name = v_sender_name,
           key_expires_on = p_key_expires_on,
           hourly_limit = p_hourly_limit,
           daily_limit = p_daily_limit,
           config_changed_at = case
             when v_old.sender_email is distinct from v_sender_email::extensions.citext
               or v_old.sender_name is distinct from v_sender_name then clock_timestamp()
             else config_changed_at end
     where id = p_id;
    perform public.sc_log_write(p_id, null, 'connection_changed', 'ok', btrim(p_name));
  end if;
  return v_id;
end;
$$;

create or replace function public.sc_set_key(p_id uuid, p_key text, p_expires_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
  v_secret uuid;
  v_name text := 'sc_connection_' || p_id::text;
  v_key text := btrim(coalesce(p_key, ''));
  v_mode text;
begin
  perform public.sc_require('manage');
  select * into v_conn from public.sc_connections where id = p_id for update;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if char_length(v_key) not between 8 and 500 or v_key ~ '\s' then
    raise exception 'SC_KEY_INVALID' using errcode = 'P0001';
  end if;

  -- Stripe: nur geheime (sk_) oder eingeschränkte (rk_) Keys; Test und Livebetrieb sind getrennte Anbindungen (R21)
  if v_conn.kind = 'payment_stripe' then
    v_mode := substring(v_key from '^(?:sk|rk)_(test|live)_[A-Za-z0-9]+$');
    if v_mode is null then
      raise exception 'SC_STRIPE_KEY_INVALID' using errcode = 'P0001';
    end if;
    if v_conn.key_mode is not null and v_conn.key_mode <> v_mode then
      raise exception 'SC_MODE_FIXED' using errcode = 'P0001';
    end if;
  end if;

  select s.id into v_secret from vault.decrypted_secrets s where s.name = v_name;
  if v_secret is null then
    perform vault.create_secret(v_key, v_name, 'Schnittstellen-Connector: API-Key der Anbindung');
  else
    perform vault.update_secret(v_secret, v_key);
  end if;

  update public.sc_connections
     set key_last4 = right(v_key, 4),
         key_mode = v_mode,
         key_expires_on = p_expires_on,
         key_changed_at = now(),
         key_changed_by = auth.uid(),
         config_changed_at = clock_timestamp(),
         consecutive_failures = 0,
         state = case when state = 'active' then 'disturbed'::public.sc_connection_state else state end
   where id = p_id;

  perform public.sc_log_write(p_id, null, 'key_changed', 'ok', '…' || right(v_key, 4));
  if v_conn.state = 'active' then
    perform public.sc_log_write(p_id, null, 'state_changed', 'ok', 'gestört bis zum erfolgreichen Test (neuer Key)');
  end if;
end;
$$;

create or replace function public.sc_set_state(p_id uuid, p_state public.sc_connection_state)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
begin
  perform public.sc_require('manage');
  if p_state not in ('active', 'disabled') then
    raise exception 'SC_STATE_INVALID' using errcode = 'P0001';
  end if;
  select * into v_conn from public.sc_connections where id = p_id for update;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_conn.state = p_state then
    return;
  end if;

  if p_state = 'active' then
    if v_conn.key_last4 is null then
      raise exception 'SC_KEY_MISSING' using errcode = 'P0001';
    end if;
    -- Ohne Signaturschlüssel erfährt das Vereins OS nie, ob bezahlt wurde (R22)
    if v_conn.kind = 'payment_stripe' and v_conn.webhook_set_at is null then
      raise exception 'SC_WEBHOOK_MISSING' using errcode = 'P0001';
    end if;
    if v_conn.key_expires_on is not null and v_conn.key_expires_on <= (now() at time zone 'Europe/Berlin')::date then
      raise exception 'SC_KEY_EXPIRED' using errcode = 'P0001';
    end if;
    if v_conn.last_test_ok_at is null or v_conn.last_test_ok_at <= v_conn.config_changed_at then
      raise exception 'SC_TEST_REQUIRED' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.sc_connections c
                where c.kind = v_conn.kind and c.state = 'active' and c.id <> p_id) then
      raise exception 'SC_ALREADY_ACTIVE' using errcode = 'P0001';
    end if;
  end if;

  update public.sc_connections
     set state = p_state,
         consecutive_failures = case when p_state = 'active' then 0 else consecutive_failures end
   where id = p_id;
  perform public.sc_log_write(p_id, null, 'state_changed', 'ok', v_conn.state::text || ' → ' || p_state::text);
end;
$$;

create or replace function public.sc_test_prepare(p_connection uuid, p_user uuid)
returns table (recipient_email text, subject text, body text, sender_email text, sender_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_person uuid;
  v_email text;
  v_conn public.sc_connections;
  v_occ public.sc_mail_occasions;
  v_values jsonb;
begin
  select a.person_id, a.login_email::text into v_person, v_email
    from public.ad_accesses a where a.auth_user_id = p_user and a.status = 'active';
  if v_person is null or v_person not in (select public.sc_persons_with_level('SC', 'edit')) then
    raise exception 'SC_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_conn from public.sc_connections where id = p_connection;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_conn.kind <> 'email_brevo' then
    raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
  end if;
  if v_conn.key_last4 is null then
    raise exception 'SC_KEY_MISSING' using errcode = 'P0001';
  end if;
  select * into v_occ from public.sc_mail_occasions where code = 'sc_test';
  v_values := jsonb_build_object('link', public.sc_app_url() || v_occ.link_path);
  return query select v_email, public.sc_render(v_occ.subject, v_values), public.sc_render(v_occ.body, v_values),
                      v_conn.sender_email::text, v_conn.sender_name;
end;
$$;

create or replace function public.sc_test_report(p_connection uuid, p_user uuid, p_ok boolean, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
  v_activate boolean;
begin
  select * into v_conn from public.sc_connections where id = p_connection for update;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;

  if p_ok then
    v_activate := v_conn.state in ('disturbed', 'expired')
      and (v_conn.key_expires_on is null or v_conn.key_expires_on > (now() at time zone 'Europe/Berlin')::date)
      and not exists (select 1 from public.sc_connections c
                       where c.kind = v_conn.kind and c.state = 'active' and c.id <> p_connection);
    update public.sc_connections
       set last_test_ok_at = clock_timestamp(), last_success_at = now(), consecutive_failures = 0,
           state = case when v_activate then 'active'::public.sc_connection_state else state end
     where id = p_connection;
    perform public.sc_log_write(p_connection, 'SC', 'test', 'ok',
      case when v_conn.kind = 'email_brevo' then 'Test-E-Mail versendet' else 'Verbindung geprüft' end, null, p_user);
    if v_activate then
      perform public.sc_log_write(p_connection, null, 'state_changed', 'ok',
        v_conn.state::text || ' → active (Test erfolgreich)', null, p_user);
    end if;
  else
    update public.sc_connections
       set last_error_at = now(), last_error = left(p_message, 300)
     where id = p_connection;
    perform public.sc_log_write(p_connection, 'SC', 'test', 'error', p_message, null, p_user);
  end if;
end;
$$;

-- Signaturschlüssel der eingehenden Meldungen (whsec_…) hinterlegen oder wechseln
create function public.sc_set_webhook_secret(p_id uuid, p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
  v_secret uuid;
  v_name text := 'sc_webhook_' || p_id::text;
  v_value text := btrim(coalesce(p_secret, ''));
begin
  perform public.sc_require('manage');
  select * into v_conn from public.sc_connections where id = p_id for update;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_conn.kind <> 'payment_stripe' then
    raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
  end if;
  if v_value !~ '^whsec_[A-Za-z0-9+/=_-]{8,250}$' then
    raise exception 'SC_WEBHOOK_INVALID' using errcode = 'P0001';
  end if;
  select s.id into v_secret from vault.decrypted_secrets s where s.name = v_name;
  if v_secret is null then
    perform vault.create_secret(v_value, v_name, 'Schnittstellen-Connector: Signaturschlüssel der Anbindung');
  else
    perform vault.update_secret(v_secret, v_value);
  end if;
  update public.sc_connections set webhook_set_at = now() where id = p_id;
  perform public.sc_log_write(p_id, null, 'webhook_changed', 'ok', 'Signaturschlüssel hinterlegt');
end;
$$;

revoke all on function public.sc_set_webhook_secret(uuid, text) from public, anon, authenticated;
grant execute on function public.sc_set_webhook_secret(uuid, text) to authenticated;
