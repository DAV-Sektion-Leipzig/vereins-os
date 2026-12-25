-- Schnittstellen-Connector, wöchentliche Abzüge (Betriebskonzept 5.3, BK-R1 bis BK-R8; Auftrag B3 Teil 1;
-- docs/specs/sc-schnittstellen/nachtrag-abzuege.md, Regeln R28 bis R41).
-- Art „Speicher (Cloudflare R2)“ im Rahmen der Anbindungen, CSV je Tabelle (in der Datenbank erzeugt), Läufe mit Protokoll,
-- wöchentlicher Lauf (pg_cron → pg_net → Edge Function sc-backup), Abzug von Hand, Anlässe „Abzug liegt bereit“ und
-- „Abzug fehlgeschlagen“. Access Key ID und Secret Access Key liegen nur in Vault (sc_connection_<id>).

-- 1. Anbindung der Art Speicher ---------------------------------------------------------------------------------------

alter table public.sc_connections
  add column storage_account_id text,
  add column storage_bucket text,
  add constraint sc_connections_storage_required
    check (kind <> 'storage_r2' or (storage_account_id is not null and storage_bucket is not null)),
  add constraint sc_connections_storage_account check (storage_account_id ~ '^[0-9a-f]{32}$'),
  add constraint sc_connections_storage_bucket check (storage_bucket ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$');

comment on column public.sc_connections.storage_account_id is
  'Nur Speicher: Account-ID bei Cloudflare (32 Zeichen, kein Geheimnis). Endpunkt: https://<id>.eu.r2.cloudflarestorage.com.';
comment on column public.sc_connections.storage_bucket is 'Nur Speicher: Name des privaten Buckets (Rechtsraum EU).';

-- Anbindung der Art Speicher anlegen oder ändern (R28). Absender und Grenzen gibt es hier nicht.
create function public.sc_save_storage(p_id uuid, p_name text, p_account_id text, p_bucket text, p_key_expires_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_old public.sc_connections;
  v_name text := btrim(coalesce(p_name, ''));
  v_account text := lower(btrim(coalesce(p_account_id, '')));
  v_bucket text := btrim(coalesce(p_bucket, ''));
begin
  perform public.sc_require('manage');
  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'SC_NAME_INVALID' using errcode = 'P0001';
  end if;
  if v_account !~ '^[0-9a-f]{32}$' or v_bucket !~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$' then
    raise exception 'SC_STORAGE_INVALID' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.sc_connections c where lower(c.name) = lower(v_name) and c.id is distinct from p_id) then
    raise exception 'SC_NAME_TAKEN' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.sc_connections (kind, name, storage_account_id, storage_bucket, key_expires_on)
    values ('storage_r2', v_name, v_account, v_bucket, p_key_expires_on)
    returning id into v_id;
    perform public.sc_log_write(v_id, null, 'connection_created', 'ok', v_name);
  else
    select * into v_old from public.sc_connections where id = p_id for update;
    if not found then
      raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
    end if;
    if v_old.kind <> 'storage_r2' then
      raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
    end if;
    update public.sc_connections
       set name = v_name,
           storage_account_id = v_account,
           storage_bucket = v_bucket,
           key_expires_on = p_key_expires_on,
           -- anderes Konto oder anderer Bucket: vor dem Aktivieren neu testen (R3)
           config_changed_at = case
             when v_old.storage_account_id is distinct from v_account or v_old.storage_bucket is distinct from v_bucket
               then clock_timestamp()
             else config_changed_at end
     where id = p_id;
    perform public.sc_log_write(p_id, null, 'connection_changed', 'ok', v_name);
  end if;
  return v_id;
end;
$$;

-- Zugangsdaten des Speichers hinterlegen oder wechseln (R29). Beide Teile liegen zusammen im Vault-Eintrag der Anbindung
-- („<Access Key ID>:<Secret Access Key>“); Speichern, Protokoll und „gestört bis zum Test“ übernimmt sc_set_key (R11, A3).
create function public.sc_set_storage_key(p_id uuid, p_access_key_id text, p_secret_access_key text, p_expires_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.sc_connection_kind;
  v_access text := btrim(coalesce(p_access_key_id, ''));
  v_secret text := btrim(coalesce(p_secret_access_key, ''));
begin
  perform public.sc_require('manage');
  select c.kind into v_kind from public.sc_connections c where c.id = p_id;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_kind <> 'storage_r2' then
    raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
  end if;
  if v_access !~ '^[A-Za-z0-9]{16,64}$' or v_secret !~ '^[A-Za-z0-9]{32,128}$' then
    raise exception 'SC_STORAGE_KEY_INVALID' using errcode = 'P0001';
  end if;
  perform public.sc_set_key(p_id, v_access || ':' || v_secret, p_expires_on);
end;
$$;

-- 2. Welche Tabellen gehören in den Abzug (R30, R31) ------------------------------------------------------------------

-- Ausdrückliche Ausschlussliste mit Grund. Alles andere mit Modulkürzel kommt in den Abzug, auch neue Tabellen.
create function public.sc_backup_excluded()
returns table (table_name text, reason text)
language sql
immutable
set search_path = ''
as $$
  values
    ('sc_outbox'::text, 'Postausgang: E-Mails in Arbeit, nach 90 Tagen gelöscht; für eine Wiederherstellung ohne Wert (BK-R2)'::text),
    ('sc_log', 'Protokoll des Schnittstellen-Connectors: nach 90 Tagen gelöscht; für eine Wiederherstellung ohne Wert (BK-R2)'),
    ('sc_backup_runs', 'Protokoll der Abzüge selbst: gehört zum Protokoll des Schnittstellen-Connectors (BK-R2)');
$$;

-- Tabellen des Abzugs: alle Tabellen in public mit Modulkürzel, ohne die Ausschlussliste. Sichten gehören nicht dazu.
create function public.sc_backup_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select c.relname::text
    from pg_catalog.pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p')
     and not c.relispartition
     and c.relname ~ '^[a-z]{2}_[a-z0-9_]+$'
     and c.relname not in (select e.table_name from public.sc_backup_excluded() e)
   order by c.relname;
$$;

-- 3. CSV (R32) --------------------------------------------------------------------------------------------------------

-- Ein Feld: NULL bleibt leer und ohne Anführungszeichen, jeder andere Wert steht in Anführungszeichen (innere verdoppelt).
-- Damit ist NULL von leerem Text ("") unterscheidbar; Semikolon und Zeilenumbruch im Wert sind unkritisch.
create function public.sc_csv_field(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_value is null then '' else '"' || replace(p_value, '"', '""') || '"' end;
$$;

-- 4. Läufe (R35) ------------------------------------------------------------------------------------------------------

create type public.sc_backup_state as enum ('running', 'ok', 'failed');
grant usage on type public.sc_backup_state to authenticated, service_role;

create table public.sc_backup_runs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid references public.sc_connections (id),
  backup_date date not null,
  trigger text not null,
  state public.sc_backup_state not null default 'running',
  started_at timestamptz not null default now(),
  started_by uuid,
  finished_at timestamptz,
  file_count int,
  row_count bigint,
  byte_count bigint,
  schema_version text,
  error text,
  constraint sc_backup_runs_trigger check (trigger in ('schedule', 'manual')),
  constraint sc_backup_runs_error_length check (error is null or char_length(error) <= 300),
  constraint sc_backup_runs_finished check ((state = 'running') = (finished_at is null))
);

comment on table public.sc_backup_runs is
  'Läufe der Abzüge (nachtrag-abzuege.md): Zeitpunkt, Ergebnis, Zahl der Dateien und Zeilen. Keine Inhalte, keine Zugangsdaten.';
comment on column public.sc_backup_runs.backup_date is 'Tag des Abzugs (Europe/Berlin) = Ordner JJJJ-MM-TT im Speicher.';
comment on column public.sc_backup_runs.started_by is 'Nutzer bei „Abzug jetzt erstellen“; null = zeitgesteuerter Lauf.';
comment on column public.sc_backup_runs.file_count is 'Dateien unter tabellen/ (ohne inhalt.csv).';
comment on column public.sc_backup_runs.schema_version is 'Stand der Migrationen beim Start (letzte Version).';

-- Mehrfaches Auslösen: höchstens ein laufender Abzug (R36)
create unique index sc_backup_runs_one_running on public.sc_backup_runs (state) where state = 'running';
create index sc_backup_runs_started on public.sc_backup_runs (started_at desc);

alter table public.sc_backup_runs enable row level security;
create policy sc_backup_runs_select on public.sc_backup_runs
  for select to authenticated using (public.ad_has_level('SC', 'read'));
revoke all on public.sc_backup_runs from anon, authenticated;
grant select on public.sc_backup_runs to authenticated;

-- Laufender Abzug mit seiner Anbindung; sonst Fehler (nur intern)
create function public.sc_backup_running(p_run uuid)
returns public.sc_connections
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections;
begin
  select c.* into v_conn
    from public.sc_backup_runs r
    join public.sc_connections c on c.id = r.connection_id
   where r.id = p_run and r.state = 'running';
  if not found then
    raise exception 'SC_BACKUP_STATE' using errcode = 'P0001';
  end if;
  return v_conn;
end;
$$;

-- Eine Tabelle als CSV (R32): Kopfzeile, Trennzeichen Semikolon, Zeilenende LF, alle Spalten unverändert als Text.
-- Aufbau wie COPY … TO … WITH (FORMAT csv, DELIMITER ';', HEADER, FORCE_QUOTE *), nur steht auch die Kopfzeile in
-- Anführungszeichen und Wahrheitswerte heißen true/false. Wieder einlesen: COPY … FROM … WITH (FORMAT csv,
-- DELIMITER ';', HEADER, NULL ''); die BOM, die die Edge Function davorsetzt, steht in der übersprungenen Kopfzeile.
-- Feste Ausgabe von Datum, Zeit und Zahlen, unabhängig von den Einstellungen der Sitzung. Sortiert nach dem
-- Primärschlüssel, ohne Primärschlüssel nach allen Spalten.
create function public.sc_backup_table_csv(p_run uuid, p_table text)
returns table (content text, row_count bigint)
language plpgsql
stable
security definer
set search_path = ''
set datestyle = 'ISO, YMD'
set intervalstyle = 'postgres'
set timezone = 'UTC'
set extra_float_digits = 1
set bytea_output = 'hex'
as $$
declare
  v_rel oid;
  v_header text;
  v_cols text;
  v_order text;
begin
  perform public.sc_backup_running(p_run);
  if p_table is null or p_table not in (select public.sc_backup_tables()) then
    raise exception 'SC_BACKUP_TABLE_UNKNOWN' using errcode = 'P0001';
  end if;
  v_rel := format('public.%I', p_table)::regclass::oid;

  select string_agg(public.sc_csv_field(a.attname::text), ';' order by a.attnum),
         string_agg(format('public.sc_csv_field(t.%I::text)', a.attname), ' || '';'' || ' order by a.attnum)
    into v_header, v_cols
    from pg_catalog.pg_attribute a
   where a.attrelid = v_rel and a.attnum > 0 and not a.attisdropped;

  select string_agg(format('t.%I', a.attname), ', ' order by k.ord)
    into v_order
    from pg_catalog.pg_index i
   cross join lateral unnest(i.indkey::int2[]) with ordinality as k (attnum, ord)
    join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
   where i.indrelid = v_rel and i.indisprimary;
  if v_order is null then
    select string_agg(format('(t.%I::text collate "C") nulls first', a.attname), ', ' order by a.attnum)
      into v_order
      from pg_catalog.pg_attribute a
     where a.attrelid = v_rel and a.attnum > 0 and not a.attisdropped;
  end if;

  return query execute format(
    'select %L || coalesce(string_agg(%s || E''\n'', '''' order by %s), ''''), count(*) from public.%I t',
    v_header || E'\n', v_cols, v_order, p_table);
end;
$$;

-- Stand der Migrationen (letzte Version); null, wenn die Tabelle der Supabase CLI fehlt oder nicht lesbar ist
create function public.sc_backup_schema_version()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_version text;
begin
  execute 'select max(version) from supabase_migrations.schema_migrations' into v_version;
  return v_version;
exception when others then
  return null;
end;
$$;

-- inhalt.csv (BK-R8, R33): je Datei eine Zeile mit Zahl der Zeilen, dazu Tag, Zeitpunkt und Stand der Migrationen.
-- p_files: [{"file": "tabellen/ea_persons.csv", "rows": 12}, …]; leer = nur Kopfzeile (Abzug noch unvollständig, R34).
create function public.sc_backup_manifest(p_run uuid, p_files jsonb)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_run public.sc_backup_runs;
  v_rows text;
begin
  perform public.sc_backup_running(p_run);
  select * into v_run from public.sc_backup_runs where id = p_run;
  select string_agg(
           public.sc_csv_field(f.value ->> 'file') || ';' || public.sc_csv_field(((f.value ->> 'rows')::bigint)::text) || ';'
           || public.sc_csv_field(to_char(v_run.backup_date, 'YYYY-MM-DD')) || ';'
           || public.sc_csv_field(to_char(v_run.started_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) || ';'
           || public.sc_csv_field(v_run.schema_version) || E'\n',
           '' order by f.ord)
    into v_rows
    from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) with ordinality as f (value, ord);
  return '"datei";"zeilen";"abzug_vom";"gestartet_am";"stand_migrationen"' || E'\n' || coalesce(v_rows, '');
end;
$$;

-- 5. Anlässe (R37, R38; SC R8: keine Personendaten, Anrede ohne Namen) ------------------------------------------------

insert into public.sc_mail_occasions (code, module_code, name, description, placeholders, link_path, subject, body)
values
  ('sc_backup_ready', 'SC', 'Abzug liegt bereit',
   'Kommt nach jedem erfolgreichen Abzug an alle mit „Schnittstellen lesen“ (Geschäftsstelle und Admin). Enthält nur den Hinweis und den Link, keine Daten.',
   '{datum,dateien,zeilen,bucket,ordner,speicher_link,link}', '/schnittstellen',
   'Vereins OS: Abzug vom {datum} liegt bereit',
   e'Hallo,\n\nder Abzug vom {datum} liegt bereit: {dateien} Tabellen mit {zeilen} Zeilen.\n\nDu findest ihn im Speicher bei Cloudflare, im Bucket „{bucket}“ im Ordner „{ordner}“. Dafür meldest du dich im Cloudflare-Konto der Sektion an: {speicher_link}\n\nStand der Abzüge im Vereins OS: {link}\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf.'),
  ('sc_backup_failed', 'SC', 'Abzug fehlgeschlagen',
   'Kommt nach einem fehlgeschlagenen Abzug an alle mit „Schnittstellen verwalten“ (Admin).',
   '{datum,grund,link}', '/schnittstellen',
   'Vereins OS: Abzug vom {datum} ist fehlgeschlagen',
   e'Hallo,\n\nder Abzug vom {datum} ist fehlgeschlagen. Im Speicher liegt für diesen Tag kein vollständiger Abzug.\n\nGrund: {grund}\n\nBitte prüfe die Anbindung des Speichers und erstelle den Abzug von Hand: {link}\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf.')
on conflict (code) do nothing;

-- Beispielwerte für die Vorschau der Vorlagen: Fassung aus 20261109000200 mit den Platzhaltern der Abzüge
create or replace function public.sc_sample_values(p_placeholders text[], p_link_path text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(p, case p
           when 'link' then public.sc_app_url() || p_link_path
           when 'zeitpunkt' then '27.10.2026 10:15'
           when 'ablaufdatum' then '30.06.2027'
           when 'tage' then '30'
           when 'anbindung' then 'E-Mail Sektion'
           when 'datum' then '04.01.2027'
           when 'dateien' then '94'
           when 'zeilen' then '18.250'
           when 'bucket' then 'vereins-os-abzuege'
           when 'ordner' then '2027-01-04'
           when 'speicher_link' then 'https://dash.cloudflare.com/?to=/:account/r2/overview'
           when 'grund' then 'Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403)'
           else 'Beispiel' end), '{}')
    from unnest(p_placeholders) p;
$$;

-- 6. Lauf: starten, abschließen, überwachen ----------------------------------------------------------------------------

-- Adresse der Edge Function sc-backup: aus dem Vault-Eintrag sc_dispatch_url (…/functions/v1/sc-send), kein neuer Eintrag.
create function public.sc_backup_url()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when u ~ '/sc-send/?$' then regexp_replace(u, '/sc-send/?$', '/sc-backup') end
    from (select public.sc_vault_get('sc_dispatch_url') as u) s;
$$;

-- Abzug abschließen (R35, R37, R38): Zustand, Zahlen, Protokoll, E-Mails. Wirkt nur auf einen laufenden Abzug.
create function public.sc_backup_close(
  p_run uuid, p_ok boolean, p_file_count int, p_row_count bigint, p_byte_count bigint, p_error text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run public.sc_backup_runs;
  v_conn public.sc_connections;
  v_error text := left(coalesce(nullif(btrim(regexp_replace(coalesce(p_error, ''), '\s+', ' ', 'g')), ''), 'unbekannter Fehler'), 300);
  v_date text;
  v_person uuid;
begin
  update public.sc_backup_runs r
     set state = case when p_ok then 'ok'::public.sc_backup_state else 'failed'::public.sc_backup_state end,
         finished_at = clock_timestamp(),
         file_count = case when p_ok then p_file_count end,
         row_count = case when p_ok then p_row_count end,
         byte_count = case when p_ok then p_byte_count end,
         error = case when p_ok then null else v_error end
   where r.id = p_run and r.state = 'running'
  returning r.* into v_run;
  if not found then
    return;
  end if;
  v_date := to_char(v_run.backup_date, 'DD.MM.YYYY');
  select * into v_conn from public.sc_connections c where c.id = v_run.connection_id;

  if p_ok then
    update public.sc_connections set last_success_at = now(), consecutive_failures = 0 where id = v_run.connection_id;
    perform public.sc_log_write(v_run.connection_id, 'SC', 'backup', 'ok',
      format('Abzug vom %s: %s Tabellen, %s Zeilen', v_date, p_file_count, p_row_count), null, v_run.started_by);
    -- R37: Geschäftsstelle und Admin = alle mit Schnittstellen lesen, ohne den Notfall-Admin
    for v_person in
      select p from public.sc_persons_with_level('SC', 'read') p
       where not exists (select 1 from public.ad_accesses a where a.person_id = p and a.is_emergency)
    loop
      perform public.sc_mail_try_enqueue('sc_backup_ready', v_person,
        jsonb_build_object(
          'datum', v_date,
          'dateien', p_file_count::text,
          'zeilen', replace(to_char(p_row_count, 'FM999,999,999,990'), ',', '.'),
          'bucket', v_conn.storage_bucket,
          'ordner', to_char(v_run.backup_date, 'YYYY-MM-DD'),
          'speicher_link', 'https://dash.cloudflare.com/?to=/:account/r2/overview'),
        'sc_backup_ready:' || p_run || ':' || v_person);
    end loop;
  else
    update public.sc_connections set last_error_at = now(), last_error = v_error where id = v_run.connection_id;
    perform public.sc_log_write(v_run.connection_id, 'SC', 'backup', 'error',
      format('Abzug vom %s: %s', v_date, v_error), null, v_run.started_by);
    -- R38: Admin = alle mit Schnittstellen verwalten, ohne den Notfall-Admin
    for v_person in
      select p from public.sc_persons_with_level('SC', 'manage') p
       where not exists (select 1 from public.ad_accesses a where a.person_id = p and a.is_emergency)
    loop
      perform public.sc_mail_try_enqueue('sc_backup_failed', v_person,
        jsonb_build_object('datum', v_date, 'grund', v_error),
        'sc_backup_failed:' || p_run || ':' || v_person);
    end loop;
  end if;
end;
$$;

-- Hängende Läufe schließen (R36): Die Edge Function läuft höchstens 400 Sekunden; nach 15 Minuten ohne Abschluss
-- gilt der Abzug als fehlgeschlagen.
create function public.sc_backup_expire()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in select r.id from public.sc_backup_runs r
               where r.state = 'running' and r.started_at < now() - interval '15 minutes' loop
    perform public.sc_backup_close(v_id, false, null, null, null,
      'Keine Rückmeldung der Edge Function sc-backup (Zeitlimit oder nicht erreichbar)');
  end loop;
end;
$$;

-- Lauf anlegen und die Edge Function anstoßen (nur intern). Rückgabe: id des Laufs; null, wenn schon einer läuft.
-- Ohne aktive Anbindung entsteht ein fehlgeschlagener Lauf mit E-Mail, damit ein ausgebliebener Abzug auffällt.
create function public.sc_backup_launch(p_trigger text, p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := public.sc_backup_url();
  v_secret text := public.sc_vault_get('sc_dispatch_secret');
  v_conn uuid;
  v_run uuid;
begin
  perform public.sc_backup_expire();
  select c.id into v_conn from public.sc_connections c where c.kind = 'storage_r2' and c.state = 'active';

  begin
    insert into public.sc_backup_runs (connection_id, backup_date, trigger, started_by, schema_version, started_at)
    values (v_conn, public.ad_today(), p_trigger, p_user, public.sc_backup_schema_version(), clock_timestamp())
    returning id into v_run;
  exception when unique_violation then
    return null;
  end;

  if v_conn is null then
    perform public.sc_backup_close(v_run, false, null, null, null, 'Keine aktive Anbindung für den Speicher');
    return v_run;
  end if;
  if v_url is null or v_secret is null then
    perform public.sc_backup_close(v_run, false, null, null, null,
      'Vault-Einträge sc_dispatch_url oder sc_dispatch_secret fehlen');
    return v_run;
  end if;

  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('run_id', v_run),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sc-dispatch-secret', v_secret),
    timeout_milliseconds := 30000
  );
  return v_run;
end;
$$;

-- Wöchentlicher Lauf (BK-R1, R39). Ohne Vault-Einträge (lokaler Stack, CI) und ohne jede Anbindung der Art Speicher
-- (noch nicht eingerichtet) passiert nichts.
create function public.sc_backup_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.sc_backup_url() is null or public.sc_vault_get('sc_dispatch_secret') is null then
    return;
  end if;
  if not exists (select 1 from public.sc_connections c where c.kind = 'storage_r2') then
    return;
  end if;
  perform public.sc_backup_launch('schedule', null);
end;
$$;

-- Täglich: hängende Läufe schließen, Läufe nach 90 Tagen löschen (wie SC R12)
create function public.sc_backup_watch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.sc_backup_expire();
  delete from public.sc_backup_runs where state <> 'running' and started_at < now() - interval '90 days';
end;
$$;

-- „Abzug jetzt erstellen“ (BK-R7, R39): nur mit Schnittstellen verwalten; die Prüfung liegt hier, nicht in der Oberfläche.
create function public.sc_backup_request()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run uuid;
begin
  perform public.sc_require('manage');
  if public.sc_backup_url() is null or public.sc_vault_get('sc_dispatch_secret') is null then
    raise exception 'SC_BACKUP_UNAVAILABLE' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.sc_connections c where c.kind = 'storage_r2' and c.state = 'active') then
    raise exception 'SC_BACKUP_NO_STORAGE' using errcode = 'P0001';
  end if;
  v_run := public.sc_backup_launch('manual', auth.uid());
  if v_run is null then
    raise exception 'SC_BACKUP_RUNNING' using errcode = 'P0001';
  end if;
  return v_run;
end;
$$;

-- 7. Funktionen für die Edge Function sc-backup (nur service_role) ----------------------------------------------------

-- Angaben zum laufenden Abzug; der Key kommt getrennt über sc_connection_key
create function public.sc_backup_start(p_run uuid)
returns table (connection_id uuid, backup_date date, account_id text, bucket text, tables text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conn public.sc_connections := public.sc_backup_running(p_run);
begin
  return query
  select v_conn.id, r.backup_date, v_conn.storage_account_id, v_conn.storage_bucket,
         array(select public.sc_backup_tables())
    from public.sc_backup_runs r where r.id = p_run;
end;
$$;

create function public.sc_backup_finish(
  p_run uuid, p_ok boolean, p_file_count int, p_row_count bigint, p_byte_count bigint, p_error text
)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.sc_backup_close(p_run, p_ok, p_file_count, p_row_count, p_byte_count, p_error);
$$;

-- „Verbindung testen“ für den Speicher: Recht des Aufrufers (SC ≥ bearbeiten) und Angaben der Anbindung
create function public.sc_backup_test_prepare(p_connection uuid, p_user uuid)
returns table (account_id text, bucket text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_person uuid;
  v_conn public.sc_connections;
begin
  select a.person_id into v_person from public.ad_accesses a where a.auth_user_id = p_user and a.status = 'active';
  if v_person is null or v_person not in (select public.sc_persons_with_level('SC', 'edit')) then
    raise exception 'SC_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_conn from public.sc_connections where id = p_connection;
  if not found then
    raise exception 'SC_CONNECTION_UNKNOWN' using errcode = 'P0001';
  end if;
  if v_conn.kind <> 'storage_r2' then
    raise exception 'SC_KIND_FIXED' using errcode = 'P0001';
  end if;
  if v_conn.key_last4 is null then
    raise exception 'SC_KEY_MISSING' using errcode = 'P0001';
  end if;
  return query select v_conn.storage_account_id, v_conn.storage_bucket;
end;
$$;

-- 8. Rechte: nur gezielt ----------------------------------------------------------------------------------------------

revoke all on function public.sc_save_storage(uuid, text, text, text, date) from public, anon, authenticated;
revoke all on function public.sc_set_storage_key(uuid, text, text, date) from public, anon, authenticated;
revoke all on function public.sc_backup_excluded() from public, anon, authenticated;
revoke all on function public.sc_backup_tables() from public, anon, authenticated;
revoke all on function public.sc_csv_field(text) from public, anon, authenticated;
revoke all on function public.sc_backup_running(uuid) from public, anon, authenticated;
revoke all on function public.sc_backup_table_csv(uuid, text) from public, anon, authenticated;
revoke all on function public.sc_backup_schema_version() from public, anon, authenticated;
revoke all on function public.sc_backup_manifest(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.sc_backup_url() from public, anon, authenticated;
revoke all on function public.sc_backup_close(uuid, boolean, int, bigint, bigint, text) from public, anon, authenticated;
revoke all on function public.sc_backup_expire() from public, anon, authenticated;
revoke all on function public.sc_backup_launch(text, uuid) from public, anon, authenticated;
revoke all on function public.sc_backup_dispatch() from public, anon, authenticated;
revoke all on function public.sc_backup_watch() from public, anon, authenticated;
revoke all on function public.sc_backup_request() from public, anon, authenticated;
revoke all on function public.sc_backup_start(uuid) from public, anon, authenticated;
revoke all on function public.sc_backup_finish(uuid, boolean, int, bigint, bigint, text) from public, anon, authenticated;
revoke all on function public.sc_backup_test_prepare(uuid, uuid) from public, anon, authenticated;

grant execute on function public.sc_save_storage(uuid, text, text, text, date) to authenticated;
grant execute on function public.sc_set_storage_key(uuid, text, text, date) to authenticated;
grant execute on function public.sc_backup_request() to authenticated;

grant execute on function public.sc_backup_start(uuid) to service_role;
grant execute on function public.sc_backup_table_csv(uuid, text) to service_role;
grant execute on function public.sc_backup_manifest(uuid, jsonb) to service_role;
grant execute on function public.sc_backup_finish(uuid, boolean, int, bigint, bigint, text) to service_role;
grant execute on function public.sc_backup_test_prepare(uuid, uuid) to service_role;

-- 9. Zeitsteuerung (UTC): Montag 01:30 = 02:30 Uhr (Sommer 03:30 Uhr) in Europe/Berlin; Überwachung täglich
select cron.schedule('sc-backup', '30 1 * * 1', 'select public.sc_backup_dispatch()');
select cron.schedule('sc-backup-watch', '20 2 * * *', 'select public.sc_backup_watch()');
