-- Rückimport der Listen für den Notbetrieb (nachtrag-listen.md Teil B, US-SC-29 und US-SC-30, R50 bis R55; Betriebskonzept
-- BK-R12 bis BK-R16, B14). scripts/sc-listen vergleicht die Datei aus dem Abzug mit der Arbeitskopie und schickt nur die
-- Unterschiede. Hier wird jede geänderte Angabe mit dem heutigen Stand verglichen (R51) und über die Speicherfunktionen der
-- Module geschrieben, damit alle Prüfungen des Vereins OS gelten (R55). Der Lauf handelt im Namen eines Zugangs mit den Rechten der
-- Geschäftsstelle: Nur so greifen die Rechteprüfungen der Speicherfunktionen, und der Verlauf zeigt, wer eingespielt hat.
-- Alles in einer Transaktion; bei Fehlern und im Probelauf wird alles zurückgenommen.

-- 1. Listen ohne Einschränkung der Zeilen --------------------------------------------------------------------------------
-- Für den Vergleich mit dem heutigen Stand braucht es auch Einträge, die inzwischen nicht mehr in der Liste stünden
-- (Halbjahr gewechselt, ausgeschieden, Gruppe aufgelöst).

create function public.sc_list_all()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(current_setting('sc.list_all', true), '') = 'on';
$$;

create or replace function public.sc_list_from()
returns date
language sql
stable
set search_path = ''
as $$
  select case when public.sc_list_all() then '-infinity'::date
              else (date_trunc('year', d) + case when extract(month from d) <= 6 then interval '-6 months' else interval '0' end)::date end
    from (select public.ad_today()::timestamp as d) t;
$$;

-- sonst unverändert gegenüber 20270107000100_sc_lists.sql
create or replace function public.sc_list_volunteers()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with person as (
    select * from public.ea_persons where kind = 'human' and (volunteer_status in ('active', 'dormant') or (volunteer_status is not null and public.sc_list_all()))
  ), prop as (
    select * from public.sc_list_props('{contact,member,birth_date,gender,police_clearance,code_of_conduct}')
  ), entry as (
    select t.system_key, p.*
      from public.ea_properties p
      join public.ea_property_types t on t.id = p.property_type_id
     where t.system_key in ('function', 'license', 'qualification')
       and (p.valid_to is null or p.valid_to >= public.sc_list_from())
  ), membership as (
    select f.person_id, string_agg(distinct g.label, ', ' order by g.label) as groups
      from public.ea_properties f
      join public.ea_property_types t on t.id = f.property_type_id and t.system_key = 'group_function'
      join public.sc_list_groups() g on g.id = f.related_group_id and g.is_open
     where f.valid_from <= public.ad_today() and (f.valid_to is null or f.valid_to >= public.ad_today())
     group by f.person_id
  )
  select 'Aktive', coalesce(jsonb_agg(jsonb_build_array(
           p.id, p.last_name, p.first_name, p.preferred_name,
           case p.volunteer_status when 'active' then 'aktiv' when 'dormant' then 'ruhend' when 'left' then 'ausgeschieden' end, p.volunteer_status_since,
           b.v ->> 'date', s.v ->> 'gender', m.v ->> 'member_number',
           c.v ->> 'email', c.v ->> 'dav_email', c.v ->> 'phone_mobile', c.v ->> 'phone_landline',
           c.v ->> 'street', c.v ->> 'postal_code', c.v ->> 'city',
           z.valid_from, k.valid_from, g.groups) order by p.last_name, p.first_name, p.id), '[]')
    from person p
    left join prop b on b.person_id = p.id and b.system_key = 'birth_date'
    left join prop s on s.person_id = p.id and s.system_key = 'gender'
    left join prop m on m.person_id = p.id and m.system_key = 'member'
    left join prop c on c.person_id = p.id and c.system_key = 'contact'
    left join prop z on z.person_id = p.id and z.system_key = 'police_clearance'
    left join prop k on k.person_id = p.id and k.system_key = 'code_of_conduct' and k.v ->> 'signed' = 'true'
    left join membership g on g.person_id = p.id
  union all
  select 'Funktionen', coalesce(jsonb_agg(jsonb_build_array(
           e.id, p.id, p.last_name, p.first_name, e.field_values ->> 'function', r.name,
           (e.field_values ->> 'training_units_per_week')::numeric, e.valid_from, e.valid_to)
           order by p.last_name, p.first_name, p.id, e.valid_from, e.id), '[]')
    from entry e
    join person p on p.id = e.person_id
    left join public.ea_referate r on r.id = e.related_referat_id
   where e.system_key = 'function'
  union all
  select 'Qualifikationen', coalesce(jsonb_agg(jsonb_build_array(
           e.id, p.id, p.last_name, p.first_name,
           case e.system_key when 'license' then 'Lizenz' else 'Qualifikation' end, coalesce(q.code, q.name), q.name,
           e.field_values ->> 'license_number', e.valid_from, e.field_values ->> 'valid_until',
           e.field_values ->> 'dosb_valid_until', e.field_values ->> 'last_training', e.field_values ->> 'detail', e.valid_to)
           order by p.last_name, p.first_name, p.id, e.system_key, e.valid_from, e.id), '[]')
    from entry e
    join person p on p.id = e.person_id
    left join public.ad_qualification_types q on q.id::text = e.field_values ->> 'qualification_type'
   where e.system_key in ('license', 'qualification')
  union all
  select '@Referat', coalesce(jsonb_agg(r.name order by r.sort_order, r.name), '[]') from public.ea_referate r where r.is_active
  union all
  select '@Kürzel', coalesce(jsonb_agg(coalesce(q.code, q.name) order by coalesce(q.code, q.name)), '[]')
    from public.ad_qualification_types q where q.status = 'current';
$$;

create or replace function public.sc_list_group_file()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with grp as (
    select g.*, l.label
      from public.gr_groups g
      join public.sc_list_groups() l on l.id = g.id and (l.is_open or public.sc_list_all())
  )
  select 'Gruppen', coalesce(jsonb_agg(jsonb_build_array(
           g.id, g.group_number, g.name, r.name, g.nolimit_number, g.dissolved_on,
           (select count(*) from public.gr_memberships m
             where m.group_id = g.id and m.joined_on <= public.ad_today()
               and (m.left_on is null or m.left_on >= public.ad_today()))) order by r.sort_order, g.name), '[]')
    from grp g
    join public.ea_referate r on r.id = g.referat_id
  union all
  select 'Trainingszeiten', coalesce(jsonb_agg(jsonb_build_array(
           t.id, g.label, g.name,
           ('{Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag,Sonntag}'::text[])[t.weekday],
           t.starts_at, t.ends_at, t.valid_from, t.valid_to) order by g.name, t.valid_from, t.weekday, t.starts_at), '[]')
    from public.gr_training_times t
    join grp g on g.id = t.group_id
   where t.valid_to is null or t.valid_to >= public.sc_list_from()
  union all
  select 'Trainer und Helfer', coalesce(jsonb_agg(jsonb_build_array(
           f.id, g.label, g.name, p.id, p.last_name, p.first_name, f.field_values ->> 'function',
           (f.field_values ->> 'training_units_per_week')::numeric, f.valid_from, f.valid_to)
           order by g.name, p.last_name, p.first_name, f.valid_from, f.id), '[]')
    from public.ea_properties f
    join public.ea_property_types t on t.id = f.property_type_id and t.system_key = 'group_function'
    join grp g on g.id = f.related_group_id
    join public.ea_persons p on p.id = f.person_id
   where f.valid_to is null or f.valid_to >= public.sc_list_from()
  union all
  select '@Referat', coalesce(jsonb_agg(r.name order by r.sort_order, r.name), '[]') from public.ea_referate r where r.is_active;
$$;

-- 2. Schon eingespielte neue Zeilen (US-SC-30 AK2) -----------------------------------------------------------------------

create table public.sc_list_imports (
  source text not null,
  sheet text not null,
  row_key text not null,
  content_hash text not null,
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (source, sheet, row_key)
);

comment on table public.sc_list_imports is
  'Neue Zeilen aus Listen für den Notbetrieb, die schon eingespielt sind: Datei (Stand der Daten), Blatt, vorläufige Kennung oder Prüfsumme der Zeile, angelegter Eintrag. Keine Inhalte. Nur sc_list_import schreibt; Einträge entfallen nach einem Jahr beim nächsten Lauf.';

create index sc_list_imports_created_by on public.sc_list_imports (created_by);
alter table public.sc_list_imports enable row level security;
revoke all on table public.sc_list_imports from public, anon, authenticated;
grant select on table public.sc_list_imports to authenticated;
create policy sc_list_imports_select on public.sc_list_imports
  for select to authenticated using (public.ad_has_level('AD', 'manage'));

-- 3. Hilfen (nur intern) -------------------------------------------------------------------------------------------------

create function public.sc_import_fail(p_code text, p_detail text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%', p_code using errcode = 'P0001', detail = p_detail;
end;
$$;

-- Gleich, wenn sich nur Leerzeichen am Rand oder „leer“ und „fehlt“ unterscheiden
create function public.sc_import_same(a jsonb, b jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(a) = 'number' and jsonb_typeof(b) = 'number' then a = b
              else coalesce(btrim(a #>> '{}', e' \n\r\t'), '') = coalesce(btrim(b #>> '{}', e' \n\r\t'), '') end;
$$;

create function public.sc_import_yes(p_value text, p_column text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or lower(p_value) not in ('ja', 'nein') then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', p_column);
  end if;
  return lower(p_value) = 'ja';
end;
$$;

-- Verweis auf einen vorhandenen Eintrag (Kennung) oder auf eine neue Zeile dieses Laufs (NEU-1)
create function public.sc_import_ref(p_kind text, p_value text, p_column text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_value is null then
    perform public.sc_import_fail('SC_IMPORT_REQUIRED', p_column);
  end if;
  if p_value ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    case p_kind
      when 'person' then select x.id into v_id from public.ea_persons x where x.id = p_value::uuid and x.kind = 'human';
      when 'membership' then select x.id into v_id from public.gr_memberships x where x.id = p_value::uuid;
      when 'event' then select x.id into v_id from public.ez_events x where x.id = p_value::uuid;
    end case;
  else
    select r.id into v_id from pg_temp.sc_import_refs r where r.kind = p_kind and r.ref = upper(p_value);
  end if;
  if v_id is null then
    perform public.sc_import_fail('SC_IMPORT_REF', p_column);
  end if;
  return v_id;
end;
$$;

create function public.sc_import_group(p_label text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_label is null then
    perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Gruppe');
  end if;
  -- Gruppennummer vor Name; nur nicht aufgelöste Gruppen (R45)
  select g.id into v_id
    from public.gr_groups g
   where (g.dissolved_on is null or g.dissolved_on > public.ad_today())
     and (lower(g.group_number) = lower(p_label) or lower(g.name) = lower(p_label))
   order by lower(g.group_number) = lower(p_label) desc nulls last
   limit 1;
  if v_id is null then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Gruppe');
  end if;
  return v_id;
end;
$$;

create function public.sc_import_referat(p_name text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_name is null then
    return null;
  end if;
  select r.id into v_id from public.ea_referate r where r.is_active and lower(r.name) = lower(p_name);
  if v_id is null then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Referat');
  end if;
  return v_id;
end;
$$;

-- Eigenschaft, die es je Person nur einmal gibt (Kontaktdaten, Geschlecht): Werte ergänzen, ersetzen oder leeren (null)
create function public.sc_import_property(p_person uuid, p_key text, p_values jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prop public.ea_properties%rowtype := public.gr_current_property(p_person, p_key);
begin
  if v_prop.id is not null then
    update public.ea_properties set field_values = jsonb_strip_nulls(field_values || p_values) where id = v_prop.id;
  elsif jsonb_strip_nulls(p_values) <> '{}' then
    insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
    select p_person, t.id, jsonb_strip_nulls(p_values), public.ad_today()
      from public.ea_property_types t where t.system_key = p_key;
  end if;
end;
$$;

-- Spalten einer Zeile, die Kontaktdaten und Namen enthalten, in der Form der Speicherfunktionen
create function public.sc_import_person_data(p_values jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(m.key, p_values -> m.head), '{}')
    from (values ('Nachname', 'last_name'), ('Vorname', 'first_name'), ('Rufname', 'preferred_name'), ('Geburtsdatum', 'birth_date'),
                 ('Mitgliedsnummer', 'member_number'), ('E-Mail', 'email'), ('Telefon mobil', 'phone_mobile'),
                 ('Telefon Festnetz', 'phone_landline'), ('Straße und Hausnummer', 'street'), ('PLZ', 'postal_code'), ('Ort', 'city'),
                 ('DAV-E-Mail-Adresse', 'dav_email')) as m (head, key)
   where p_values ? m.head;
$$;

create function public.sc_import_contract_data(p_values jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(m.key, p_values -> m.head), '{}')
    from (values ('Kontoinhaber:in', 'account_holder'), ('IBAN', 'iban'), ('Mandatsreferenz', 'mandate_reference'),
                 ('Mandat unterschrieben am', 'mandate_signed_on'), ('Verwendungszweck', 'purpose'),
                 ('Monatsbeitrag in Euro', 'monthly_amount'), ('Vertragsbeginn', 'starts_on')) as m (head, key)
   where p_values ? m.head;
$$;

create function public.sc_import_qualification(p_kind text, p_code text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_code is null then
    perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Kürzel');
  end if;
  select q.id into v_id
    from public.ad_qualification_types q
   where q.status = 'current' and lower(coalesce(q.code, q.name)) = lower(p_code) and (q.kind = 'license') = (p_kind = 'license')
   order by q.name limit 1;
  if v_id is null then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Kürzel');
  end if;
  return v_id;
end;
$$;

-- Hinweis zu einer Zeile (blockiert nichts)
create function public.sc_import_hint(p_n int, p_code text, p_column text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into pg_temp.sc_import_hints (n, code, col) values (p_n, p_code, p_column);
end;
$$;

create function public.sc_import_name_taken(p_values jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.ea_persons p
                  where p.kind = 'human' and lower(p.last_name) = lower(p_values ->> 'Nachname')
                    and lower(p.first_name) = lower(p_values ->> 'Vorname'));
$$;

-- 4. Schritte ------------------------------------------------------------------------------------------------------------
-- Ein Schritt für eine Zeile. Neue Einträge geben ihre ID zurück. r.v enthält bei vorhandenen Zeilen nur die Angaben, die zu
-- schreiben sind, bei neuen alle ausgefüllten. Fehlt eine Angabe, die sich in der Liste nicht ändern lässt: SC_IMPORT_LOCKED.

create function public.sc_import_step(p_step text, p_n int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v jsonb;
  v_id uuid;
  v_person uuid;
  v_child uuid;
  v_group uuid;
  v_type public.ea_property_types%rowtype;
  v_prop public.ea_properties%rowtype;
  v_values jsonb;
  v_data jsonb;
  v_key text;
  v_since text;
  v_status public.ea_volunteer_status;
  v_health boolean;
  v_current boolean;
  v_c record;
begin
  select * into r from pg_temp.sc_import_rows x where x.n = p_n;
  v := r.v;
  v_id := r.entity;

  case p_step
  -- Aktive ---------------------------------------------------------------------------------------------------------------
  when 'aktive' then
    if v ? 'Ehrenamtsstatus' then
      if v ->> 'Status seit' is null then
        perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Status seit');
      end if;
    elsif v ? 'Status seit' and not r.is_new then
      perform public.sc_import_fail('SC_IMPORT_LOCKED', 'Status seit');
    end if;
    if r.is_new then
      if v ->> 'Status seit' is null then
        perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Status seit');
      end if;
      if public.sc_import_name_taken(v) then
        perform public.sc_import_hint(p_n, 'SC_IMPORT_DUPLICATE');
      end if;
      v_id := public.ea_create_volunteer(v ->> 'Vorname', v ->> 'Nachname', v ->> 'Rufname', null, null, '{}', (v ->> 'Status seit')::date);
    else
      if v ?| array['Nachname', 'Vorname', 'Rufname'] then
        update public.ea_persons
           set last_name = case when v ? 'Nachname' then coalesce(v ->> 'Nachname', '') else last_name end,
               first_name = case when v ? 'Vorname' then coalesce(v ->> 'Vorname', '') else first_name end,
               preferred_name = case when v ? 'Rufname' then v ->> 'Rufname' else preferred_name end
         where id = v_id;
      end if;
      -- Ruhend und ausgeschieden erst am Ende: Vorher werden noch Einsätze der Person eingespielt
      if v ->> 'Ehrenamtsstatus' = 'aktiv' then
        perform public.ea_change_volunteer_status(v_id, 'active', (v ->> 'Status seit')::date);
      end if;
    end if;
    foreach v_key in array array['Geburtsdatum', 'Geschlecht', 'Ehrenamtsstatus'] loop
      if v ? v_key and v ->> v_key is null then
        perform public.sc_import_fail('SC_IMPORT_EMPTY', v_key);
      end if;
    end loop;
    if v ? 'Geburtsdatum' then
      perform public.gr_set_birth_date(v_id, v ->> 'Geburtsdatum');
    end if;
    if v ? 'Geschlecht' then
      perform public.sc_import_property(v_id, 'gender', jsonb_build_object('gender', v -> 'Geschlecht'));
    end if;
    if v ? 'Mitgliedsnummer' then
      perform public.gr_set_member_number(v_id, v ->> 'Mitgliedsnummer');
    end if;
    v_data := public.sc_import_person_data(v) - '{last_name,first_name,preferred_name,birth_date,member_number}'::text[];
    if v_data <> '{}' then
      perform public.sc_import_property(v_id, 'contact', v_data);
    end if;

  when 'status' then
    if v ->> 'Ehrenamtsstatus' in ('ruhend', 'ausgeschieden') then
      v_status := case v ->> 'Ehrenamtsstatus' when 'ruhend' then 'dormant' else 'left' end::public.ea_volunteer_status;
      if v_status = 'left' then
        -- Funktionen beendet die Liste im Blatt „Funktionen“ bzw. „Trainer und Helfer“
        perform public.ea_leave(v_id, (v ->> 'Status seit')::date, '{}');
      else
        perform public.ea_change_volunteer_status(v_id, v_status, (v ->> 'Status seit')::date);
      end if;
    end if;

  when 'funktionen', 'qualifikationen' then
    if r.is_new then
      v_person := public.sc_import_ref('person', v ->> 'Person', 'Person');
      if p_step = 'funktionen' then
        v_key := 'function';
      else
        v_key := case v ->> 'Art' when 'Lizenz' then 'license' when 'Qualifikation' then 'qualification' end;
        if v_key is null then
          perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Art');
        end if;
      end if;
      select * into v_type from public.ea_property_types t where t.system_key = v_key;
      v_prop.field_values := '{}';
      v_prop.valid_from := null;
      v_prop.valid_to := null;
    else
      if v ? 'Art' then
        perform public.sc_import_fail('SC_IMPORT_LOCKED', 'Art');
      end if;
      select * into v_prop from public.ea_properties p where p.id = v_id;
      select * into v_type from public.ea_property_types t where t.id = v_prop.property_type_id;
    end if;
    select coalesce(jsonb_object_agg(m.key, v -> m.head), '{}') into v_values
      from (values ('Funktion', 'function'), ('Trainingseinheiten pro Woche', 'training_units_per_week'),
                   ('Lizenznummer', 'license_number'), ('gültig bis', 'valid_until'), ('DOSB-Lizenz gültig bis', 'dosb_valid_until'),
                   ('letzte Fortbildung', 'last_training'), ('Angabe', 'detail')) as m (head, key)
     where v ? m.head;
    if v ? 'Kürzel' or (r.is_new and p_step = 'qualifikationen') then
      v_values := v_values || jsonb_build_object('qualification_type', public.sc_import_qualification(v_type.system_key, v ->> 'Kürzel'));
    end if;
    v_prop.field_values := jsonb_strip_nulls(v_prop.field_values || v_values);
    if v ? 'Referat' then
      v_prop.related_referat_id := public.sc_import_referat(v ->> 'Referat');
    end if;
    foreach v_key in array array['seit', 'erworben bzw. verlängert am'] loop
      if v ? v_key then
        v_prop.valid_from := (v ->> v_key)::date;
      end if;
    end loop;
    if v_prop.valid_from is null then
      perform public.sc_import_fail('SC_IMPORT_REQUIRED', case p_step when 'funktionen' then 'seit' else 'erworben bzw. verlängert am' end);
    end if;
    foreach v_key in array array['bis', 'beendet am'] loop
      if v ? v_key then
        v_prop.valid_to := (v ->> v_key)::date;
      end if;
    end loop;
    if r.is_new then
      insert into public.ea_properties (person_id, property_type_id, field_values, related_referat_id, valid_from, valid_to)
      values (v_person, v_type.id, v_prop.field_values, v_prop.related_referat_id, v_prop.valid_from, v_prop.valid_to)
      returning id into v_id;
    else
      update public.ea_properties
         set field_values = v_prop.field_values, related_referat_id = v_prop.related_referat_id,
             valid_from = v_prop.valid_from, valid_to = v_prop.valid_to
       where id = v_id;
    end if;

  -- Gruppen --------------------------------------------------------------------------------------------------------------
  when 'gruppen' then
    if r.is_new or v ?| array['Name', 'Referat', 'Gruppennummer', 'NoLimit-Nummer'] then
      select g.name, g.referat_id, g.group_number, g.nolimit_number into v_c from public.gr_groups g where g.id = v_id;
      v_id := public.gr_save_group(v_id,
        case when v ? 'Name' then v ->> 'Name' else v_c.name end,
        case when v ? 'Referat' then public.sc_import_referat(v ->> 'Referat') else v_c.referat_id end,
        case when v ? 'Gruppennummer' then v ->> 'Gruppennummer' else v_c.group_number end,
        case when v ? 'NoLimit-Nummer' then v ->> 'NoLimit-Nummer' else v_c.nolimit_number end);
    end if;

  when 'aufloesen' then
    if v ? 'aufgelöst am' then
      if v ->> 'aufgelöst am' is null then
        perform public.sc_import_fail('SC_IMPORT_EMPTY', 'aufgelöst am');
      end if;
      perform public.gr_dissolve_group(v_id, (v ->> 'aufgelöst am')::date);
    end if;

  when 'trainingszeiten' then
    if r.is_new then
      v_id := (public.gr_add_training_time(public.sc_import_group(v ->> 'Gruppe'),
        array_position('{Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag,Sonntag}'::text[], v ->> 'Wochentag')::smallint,
        (v ->> 'Beginn')::time, (v ->> 'Ende')::time, (v ->> 'gültig von')::date, (v ->> 'gültig bis')::date) ->> 'id')::uuid;
    else
      foreach v_key in array array['Gruppe', 'Wochentag', 'Beginn', 'Ende', 'gültig von'] loop
        if v ? v_key then
          perform public.sc_import_fail('SC_IMPORT_LOCKED', v_key);
        end if;
      end loop;
      if v ->> 'gültig bis' is null then
        perform public.sc_import_fail('SC_IMPORT_EMPTY', 'gültig bis');
      end if;
      perform public.gr_end_training_time(v_id, (v ->> 'gültig bis')::date);
    end if;

  when 'trainer' then
    -- Diese Angabe gibt es im Vereins OS nur bei Funktionen ohne Gruppe
    if v ->> 'Trainingseinheiten pro Woche' is not null then
      perform public.sc_import_hint(p_n, 'SC_IMPORT_NO_FIELD', 'Trainingseinheiten pro Woche');
      update pg_temp.sc_import_rows set v = sc_import_rows.v - 'Trainingseinheiten pro Woche' where n = p_n;
      v := v - 'Trainingseinheiten pro Woche';
    end if;
    if r.is_new then
      if v ->> 'seit' is null then
        perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'seit');
      end if;
      v_id := (public.gr_add_group_function(public.sc_import_group(v ->> 'Gruppe'), v ->> 'Funktion', (v ->> 'seit')::date,
        (v ->> 'bis')::date, public.sc_import_ref('person', v ->> 'Person', 'Person')) ->> 'property_id')::uuid;
    elsif v <> '{}' then
      foreach v_key in array array['Gruppe', 'Funktion', 'seit'] loop
        if v ? v_key then
          perform public.sc_import_fail('SC_IMPORT_LOCKED', v_key);
        end if;
      end loop;
      if v ->> 'bis' is null then
        perform public.sc_import_fail('SC_IMPORT_EMPTY', 'bis');
      end if;
      perform public.gr_end_group_function(v_id, (v ->> 'bis')::date);
    end if;

  -- Teilnehmer:innen -----------------------------------------------------------------------------------------------------
  when 'teilnehmer' then
    v_data := public.sc_import_person_data(v);
    if r.is_new then
      -- Aufnahme beginnen wie in der Oberfläche: Person und offene Aufnahme in ihre (erste) Gruppe
      select public.sc_import_group(x.v ->> 'Gruppe') into v_group
        from pg_temp.sc_import_rows x
       where x.sheet = 'Teilnahmen' and x.is_new and x.entity is null and upper(x.v ->> 'Teilnehmer:in') = r.ref
       order by x.n limit 1;
      if v_group is null then
        perform public.sc_import_fail('SC_IMPORT_NO_MEMBERSHIP', null);
      end if;
      if public.sc_import_name_taken(v) then
        perform public.sc_import_hint(p_n, 'SC_IMPORT_DUPLICATE');
      end if;
      v_id := public.gr_start_admission(v_group, null, v_data);
    else
      if v ? 'Geburtsdatum' and v ->> 'Geburtsdatum' is null then
        perform public.sc_import_fail('SC_IMPORT_EMPTY', 'Geburtsdatum');
      end if;
      if v_data <> '{}' then
        perform public.gr_update_person(v_id, v_data);
      end if;
    end if;

  when 'einwilligung' then
    foreach v_health in array array[false, true] loop
      v_key := case when v_health then 'Einwilligung gesundheitliche Angaben' else 'Fotoerlaubnis' end;
      v_since := case when v_health then 'Einwilligung seit' else 'Fotoerlaubnis seit' end;
      if v ? v_key then
        select x.granted into v_current from (
          select c.granted, c.effective_on, c.created_at, c.id from public.gr_health_consents c where v_health and c.person_id = v_id
          union all
          select c.granted, c.effective_on, c.created_at, c.id from public.gr_photo_consents c where not v_health and c.person_id = v_id
        ) x order by x.effective_on desc, x.created_at desc, x.id desc limit 1;
        if coalesce(v_current, false) = public.sc_import_yes(v ->> v_key, v_key) then
          -- ohne Eintrag gilt „nein“: nichts zu speichern
          update pg_temp.sc_import_rows
             set v = sc_import_rows.v - v_key - v_since
           where n = p_n;
        else
          v_values := v -> v_since;
          if v_values is null or jsonb_typeof(v_values) = 'null' then
            perform public.sc_import_fail('SC_IMPORT_REQUIRED', v_since);
          end if;
          perform public.gr_set_consent(v_health, v_id, not coalesce(v_current, false), (v_values #>> '{}')::date);
        end if;
      elsif v ? v_since then
        perform public.sc_import_fail('SC_IMPORT_LOCKED', v_since);
      end if;
    end loop;
    if v ->> 'Gesundheitliche Einschränkungen' is not null then
      perform public.gr_save_health_note(v_id, v ->> 'Gesundheitliche Einschränkungen');
    elsif v ? 'Gesundheitliche Einschränkungen' and public.gr_can_read_health(v_id) then
      perform public.sc_import_fail('SC_IMPORT_EMPTY', 'Gesundheitliche Einschränkungen');
    end if;

  when 'kontakte' then
    v_data := public.sc_import_person_data(v);
    if r.is_new then
      v_child := public.sc_import_ref('person', v ->> 'Teilnehmer:in', 'Teilnehmer:in');
      if coalesce(v ->> 'Art', '') not in ('erziehungsberechtigt', 'Notfallkontakt') then
        perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Art');
      end if;
      v_key := v ->> 'Kontaktperson';
      if v_key is not null and (v_key !~* '^NEU-\d+$'
                                or exists (select 1 from pg_temp.sc_import_refs x where x.kind = 'person' and x.ref = upper(v_key))) then
        v_person := public.sc_import_ref('person', v_key, 'Kontaktperson');
        -- Angaben einer vorhandenen Person ändert nur ihre eigene Zeile
        if v_key !~* '^NEU-' then
          select jsonb_build_object('first_name', p.first_name, 'last_name', p.last_name)
                 || coalesce((public.gr_current_property(v_person, 'contact')).field_values, '{}')
            into v_values from public.ea_persons p where p.id = v_person;
          if exists (select 1 from jsonb_each(jsonb_strip_nulls(v_data)) d where not public.sc_import_same(d.value, v_values -> d.key)) then
            perform public.sc_import_fail('SC_IMPORT_PERSON_DIFFERS', null);
          end if;
        end if;
        v_data := null;
      elsif public.sc_import_name_taken(v) then
        perform public.sc_import_hint(p_n, 'SC_IMPORT_DUPLICATE');
      end if;
      if v ->> 'Art' = 'erziehungsberechtigt' then
        v_person := public.gr_add_guardian(v_child, v_person, v_data);
        select g.id into v_id from public.gr_guardians g where g.child_person_id = v_child and g.guardian_person_id = v_person;
      else
        v_person := public.gr_add_emergency_contact(v_child, v_person, v_data);
        select e.id into v_id from public.gr_emergency_contacts e where e.child_person_id = v_child and e.contact_person_id = v_person;
      end if;
      if v_key ~* '^NEU-' then
        insert into pg_temp.sc_import_refs (kind, ref, id) values ('person', upper(v_key), v_person) on conflict do nothing;
        insert into public.sc_list_imports (source, sheet, row_key, content_hash, entity_id)
        values (r.source, 'Kontaktperson', upper(v_key), '', v_person) on conflict do nothing;
      end if;
    else
      if v ? 'Art' then
        perform public.sc_import_fail('SC_IMPORT_LOCKED', 'Art');
      end if;
      select x.p into v_person from (select g.guardian_person_id as p from public.gr_guardians g where g.id = v_id
                                     union all
                                     select e.contact_person_id from public.gr_emergency_contacts e where e.id = v_id) x;
      if v_data <> '{}' then
        perform public.gr_update_person(v_person, v_data);
      end if;
    end if;

  when 'reihenfolge' then
    -- einmal je Kind; Notfallkontakte ohne Angabe behalten ihren Platz
    select e.child_person_id into v_child from public.gr_emergency_contacts e where e.id = v_id;
    if v ? 'Reihenfolge' and v_child is not null then
      perform public.gr_reorder_emergency_contacts(v_child, (
        select array_agg(e.contact_person_id order by coalesce((x.v ->> 'Reihenfolge')::numeric, e.sort_order), x.n nulls last, e.sort_order)
          from public.gr_emergency_contacts e
          left join pg_temp.sc_import_rows x on x.sheet = 'Kontakte' and x.entity = e.id and x.state in ('open', 'ok')
         where e.child_person_id = v_child));
    end if;

  when 'vertraege' then
    v_data := public.sc_import_contract_data(v);
    if r.is_new then
      -- Verträge neuer Teilnahmen legt der Schritt „teilnahmen“ an
      if v_id is null then
        v_data := v_data || jsonb_build_object('holder_person_id', public.sc_import_ref('person', v ->> 'Vertragsinhaber:in', 'Vertragsinhaber:in'));
        v_id := public.gr_add_contract(public.sc_import_ref('membership', v ->> 'Teilnahme', 'Teilnahme'), v_data);
      end if;
    else
      if v ? 'Vertragsbeginn' then
        perform public.sc_import_fail('SC_IMPORT_LOCKED', 'Vertragsbeginn');
      end if;
      if v_data <> '{}' then
        perform public.gr_update_contract(v_id, v_data);
      end if;
    end if;
    if v ?| array['gekündigt am', 'Vertragsende'] then
      select c.cancelled_on, c.ends_on into v_c from public.gr_contracts c where c.id = v_id;
      foreach v_key in array array['gekündigt am', 'Vertragsende'] loop
        if v ? v_key and v ->> v_key is null then
          perform public.sc_import_fail('SC_IMPORT_EMPTY', v_key);
        elsif not v ? v_key and (v_key = 'Vertragsende' and v_c.ends_on is null or v_key <> 'Vertragsende' and v_c.cancelled_on is null) then
          perform public.sc_import_fail('SC_IMPORT_REQUIRED', v_key);
        end if;
      end loop;
      perform public.gr_cancel_contract(v_id, coalesce((v ->> 'gekündigt am')::date, v_c.cancelled_on),
                                        coalesce((v ->> 'Vertragsende')::date, v_c.ends_on), false);
    end if;

  when 'austritt' then
    foreach v_key in array array['Gruppe', 'Eintritt'] loop
      if v ? v_key and not r.is_new then
        perform public.sc_import_fail('SC_IMPORT_LOCKED', v_key);
      end if;
    end loop;
    if v ? 'Austritt' then
      perform public.gr_end_membership(v_id, (v ->> 'Austritt')::date);
    end if;

  when 'aufnahme' then
    -- vorhandene Person ohne laufende Teilnahme: Aufnahme beginnen, damit ihre Kontakte bearbeitbar sind
    v_person := public.sc_import_ref('person', v ->> 'Teilnehmer:in', 'Teilnehmer:in');
    if not public.gr_person_visible(v_person, 'edit') then
      perform public.gr_start_admission(public.sc_import_group(v ->> 'Gruppe'), v_person);
    end if;
    return null;

  when 'teilnahmen' then
    v_person := public.sc_import_ref('person', v ->> 'Teilnehmer:in', 'Teilnehmer:in');
    if v ->> 'Eintritt' is null then
      perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Eintritt');
    end if;
    -- R16 GR: eine Teilnahme nur mit Vertrag
    select x.n, x.v into v_c
      from pg_temp.sc_import_rows x
     where x.sheet = 'Verträge' and x.is_new and x.entity is null and r.ref is not null and upper(x.v ->> 'Teilnahme') = r.ref
     order by x.n limit 1;
    v_id := public.gr_admit(v_person, public.sc_import_group(v ->> 'Gruppe'), (v ->> 'Eintritt')::date,
      case when v_c.n is not null then public.sc_import_contract_data(v_c.v)
        || jsonb_build_object('holder_person_id', public.sc_import_ref('person', v_c.v ->> 'Vertragsinhaber:in', 'Vertragsinhaber:in')) end);
    if v_c.n is not null then
      update pg_temp.sc_import_rows set entity = (select c.id from public.gr_contracts c where c.membership_id = v_id) where n = v_c.n;
    end if;
  end case;

  return v_id;
end;
$$;

-- Ein Einsatz mit allen geänderten und neuen Anwesenheiten in einem Aufruf von ez_save_event (Mindestbesetzung, Vertretung,
-- Teilnahme an dem Tag, Sperren nach der Abrechnung)
create function public.sc_import_event(p_event uuid, p_ref text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  e public.ez_events%rowtype;
  v jsonb := '{}';
  v_n int;
  v_kind text;
  v_group uuid;
  v_event jsonb;
  v_att jsonb;
  v_label text;
  v_add uuid[] := '{}';
  v_id uuid;
begin
  if p_event is not null then
    select * into e from public.ez_events x where x.id = p_event;
    if not found then
      perform public.sc_import_fail('SC_IMPORT_REF', 'Einsatz');
    end if;
  end if;
  select x.n, x.v into v_n, v from pg_temp.sc_import_rows x
   where x.sheet = 'Einsätze' and x.state = 'open' and (x.entity = p_event or (p_event is null and x.ref = p_ref)) limit 1;
  v := coalesce(v, '{}');

  if p_event is not null then
    if v ?| array['Einsatzart', 'Gruppe', 'Weitere Gruppen'] then
      raise exception 'EZ_FIELD_LOCKED' using errcode = 'P0001';
    end if;
    if v ? 'Referat' and e.group_id is not null then
      perform public.sc_import_fail('SC_IMPORT_LOCKED', 'Referat');
    end if;
    v_event := to_jsonb(e);
  else
    if v_n is null then
      perform public.sc_import_fail('SC_IMPORT_REF', 'Einsatz');
    end if;
    v_kind := case v ->> 'Einsatzart' when 'Training' then 'training' when 'Tagesausflug' then 'day_trip' when 'Mehrtagesfahrt' then 'multi_day_trip'
      when 'Ausbildungsfahrt' then 'training_trip' when 'Wettkampfbetreuung' then 'competition' when 'Arbeitseinsatz' then 'work_assignment'
      when 'Kurs' then 'course' when 'Tour' then 'tour' when 'Trainingslager' then 'training_camp' end;
    if v_kind is null then
      perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Einsatzart');
    end if;
    if v ->> 'Gruppe' is not null then
      v_group := public.sc_import_group(v ->> 'Gruppe');
    end if;
    for v_label in select btrim(x) from regexp_split_to_table(coalesce(v ->> 'Weitere Gruppen', ''), ';') as x where btrim(x) <> '' loop
      v_add := v_add || public.sc_import_group(v_label);
    end loop;
    v_event := jsonb_build_object('kind', v_kind, 'group_id', v_group, 'additional_group_ids', to_jsonb(v_add));
  end if;

  if v ? 'Referat' then
    v_event := v_event || jsonb_build_object('referat_id', public.sc_import_referat(v ->> 'Referat'));
  end if;
  if v ? 'Ort' then
    select l.id into v_id from public.ad_locations l where l.is_active and lower(l.name) = lower(v ->> 'Ort') limit 1;
    if v_id is null and v ->> 'Ort' is not null then
      perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Ort');
    end if;
    v_event := v_event || jsonb_build_object('location_id', v_id);
  end if;
  if v ? 'Vergütung' then
    v_id := null;
    select k.id into v_id from public.ad_remuneration_kinds k where k.is_active and lower(k.name) = lower(v ->> 'Vergütung');
    if v_id is null and v ->> 'Vergütung' is not null then
      perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Vergütung');
    end if;
    v_event := v_event || jsonb_build_object('remuneration_kind_id', v_id);
  end if;
  if v ? 'Organisator:in' then
    v_event := v_event || jsonb_build_object('organizer_person_id', public.sc_import_ref('person', v ->> 'Organisator:in', 'Organisator:in'));
  end if;
  if v ? 'Dauer (eintägig)' then
    v_event := v_event || jsonb_build_object('day_category', case v ->> 'Dauer (eintägig)' when 'unter 8 Stunden' then 'under_8h'
                                                                                     when 'mindestens 8 Stunden' then 'at_least_8h' end);
  end if;
  select v_event || coalesce(jsonb_object_agg(m.key, v -> m.head), '{}') into v_event
    from (values ('Datum', 'start_date'), ('Ende (mehrtägig)', 'end_date'), ('Beginn', 'start_time'), ('Ende', 'end_time'),
                 ('Titel', 'title'), ('Bemerkung', 'remark')) as m (head, key)
   where v ? m.head;
  v_event := v_event || jsonb_build_object('span', case when v_event ->> 'end_date' is null then 'single' else 'multi' end);

  -- Anwesenheiten: gespeicherter Stand, darüber die Änderungen, dazu die neuen Zeilen
  select coalesce(jsonb_agg(jsonb_build_object('person_id', a.person_id,
           'role', coalesce(public.sc_import_role(x.v ->> 'Rolle'), a.role::text),
           'status', coalesce(public.sc_import_presence(x.v ->> 'Stand'), a.status::text))), '[]') into v_att
    from public.ez_attendances a
    left join pg_temp.sc_import_rows x on x.sheet = 'Anwesenheiten' and x.entity = a.id and x.state = 'open' and not x.is_new
   where a.event_id = p_event;
  for r in select x.n, x.v, x.is_new from pg_temp.sc_import_rows x
            where x.sheet = 'Anwesenheiten' and x.state = 'open'
              and (x.event = p_event or (p_event is null and x.event_ref = p_ref)) order by x.n loop
    if r.is_new then
      if r.v ->> 'Rolle' is null then
        perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Rolle');
      end if;
      v_id := public.sc_import_ref('person', r.v ->> 'Person', 'Person');
      update pg_temp.sc_import_rows set person = v_id where n = r.n;
      v_att := v_att || jsonb_build_object('person_id', v_id, 'role', public.sc_import_role(r.v ->> 'Rolle'),
                                           'status', coalesce(public.sc_import_presence(r.v ->> 'Stand'), 'present'));
    end if;
    -- Vertretung ergibt sich aus den Funktionen in der Gruppe; Abweichungen nennt der Abgleich am Ende
  end loop;

  v_id := public.ez_save_event(v_event, v_att,
    (select coalesce(jsonb_agg(t.first_name), '[]') from public.ez_trial_participants t where t.event_id = p_event),
    -- Doppelte Erfassung prüfen, wenn der Einsatz neu ist oder sein Datum sich ändert
    p_event is not null and not v ? 'Datum');

  update pg_temp.sc_import_rows x set entity = v_id where x.n = v_n;
  update pg_temp.sc_import_rows x set entity = a.id
    from public.ez_attendances a
   where x.sheet = 'Anwesenheiten' and x.is_new and x.state = 'open' and a.event_id = v_id and a.person_id = x.person
     and (x.event = p_event or (p_event is null and x.event_ref = p_ref));
  return v_id;
end;
$$;

create function public.sc_import_role(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is not null and p_value not in ('Trainer:in', 'Helfer:in', 'Teilnehmer:in') then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Rolle');
  end if;
  return case p_value when 'Trainer:in' then 'trainer' when 'Helfer:in' then 'helper' when 'Teilnehmer:in' then 'participant' end;
end;
$$;

create function public.sc_import_presence(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is not null and p_value not in ('eingetragen', 'anwesend', 'nicht erschienen') then
    perform public.sc_import_fail('SC_IMPORT_UNKNOWN', 'Stand');
  end if;
  return case p_value when 'eingetragen' then 'registered' when 'anwesend' then 'present' when 'nicht erschienen' then 'absent' end;
end;
$$;

-- Heutiger Stand der Zeilen dieses Laufs, je Zeile als Objekt Spalte → Wert
create function public.sc_import_state(p_columns jsonb)
returns table (sheet text, id uuid, content jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('sc.list_all', 'on', true);
  return query
  with part as (
    select * from public.sc_list_volunteers() where exists (select 1 from pg_temp.sc_import_rows x where x.sheet in ('Aktive', 'Funktionen', 'Qualifikationen'))
    union all
    select * from public.sc_list_group_file() where exists (select 1 from pg_temp.sc_import_rows x where x.sheet in ('Gruppen', 'Trainingszeiten', 'Trainer und Helfer'))
    union all
    select * from public.sc_list_participants() where exists (select 1 from pg_temp.sc_import_rows x where x.sheet in ('Teilnehmer', 'Teilnahmen', 'Kontakte', 'Verträge'))
    union all
    select * from public.sc_list_attendance() where exists (select 1 from pg_temp.sc_import_rows x where x.sheet in ('Einsätze', 'Anwesenheiten'))
  )
  select p.sheet, (l.value ->> 0)::uuid,
         (select jsonb_object_agg(c.value ->> 'head', l.value -> (c.ordinality - 1)::int)
            from jsonb_array_elements(p_columns -> p.sheet) with ordinality c)
    from part p
   cross join lateral jsonb_array_elements(p.content) l
   where p_columns ? p.sheet
     and l.value ->> 0 in (select x.entity::text from pg_temp.sc_import_rows x where x.sheet = p.sheet);
  perform set_config('sc.list_all', '', true);
end;
$$;

-- 5. Rückimport ----------------------------------------------------------------------------------------------------------
-- p_columns: Blatt → [{head, edit}] in der Reihenfolge der Liste.
-- p_rows: [{sheet, row, source, id, ref, hash, old, new}]; vorhandene Zeilen (id) mit altem und neuem Wert je geänderter Spalte,
-- neue Zeilen (id leer) mit allen ausgefüllten Spalten; source = Datei und Stand der Daten.
-- Antwort: errors (blockieren), skipped (nicht übernommen, R51 und BK-R15), hints, counts je Blatt, written.

create function public.sc_list_import(p_email text, p_columns jsonb, p_rows jsonb, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
set client_min_messages = 'warning'
set statement_timeout = '90s'
as $$
declare
  v_user uuid;
  v_errors jsonb := '[]';
  v_skipped jsonb := '[]';
  v_hints jsonb := '[]';
  v_counts jsonb := '{}';
  v_written boolean := false;
  v_step record;
  r record;
  v_id uuid;
  v_code text;
  v_state text;
  v_detail text;
  v_constraint text;
  v_target int;
  v_col text;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or p_columns is null or jsonb_typeof(p_columns) <> 'object' then
    raise exception 'AD_BAD_REQUEST' using errcode = 'P0001';
  end if;
  select a.auth_user_id into v_user from public.ad_accesses a where lower(a.login_email::text) = lower(btrim(p_email)) and a.status = 'active';
  if v_user is null then
    raise exception 'SC_IMPORT_USER' using errcode = 'P0001';
  end if;
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  -- Keine Sonderrechte: Der Zugang muss die Module, deren Blätter geändert sind, selbst verwalten dürfen
  if exists (select 1 from jsonb_array_elements(p_rows) x
              where not public.ad_has_level(case when x.value ->> 'sheet' in ('Aktive', 'Funktionen', 'Qualifikationen') then 'EA'
                                                 when x.value ->> 'sheet' in ('Einsätze', 'Anwesenheiten') then 'EZ' else 'GR' end, 'manage')) then
    raise exception 'SC_IMPORT_USER' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.sc_list_import'));

  begin
    -- Reste eines Laufs in derselben Transaktion (Tests)
    drop table if exists pg_temp.sc_import_rows, pg_temp.sc_import_refs, pg_temp.sc_import_hints, pg_temp.sc_import_now;
    create temp table sc_import_rows (
      n int primary key, sheet text not null, row_no int not null, source text not null, is_new boolean not null,
      entity uuid, ref text, hash text not null, old jsonb not null, v jsonb not null,
      event uuid, event_ref text, person uuid, state text not null default 'open'  -- open, ok, failed, skipped, known
    ) on commit drop;
    create temp table sc_import_refs (kind text, ref text, id uuid, primary key (kind, ref)) on commit drop;
    create temp table sc_import_hints (n int, code text, col text) on commit drop;
    create temp table sc_import_now (sheet text, id uuid, content jsonb, primary key (sheet, id)) on commit drop;

    insert into pg_temp.sc_import_rows (n, sheet, row_no, source, is_new, entity, ref, hash, old, v)
    select x.ordinality, x.value ->> 'sheet', (x.value ->> 'row')::int, x.value ->> 'source', x.value ->> 'id' is null,
           (x.value ->> 'id')::uuid, upper(x.value ->> 'ref'), x.value ->> 'hash', coalesce(x.value -> 'old', '{}'), x.value -> 'new'
      from jsonb_array_elements(p_rows) with ordinality x;
    analyze pg_temp.sc_import_rows;

    -- Schon eingespielte neue Zeilen: nichts tun, aber ihre Kennung für Verweise merken
    delete from public.sc_list_imports where created_at < now() - interval '1 year';
    update pg_temp.sc_import_rows x set entity = i.entity_id, state = 'known'
      from public.sc_list_imports i
     where x.is_new and i.source = x.source and i.sheet = x.sheet and i.row_key = coalesce(x.ref, x.hash);
    insert into pg_temp.sc_import_hints (n, code)
    select x.n, 'SC_IMPORT_ROW_CHANGED'
      from pg_temp.sc_import_rows x
      join public.sc_list_imports i on i.source = x.source and i.sheet = x.sheet and i.row_key = x.ref
     where x.state = 'known' and i.content_hash <> x.hash;
    insert into pg_temp.sc_import_refs (kind, ref, id)
    select case x.sheet when 'Teilnahmen' then 'membership' when 'Einsätze' then 'event' else 'person' end, x.ref, x.entity
      from pg_temp.sc_import_rows x
     where x.state = 'known' and x.ref is not null and x.sheet in ('Aktive', 'Teilnehmer', 'Teilnahmen', 'Einsätze')
    on conflict do nothing;
    insert into pg_temp.sc_import_refs (kind, ref, id)
    select distinct 'person', i.row_key, i.entity_id
      from public.sc_list_imports i
     where i.sheet = 'Kontaktperson' and i.source in (select x.source from pg_temp.sc_import_rows x)
    on conflict do nothing;

    -- Vergleich mit dem heutigen Stand (R51), je Angabe
    insert into pg_temp.sc_import_now select * from public.sc_import_state(p_columns);
    for r in
      select x.n, x.sheet, x.row_no, x.v, x.old, s.content
        from pg_temp.sc_import_rows x
        left join pg_temp.sc_import_now s on s.sheet = x.sheet and s.id = x.entity
       where not x.is_new order by x.n
    loop
      if r.content is null then
        v_skipped := v_skipped || jsonb_build_object('sheet', r.sheet, 'row', r.row_no, 'code', 'SC_IMPORT_GONE');
        update pg_temp.sc_import_rows set state = 'skipped' where n = r.n;
        continue;
      end if;
      for v_col in select jsonb_object_keys(r.v) loop
        if public.sc_import_same(r.content -> v_col, r.v -> v_col) then
          r.v := r.v - v_col;
        elsif not public.sc_import_same(r.content -> v_col, r.old -> v_col) then
          v_skipped := v_skipped || jsonb_build_object('sheet', r.sheet, 'row', r.row_no, 'column', v_col, 'code', 'SC_IMPORT_CONFLICT');
          r.v := r.v - v_col;
        end if;
      end loop;
      update pg_temp.sc_import_rows set v = r.v, state = case when r.v = '{}' then 'known' else 'open' end where n = r.n;
    end loop;
    -- Zu welchem Einsatz eine Anwesenheit gehört
    update pg_temp.sc_import_rows x set event = a.event_id
      from public.ez_attendances a where x.sheet = 'Anwesenheiten' and not x.is_new and a.id = x.entity;
    update pg_temp.sc_import_rows x
       set event = case when x.v ->> 'Einsatz' ~* '^NEU-' then (select f.id from pg_temp.sc_import_refs f where f.kind = 'event' and f.ref = upper(x.v ->> 'Einsatz'))
                        else nullif(x.v ->> 'Einsatz', '')::uuid end,
           event_ref = case when x.v ->> 'Einsatz' ~* '^NEU-' then upper(x.v ->> 'Einsatz') end
     where x.sheet = 'Anwesenheiten' and x.is_new and x.state = 'open';

    -- Reihenfolge (R52). Beenden vor Neuanlegen, damit sich Zeiträume nicht überschneiden; Personen, die aufhören oder
    -- ausscheiden, und aufgelöste Gruppen erst, wenn alles andere zu ihnen eingespielt ist.
    for v_step in
      select * from (values
        (1, 'aktive', 'Aktive', false, false), (2, 'aktive', 'Aktive', true, false),
        (3, 'funktionen', 'Funktionen', false, true), (4, 'funktionen', 'Funktionen', true, true),
        (5, 'qualifikationen', 'Qualifikationen', false, true), (6, 'qualifikationen', 'Qualifikationen', true, true),
        (7, 'gruppen', 'Gruppen', false, false), (8, 'gruppen', 'Gruppen', true, false),
        (9, 'trainingszeiten', 'Trainingszeiten', false, true), (10, 'trainingszeiten', 'Trainingszeiten', true, true),
        (11, 'trainer', 'Trainer und Helfer', false, true), (12, 'trainer', 'Trainer und Helfer', true, true),
        (13, 'teilnehmer', 'Teilnehmer', false, false), (14, 'einwilligung', 'Teilnehmer', false, true),
        (15, 'teilnehmer', 'Teilnehmer', true, false), (16, 'aufnahme', 'Teilnahmen', true, false),
        (17, 'kontakte', 'Kontakte', false, false), (18, 'kontakte', 'Kontakte', true, false),
        (19, 'reihenfolge', 'Kontakte', false, true), (20, 'reihenfolge', 'Kontakte', true, true),
        (21, 'vertraege', 'Verträge', false, true), (22, 'austritt', 'Teilnahmen', false, true),
        (23, 'teilnahmen', 'Teilnahmen', true, false), (24, 'vertraege', 'Verträge', true, true),
        (25, 'einwilligung', 'Teilnehmer', true, true), (26, 'austritt', 'Teilnahmen', true, true),
        (27, 'einsatz', null, null, true),
        (28, 'status', 'Aktive', false, true), (29, 'status', 'Aktive', true, true),
        (30, 'aufloesen', 'Gruppen', false, true), (31, 'aufloesen', 'Gruppen', true, true)
      ) as s (pos, step, sheet, is_new, done) order by pos
    loop
      for r in
        select x.n, x.sheet, x.row_no, x.ref, null::uuid as event, null::text as event_ref
          from pg_temp.sc_import_rows x
         where v_step.step <> 'einsatz' and x.state = 'open' and x.sheet = v_step.sheet and x.is_new = v_step.is_new
        union all
        -- je Einsatz einmal; gemeldet wird an der Zeile des Einsatzes, sonst an der ersten Anwesenheit
        select * from (
          select distinct on (coalesce(k.event::text, k.event_ref, k.n::text)) k.n, k.sheet, k.row_no, k.ref, k.event, k.event_ref
            from (select x.n, x.sheet, x.row_no, x.ref,
                         case when x.sheet = 'Einsätze' then x.entity else x.event end as event,
                         case when x.sheet = 'Einsätze' then coalesce(x.ref, '#' || x.n) else x.event_ref end as event_ref
                    from pg_temp.sc_import_rows x
                   where v_step.step = 'einsatz' and x.state = 'open' and x.sheet in ('Einsätze', 'Anwesenheiten')) k
           order by coalesce(k.event::text, k.event_ref, k.n::text), k.sheet <> 'Einsätze', k.n) q
         order by 1
      loop
        begin
          if v_step.step = 'einsatz' then
            if r.event is null and r.event_ref is null then
              perform public.sc_import_fail('SC_IMPORT_REQUIRED', 'Einsatz');
            end if;
            if r.event_ref like '#%' then
              update pg_temp.sc_import_rows set ref = r.event_ref where n = r.n;
            end if;
            v_id := public.sc_import_event(r.event, case when r.event is null then r.event_ref end);
            update pg_temp.sc_import_rows x set state = 'ok'
             where x.state = 'open' and ((x.sheet = 'Einsätze' and x.entity = v_id)
                                         or (x.sheet = 'Anwesenheiten' and (x.event = r.event or (r.event is null and x.event_ref = r.event_ref))));
          else
            v_id := public.sc_import_step(v_step.step, r.n);
            update pg_temp.sc_import_rows set entity = coalesce(v_id, entity) where n = r.n;
            if r.ref is not null and v_id is not null and v_step.is_new and v_step.sheet in ('Aktive', 'Teilnehmer', 'Teilnahmen') then
              insert into pg_temp.sc_import_refs (kind, ref, id)
              values (case v_step.sheet when 'Teilnahmen' then 'membership' else 'person' end, r.ref, v_id) on conflict do nothing;
            end if;
          end if;
        exception when others then
          get stacked diagnostics v_code = message_text, v_state = returned_sqlstate, v_detail = pg_exception_detail,
                                  v_constraint = constraint_name;
          v_detail := nullif(v_detail, '');
          v_target := r.n;
          v_col := null;
          if v_state <> 'P0001' then
            -- Der Text einer Datenbankmeldung kann Werte enthalten (R54): nur Nummer und Name der Regel weitergeben
            v_code := 'SC_IMPORT_DB';
            v_detail := coalesce(nullif(v_constraint, ''), v_state);
          elsif v_detail ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
            -- Person, an der ein Einsatz scheitert: Meldung an ihre Zeile
            select x.n into v_target from pg_temp.sc_import_rows x
             where x.sheet = 'Anwesenheiten' and x.state = 'open' and (x.event = r.event or x.event_ref = r.event_ref)
               and coalesce((select f.id::text from pg_temp.sc_import_refs f where f.kind = 'person' and f.ref = upper(x.v ->> 'Person')),
                            x.v ->> 'Person', (select a.person_id::text from public.ez_attendances a where a.id = x.entity)) = v_detail
             order by x.n limit 1;
            v_target := coalesce(v_target, r.n);
            v_detail := null;
          elsif v_code like 'SC\_IMPORT\_%' and not (v_step.step = 'teilnahmen' and v_detail is not distinct from 'Vertragsinhaber:in') then
            v_col := v_detail;
            v_detail := null;
          elsif v_step.step = 'teilnahmen' and v_code in ('SC_IMPORT_REF', 'SC_IMPORT_REQUIRED', 'GR_IBAN_INVALID', 'GR_AMOUNT_INVALID', 'GR_CONTRACT_FIELDS_REQUIRED', 'GR_MANDATE_FORMAT',
                                                          'GR_MANDATE_TAKEN', 'GR_HOLDER_INVALID', 'GR_TEXT_TOO_LONG') then
            -- Der Vertrag einer neuen Teilnahme steht in seiner eigenen Zeile
            select x.n into v_target from pg_temp.sc_import_rows x
             where x.sheet = 'Verträge' and x.is_new and x.state = 'open' and upper(x.v ->> 'Teilnahme') = r.ref order by x.n limit 1;
            v_target := coalesce(v_target, r.n);
            update pg_temp.sc_import_rows set state = 'failed' where n = v_target;
            if v_code like 'SC\_IMPORT\_%' then
              v_col := v_detail;
              v_detail := null;
            end if;
          end if;
          if v_code in ('EZ_SETTLED', 'EZ_IMPORTED') then
            -- Der Einsatz wird als Ganzes gespeichert: alle seine Zeilen bleiben liegen und stehen im Bericht
            select v_skipped || coalesce(jsonb_agg(jsonb_build_object('sheet', x.sheet, 'row', x.row_no, 'code', v_code) order by x.n), '[]') into v_skipped
              from pg_temp.sc_import_rows x
             where x.state = 'open' and ((x.sheet = 'Einsätze' and x.entity = r.event) or (x.sheet = 'Anwesenheiten' and (x.event = r.event or x.event_ref = r.event_ref)));
          else
            select v_errors || jsonb_strip_nulls(jsonb_build_object('sheet', x.sheet, 'row', x.row_no, 'column', v_col, 'code', v_code, 'detail', v_detail))
              into v_errors from pg_temp.sc_import_rows x where x.n = v_target;
          end if;
          v_state := case when v_code in ('EZ_SETTLED', 'EZ_IMPORTED') then 'skipped' else 'failed' end;
          update pg_temp.sc_import_rows x set state = v_state
           where x.n = r.n or (v_step.step = 'einsatz' and x.state = 'open'
                               and ((x.sheet = 'Einsätze' and x.entity = r.event) or (x.sheet = 'Anwesenheiten' and (x.event = r.event or x.event_ref = r.event_ref))));
        end;
      end loop;
      if v_step.done and v_step.sheet is not null then
        -- „Aktive“, „Gruppen“ und „Teilnehmer“ haben mehrere Schritte und sind erst nach dem letzten fertig
        update pg_temp.sc_import_rows set state = 'ok' where state = 'open' and sheet = v_step.sheet and is_new = v_step.is_new;
      end if;
    end loop;

    insert into public.sc_list_imports (source, sheet, row_key, content_hash, entity_id)
    select x.source, x.sheet, case when x.ref like 'NEU-%' then x.ref else x.hash end, x.hash, x.entity
      from pg_temp.sc_import_rows x where x.is_new and x.state = 'ok';

    -- Abgleich: Steht jetzt im Vereins OS, was in der Liste steht?
    delete from pg_temp.sc_import_now where true;
    insert into pg_temp.sc_import_now select * from public.sc_import_state(p_columns);
    insert into pg_temp.sc_import_hints (n, code, col)
    select x.n, 'SC_IMPORT_DIFFERS', c.value ->> 'head'
      from pg_temp.sc_import_rows x
      join pg_temp.sc_import_now s on s.sheet = x.sheet and s.id = x.entity
     cross join lateral jsonb_array_elements(p_columns -> x.sheet) c
     where x.state = 'ok' and (c.value ->> 'edit')::boolean and x.v ? (c.value ->> 'head')
       and c.value ->> 'head' not in ('Gruppe', 'Weitere Gruppen')
       and not public.sc_import_same(x.v -> (c.value ->> 'head'), s.content -> (c.value ->> 'head'));

    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('sheet', x.sheet, 'row', x.row_no, 'column', h.col, 'code', h.code)) order by x.n), '[]')
      into v_hints from (select distinct * from pg_temp.sc_import_hints) h join pg_temp.sc_import_rows x on x.n = h.n;
    select coalesce(jsonb_object_agg(q.sheet, q.c), '{}') into v_counts from (
      select x.sheet, jsonb_build_object('new', count(*) filter (where x.is_new and x.state = 'ok'),
                                         'changed', count(*) filter (where not x.is_new and x.state = 'ok'),
                                         'known', count(*) filter (where x.state = 'known')) as c
        from pg_temp.sc_import_rows x group by x.sheet) q;

    if coalesce(p_dry_run, true) or jsonb_array_length(v_errors) > 0 then
      raise exception 'SC_IMPORT_ROLLBACK' using errcode = 'P0001';
    end if;
    v_written := true;
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'SC_IMPORT_ROLLBACK' then
      raise;
    end if;
  end;

  return jsonb_build_object('errors', v_errors, 'skipped', v_skipped, 'hints', v_hints, 'counts', v_counts, 'written', v_written);
end;
$$;

do $$
declare
  v_fn regprocedure;
begin
  for v_fn in select p.oid::regprocedure from pg_proc p
               where p.pronamespace = 'public'::regnamespace and (p.proname like 'sc\_import\_%' or p.proname in ('sc_list_all', 'sc_list_import')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
  end loop;
end;
$$;
-- Nur mit dem Secret Key des Projekts (US-SC-30 AK6)
grant execute on function public.sc_list_import(text, jsonb, jsonb, boolean) to service_role;
