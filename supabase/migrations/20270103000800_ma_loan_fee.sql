-- Materialausleihe: eine Ausleihgebühr für 3 Wochen statt Gebühr je Tag und je Woche (Product Owner 25.12.2026,
-- Preisliste Materialausleihe Stand 01.01.2026; specs/ma-materialausleihe/01-erhebung.md R5, R34).
-- Alte Beträge werden nicht umgerechnet: loan_fee ist bei vorhandenem Material leer, bis der Betrag nach der Preisliste
-- eingetragen ist. ma_save_material verlangt ihn ab jetzt.
-- fee_day und fee_week bleiben ungenutzt in der Tabelle, damit keine Daten verloren gehen; eine spätere Migration
-- entfernt sie.

alter table public.ma_materials
  add column loan_fee numeric(8, 2),
  alter column fee_day drop not null,
  alter column fee_week drop not null,
  add constraint ma_materials_loan_fee check (loan_fee is null or loan_fee >= 0);

comment on column public.ma_materials.loan_fee is 'Ausleihgebühr für 3 Wochen; leer = noch nicht eingetragen';
comment on column public.ma_materials.fee_day is 'ungenutzt seit 25.12.2026, ersetzt durch loan_fee';
comment on column public.ma_materials.fee_week is 'ungenutzt seit 25.12.2026, ersetzt durch loan_fee';

drop view public.ma_materials_v;

create view public.ma_materials_v
with (security_invoker = true)
as
select m.id, m.category_id, c.name as category_name, m.name, m.description, m.loan_fee, m.deposit,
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

revoke all on public.ma_materials_v from public, anon, authenticated;
grant select on public.ma_materials_v to authenticated;

-- Neue Parameterliste, deshalb löschen und neu anlegen; sonst unverändert gegenüber 20261229000100.
drop function public.ma_save_material(uuid, uuid, text, text, numeric, numeric, numeric, int, jsonb);

create function public.ma_save_material(
  p_id uuid, p_category uuid, p_name text, p_description text, p_loan_fee numeric,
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
     or p_loan_fee is null
     or not public.ma_amount_ok(p_loan_fee)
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
    insert into public.ma_materials (category_id, name, description, loan_fee, deposit,
                                     inspection_interval_months)
    values (p_category, v_name, v_description, p_loan_fee, p_deposit, p_interval)
    returning id into v_id;
    v_had_sizes := false;
  else
    select m.id into v_id from public.ma_materials m where m.id = p_id for update;
    if v_id is null then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
    update public.ma_materials
       set category_id = p_category, name = v_name, description = v_description, loan_fee = p_loan_fee,
           deposit = p_deposit, inspection_interval_months = p_interval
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

revoke all on function public.ma_save_material(uuid, uuid, text, text, numeric, numeric, int, jsonb) from public, anon, authenticated;
grant execute on function public.ma_save_material(uuid, uuid, text, text, numeric, numeric, int, jsonb) to authenticated;
