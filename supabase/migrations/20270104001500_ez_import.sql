-- Anwesenheitserfassung Nachtrag v0.8 (spec.md EZ v0.8 Abschnitt 7a, R33, R35; T29, T30): Import der Anwesenheiten 2026
-- aus der Forms-Excel. Kennzeichen „außerhalb abgerechnet“ mit Sperre, ehemalige Teilnehmer:innen nur mit Vorname und
-- Platzhalter „(ehemalig)“, Importfunktion nur für service_role (scripts/ez-import). Entscheidungen Product Owner
-- 25./26.12.2026 (entwurf-iteration-1.md EZ Teil C).

-- 1. Spalten
alter table public.ez_events
  add column forms_id text,
  add column settled_outside boolean not null default false,
  add constraint ez_events_forms_id check (forms_id is null or (forms_id = btrim(forms_id) and char_length(forms_id) between 1 and 50)),
  add constraint ez_events_settled_outside check (not settled_outside or forms_id is not null);

comment on column public.ez_events.forms_id is 'Zeilen-ID aus der Forms-Excel bei importierten Einsätzen (spec.md EZ 7a).';
comment on column public.ez_events.settled_outside is
  'Außerhalb des Vereins OS abgerechnet (Import bis zum Stichtag); gesperrt (R35), nicht in ez_settlement_basis (R33).';

create unique index ez_events_forms_id_key on public.ez_events (forms_id) where forms_id is not null;

-- 2. Form je Einsatzart: bei importierten Einsätzen darf die organisierende Person fehlen (Organisator in Forms nicht
-- zuordenbar, spec.md EZ 7a); sonst unverändert
alter table public.ez_events drop constraint ez_events_shape;
alter table public.ez_events add constraint ez_events_shape check (
  case kind
    when 'training' then
      span = 'single' and group_id is not null and title is null and organizer_person_id is null
      and start_time is null and end_time is null and end_date is null and day_category is null
      and location_id is not null
    when 'day_trip' then
      span = 'single' and group_id is not null and title is not null
      and (organizer_person_id is not null or forms_id is not null) and location_id is null
    when 'multi_day_trip' then
      span = 'multi' and group_id is not null and title is not null
      and (organizer_person_id is not null or forms_id is not null) and location_id is null
    when 'training_trip' then
      group_id is not null and title is not null and (organizer_person_id is not null or forms_id is not null)
      and location_id is null
    when 'competition' then
      group_id is not null and title is not null and organizer_person_id is null and location_id is null
    when 'work_assignment' then
      group_id is null and title is not null and organizer_person_id is null and location_id is null
    when 'training_camp' then
      span = 'multi' and group_id is not null and title is not null
      and (organizer_person_id is not null or forms_id is not null) and location_id is null
    else -- course, tour
      group_id is null and title is not null and organizer_person_id is not null and location_id is null
  end
  and (kind = 'training'
       or case span
            when 'single' then end_date is null and start_time is null and end_time is null and day_category is not null
            else end_date is not null and end_date > start_date and day_category is null
          end));

-- 3. Ehemalige Teilnehmer:innen aus dem Import (C-2, C-5, C-8): Wiederfinden bei einem weiteren Lauf, Löschfrist
create table public.ez_import_former_persons (
  person_id uuid primary key references public.ea_persons (id) on delete cascade,
  group_id uuid not null references public.gr_groups (id) on delete restrict,
  name_key text not null,
  created_at timestamptz not null default now(),
  constraint ez_import_former_persons_key unique (group_id, name_key),
  constraint ez_import_former_persons_name_key check (name_key = lower(btrim(name_key)) and char_length(name_key) between 1 and 100)
);

comment on table public.ez_import_former_persons is
  'Ehemalige Teilnehmer:innen, die der Import der Anwesenheiten 2026 nur mit Vorname angelegt hat (spec.md EZ 7a). Nur ez_import_events schreibt.';

alter table public.ez_import_former_persons enable row level security;
revoke all on table public.ez_import_former_persons from public, anon, authenticated;
grant select on table public.ez_import_former_persons to authenticated;
create policy ez_import_former_persons_select on public.ez_import_former_persons
  for select to authenticated using (public.ez_can_delete());

-- 4. Sperre „außerhalb abgerechnet“ (R35). Nur ez_import_events schreibt solche Einsätze (Kennzeichen ez.import in der
-- Transaktion); Löschen bleibt möglich (R15), die Anwesenheiten gehen dabei mit (der Einsatz ist dann schon weg).
create function public.ez_import_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(current_setting('ez.import', true), '') = 'on';
$$;

revoke all on function public.ez_import_active() from public, anon, authenticated;

create function public.ez_events_import_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.ez_import_active() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.forms_id is not null or new.settled_outside then
      raise exception 'EZ_FIELD_LOCKED' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.settled_outside then
    raise exception 'EZ_IMPORTED' using errcode = 'P0001';
  end if;
  if new.forms_id is distinct from old.forms_id or new.settled_outside is distinct from old.settled_outside then
    raise exception 'EZ_FIELD_LOCKED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function public.ez_children_import_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event uuid := case when tg_op = 'DELETE' then old.event_id else new.event_id end;
begin
  if not public.ez_import_active()
     and (exists (select 1 from public.ez_events e where e.id = v_event and e.settled_outside)
          or (tg_op = 'UPDATE' and exists (select 1 from public.ez_events e where e.id = old.event_id and e.settled_outside))) then
    raise exception 'EZ_IMPORTED' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function public.ez_events_import_lock() from public, anon, authenticated;
revoke all on function public.ez_children_import_lock() from public, anon, authenticated;

create trigger ez_events_import_lock
  before insert or update on public.ez_events
  for each row execute function public.ez_events_import_lock();

create trigger ez_attendances_import_lock
  before insert or update or delete on public.ez_attendances
  for each row execute function public.ez_children_import_lock();

create trigger ez_trial_participants_import_lock
  before insert or update or delete on public.ez_trial_participants
  for each row execute function public.ez_children_import_lock();

-- 5. Abrechnungsgrundlage ohne Einsätze „außerhalb abgerechnet“ (R33 v0.8); sonst unverändert
create or replace function public.ez_settlement_basis(p_from date, p_to date, p_referate uuid[] default null)
returns table (
  event_id uuid, attendance_id uuid, kind public.ez_event_kind, span public.ez_span, remuneration_kind_id uuid,
  referat_id uuid, group_id uuid, group_name text, title text, organizer_person_id uuid, start_date date,
  start_time time, end_date date, end_time time, day_category public.ez_day_category, training_minutes int,
  person_id uuid, role public.ez_role, tk_plan_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_has_level('FI', 'read') then
    raise exception 'EZ_FORBIDDEN' using errcode = 'P0001';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'EZ_FIELD_REQUIRED' using errcode = 'P0001', detail = 'Zeitraum';
  end if;
  return query
  select e.id, a.id, e.kind, e.span, e.remuneration_kind_id, e.referat_id, e.group_id, g.name, e.title,
         e.organizer_person_id, e.start_date, e.start_time, e.end_date, e.end_time, e.day_category,
         case when e.kind = 'training' then (
           select (extract(epoch from (tt.ends_at - tt.starts_at)) / 60)::int
             from public.gr_training_times tt
            where tt.group_id = e.group_id
              and tt.weekday = extract(isodow from e.start_date)
              and tt.valid_from <= e.start_date
              and (tt.valid_to is null or tt.valid_to >= e.start_date)
            order by tt.valid_from desc
            limit 1) end,
         a.person_id, a.role, e.tk_plan_id
    from public.ez_events e
    join public.ez_attendances a on a.event_id = e.id
    left join public.gr_groups g on g.id = e.group_id
   where e.cancelled_at is null
     and not e.settled_outside
     and e.remuneration_kind_id is not null
     and e.start_date between p_from and p_to
     and a.status = 'present'
     and a.role in ('trainer', 'helper')
     and (p_referate is null or e.referat_id = any (p_referate))
   order by e.start_date, e.id, a.person_id;
end;
$$;

-- 6. Import (spec.md EZ 7a)

-- Aktive mit diesem Vor- bzw. Rufnamen und Nachnamen (Trainer:innen, Organisator); Zuordnungstabelle zuerst; intern
create function public.ez_import_find_active(p_name text, p_mapping jsonb)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(lower(btrim(coalesce(p_name, ''))), '\s+', ' ', 'g');
  v_mapped text := p_mapping -> 'persons' ->> v_name;
begin
  if v_mapped is not null then
    if not exists (select 1 from public.ea_persons pe where pe.id = v_mapped::uuid and pe.kind = 'human') then
      raise exception 'Person-ID für „%“ in der Zuordnungstabelle gibt es nicht.', btrim(p_name) using errcode = 'P0001';
    end if;
    return array[v_mapped::uuid];
  end if;
  return coalesce((
    select array_agg(distinct pe.id)
      from public.ea_persons pe
     where pe.kind = 'human'
       and (regexp_replace(lower(pe.first_name || ' ' || pe.last_name), '\s+', ' ', 'g') = v_name
            or regexp_replace(lower(pe.preferred_name || ' ' || pe.last_name), '\s+', ' ', 'g') = v_name)
       and (pe.volunteer_status is not null
            or exists (select 1 from public.ea_properties p
                         join public.ea_property_types t on t.id = p.property_type_id and t.system_key = 'group_function'
                        where p.person_id = pe.id))), '{}');
end;
$$;

revoke all on function public.ez_import_find_active(text, jsonb) from public, anon, authenticated;

create function public.ez_import_events(p_rows jsonb, p_mapping jsonb, p_settled_until date, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mapping jsonb := coalesce(p_mapping, '{}');
  v_settled date := coalesce(p_settled_until, date '2026-11-30');
  v_errors jsonb := '[]';
  v_warnings jsonb := '[]';
  v_written boolean := false;
  v_row jsonb;
  v_n int;
  v_fid text;
  v_kind public.ez_event_kind;
  v_span public.ez_span;
  v_group uuid;
  v_group_label text;
  v_target text;
  v_count int;
  v_date date;
  v_sdate date;
  v_edate date;
  v_start date;
  v_end date;
  v_time time;
  v_day public.ez_day_category;
  v_hours numeric;
  v_minutes int;
  v_location uuid;
  v_label text;
  v_title text;
  v_organizer uuid;
  v_found uuid[];
  v_remark text;
  v_event uuid;
  v_merge boolean;
  v_merge_fid text;
  v_name text;
  v_key text;
  v_person uuid;
  v_role public.ez_role;
  v_fn text;
  v_in_event uuid[];
  v_problems text[];
  v_trainers int;
  v_participants int;
  v_code text;
  -- Werte einer Zeile: erst nach erfolgreicher Zeile übernommen, weil Variablen beim Zurücknehmen ihren Wert behalten
  v_row_warnings jsonb;
  v_formers jsonb := '{}';
  v_new_formers jsonb;
  r_attendances int;
  r_formers int;
  -- Zähler
  c_rows int := 0;
  c_events int := 0;
  c_settled int := 0;
  c_merged int := 0;
  c_skipped_imported int := 0;
  c_skipped_existing int := 0;
  c_attendances int := 0;
  c_formers int := 0;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'AD_BAD_REQUEST' using errcode = 'P0001';
  end if;

  -- zwei gleichzeitige Läufe würden dieselben Einsätze anlegen
  perform pg_advisory_xact_lock(hashtext('public.ez_import_events'));

  begin
    perform set_config('ez.import', 'on', true);

    for v_row in select value from jsonb_array_elements(p_rows) loop
      v_n := coalesce((v_row ->> 'row')::int, 0);
      v_fid := nullif(btrim(coalesce(v_row ->> 'forms_id', '')), '');
      c_rows := c_rows + 1;
      v_row_warnings := '[]';
      v_new_formers := '{}';
      r_attendances := 0;
      r_formers := 0;

      begin
        if v_fid is null then
          raise exception 'ID fehlt.' using errcode = 'P0001';
        end if;
        if exists (select 1 from public.ez_events e where e.forms_id = v_fid) then
          c_skipped_imported := c_skipped_imported + 1;
          continue;
        end if;

        begin
          v_kind := (v_row ->> 'kind')::public.ez_event_kind;
        exception when others then
          v_kind := null;
        end;
        if v_kind is null or v_kind in ('work_assignment', 'course', 'tour') then
          raise exception 'Art „%“ wird nicht übernommen.', coalesce(v_row ->> 'kind', '') using errcode = 'P0001';
        end if;

        -- Datum, eintägig oder mehrtägig
        begin
          v_date := nullif(v_row ->> 'date', '')::date;
          v_sdate := nullif(v_row ->> 'start_date', '')::date;
          v_edate := nullif(v_row ->> 'end_date', '')::date;
          v_time := nullif(v_row ->> 'start_time', '')::time;
        exception when others then
          raise exception 'Datum oder Uhrzeit nicht lesbar.' using errcode = 'P0001';
        end;
        v_end := null;
        if v_kind <> 'training' and v_edate is not null and v_edate > coalesce(v_sdate, v_date) then
          v_span := 'multi';
          v_start := coalesce(v_sdate, v_date);
          v_end := v_edate;
        else
          v_span := 'single';
          v_start := coalesce(v_date, v_sdate);
        end if;
        if v_start is null then
          raise exception 'Datum fehlt.' using errcode = 'P0001';
        end if;
        if v_kind in ('multi_day_trip', 'training_camp') and v_span = 'single' then
          raise exception 'Mehrtagesfahrt und Trainingslager brauchen ein Enddatum nach dem Startdatum.' using errcode = 'P0001';
        end if;
        if v_kind = 'day_trip' and v_edate is not null and v_edate > coalesce(v_sdate, v_date) then
          v_span := 'single';
          v_start := coalesce(v_date, v_sdate);
          v_end := null;
          v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
            'message', 'Tagesausflug mit Enddatum: als eintägig übernommen.');
        end if;

        -- Gruppe: Zuordnungstabelle, Gruppennummer, Name; nicht aufgelöst am Datum
        v_group_label := nullif(btrim(coalesce(v_row ->> 'group', '')), '');
        if v_group_label is null then
          raise exception 'Gruppe fehlt.' using errcode = 'P0001';
        end if;
        v_target := btrim(coalesce(v_mapping -> 'groups' ->> lower(v_group_label), v_group_label));
        select count(*), min(g.id::text)::uuid into v_count, v_group
          from public.gr_groups g
         where (g.dissolved_on is null or g.dissolved_on >= v_start)
           and (lower(g.group_number) = lower(v_target)
                or lower(g.group_number) = lower(regexp_replace(v_target, '^gruppe\s*', '', 'i'))
                or lower(g.name) = lower(v_target));
        if v_count = 0 then
          raise exception 'Gruppe „%“ nicht gefunden (Zuordnungstabelle ergänzen).', v_group_label using errcode = 'P0001';
        elsif v_count > 1 then
          raise exception 'Gruppe „%“ ist nicht eindeutig (Zuordnungstabelle ergänzen).', v_group_label using errcode = 'P0001';
        end if;

        -- Ort (nur Training), Dauer, Titel
        v_location := null;
        v_day := null;
        v_title := null;
        v_remark := nullif(btrim(coalesce(v_row ->> 'remark', '')), '');
        if v_kind = 'training' then
          v_label := nullif(btrim(coalesce(v_row ->> 'location', '')), '');
          if v_label is null then
            raise exception 'Ort fehlt.' using errcode = 'P0001';
          end if;
          v_target := btrim(coalesce(v_mapping -> 'locations' ->> lower(v_label), v_label));
          select count(*), min(l.id::text)::uuid into v_count, v_location
            from public.ad_locations l where lower(btrim(l.name)) = lower(v_target);
          if v_count = 0 then
            raise exception 'Ort „%“ nicht gefunden (Zuordnungstabelle ergänzen).', v_label using errcode = 'P0001';
          elsif v_count > 1 then
            raise exception 'Ort „%“ ist nicht eindeutig (Zuordnungstabelle ergänzen).', v_label using errcode = 'P0001';
          end if;
          v_hours := nullif(v_row ->> 'hours', '')::numeric;
          if v_hours is not null then
            select (extract(epoch from (tt.ends_at - tt.starts_at)) / 60)::int into v_minutes
              from public.gr_training_times tt
             where tt.group_id = v_group and tt.weekday = extract(isodow from v_start)
               and tt.valid_from <= v_start and (tt.valid_to is null or tt.valid_to >= v_start)
             order by tt.valid_from desc limit 1;
            if v_minutes is null or round(v_hours * 60) <> v_minutes then
              v_remark := concat_ws(' ', v_remark,
                format('Dauer laut Forms: %s Stunden.', replace(case when v_hours::text like '%.%'
                                                            then rtrim(rtrim(v_hours::text, '0'), '.') else v_hours::text end, '.', ',')));
            end if;
          end if;
        else
          if v_span = 'single' then
            begin
              v_day := nullif(v_row ->> 'day_category', '')::public.ez_day_category;
            exception when others then
              v_day := null;
            end;
            if v_day is null then
              raise exception 'Dauer fehlt („Mindestens 8 Stunden“ oder „Weniger als 8 Stunden“).' using errcode = 'P0001';
            end if;
          end if;
          v_title := coalesce(nullif(btrim(coalesce(v_row ->> 'title', '')), ''),
                              case v_kind when 'day_trip' then 'Tagesausflug' when 'multi_day_trip' then 'Mehrtagesfahrt'
                                          when 'training_trip' then 'Ausbildungsfahrt' when 'competition' then 'Wettkampfbetreuung'
                                          else 'Trainingslager' end);
          if char_length(v_title) > 90 then
            v_title := btrim(left(v_title, 90));
            v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
              'message', 'Bezeichnung länger als 90 Zeichen, gekürzt.');
          end if;
        end if;
        if char_length(v_remark) > 500 then
          v_remark := btrim(left(v_remark, 500));
          v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
            'message', 'Bemerkung länger als 500 Zeichen, gekürzt.');
        end if;

        -- Organisator (nicht bei Training und Wettkampfbetreuung): nicht zuordenbar = Warnung, bleibt leer
        v_organizer := null;
        if v_kind in ('day_trip', 'multi_day_trip', 'training_trip', 'training_camp') then
          v_name := nullif(btrim(coalesce(v_row ->> 'organizer', '')), '');
          if v_name is null then
            v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
              'message', 'Organisator fehlt, bleibt leer.');
          else
            v_found := public.ez_import_find_active(v_name, v_mapping);
            if cardinality(v_found) = 1 then
              v_organizer := v_found[1];
            else
              v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
                'message', format('Organisator „%s“ %s, bleibt leer.', v_name,
                                  case when cardinality(v_found) = 0 then 'nicht gefunden' else 'nicht eindeutig' end));
            end if;
          end if;
        end if;

        -- Doppelte Einsätze (C6)
        if exists (select 1 from public.ez_events e
                    where e.group_id = v_group and e.start_date = v_start and e.kind = v_kind
                      and e.forms_id is null and e.cancelled_at is null) then
          v_warnings := v_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
            'message', 'Den Einsatz gibt es schon im Vereins OS (gleiche Gruppe, gleiches Datum, gleiche Art). Zeile übersprungen.');
          c_skipped_existing := c_skipped_existing + 1;
          continue;
        end if;
        select e.id, e.forms_id into v_event, v_merge_fid
          from public.ez_events e
         where e.group_id = v_group and e.start_date = v_start and e.kind = v_kind and e.forms_id is not null
         order by e.created_at, e.id limit 1;
        v_merge := v_event is not null;

        if v_merge then
          v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
            'message', format('Gleicher Einsatz wie ID %s (Gruppe, Datum, Art): Personen dort ergänzt.', v_merge_fid));
        else
          insert into public.ez_events (
            kind, span, group_id, title, organizer_person_id, start_date, start_time, end_date, day_category, location_id,
            remark, client_request_id, created_by, forms_id, settled_outside, remuneration_kind_id)
          values (
            v_kind, v_span, v_group, v_title, v_organizer, v_start, case when v_span = 'multi' then v_time end, v_end, v_day,
            v_location, v_remark, gen_random_uuid(), '00000000-0000-0000-0000-000000000000', v_fid, v_start <= v_settled,
            (select d.kind_id from public.ad_remuneration_defaults d
              where d.event_kind = v_kind::text and d.span = v_span::text and d.valid_from <= v_start
              order by d.valid_from desc limit 1))
          returning id into v_event;
        end if;
        select coalesce(array_agg(a.person_id), '{}') into v_in_event from public.ez_attendances a where a.event_id = v_event;

        -- Trainer:innen: Aktive; nicht gefunden oder mehrdeutig = Fehler (C-3); Rolle aus der Funktion in der Gruppe
        v_problems := '{}';
        for v_name in select btrim(x) from jsonb_array_elements_text(coalesce(v_row -> 'trainers', '[]')) x
                       where btrim(x) <> '' loop
          v_found := public.ez_import_find_active(v_name, v_mapping);
          if cardinality(v_found) <> 1 then
            v_problems := v_problems || format('Trainer:in „%s“ %s', v_name,
              case when cardinality(v_found) = 0 then 'gibt es im Vereins OS nicht (im Ehrenamtsmanagement anlegen oder Zuordnungstabelle)'
                   else 'ist nicht eindeutig (Zuordnungstabelle)' end);
            continue;
          end if;
          v_person := v_found[1];
          if v_person = any (v_in_event) then
            if not v_merge then
              v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
                'message', format('„%s“ steht doppelt in der Zeile, einmal übernommen.', v_name));
            end if;
            continue;
          end if;
          select public.gr_role(p.field_values ->> 'function') into v_fn
            from public.ea_properties p
            join public.ea_property_types t on t.id = p.property_type_id and t.system_key = 'group_function'
           where p.person_id = v_person and p.related_group_id = v_group
             and p.valid_from <= v_start and (p.valid_to is null or p.valid_to >= v_start)
           order by array_position(array['group_lead', 'trainer', 'helper'], public.gr_role(p.field_values ->> 'function'))
           limit 1;
          v_role := case when v_fn = 'helper' then 'helper' else 'trainer' end;
          insert into public.ez_attendances (event_id, person_id, role, status, is_substitute)
          values (v_event, v_person, v_role, 'present', v_fn is null);
          v_in_event := v_in_event || v_person;
          r_attendances := r_attendances + 1;
        end loop;

        -- Kinder (nur Vorname): Zuordnungstabelle, Teilnehmer:innen der Gruppe (Wettkampfbetreuung: aller Gruppen),
        -- sonst ehemalige Teilnehmer:in mit Platzhalter „(ehemalig)“ (C-2, C-8)
        for v_name in select btrim(x) from jsonb_array_elements_text(coalesce(v_row -> 'children', '[]')) x
                       where btrim(x) <> '' loop
          v_key := lower(v_name);
          v_person := null;
          if v_mapping -> 'children' ? (lower(v_group_label) || '|' || v_key) then
            v_person := (v_mapping -> 'children' ->> (lower(v_group_label) || '|' || v_key))::uuid;
            if not exists (select 1 from public.ea_persons pe where pe.id = v_person and pe.kind = 'human') then
              v_problems := v_problems || format('Person-ID für Kind „%s“ in der Zuordnungstabelle gibt es nicht', v_name);
              continue;
            end if;
          else
            select count(distinct pe.id), min(pe.id::text)::uuid into v_count, v_person
              from public.gr_memberships m
              join public.ea_persons pe on pe.id = m.person_id and pe.kind = 'human'
             where (v_kind = 'competition' or m.group_id = v_group)
               and (m.left_on is null or m.left_on >= v_start)
               and (lower(pe.first_name) = v_key or lower(split_part(pe.first_name, ' ', 1)) = v_key
                    or lower(pe.preferred_name) = v_key);
            if v_count > 1 then
              v_problems := v_problems || format('Vorname „%s“ passt zu mehreren Teilnehmer:innen (Zuordnungstabelle)', v_name);
              continue;
            end if;
            if v_count = 0 then
              v_person := coalesce((v_new_formers ->> (v_group::text || '|' || v_key))::uuid,
                                   (v_formers ->> (v_group::text || '|' || v_key))::uuid,
                                   (select f.person_id from public.ez_import_former_persons f
                                     where f.group_id = v_group and f.name_key = v_key));
              if v_person is null then
                insert into public.ea_persons (first_name, last_name, created_in)
                values (v_name, '(ehemalig)', 'script')
                returning id into v_person;
                insert into public.ez_import_former_persons (person_id, group_id, name_key) values (v_person, v_group, v_key);
                v_new_formers := v_new_formers || jsonb_build_object(v_group::text || '|' || v_key, v_person);
                r_formers := r_formers + 1;
                v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
                  'message', format('Ehemalige Teilnehmer:in „%s“ in Gruppe „%s“ angelegt (Nachname „(ehemalig)“).',
                                    v_name, v_group_label));
              end if;
            end if;
          end if;
          if v_person = any (v_in_event) then
            if not v_merge then
              v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
                'message', format('„%s“ steht doppelt in der Zeile, einmal übernommen.', v_name));
            end if;
            continue;
          end if;
          insert into public.ez_attendances (event_id, person_id, role, status)
          values (v_event, v_person, 'participant', 'present');
          v_in_event := v_in_event || v_person;
          r_attendances := r_attendances + 1;
        end loop;

        if cardinality(v_problems) > 0 then
          raise exception '%.', array_to_string(v_problems, '; ') using errcode = 'P0001';
        end if;

        -- R5 nur als Hinweis
        select count(*) filter (where a.role in ('trainer', 'helper')), count(*) filter (where a.role = 'participant')
          into v_trainers, v_participants
          from public.ez_attendances a where a.event_id = v_event;
        if v_trainers = 0 or v_participants = 0 then
          v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
            'message', case when v_trainers = 0 and v_participants = 0 then 'Ohne Trainer:in und ohne Teilnehmer:in.'
                            when v_trainers = 0 then 'Ohne Trainer:in.' else 'Ohne Teilnehmer:in.' end);
        end if;

        -- Zeile erfolgreich
        v_warnings := v_warnings || v_row_warnings;
        v_formers := v_formers || v_new_formers;
        c_formers := c_formers + r_formers;
        c_attendances := c_attendances + r_attendances;
        if v_merge then
          c_merged := c_merged + 1;
        else
          c_events := c_events + 1;
          if v_start <= v_settled then
            c_settled := c_settled + 1;
          end if;
        end if;
      exception when others then
        get stacked diagnostics v_code = message_text;
        v_errors := v_errors || jsonb_build_object('row', v_n, 'forms_id', v_fid, 'message', v_code);
      end;
    end loop;

    if p_dry_run or jsonb_array_length(v_errors) > 0 then
      raise exception 'EZ_IMPORT_ROLLBACK' using errcode = 'P0001';
    end if;
    perform set_config('ez.import', '', true);
    v_written := true;
  exception when sqlstate 'P0001' then
    get stacked diagnostics v_code = message_text;
    if v_code <> 'EZ_IMPORT_ROLLBACK' then
      raise;
    end if;
    v_written := false;
  end;

  return jsonb_build_object(
    'errors', v_errors,
    'warnings', v_warnings,
    'written', v_written,
    'counts', jsonb_build_object(
      'rows', c_rows, 'events', c_events, 'settled_outside', c_settled, 'merged', c_merged,
      'skipped_imported', c_skipped_imported, 'skipped_existing', c_skipped_existing,
      'attendances', c_attendances, 'former_persons', c_formers));
end;
$$;

comment on function public.ez_import_events(jsonb, jsonb, date, boolean) is
  'spec.md EZ v0.8 Abschnitt 7a: Anwesenheiten 2026 aus der Forms-Excel; nur über scripts/ez-import (service_role).';

revoke all on function public.ez_import_events(jsonb, jsonb, date, boolean) from public, anon, authenticated;
grant execute on function public.ez_import_events(jsonb, jsonb, date, boolean) to service_role;
