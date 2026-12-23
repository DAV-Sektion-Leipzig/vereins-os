-- Materialausleihe Iteration 1a (spec.md MA v0.5 Teil B, B-T2; Abschnitt B2.3, Regeln R19–R32; plan.md P17, P19, P20):
-- Ausleihen anlegen, ändern, absagen; Belegung, Hinweise, Anschaffungspreis, Zählung. Alle security definer mit
-- Rechteprüfung im Rumpf; Fehler als P0001 mit Code MA_…, Einzelheiten zu einem Stück als JSON in detail.

-- Hilfsfunktionen (nicht aufrufbar für Nutzer:innen) -----------------------------------------------------------------

-- Belegter Zeitraum einer Ausleihe, wie in der Ausschlussbedingung ma_loan_pieces_no_overlap
create function public.ma_loan_range(p_starts date, p_ends date)
returns daterange
language sql
immutable
set search_path = ''
as $$
  select daterange(p_starts, greatest(p_ends, p_starts + 1), '[)');
$$;

-- Anzeigename einer Person: Rufname, sonst Vorname, und Nachname
create function public.ma_person_name(p_person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(pe.preferred_name), ''), pe.first_name) || ' ' || pe.last_name
    from public.ea_persons pe
   where pe.id = p_person;
$$;

-- Anzeigename der Ausleihenden; „unkenntlich“ nach der Löschung (R24)
create function public.ma_borrower_label(p_loan uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(case when l.anonymized_at is not null then null
                       when l.borrower_kind = 'active' then public.ma_person_name(l.person_id)
                       else l.borrower_name end, 'unkenntlich')
    from public.ma_loans l
   where l.id = p_loan;
$$;

revoke all on function public.ma_loan_range(date, date) from public, anon, authenticated;
revoke all on function public.ma_person_name(uuid) from public, anon, authenticated;
revoke all on function public.ma_borrower_label(uuid) from public, anon, authenticated;

-- Auswahl der Aktiven (R30, A17): nur Name und heute gültige Funktionen bzw. Ämter
create function public.ma_active_persons(p_search text)
returns table (person_id uuid, display_name text, functions text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := lower(btrim(regexp_replace(coalesce(p_search, ''), '\s+', ' ', 'g')));
begin
  perform public.ma_require('edit');
  if char_length(v_search) < 2 then
    return;
  end if;
  return query
  select pe.id,
         public.ma_person_name(pe.id),
         (select string_agg(x.v, ', ' order by x.v)
            from (select distinct coalesce(pr.field_values ->> 'function', pr.field_values ->> 'position') as v
                    from public.ea_properties pr
                    join public.ea_property_types t on t.id = pr.property_type_id
                   where pr.person_id = pe.id
                     and t.system_key in ('function', 'position')
                     and pr.valid_from <= public.ma_today()
                     and (pr.valid_to is null or pr.valid_to >= public.ma_today())) x
           where x.v is not null)
    from public.ea_persons pe
   where pe.kind = 'human'
     and pe.volunteer_status = 'active'
     and (position(v_search in lower(pe.first_name || ' ' || pe.last_name)) > 0
          or position(v_search in lower(public.ma_person_name(pe.id))) > 0)
   order by lower(pe.last_name), lower(pe.first_name), pe.id
   limit 20;
end;
$$;

-- Ausleihe anlegen (p_id null) oder ändern (R19–R23, R27, R28)
create function public.ma_save_loan(
  p_id uuid, p_kind public.ma_borrower_kind, p_person uuid, p_name text, p_email text, p_starts date, p_ends date,
  p_pieces uuid[], p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_pieces uuid[] := array(select distinct x from unnest(p_pieces) x where x is not null order by x);
  v_kept uuid[] := '{}';
  v_old public.ma_loans;
  v_id uuid;
  v_detail text;
begin
  perform public.ma_require('edit');

  if p_id is not null then
    select * into v_old from public.ma_loans l where l.id = p_id for update;
    if not found then
      raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
    end if;
    if v_old.status <> 'reserved' or v_old.ends_on < public.ma_today() then
      raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
    end if;
    v_kept := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id);
  end if;

  -- Für wen (R23, R30)
  if p_kind is null
     or (p_kind = 'active' and p_person is null)
     or (p_kind = 'member' and (v_name is null or v_email is null)) then
    raise exception 'MA_BORROWER_REQUIRED' using errcode = 'P0001';
  end if;
  if p_kind = 'member' then
    if char_length(v_name) > 120 then
      raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
    end if;
    if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
      raise exception 'MA_EMAIL_INVALID' using errcode = 'P0001';
    end if;
  elsif not exists (select 1 from public.ea_persons pe
                     where pe.id = p_person and pe.kind = 'human' and pe.volunteer_status = 'active') then
    raise exception 'MA_PERSON_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  -- Wann (R19, A18)
  if p_starts is null or p_ends is null or char_length(coalesce(v_note, '')) > 500 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_ends < p_starts then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
  if p_starts < public.ma_today() and (p_id is null or p_starts <> v_old.starts_on) then
    raise exception 'MA_DATE_PAST' using errcode = 'P0001';
  end if;

  -- Was (R20): Stücke in fester Reihenfolge sperren, damit gleichzeitige Aufrufe nacheinander prüfen
  if cardinality(v_pieces) = 0 then
    raise exception 'MA_PIECES_REQUIRED' using errcode = 'P0001';
  end if;
  perform 1 from public.ma_pieces p where p.id = any (v_pieces) order by p.id for update;
  if (select count(*) from public.ma_pieces p where p.id = any (v_pieces)) <> cardinality(v_pieces) then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  select json_build_object('material', m.name, 'number', p.number)::text into v_detail
    from public.ma_pieces p
    join public.ma_materials m on m.id = p.material_id
   where p.id = any (v_pieces)
     and not (p.id = any (v_kept))
     and p.condition in ('defective', 'retired')
   order by lower(m.name), p.number
   limit 1;
  if v_detail is not null then
    raise exception 'MA_PIECE_UNAVAILABLE' using errcode = 'P0001', detail = v_detail;
  end if;

  -- Belegt (R21, R27)
  v_detail := public.ma_taken_detail(v_pieces, p_starts, p_ends, p_id);
  if v_detail is not null then
    raise exception 'MA_PIECE_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;

  if p_id is null then
    insert into public.ma_loans (borrower_kind, person_id, borrower_name, borrower_email, starts_on, ends_on, note)
    values (p_kind, case when p_kind = 'active' then p_person end, case when p_kind = 'member' then v_name end,
            case when p_kind = 'member' then v_email end, p_starts, p_ends, v_note)
    returning id into v_id;
  else
    v_id := p_id;
    update public.ma_loans
       set borrower_kind = p_kind,
           person_id = case when p_kind = 'active' then p_person end,
           borrower_name = case when p_kind = 'member' then v_name end,
           borrower_email = case when p_kind = 'member' then v_email end,
           starts_on = p_starts, ends_on = p_ends, note = v_note, anonymized_at = null
     where id = v_id;
    delete from public.ma_loan_pieces where loan_id = v_id;
  end if;

  begin
    insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on)
    select v_id, x, p_starts, p_ends from unnest(v_pieces) x;
  exception when exclusion_violation then
    raise exception 'MA_PIECE_TAKEN'
      using errcode = 'P0001', detail = coalesce(public.ma_taken_detail(v_pieces, p_starts, p_ends, p_id), '{}');
  end;
  return v_id;
end;
$$;

-- Erste andere Ausleihe, die eines der Stücke im Zeitraum belegt, als JSON ohne Namen; sonst null
create function public.ma_taken_detail(p_pieces uuid[], p_starts date, p_ends date, p_except uuid)
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select json_build_object('material', m.name, 'number', p.number, 'starts_on', lp.starts_on, 'ends_on', lp.ends_on)::text
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
   where lp.piece_id = any (p_pieces)
     and lp.is_active
     and lp.loan_id is distinct from p_except
     and public.ma_loan_range(lp.starts_on, lp.ends_on) && public.ma_loan_range(p_starts, p_ends)
   order by lower(m.name), p.number, lp.starts_on
   limit 1;
$$;

revoke all on function public.ma_taken_detail(uuid[], date, date, uuid) from public, anon, authenticated;

-- Ausleihe absagen (R28): Stücke sind sofort wieder frei; nicht umkehrbar (A27)
create function public.ma_cancel_loan(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_old public.ma_loans;
begin
  perform public.ma_require('edit');
  select * into v_old from public.ma_loans l where l.id = p_id for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_old.status <> 'reserved' or v_old.ends_on < public.ma_today() then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  if char_length(coalesce(v_reason, '')) > 500 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  update public.ma_loans
     set status = 'cancelled', cancel_reason = v_reason, cancelled_at = now(), cancelled_by = auth.uid()
   where id = p_id;
  update public.ma_loan_pieces set is_active = false where loan_id = p_id;
end;
$$;

-- Belegung im Zeitraum, höchstens 93 Tage; Namen nur mit bearbeiten (R29)
create function public.ma_occupancy(p_from date, p_to date)
returns table (loan_id uuid, piece_id uuid, starts_on date, ends_on date, borrower_label text, piece_fails boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_edit boolean;
begin
  perform public.ma_require('read');
  if p_from is null or p_to is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_to < p_from then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
  if p_to - p_from + 1 > 93 then
    raise exception 'MA_RANGE_TOO_LONG' using errcode = 'P0001';
  end if;
  v_edit := public.ad_has_level('MA', 'edit');
  return query
  select lp.loan_id, lp.piece_id, lp.starts_on, lp.ends_on,
         case when v_edit then public.ma_borrower_label(lp.loan_id) end,
         p.condition in ('defective', 'retired') and lp.ends_on >= public.ma_today()
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
   where lp.is_active
     and lp.starts_on <= p_to
     and lp.ends_on >= p_from
   order by lp.starts_on, lp.piece_id;
end;
$$;

-- Laufende und künftige Ausleihen mit defektem oder ausgesondertem Stück (R22, US-MA-19)
create function public.ma_failed_loans()
returns table (loan_id uuid, starts_on date, pieces text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query
  select l.id, l.starts_on, string_agg(m.name || ' Nr. ' || p.number, ', ' order by lower(m.name), p.number)
    from public.ma_loans l
    join public.ma_loan_pieces lp on lp.loan_id = l.id
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
   where l.status = 'reserved'
     and l.ends_on >= public.ma_today()
     and p.condition in ('defective', 'retired')
   group by l.id, l.starts_on
   order by l.starts_on, l.id;
end;
$$;

-- Namen zu Ausleihen für Liste und Ansicht (plan.md P19); ea_persons ist mit der Vorlage Materialausleihe nicht lesbar
create function public.ma_loan_labels(p_loans uuid[])
returns table (loan_id uuid, borrower_label text, created_by_name text, updated_by_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query
  select l.id, public.ma_borrower_label(l.id),
         coalesce((select public.ma_person_name(a.person_id) from public.ad_accesses a
                    where a.auth_user_id = l.created_by limit 1), 'unbekannt'),
         case when l.updated_by is not null then
           coalesce((select public.ma_person_name(a.person_id) from public.ad_accesses a
                      where a.auth_user_id = l.updated_by limit 1), 'unbekannt') end
    from public.ma_loans l
   where l.id = any (p_loans);
end;
$$;

-- Anschaffungspreis für Stücke eines Materials (R26); null leert
create function public.ma_set_purchase_price(p_pieces uuid[], p_price numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  if p_pieces is null or cardinality(p_pieces) = 0
     or not public.ma_amount_ok(p_price)
     or (select count(*) from public.ma_pieces where id = any (p_pieces))
        <> cardinality(array(select distinct unnest(p_pieces)))
     or (select count(distinct material_id) from public.ma_pieces where id = any (p_pieces)) <> 1 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  update public.ma_pieces set purchase_price = p_price where id = any (p_pieces);
end;
$$;

-- Häufigkeit je Stück (R25, R31, A21): ab dem Ausgabedatum, ohne abgesagte; ohne Personendaten
create function public.ma_piece_stats(p_from date, p_to date)
returns table (piece_id uuid, loan_count int, loan_days int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('read');
  if p_from is null or p_to is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_to < p_from then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
  return query
  select p.id, count(lp.loan_id)::int, coalesce(sum(lp.ends_on - lp.starts_on + 1), 0)::int
    from public.ma_pieces p
    left join public.ma_loan_pieces lp
      on lp.piece_id = p.id and lp.is_active
     and lp.starts_on between p_from and p_to and lp.starts_on <= public.ma_today()
   group by p.id;
end;
$$;

-- Geänderte Funktionen aus 20261223000300 -----------------------------------------------------------------------------

-- Stücke ergänzen: zusätzlich Anschaffungspreis (A20). Alte Signatur zuerst löschen, sonst sind Aufrufe mehrdeutig.
drop function public.ma_add_pieces(uuid, uuid, int);

create function public.ma_add_pieces(p_material uuid, p_size uuid, p_count int, p_purchase_price numeric default null)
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
  if p_count is null or p_count not between 1 and 200
     or not public.ma_amount_ok(p_purchase_price) then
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
    insert into public.ma_pieces (material_id, size_id, number, purchase_price)
    select p_material, p_size, g, p_purchase_price from generate_series(v_start, v_start + p_count - 1) g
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

-- Material speichern: p_sizes je Eintrag optional purchase_price für die neuen Stücke (plan.md P20)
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
                 or coalesce((e ->> 'add_count')::int, 0) not between 0 and 200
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
      perform public.ma_add_pieces(v_id, case when v_with_sizes then v_keep[v_pos] end, v_count,
                                   (v_entry ->> 'purchase_price')::numeric);
    end if;
  end loop;

  return v_id;
end;
$$;

-- Material löschen: nicht, wenn eines der Stücke in einer Ausleihe steckt (R32, A33)
create or replace function public.ma_delete_material(p_id uuid)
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
  -- Stücke sperren, damit währenddessen keine Ausleihe entsteht (ma_save_loan sperrt sie ebenso)
  perform 1 from public.ma_pieces p where p.material_id = p_id order by p.id for update;
  if exists (select 1 from public.ma_loan_pieces lp
               join public.ma_pieces p on p.id = lp.piece_id
              where p.material_id = p_id) then
    raise exception 'MA_HAS_LOANS' using errcode = 'P0001';
  end if;
  delete from public.ma_pieces where material_id = p_id;
  delete from public.ma_materials where id = p_id;
  return v_path;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_active_persons(text) from public, anon, authenticated;
revoke all on function public.ma_save_loan(uuid, public.ma_borrower_kind, uuid, text, text, date, date, uuid[], text)
  from public, anon, authenticated;
revoke all on function public.ma_cancel_loan(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_occupancy(date, date) from public, anon, authenticated;
revoke all on function public.ma_failed_loans() from public, anon, authenticated;
revoke all on function public.ma_loan_labels(uuid[]) from public, anon, authenticated;
revoke all on function public.ma_set_purchase_price(uuid[], numeric) from public, anon, authenticated;
revoke all on function public.ma_piece_stats(date, date) from public, anon, authenticated;
revoke all on function public.ma_add_pieces(uuid, uuid, int, numeric) from public, anon, authenticated;

grant execute on function public.ma_active_persons(text) to authenticated;
grant execute on function public.ma_save_loan(uuid, public.ma_borrower_kind, uuid, text, text, date, date, uuid[], text)
  to authenticated;
grant execute on function public.ma_cancel_loan(uuid, text) to authenticated;
grant execute on function public.ma_occupancy(date, date) to authenticated;
grant execute on function public.ma_failed_loans() to authenticated;
grant execute on function public.ma_loan_labels(uuid[]) to authenticated;
grant execute on function public.ma_set_purchase_price(uuid[], numeric) to authenticated;
grant execute on function public.ma_piece_stats(date, date) to authenticated;
grant execute on function public.ma_add_pieces(uuid, uuid, int, numeric) to authenticated;
