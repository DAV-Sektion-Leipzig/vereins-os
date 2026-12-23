-- Materialausleihe: Nummer eines Stücks frei wählbar (Product Owner 23.12.2026; ersetzt R10 „nächste Nummer“).
-- Die Nummer ist Text (z. B. „KG-01“, 1–20 Zeichen), wird beim Anlegen je Stück eingegeben und lässt sich ändern.
-- Eindeutig im ganzen Bestand (Groß-/Kleinschreibung egal): geprüft in ma_add_pieces und ma_set_piece_number unter
-- einer Transaktionssperre. Die Datenbank sichert hart nur „eindeutig je Material“, weil Stücke aus der Zeit vor dieser
-- Migration materialübergreifend dieselben Nummern (1, 2, 3 …) haben dürfen, bis sie umbenannt werden.

-- Views hängen an der Spalte und werden unverändert neu angelegt (Stand 20261223000200, 20261225000100)
drop view public.ma_materials_v;
drop view public.ma_pieces_v;

alter table public.ma_pieces
  drop constraint ma_pieces_number_key,
  drop constraint ma_pieces_number_min;
alter table public.ma_pieces alter column number type text using number::text;
alter table public.ma_pieces
  add constraint ma_pieces_number_format check (char_length(number) between 1 and 20 and number = btrim(number));
create unique index ma_pieces_number_key on public.ma_pieces (material_id, lower(number));
create index ma_pieces_number_idx on public.ma_pieces (lower(number));

alter table public.ma_materials
  drop constraint ma_materials_next_number,
  drop column next_piece_number;

create view public.ma_pieces_v
with (security_invoker = true)
as
select p.id, p.material_id, p.size_id, p.number, p.condition, p.condition_changed_at, p.retired_at,
       p.purchased_on, p.last_inspection_on, p.created_at, p.created_by, p.updated_at, p.updated_by,
       s.name as size_name,
       s.sort_order as size_sort,
       n.next_inspection_on,
       case
         when p.condition = 'retired' or m.inspection_interval_months is null then 'none'
         when p.last_inspection_on is null then 'not_inspected'
         when n.next_inspection_on < public.ma_today() then 'overdue'
         when n.next_inspection_on <= public.ma_today() + 30 then 'due_soon'
         else 'none'
       end::public.ma_inspection_hint as inspection_hint,
       p.condition in ('new', 'good', 'used') as is_available,
       p.purchase_price
  from public.ma_pieces p
  join public.ma_materials m on m.id = p.material_id
  left join public.ma_sizes s on s.id = p.size_id
  cross join lateral (
    select case when m.inspection_interval_months is not null and p.last_inspection_on is not null
                then (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date
           end as next_inspection_on
  ) n;

create view public.ma_materials_v
with (security_invoker = true)
as
select m.id, m.category_id, c.name as category_name, m.name, m.description, m.fee_day, m.fee_week, m.deposit,
       m.inspection_interval_months, m.photo_path, m.created_at, m.updated_at,
       coalesce(k.pieces_total, 0) as pieces_total,
       coalesce(k.pieces_in_stock, 0) as pieces_in_stock,
       coalesce(k.pieces_available, 0) as pieces_available,
       coalesce(k.pieces_due_soon, 0) as pieces_due_soon,
       coalesce(k.pieces_overdue, 0) as pieces_overdue,
       coalesce(k.pieces_not_inspected, 0) as pieces_not_inspected,
       coalesce(k.pieces_total, 0) > 0 and coalesce(k.pieces_in_stock, 0) = 0 as all_retired,
       coalesce((
         select jsonb_agg(jsonb_build_object(
                  'id', s.id, 'name', s.name,
                  'in_stock', (select count(*) from public.ma_pieces p
                                where p.size_id = s.id and p.condition <> 'retired'),
                  'available', (select count(*) from public.ma_pieces p
                                 where p.size_id = s.id and p.condition in ('new', 'good', 'used')))
                  order by s.sort_order, lower(s.name))
           from public.ma_sizes s
          where s.material_id = m.id and s.sort_order >= 0
       ), '[]'::jsonb) as sizes
  from public.ma_materials m
  join public.ma_categories c on c.id = m.category_id
  left join lateral (
    select count(*) as pieces_total,
           count(*) filter (where pv.condition <> 'retired') as pieces_in_stock,
           count(*) filter (where pv.is_available) as pieces_available,
           count(*) filter (where pv.inspection_hint = 'due_soon') as pieces_due_soon,
           count(*) filter (where pv.inspection_hint = 'overdue') as pieces_overdue,
           count(*) filter (where pv.inspection_hint = 'not_inspected') as pieces_not_inspected
      from public.ma_pieces_v pv
     where pv.material_id = m.id
  ) k on true;

revoke all on public.ma_pieces_v, public.ma_materials_v from public, anon, authenticated;
grant select on public.ma_pieces_v, public.ma_materials_v to authenticated;

-- Nummern prüfen (intern): gültig, nicht doppelt in der Liste, im Bestand frei. Ruft die Sperre, damit gleichzeitige
-- Aufrufe nacheinander prüfen. Fehler MA_NUMBER_TAKEN mit detail {"number", "material"} (material leer: doppelt in der
-- Liste).
create function public.ma_check_numbers(p_numbers text[], p_except uuid)
returns text[]
language plpgsql
set search_path = ''
as $$
declare
  v_numbers text[];
  v_detail text;
begin
  if p_numbers is null or cardinality(p_numbers) not between 1 and 200
     or exists (select 1 from unnest(p_numbers) x where x is null or char_length(btrim(x)) not between 1 and 20) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  v_numbers := array(select btrim(x) from unnest(p_numbers) with ordinality as u(x, o) order by o);

  select json_build_object('number', min(x), 'material', null)::text into v_detail
    from unnest(v_numbers) x
   group by lower(x)
  having count(*) > 1
   limit 1;
  if v_detail is not null then
    raise exception 'MA_NUMBER_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;

  perform pg_advisory_xact_lock(hashtext('ma_piece_number'));
  select json_build_object('number', p.number, 'material', m.name)::text into v_detail
    from public.ma_pieces p
    join public.ma_materials m on m.id = p.material_id
   where lower(p.number) = any (array(select lower(x) from unnest(v_numbers) x))
     and p.id is distinct from p_except
   order by lower(p.number)
   limit 1;
  if v_detail is not null then
    raise exception 'MA_NUMBER_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;
  return v_numbers;
end;
$$;

revoke all on function public.ma_check_numbers(text[], uuid) from public, anon, authenticated;

-- Stücke ergänzen: Nummern statt Anzahl. Alte Signatur zuerst löschen, sonst sind Aufrufe mehrdeutig.
drop function public.ma_add_pieces(uuid, uuid, int, numeric);

create function public.ma_add_pieces(p_material uuid, p_size uuid, p_numbers text[], p_purchase_price numeric default null)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numbers text[];
begin
  perform public.ma_require('edit');
  if not public.ma_amount_ok(p_purchase_price) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  perform 1 from public.ma_materials where id = p_material for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_size is not null and not exists (select 1 from public.ma_sizes s
                                         where s.id = p_size and s.material_id = p_material and s.sort_order >= 0) then
    raise exception 'MA_SIZE_REQUIRED' using errcode = 'P0001';
  end if;
  v_numbers := public.ma_check_numbers(p_numbers, null);

  with neu as (
    insert into public.ma_pieces (material_id, size_id, number, purchase_price)
    select p_material, p_size, x, p_purchase_price from unnest(v_numbers) x
    returning id
  )
  insert into public.ma_piece_conditions (piece_id, condition)
  select id, 'new' from neu;

  return v_numbers;
end;
$$;

-- Nummer eines Stücks ändern (auch ausgesonderte Stücke)
create function public.ma_set_piece_number(p_piece uuid, p_number text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numbers text[];
begin
  perform public.ma_require('edit');
  perform 1 from public.ma_pieces where id = p_piece for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  v_numbers := public.ma_check_numbers(array[p_number], p_piece);
  update public.ma_pieces set number = v_numbers[1] where id = p_piece;
  return v_numbers[1];
end;
$$;

-- Material speichern: p_sizes je Eintrag "numbers" (Liste der Nummern neuer Stücke) statt "add_count"; beim Anlegen
-- je Größe bzw. ohne Größen mindestens eine Nummer (MA_COUNT_REQUIRED).
create or replace function public.ma_save_material(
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
                 or e ? 'add_count'
                 or (e ? 'numbers' and jsonb_typeof(e -> 'numbers') not in ('array', 'null'))
                 or case when jsonb_typeof(e -> 'numbers') = 'array' then jsonb_array_length(e -> 'numbers') else 0 end > 200
                 or not public.ma_amount_ok((e ->> 'purchase_price')::numeric)) then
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
                   where (case when jsonb_typeof(e -> 'numbers') = 'array' then jsonb_array_length(e -> 'numbers') else 0 end) < 1)
    then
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
    if jsonb_typeof(v_entry -> 'numbers') = 'array' then
      if jsonb_array_length(v_entry -> 'numbers') > 0 then
        perform public.ma_add_pieces(v_id, case when v_with_sizes then v_keep[v_pos] end,
                                     array(select jsonb_array_elements_text(v_entry -> 'numbers')),
                                     (v_entry ->> 'purchase_price')::numeric);
      end if;
    end if;
  end loop;

  return v_id;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_add_pieces(uuid, uuid, text[], numeric) from public, anon, authenticated;
revoke all on function public.ma_set_piece_number(uuid, text) from public, anon, authenticated;
grant execute on function public.ma_add_pieces(uuid, uuid, text[], numeric) to authenticated;
grant execute on function public.ma_set_piece_number(uuid, text) to authenticated;
