-- Schnittstellen-Connector (spec.md SC Abschnitt 14; MA C-T11): E-Mails an Adressen ohne Person, z. B. an Mitglieder,
-- die Material ausleihen. sc_mail_enqueue und sc_mail_enqueue_address teilen sich den Kern sc_mail_insert; das Verhalten
-- der bestehenden Funktionen bleibt gleich. Weiter kein Grant: Nur Fachmodule senden über ihre eigenen Funktionen.

alter table public.sc_outbox alter column recipient_person_id drop not null;
comment on column public.sc_outbox.recipient_person_id is
  'Empfänger als Person; leer, wenn das Fachmodul nur eine Adresse kennt (spec.md SC Abschnitt 14).';
comment on column public.sc_mail_occasions.link_path is
  'Pfad für den Platzhalter {link}; SC setzt die Adresse der Umgebung (Vault sc_app_url) davor (spec.md SC A6). Darf '
  'eigene Platzhalter enthalten, z. B. /materialausleihe/ausleihen/{ausleihe}; sie gelten nur im Pfad, nicht im Text.';

-- Form einer Adresse, wie bei der Absenderadresse einer Anbindung
create function public.sc_email_valid(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(char_length(p_email) <= 254 and p_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$', false);
$$;

-- Kern: Prüfungen R2, R8 bis R10 und Eintrag im Postausgang. Mit Person gilt deren Adresse (R5), sonst p_email.
create function public.sc_mail_insert(p_occasion text, p_person uuid, p_email text, p_values jsonb, p_dedupe_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.sc_mail_occasions;
  v_id uuid;
  v_email text;
  v_unknown text;
  v_values jsonb;
begin
  select * into v_occ from public.sc_mail_occasions where code = p_occasion;
  if not found then
    raise exception 'SC_OCCASION_UNKNOWN' using errcode = 'P0001';
  end if;
  if coalesce(btrim(p_dedupe_key), '') = '' then
    raise exception 'SC_DEDUPE_KEY_REQUIRED' using errcode = 'P0001';
  end if;

  -- R10: vorhandene E-Mail mit diesem Schlüssel
  select o.id into v_id from public.sc_outbox o where o.dedupe_key = p_dedupe_key and o.state <> 'discarded';
  if v_id is not null then
    return v_id;
  end if;

  -- R2: Anbindung für das Modul des Anlasses freigegeben
  if not exists (select 1
                   from public.sc_connection_modules m
                   join public.sc_connections c on c.id = m.connection_id
                  where c.kind = 'email_brevo' and m.module_code = v_occ.module_code) then
    raise exception 'SC_MODULE_NOT_ALLOWED' using errcode = 'P0001';
  end if;

  -- R8, R9: nur erlaubte Platzhalter; {link} setzt SC selbst
  select k into v_unknown
    from jsonb_object_keys(coalesce(p_values, '{}')) k
   where k = 'link' or k <> all (v_occ.placeholders || public.sc_template_placeholders(v_occ.link_path))
   limit 1;
  if v_unknown is not null then
    raise exception 'SC_PLACEHOLDER_UNKNOWN' using errcode = 'P0001', detail = v_unknown;
  end if;

  if p_person is not null then
    v_email := public.sc_recipient_email(p_person);
  elsif public.sc_email_valid(btrim(p_email)) then
    v_email := btrim(p_email);
  end if;
  if v_email is null then
    raise exception 'SC_NO_EMAIL' using errcode = 'P0001';
  end if;

  v_values := coalesce(p_values, '{}')
    || jsonb_build_object('link', public.sc_app_url() || public.sc_render(v_occ.link_path, p_values));

  insert into public.sc_outbox (occasion_code, module_code, recipient_person_id, recipient_email, subject, body,
                                dedupe_key)
  values (v_occ.code, v_occ.module_code, p_person, v_email,
          left(public.sc_render(v_occ.subject, v_values), 300), public.sc_render(v_occ.body, v_values),
          p_dedupe_key)
  returning id into v_id;
  return v_id;
end;
$$;

-- E-Mail an eine Person (US-SC-08), Verhalten wie bisher
create or replace function public.sc_mail_enqueue(p_occasion text, p_person uuid, p_values jsonb, p_dedupe_key text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.sc_mail_insert(p_occasion, p_person, null, p_values, p_dedupe_key);
$$;

-- E-Mail an eine Adresse ohne Person
create function public.sc_mail_enqueue_address(p_occasion text, p_email text, p_values jsonb, p_dedupe_key text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.sc_mail_insert(p_occasion, null, p_email, p_values, p_dedupe_key);
$$;

-- Wie sc_mail_enqueue_address, aber ohne Fehler: Ablehnung steht im Protokoll (für Trigger und Jobs). Einzelheiten nur bei
-- eigenen Fehlern, sonst könnte die Meldung der Datenbank die Adresse enthalten.
create function public.sc_mail_try_enqueue_address(p_occasion text, p_email text, p_values jsonb, p_dedupe_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module text;
  v_detail text;
begin
  return public.sc_mail_enqueue_address(p_occasion, p_email, p_values, p_dedupe_key);
exception when others then
  get stacked diagnostics v_detail = pg_exception_detail;
  select o.module_code into v_module from public.sc_mail_occasions o where o.code = p_occasion;
  perform public.sc_log_write(null, v_module, 'enqueue_rejected', 'rejected',
    p_occasion || ': ' || case when sqlstate = 'P0001' then sqlerrm || coalesce(' (' || nullif(v_detail, '') || ')', '')
                               else 'Fehler ' || sqlstate end);
  return null;
end;
$$;

-- Beispielwerte für die Vorschau: Fassung aus 20270104000200, Platzhalter der Materialausleihe und Platzhalter im Pfad ergänzt
create or replace function public.sc_sample_values(p_placeholders text[], p_link_path text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(p, case p
           when 'link' then public.sc_app_url() || regexp_replace(p_link_path, '\{[a-z_]+\}', 'beispiel', 'g')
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
           when 'ausgabe' then '13.01.2027'
           when 'rueckgabe' then '20.01.2027'
           when 'stuecke' then e'- LVS-Gerät Nr. LVS-01\n- Klettergurt Nr. KG-03 (M)'
           when 'uebergabezeit' then 'mittwochs in der Geschäftsstelle'
           when 'satz' then '5,00 €'
           when 'kontakt' then 'geschaeftsstelle@dav-leipzig.de'
           else 'Beispiel' end), '{}')
    from unnest(p_placeholders) p;
$$;

revoke all on function public.sc_email_valid(text) from public, anon, authenticated;
revoke all on function public.sc_mail_insert(text, uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.sc_mail_enqueue(text, uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.sc_mail_enqueue_address(text, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.sc_mail_try_enqueue_address(text, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.sc_sample_values(text[], text) from public, anon, authenticated;
