-- Materialausleihe (spec.md MA v0.2, T3; Abschnitt 2.3, Regeln R8–R18; Annahmen A1, A3, A6, A7, A11, A12):
-- Pflege nur über Funktionen. Alle security definer mit Rechteprüfung im Rumpf; Fehler als P0001 mit Code MA_….

-- Rechteprüfung
create function public.ma_require(p_min public.ad_level)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_has_level('MA', p_min) then
    raise exception 'MA_FORBIDDEN' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.ma_require(public.ad_level) from public, anon, authenticated;

-- Betrag: ≥ 0, höchstens zwei Nachkommastellen (R8)
create function public.ma_amount_ok(p_value numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_value is null or (p_value >= 0 and p_value * 100 = trunc(p_value * 100) and p_value < 1000000);
$$;

revoke all on function public.ma_amount_ok(numeric) from public, anon, authenticated;

-- Kategorie anlegen oder umbenennen
create function public.ma_save_category(p_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  perform public.ma_require('edit');
  if char_length(v_name) not between 1 and 60 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ma_categories c
              where lower(btrim(c.name)) = lower(v_name) and c.id is distinct from p_id) then
    raise exception 'MA_NAME_TAKEN' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.ma_categories (name) values (v_name) returning id into v_id;
  else
    update public.ma_categories set name = v_name where id = p_id returning id into v_id;
    if v_id is null then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;
  return v_id;
end;
$$;

-- Kategorie löschen, nur ohne Material (R18)
create function public.ma_delete_category(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  if exists (select 1 from public.ma_materials m where m.category_id = p_id) then
    raise exception 'MA_CATEGORY_IN_USE' using errcode = 'P0001';
  end if;
  delete from public.ma_categories where id = p_id;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

-- Stücke anlegen (R10): Nummern lückenlos aus next_piece_number, Zustand „neu“ mit Verlaufseintrag
create function public.ma_add_pieces(p_material uuid, p_size uuid, p_count int)
returns int[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start int;
  v_numbers int[];
begin
  perform public.ma_require('edit');
  if p_count is null or p_count not between 1 and 200 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  select next_piece_number into v_start from public.ma_materials where id = p_material for update;
  if v_start is null then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_size is not null and not exists (select 1 from public.ma_sizes s
                                         where s.id = p_size and s.material_id = p_material and s.sort_order >= 0) then
    raise exception 'MA_SIZE_REQUIRED' using errcode = 'P0001';
  end if;

  with neu as (
    insert into public.ma_pieces (material_id, size_id, number)
    select p_material, p_size, g from generate_series(v_start, v_start + p_count - 1) g
    returning id, number
  ), verlauf as (
    insert into public.ma_piece_conditions (piece_id, condition)
    select id, 'new' from neu
  )
  select array_agg(number order by number) into v_numbers from neu;

  update public.ma_materials set next_piece_number = v_start + p_count where id = p_material;
  return v_numbers;
end;
$$;

-- Material anlegen oder ändern, inkl. Größen und neuer Stücke (R8, R9, R10, A12).
-- p_sizes: [{"id": uuid?, "name": text|null, "add_count": int}]; ohne Größen genau ein Eintrag mit name = null
-- (beim Ändern auch leer). Reihenfolge der Liste = Reihenfolge der Größen.
create function public.ma_save_material(
  p_id uuid, p_category uuid, p_name text, p_description text, p_fee_day numeric, p_fee_week numeric,
  p_deposit numeric, p_interval int, p_sizes jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_sizes jsonb := coalesce(p_sizes, '[]'::jsonb);
  v_with_sizes boolean;
  v_had_sizes boolean;
  v_id uuid;
  v_entry jsonb;
  v_pos int;
  v_size_id uuid;
  v_size_name text;
  v_count int;
  v_keep uuid[] := '{}';
  v_old record;
begin
  perform public.ma_require('edit');

  -- Prüfungen der Angaben (R8)
  if char_length(v_name) not between 1 and 80
     or (v_description is not null and char_length(v_description) > 1000)
     or p_fee_day is null or p_fee_week is null
     or not public.ma_amount_ok(p_fee_day) or not public.ma_amount_ok(p_fee_week)
     or not public.ma_amount_ok(p_deposit)
     or (p_interval is not null and p_interval not between 1 and 120)
     or jsonb_typeof(v_sizes) <> 'array' then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.ma_categories c where c.id = p_category) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ma_materials m
              where m.category_id = p_category and lower(btrim(m.name)) = lower(v_name)
                and m.id is distinct from p_id) then
    raise exception 'MA_NAME_TAKEN' using errcode = 'P0001';
  end if;

  -- Größen der Liste prüfen
  v_with_sizes := exists (select 1 from jsonb_array_elements(v_sizes) e
                           where nullif(btrim(coalesce(e ->> 'name', '')), '') is not null);
  if v_with_sizes and exists (select 1 from jsonb_array_elements(v_sizes) e
                               where nullif(btrim(coalesce(e ->> 'name', '')), '') is null) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if not v_with_sizes and jsonb_array_length(v_sizes) > 1 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(v_sizes) e
              where char_length(btrim(coalesce(e ->> 'name', 'x'))) > 20
                 or coalesce((e ->> 'add_count')::int, 0) not between 0 and 200) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if (select count(distinct lower(btrim(e ->> 'name'))) from jsonb_array_elements(v_sizes) e where v_with_sizes)
     <> (case when v_with_sizes then jsonb_array_length(v_sizes) else 0 end) then
    raise exception 'MA_NAME_TAKEN' using errcode = 'P0001';
  end if;

  if p_id is null then
    -- Anlegen: jede Größe bzw. die Anzahl ohne Größen mindestens 1
    if jsonb_array_length(v_sizes) = 0
       or exists (select 1 from jsonb_array_elements(v_sizes) e
                   where coalesce((e ->> 'add_count')::int, 0) < 1) then
      raise exception 'MA_COUNT_REQUIRED' using errcode = 'P0001';
    end if;
    insert into public.ma_materials (category_id, name, description, fee_day, fee_week, deposit,
                                     inspection_interval_months)
    values (p_category, v_name, v_description, p_fee_day, p_fee_week, p_deposit, p_interval)
    returning id into v_id;
    v_had_sizes := false;
  else
    select m.id into v_id from public.ma_materials m where m.id = p_id for update;
    if v_id is null then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
    update public.ma_materials
       set category_id = p_category, name = v_name, description = v_description, fee_day = p_fee_day,
           fee_week = p_fee_week, deposit = p_deposit, inspection_interval_months = p_interval
     where id = v_id;
    v_had_sizes := exists (select 1 from public.ma_sizes s where s.material_id = v_id and s.sort_order >= 0);
    -- Wechsel ohne → mit Größen nur ohne Stücke im Bestand (A12)
    if v_with_sizes and not v_had_sizes
       and exists (select 1 from public.ma_pieces p where p.material_id = v_id and p.condition <> 'retired') then
      raise exception 'MA_SIZES_LOCKED' using errcode = 'P0001';
    end if;
  end if;

  if v_with_sizes then
    -- Größen anlegen, umbenennen, sortieren
    for v_entry, v_pos in select e, o from jsonb_array_elements(v_sizes) with ordinality as x(e, o) loop
      v_size_name := btrim(v_entry ->> 'name');
      v_size_id := nullif(v_entry ->> 'id', '')::uuid;
      if v_size_id is not null then
        if not exists (select 1 from public.ma_sizes s where s.id = v_size_id and s.material_id = v_id) then
          raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
        end if;
      else
        -- ausgeblendete Größe gleichen Namens wieder verwenden
        select s.id into v_size_id from public.ma_sizes s
         where s.material_id = v_id and lower(btrim(s.name)) = lower(v_size_name);
      end if;
      if exists (select 1 from public.ma_sizes s
                  where s.material_id = v_id and lower(btrim(s.name)) = lower(v_size_name)
                    and s.id is distinct from v_size_id) then
        raise exception 'MA_NAME_TAKEN' using errcode = 'P0001';
      end if;
      if v_size_id is null then
        insert into public.ma_sizes (material_id, name, sort_order) values (v_id, v_size_name, v_pos - 1)
        returning id into v_size_id;
      else
        update public.ma_sizes set name = v_size_name, sort_order = v_pos - 1 where id = v_size_id;
      end if;
      v_keep := v_keep || v_size_id;
    end loop;
  end if;

  -- Größen, die nicht mehr in der Liste stehen: mit Stücken im Bestand nicht entfernbar; mit ausgesonderten Stücken
  -- ausblenden, sonst löschen
  if p_id is not null then
    for v_old in select s.id from public.ma_sizes s
                  where s.material_id = v_id and s.sort_order >= 0 and not (s.id = any (v_keep)) loop
      if exists (select 1 from public.ma_pieces p where p.size_id = v_old.id and p.condition <> 'retired') then
        raise exception 'MA_SIZE_IN_USE' using errcode = 'P0001';
      elsif exists (select 1 from public.ma_pieces p where p.size_id = v_old.id) then
        update public.ma_sizes set sort_order = -1 where id = v_old.id;
      else
        delete from public.ma_sizes where id = v_old.id;
      end if;
    end loop;
  end if;

  -- Neue Stücke
  for v_entry, v_pos in select e, o from jsonb_array_elements(v_sizes) with ordinality as x(e, o) loop
    v_count := coalesce((v_entry ->> 'add_count')::int, 0);
    if v_count > 0 then
      perform public.ma_add_pieces(v_id, case when v_with_sizes then v_keep[v_pos] end, v_count);
    end if;
  end loop;

  return v_id;
end;
$$;

-- Foto setzen oder entfernen (R15); gibt den alten Pfad zurück, damit die Oberfläche die Datei löscht
create function public.ma_set_photo(p_material uuid, p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_path text := nullif(btrim(coalesce(p_path, '')), '');
begin
  perform public.ma_require('edit');
  if v_path is not null and (left(v_path, 37) <> p_material::text || '/' or char_length(v_path) > 200
                             or v_path ~ '\.\.') then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  select photo_path into v_old from public.ma_materials where id = p_material for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  update public.ma_materials set photo_path = v_path where id = p_material;
  return v_old;
end;
$$;

-- Zustand ändern, aussondern, zurückholen (R12, A3); Stücke eines Materials
create function public.ma_set_condition(p_pieces uuid[], p_condition public.ma_condition, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_count int;
  v_materials int;
  v_piece record;
begin
  perform public.ma_require('edit');
  if p_condition is null or p_pieces is null or cardinality(p_pieces) = 0
     or (v_note is not null and char_length(v_note) > 500) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  select count(*), count(distinct material_id) into v_count, v_materials
    from public.ma_pieces where id = any (p_pieces);
  if v_count <> cardinality(array(select distinct unnest(p_pieces))) or v_materials <> 1 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_condition in ('defective', 'retired') and v_note is null then
    raise exception 'MA_NOTE_REQUIRED' using errcode = 'P0001';
  end if;

  for v_piece in select id, condition from public.ma_pieces where id = any (p_pieces) order by number for update loop
    continue when v_piece.condition = p_condition;
    if v_piece.condition = 'retired' then
      -- zurückholen nur mit verwalten, Bemerkung Pflicht
      if not public.ad_has_level('MA', 'manage') then
        raise exception 'MA_RETIRED_LOCKED' using errcode = 'P0001';
      end if;
      if v_note is null then
        raise exception 'MA_NOTE_REQUIRED' using errcode = 'P0001';
      end if;
    end if;
    update public.ma_pieces
       set condition = p_condition,
           condition_changed_at = now(),
           retired_at = case when p_condition = 'retired' then now() end
     where id = v_piece.id;
    insert into public.ma_piece_conditions (piece_id, condition, note) values (v_piece.id, p_condition, v_note);
  end loop;
end;
$$;

-- Anschaffung und letzte Prüfung für mehrere Stücke (R13); ausgesonderte werden übersprungen
create function public.ma_set_dates(p_pieces uuid[], p_purchased_on date, p_last_inspection_on date,
                                    p_set_purchase boolean, p_set_inspection boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  if p_pieces is null or cardinality(p_pieces) = 0
     or (select count(*) from public.ma_pieces where id = any (p_pieces))
        <> cardinality(array(select distinct unnest(p_pieces))) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if (coalesce(p_set_purchase, false) and p_purchased_on > public.ma_today())
     or (coalesce(p_set_inspection, false) and p_last_inspection_on > public.ma_today()) then
    raise exception 'MA_DATE_FUTURE' using errcode = 'P0001';
  end if;
  update public.ma_pieces
     set purchased_on = case when coalesce(p_set_purchase, false) then p_purchased_on else purchased_on end,
         last_inspection_on = case when coalesce(p_set_inspection, false) then p_last_inspection_on
                                   else last_inspection_on end
   where id = any (p_pieces)
     and condition <> 'retired';
end;
$$;

-- Zusatzfeld anlegen, umbenennen, sortieren (R14); Art gesperrt bei Werten (Trigger, A7)
create function public.ma_save_field(p_id uuid, p_material uuid, p_name text, p_type public.ma_field_type,
                                     p_sort int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
  v_material uuid;
begin
  perform public.ma_require('edit');
  if char_length(v_name) not between 1 and 40 or p_type is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_id is null then
    v_material := p_material;
    if not exists (select 1 from public.ma_materials m where m.id = v_material) then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
  else
    select f.material_id into v_material from public.ma_fields f where f.id = p_id;
    if v_material is null then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;
  if exists (select 1 from public.ma_fields f
              where f.material_id = v_material and lower(btrim(f.name)) = lower(v_name) and f.id is distinct from p_id) then
    raise exception 'MA_NAME_TAKEN' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.ma_fields (material_id, name, field_type, sort_order)
    values (v_material, v_name, p_type,
            coalesce(p_sort, (select coalesce(max(sort_order) + 1, 0) from public.ma_fields where material_id = v_material)))
    returning id into v_id;
  else
    update public.ma_fields
       set name = v_name, field_type = p_type, sort_order = coalesce(p_sort, sort_order)
     where id = p_id
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Zusatzfeld mit allen Werten löschen
create function public.ma_delete_field(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  delete from public.ma_fields where id = p_id;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

-- Wert eines Zusatzfelds am Stück (R7): Text bis 200 Zeichen, Datum YYYY-MM-DD, Zahl mit Punkt; leer löscht
create function public.ma_set_field_value(p_piece uuid, p_field uuid, p_value text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.ma_field_type;
  v_value text := nullif(btrim(coalesce(p_value, '')), '');
  v_date date;
  v_number numeric;
begin
  perform public.ma_require('edit');
  select f.field_type into v_type
    from public.ma_fields f
    join public.ma_pieces p on p.material_id = f.material_id
   where f.id = p_field and p.id = p_piece;
  if v_type is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;

  if v_value is null then
    delete from public.ma_field_values where piece_id = p_piece and field_id = p_field;
    return;
  end if;

  if v_type = 'text' then
    if char_length(v_value) > 200 then
      raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
    end if;
  elsif v_type = 'date' then
    if v_value !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
    end if;
    begin
      v_date := v_value::date;
    exception when others then
      raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
    end;
  else
    if v_value !~ '^-?\d{1,12}(\.\d{1,6})?$' then
      raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
    end if;
    v_number := v_value::numeric;
  end if;

  insert into public.ma_field_values (piece_id, field_id, value_text, value_date, value_number)
  values (p_piece, p_field,
          case when v_type = 'text' then v_value end, v_date, v_number)
  on conflict (piece_id, field_id) do update
     set value_text = excluded.value_text, value_date = excluded.value_date, value_number = excluded.value_number;
end;
$$;

-- Material mit allem löschen, nur verwalten (R18, A1); gibt den Foto-Pfad zurück
create function public.ma_delete_material(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  perform public.ma_require('manage');
  select photo_path into v_path from public.ma_materials where id = p_id for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  delete from public.ma_pieces where material_id = p_id;
  delete from public.ma_materials where id = p_id;
  return v_path;
end;
$$;

-- Verlauf eines Stücks mit Anzeigename der erfassenden Person (A11); leer ohne Recht
create function public.ma_piece_history(p_piece uuid)
returns table (condition public.ma_condition, note text, recorded_at timestamptz, recorded_by_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_has_level('MA', 'read') then
    return;
  end if;
  return query
  select h.condition, h.note, h.recorded_at,
         coalesce((select coalesce(nullif(btrim(pe.preferred_name), ''), pe.first_name) || ' ' || pe.last_name
                     from public.ad_accesses a
                     join public.ea_persons pe on pe.id = a.person_id
                    where a.auth_user_id = h.recorded_by
                    limit 1), 'unbekannt')
    from public.ma_piece_conditions h
   where h.piece_id = p_piece
   order by h.recorded_at desc, h.id desc;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_save_category(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_delete_category(uuid) from public, anon, authenticated;
revoke all on function public.ma_add_pieces(uuid, uuid, int) from public, anon, authenticated;
revoke all on function public.ma_save_material(uuid, uuid, text, text, numeric, numeric, numeric, int, jsonb)
  from public, anon, authenticated;
revoke all on function public.ma_set_photo(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_set_condition(uuid[], public.ma_condition, text) from public, anon, authenticated;
revoke all on function public.ma_set_dates(uuid[], date, date, boolean, boolean) from public, anon, authenticated;
revoke all on function public.ma_save_field(uuid, uuid, text, public.ma_field_type, int)
  from public, anon, authenticated;
revoke all on function public.ma_delete_field(uuid) from public, anon, authenticated;
revoke all on function public.ma_set_field_value(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.ma_delete_material(uuid) from public, anon, authenticated;
revoke all on function public.ma_piece_history(uuid) from public, anon, authenticated;

grant execute on function public.ma_save_category(uuid, text) to authenticated;
grant execute on function public.ma_delete_category(uuid) to authenticated;
grant execute on function public.ma_add_pieces(uuid, uuid, int) to authenticated;
grant execute on function public.ma_save_material(uuid, uuid, text, text, numeric, numeric, numeric, int, jsonb)
  to authenticated;
grant execute on function public.ma_set_photo(uuid, text) to authenticated;
grant execute on function public.ma_set_condition(uuid[], public.ma_condition, text) to authenticated;
grant execute on function public.ma_set_dates(uuid[], date, date, boolean, boolean) to authenticated;
grant execute on function public.ma_save_field(uuid, uuid, text, public.ma_field_type, int) to authenticated;
grant execute on function public.ma_delete_field(uuid) to authenticated;
grant execute on function public.ma_set_field_value(uuid, uuid, text) to authenticated;
grant execute on function public.ma_delete_material(uuid) to authenticated;
grant execute on function public.ma_piece_history(uuid) to authenticated;
