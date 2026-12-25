-- Materialausleihe Iteration 1b (spec.md MA Teil C, C4, C5.3; C-T4; US-MA-26 bis 28, 30, 34, 36): ausgeben, verlängern,
-- verschieben, zurücknehmen, Kaution freigeben, Rückzahlung bestätigen, zurücksetzen.

-- Belegung eines Stücks; ein überfälliges Stück ist bis einschließlich heute belegt (R41)
create or replace function public.ma_taken_detail(p_pieces uuid[], p_starts date, p_ends date, p_except uuid)
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select json_build_object('material', m.name, 'number', p.number, 'starts_on', lp.starts_on,
                           'ends_on', x.ends_on)::text
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
    join public.ma_loans l on l.id = lp.loan_id
   cross join lateral (
     -- Überfällig: belegt bis einschließlich heute (R41), daher bis morgen als Übergabetag
     select case when l.status = 'issued' and lp.ends_on < public.ma_today() then public.ma_today() + 1
                 else lp.ends_on end as blocked_until,
            case when l.status = 'issued' then greatest(lp.ends_on, public.ma_today()) else lp.ends_on end as ends_on) x
   where lp.piece_id = any (p_pieces)
     and lp.is_active
     and lp.loan_id is distinct from p_except
     and public.ma_loan_range(lp.starts_on, x.blocked_until) && public.ma_loan_range(p_starts, p_ends)
   order by lower(m.name), p.number, lp.starts_on
   limit 1;
$$;

-- Anlegen, ändern und verschieben: auch „Familie“, auch nach dem Rückgabedatum, Eingänge bleiben (R51)
create or replace function public.ma_save_loan(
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
    if v_old.status <> 'reserved' then
      raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
    end if;
    v_kept := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id);
  end if;

  -- Für wen (R23, R30)
  if p_kind is null
     or (p_kind = 'active' and p_person is null)
     or (p_kind in ('member', 'family') and (v_name is null or v_email is null)) then
    raise exception 'MA_BORROWER_REQUIRED' using errcode = 'P0001';
  end if;
  if p_kind in ('member', 'family') then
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
  -- Nicht abgeholt und Zeitraum vorbei: nur mit neuem Zeitraum (C4)
  if p_ends < public.ma_today() then
    raise exception 'MA_LOAN_EXPIRED' using errcode = 'P0001';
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
    values (p_kind, case when p_kind = 'active' then p_person end, case when p_kind in ('member', 'family') then v_name end,
            case when p_kind in ('member', 'family') then v_email end, p_starts, p_ends, v_note)
    returning id into v_id;
  else
    v_id := p_id;
    update public.ma_loans
       set borrower_kind = p_kind,
           person_id = case when p_kind = 'active' then p_person end,
           borrower_name = case when p_kind in ('member', 'family') then v_name end,
           borrower_email = case when p_kind in ('member', 'family') then v_email end,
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
  perform public.ma_drop_stale_amounts(v_id);
  return v_id;
end;
$$;

-- Absagen auch nach dem Rückgabedatum; Eingänge werden zur Rückzahlung (A49)
create or replace function public.ma_cancel_loan(p_id uuid, p_reason text)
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
  if v_old.status <> 'reserved' then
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

create function public.ma_issue_loan(p_id uuid, p_on date, p_pieces uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_pieces uuid[];
  v_money record;
  v_detail text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'reserved');
  perform public.ma_check_day(p_on);
  if p_on > v_loan.ends_on then
    raise exception 'MA_LOAN_EXPIRED' using errcode = 'P0001';
  end if;
  v_pieces := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id order by lp.piece_id);
  if cardinality(v_pieces) = 0 then
    raise exception 'MA_PIECES_REQUIRED' using errcode = 'P0001';
  end if;
  if v_pieces <> array(select distinct x from unnest(p_pieces) x where x is not null order by x) then
    raise exception 'MA_PIECES_UNCHECKED' using errcode = 'P0001';
  end if;
  perform 1 from public.ma_pieces p where p.id = any (v_pieces) order by p.id for update;

  select json_build_object('material', m.name, 'number', p.number)::text into v_detail
    from public.ma_pieces p
    join public.ma_materials m on m.id = p.material_id
   where p.id = any (v_pieces) and p.condition in ('defective', 'retired')
   order by lower(m.name), p.number
   limit 1;
  if v_detail is not null then
    raise exception 'MA_PIECE_UNAVAILABLE' using errcode = 'P0001', detail = v_detail;
  end if;
  select json_build_object('material', m.name, 'number', p.number)::text into v_detail
    from public.ma_loan_pieces lp
    join public.ma_loans l on l.id = lp.loan_id
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
   where lp.piece_id = any (v_pieces) and l.id <> p_id and l.status = 'issued'
   order by lower(m.name), p.number
   limit 1;
  if v_detail is not null then
    raise exception 'MA_PIECE_NOT_BACK' using errcode = 'P0001', detail = v_detail;
  end if;

  -- Die Ausleihe beginnt am Tag der Ausgabe (R47)
  v_detail := public.ma_taken_detail(v_pieces, p_on, v_loan.ends_on, p_id);
  if v_detail is not null then
    raise exception 'MA_PIECE_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;
  update public.ma_loans set starts_on = p_on where id = p_id;
  update public.ma_loan_pieces set starts_on = p_on where loan_id = p_id;
  perform public.ma_drop_stale_amounts(p_id);

  select * into v_money from public.ma_loan_money(array[p_id]);
  if v_money.fee_missing then
    raise exception 'MA_FEE_MISSING' using errcode = 'P0001', detail = public.ma_fee_missing_detail(p_id);
  end if;
  if v_money.open_amount > 0 or v_money.open_deposit > 0 then
    raise exception 'MA_PAYMENT_MISSING' using errcode = 'P0001';
  end if;

  -- Beträge festhalten (R36)
  insert into public.ma_loan_charges (loan_id, piece_id, unit_fee, fee_calc, income)
  select p_id, c.piece_id, coalesce(c.unit_fee, 0), coalesce(c.fee, 0), 0
    from public.ma_loan_calc(v_loan.borrower_kind, p_on, v_loan.ends_on, v_pieces) c;
  update public.ma_loans
     set status = 'issued', issued_on = p_on, issued_by = auth.uid(), fee = v_money.fee_due, deposit = v_money.deposit_due
   where id = p_id;
  perform public.ma_spread_income(p_id);
end;
$$;

-- Zusätzliche Gebühr einer Verlängerung mit den Preisen der Ausgabe (C5.1)
create function public.ma_extension_fee(p_id uuid, p_ends date)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(c.unit_fee), 0)
         * (public.ma_fee_periods(l.starts_on, p_ends) - public.ma_fee_periods(l.starts_on, l.ends_on))
    from public.ma_loans l
    left join public.ma_loan_charges c on c.loan_id = l.id
   where l.id = p_id
   group by l.starts_on, l.ends_on;
$$;

create function public.ma_check_extension(p_loan public.ma_loans, p_ends date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_loan.ends_on < public.ma_today() then
    raise exception 'MA_LOAN_OVERDUE' using errcode = 'P0001';
  end if;
  if p_ends is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_ends <= p_loan.ends_on then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
end;
$$;

create function public.ma_extension_preview(p_id uuid, p_ends date)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
begin
  perform public.ma_require('edit');
  select * into v_loan from public.ma_loans l where l.id = p_id;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_loan.status <> 'issued' then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  perform public.ma_check_extension(v_loan, p_ends);
  return public.ma_extension_fee(p_id, p_ends);
end;
$$;

create function public.ma_extend_loan(p_id uuid, p_ends date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_pieces uuid[];
  v_extra numeric;
  v_detail text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'issued');
  perform public.ma_check_extension(v_loan, p_ends);
  v_pieces := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id);
  perform 1 from public.ma_pieces p where p.id = any (v_pieces) order by p.id for update;
  v_detail := public.ma_taken_detail(v_pieces, v_loan.starts_on, p_ends, p_id);
  if v_detail is not null then
    raise exception 'MA_PIECE_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;
  v_extra := public.ma_extension_fee(p_id, p_ends);
  update public.ma_loan_charges
     set fee_calc = unit_fee * public.ma_fee_periods(v_loan.starts_on, p_ends)
   where loan_id = p_id;
  -- Ein Betrag von Hand bleibt erhalten, nur der Aufschlag kommt hinzu
  update public.ma_loans
     set ends_on = p_ends, fee = fee + v_extra, fee_manual = fee_manual + v_extra, fee_manual_base = fee_manual_base + v_extra
   where id = p_id;
  update public.ma_loan_pieces set ends_on = p_ends where loan_id = p_id;
  perform public.ma_spread_income(p_id);
end;
$$;

create function public.ma_return_loan(
  p_id uuid, p_on date, p_pieces jsonb, p_late_fee numeric, p_late_fee_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_pieces uuid[];
  v_entry record;
  v_calc numeric;
  v_late numeric;
  v_reason text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'issued');
  perform public.ma_check_day(p_on);
  if p_on < v_loan.issued_on then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
  if p_pieces is null or jsonb_typeof(p_pieces) <> 'array' or not public.ma_amount_ok(p_late_fee) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  v_pieces := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id order by lp.piece_id);
  if v_pieces <> array(select (e ->> 'piece_id')::uuid from jsonb_array_elements(p_pieces) e order by 1) then
    raise exception 'MA_PIECES_UNCHECKED' using errcode = 'P0001';
  end if;

  -- Zustand je Stück mit Verlauf und Pflicht-Bemerkung wie bisher (R12)
  for v_entry in
    select p.id, nullif(e ->> 'condition', '')::public.ma_condition as condition, e ->> 'note' as note
      from jsonb_array_elements(p_pieces) e
      join public.ma_pieces p on p.id = (e ->> 'piece_id')::uuid
     where nullif(e ->> 'condition', '') is not null and p.condition::text <> e ->> 'condition'
     order by p.id
  loop
    perform public.ma_set_condition(array[v_entry.id], v_entry.condition, v_entry.note);
  end loop;

  v_calc := greatest(0, p_on - v_loan.ends_on) * cardinality(v_pieces) * (select s.late_fee_rate from public.ma_settings s);
  v_late := coalesce(p_late_fee, v_calc);
  v_reason := public.ma_check_reason(p_late_fee_reason, v_late <> v_calc);
  update public.ma_loans
     set status = 'returned', returned_on = p_on, returned_by = auth.uid(), late_fee_calc = v_calc, late_fee = v_late,
         late_fee_reason = case when v_late <> v_calc then v_reason end
   where id = p_id;
  -- Früher zurück: ab dann frei. Später zurück: geplantes Datum bleibt, sonst stieße es an die nächste Reservierung
  update public.ma_loan_pieces set ends_on = least(ends_on, p_on) where loan_id = p_id;
end;
$$;

create function public.ma_release_deposit(p_id uuid, p_retained numeric, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_retained numeric := coalesce(p_retained, 0);
  v_reason text;
  v_max numeric;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'returned');
  if v_loan.released_at is not null or v_loan.deposit_paid = 0 then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  if not public.ma_amount_ok(v_retained) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  v_reason := public.ma_check_reason(p_reason, v_retained > 0);
  select m.retain_max into v_max from public.ma_loan_money(array[p_id]) m;
  if v_retained > v_max then
    raise exception 'MA_RETAINED_TOO_HIGH' using errcode = 'P0001', detail = json_build_object('amount', v_max)::text;
  end if;
  update public.ma_loans
     set retained = v_retained, retained_reason = case when v_retained > 0 then v_reason end, released_at = now(),
         released_by = auth.uid()
   where id = p_id;
end;
$$;

create function public.ma_confirm_refund(p_id uuid, p_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_money record;
begin
  perform public.ma_require('manage');
  perform public.ma_lock_loan(p_id, 'returned', 'cancelled');
  select * into v_money from public.ma_loan_money(array[p_id]);
  if not v_money.refund_ready then
    raise exception 'MA_NOTHING_TO_REFUND' using errcode = 'P0001';
  end if;
  perform public.ma_check_day(p_on);
  update public.ma_loans
     set refund_amount = v_money.refund_amount, refunded_on = p_on, refunded_by = auth.uid()
   where id = p_id;
end;
$$;

-- Ausgabe zurücksetzen (A47): festgehaltene Beträge fallen weg, Eingänge bleiben (A56)
create function public.ma_reset_issue(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  perform public.ma_lock_loan(p_id, 'issued');
  delete from public.ma_loan_charges where loan_id = p_id;
  update public.ma_loans
     set status = 'reserved', issued_on = null, issued_by = null, fee = null, deposit = null
   where id = p_id;
  perform public.ma_drop_stale_amounts(p_id);
end;
$$;

-- Rücknahme zurücksetzen (A47); geänderte Zustände der Stücke bleiben
create function public.ma_reset_return(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_pieces uuid[];
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'returned');
  v_pieces := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id);
  perform 1 from public.ma_pieces p where p.id = any (v_pieces) order by p.id for update;
  if v_loan.refunded_on is not null or v_loan.anonymized_at is not null
     or public.ma_taken_detail(v_pieces, v_loan.starts_on, v_loan.ends_on, p_id) is not null
     -- nach verspäteter Rückgabe schon wieder ausgegeben
     or exists (select 1 from public.ma_loan_pieces lp
                  join public.ma_loans l on l.id = lp.loan_id
                 where lp.piece_id = any (v_pieces) and l.id <> p_id and l.issued_on >= v_loan.returned_on) then
    raise exception 'MA_RESET_LOCKED' using errcode = 'P0001';
  end if;
  update public.ma_loans
     set status = 'issued', returned_on = null, returned_by = null, late_fee_calc = null, late_fee = null,
         late_fee_reason = null, retained = 0, retained_reason = null, released_at = null, released_by = null
   where id = p_id;
  update public.ma_loan_pieces set ends_on = v_loan.ends_on where loan_id = p_id;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_taken_detail(uuid[], date, date, uuid) from public, anon, authenticated;
revoke all on function public.ma_save_loan(uuid, public.ma_borrower_kind, uuid, text, text, date, date, uuid[], text) from public, anon, authenticated;
revoke all on function public.ma_cancel_loan(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_issue_loan(uuid, date, uuid[]) from public, anon, authenticated;
revoke all on function public.ma_extension_fee(uuid, date) from public, anon, authenticated;
revoke all on function public.ma_check_extension(public.ma_loans, date) from public, anon, authenticated;
revoke all on function public.ma_extension_preview(uuid, date) from public, anon, authenticated;
revoke all on function public.ma_extend_loan(uuid, date) from public, anon, authenticated;
revoke all on function public.ma_return_loan(uuid, date, jsonb, numeric, text) from public, anon, authenticated;
revoke all on function public.ma_release_deposit(uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.ma_confirm_refund(uuid, date) from public, anon, authenticated;
revoke all on function public.ma_reset_issue(uuid) from public, anon, authenticated;
revoke all on function public.ma_reset_return(uuid) from public, anon, authenticated;

grant execute on function public.ma_save_loan(uuid, public.ma_borrower_kind, uuid, text, text, date, date, uuid[], text) to authenticated;
grant execute on function public.ma_cancel_loan(uuid, text) to authenticated;
grant execute on function public.ma_issue_loan(uuid, date, uuid[]) to authenticated;
grant execute on function public.ma_extension_preview(uuid, date) to authenticated;
grant execute on function public.ma_extend_loan(uuid, date) to authenticated;
grant execute on function public.ma_return_loan(uuid, date, jsonb, numeric, text) to authenticated;
grant execute on function public.ma_release_deposit(uuid, numeric, text) to authenticated;
grant execute on function public.ma_confirm_refund(uuid, date) to authenticated;
grant execute on function public.ma_reset_issue(uuid) to authenticated;
grant execute on function public.ma_reset_return(uuid) to authenticated;
