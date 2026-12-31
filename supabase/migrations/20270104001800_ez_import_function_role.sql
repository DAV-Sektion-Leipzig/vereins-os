-- EZ spec.md v0.10 Abschnitt 7a (Product Owner 31.12.2026): Rolle beim Import ohne am Datum gültige Funktion.
-- 1. Es zählt die zeitlich nächste Funktion der Person in dieser Gruppe; Vertretung nur, wer dort nie eine Funktion hatte.
-- 2. Der Prüfbericht nennt jede Vertretung einmal je Gruppe und Person.
-- Sonst unverändert gegenüber 20270104001700_ez_import_timeout.sql.

create or replace function public.ez_import_events(p_rows jsonb, p_mapping jsonb, p_settled_until date, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '90s'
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
  v_open boolean;
  -- gefundene Aktive je Name: dieselben Namen stehen in vielen Zeilen
  v_active jsonb := '{}';
  v_trainers int;
  v_participants int;
  v_code text;
  -- Werte einer Zeile: erst nach erfolgreicher Zeile übernommen, weil Variablen beim Zurücknehmen ihren Wert behalten
  v_row_warnings jsonb;
  v_formers jsonb := '{}';
  v_new_formers jsonb;
  -- Vertretungen: Hinweis je Gruppe und Person nur einmal
  v_substitutes jsonb := '{}';
  v_new_substitutes jsonb;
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
      v_new_substitutes := '{}';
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

        -- Kinder aus allen Gruppen: Wettkampfbetreuung und Gruppen ohne eigene Teilnehmer:innen (Kader, „ohne feste Gruppe“)
        v_open := v_kind = 'competition' or coalesce(v_mapping -> 'open_groups', '[]') ? lower(v_group_label);

        -- Ort (nur Training), Dauer, Titel. Ein fehlender Ort bricht nicht sofort ab, damit der Bericht auch die Personen nennt
        v_problems := '{}';
        v_location := null;
        v_day := null;
        v_title := null;
        v_remark := nullif(btrim(coalesce(v_row ->> 'remark', '')), '');
        if v_kind = 'training' then
          v_label := nullif(btrim(coalesce(v_row ->> 'location', '')), '');
          v_target := btrim(coalesce(v_mapping -> 'locations' ->> lower(v_label), v_label));
          select count(*), min(l.id::text)::uuid into v_count, v_location
            from public.ad_locations l where lower(btrim(l.name)) = lower(v_target);
          if v_label is null then
            v_problems := v_problems || 'Ort fehlt'::text;
          elsif v_count = 0 then
            v_problems := v_problems || format('Ort „%s“ nicht gefunden (Zuordnungstabelle ergänzen)', v_label);
          elsif v_count > 1 then
            v_problems := v_problems || format('Ort „%s“ ist nicht eindeutig (Zuordnungstabelle ergänzen)', v_label);
          end if;
          -- Platzhalter nur, um die Personen noch zu prüfen: Die Zeile wird am Ende mit v_problems zurückgenommen
          if cardinality(v_problems) > 0 then
            select l.id into v_location from public.ad_locations l order by l.id limit 1;
            if v_location is null then
              raise exception '%.', array_to_string(v_problems, '; ') using errcode = 'P0001';
            end if;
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
            if not v_active ? v_name then
              v_active := v_active || jsonb_build_object(v_name, to_jsonb(public.ez_import_find_active(v_name, v_mapping)));
            end if;
            v_found := array(select x::uuid from jsonb_array_elements_text(v_active -> v_name) x);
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
        for v_name in select btrim(x) from jsonb_array_elements_text(coalesce(v_row -> 'trainers', '[]')) x
                       where btrim(x) <> '' loop
          if not v_active ? v_name then
            v_active := v_active || jsonb_build_object(v_name, to_jsonb(public.ez_import_find_active(v_name, v_mapping)));
          end if;
          v_found := array(select x::uuid from jsonb_array_elements_text(v_active -> v_name) x);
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
           -- am Datum gültige Funktion, sonst die zeitlich nächste in dieser Gruppe (v0.10)
           order by greatest(p.valid_from - v_start, v_start - p.valid_to, 0),
                    array_position(array['group_lead', 'trainer', 'helper'], public.gr_role(p.field_values ->> 'function'))
           limit 1;
          v_role := case when v_fn = 'helper' then 'helper' else 'trainer' end;
          insert into public.ez_attendances (event_id, person_id, role, status, is_substitute)
          values (v_event, v_person, v_role, 'present', v_fn is null);
          v_key := v_group::text || '|' || v_person::text;
          if v_fn is null and not (v_substitutes || v_new_substitutes) ? v_key then
            v_new_substitutes := v_new_substitutes || jsonb_build_object(v_key, true);
            v_row_warnings := v_row_warnings || jsonb_build_object('row', v_n, 'forms_id', v_fid,
              'message', format('„%s“ hat keine Funktion in Gruppe „%s“ und wird dort als Trainer:in in Vertretung übernommen.',
                                v_name, v_group_label));
          end if;
          v_in_event := v_in_event || v_person;
          r_attendances := r_attendances + 1;
        end loop;

        -- Kinder (nur Vorname): Zuordnungstabelle, Teilnehmer:innen der Gruppe (v_open: aller Gruppen),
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
             where (v_open or m.group_id = v_group)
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
        v_substitutes := v_substitutes || v_new_substitutes;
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
  'spec.md EZ v0.10 Abschnitt 7a: Anwesenheiten 2025 und 2026 aus der Forms-Excel; nur über scripts/ez-import (service_role).';

revoke all on function public.ez_import_events(jsonb, jsonb, date, boolean) from public, anon, authenticated;
grant execute on function public.ez_import_events(jsonb, jsonb, date, boolean) to service_role;

notify pgrst, 'reload schema';
