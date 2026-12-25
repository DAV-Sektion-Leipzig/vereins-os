-- Materialausleihe Iteration 1b (spec.md MA Teil C, C5.1, C5.2; C-T3; US-MA-24, US-MA-25): Gebühr und Kaution berechnen, von
-- Hand ändern und Eingänge bestätigen. ma_loan_money ist die einzige Stelle, an der gerechnet wird.

-- Anzahl der Ausleihgebühren: eine je angefangene 3 Wochen, mindestens eine (R33, R34)
create function public.ma_fee_periods(p_starts date, p_ends date)
returns int
language sql
immutable
set search_path = ''
as $$
  select greatest(1, ceil((p_ends - p_starts) / 21.0)::int);
$$;

-- Gebühr und Kaution je Stück nach heutigen Preisen; unit_fee und fee sind null, wenn die Ausleihgebühr fehlt
create function public.ma_loan_calc(p_kind public.ma_borrower_kind, p_starts date, p_ends date, p_pieces uuid[])
returns table (piece_id uuid, unit_fee numeric, fee numeric, deposit numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         case when p_kind = 'active' then 0 else m.loan_fee end,
         case when p_kind = 'active' then 0 else m.loan_fee * public.ma_fee_periods(p_starts, p_ends) end,
         case when p_kind = 'member' then coalesce(m.deposit, 0) else 0 end
    from public.ma_pieces p
    join public.ma_materials m on m.id = p.material_id
   where p.id = any (p_pieces);
$$;

create function public.ma_loan_quote(p_kind public.ma_borrower_kind, p_starts date, p_ends date, p_pieces uuid[])
returns table (piece_id uuid, fee numeric, deposit numeric, fee_missing boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  if p_kind is null or p_starts is null or p_ends is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_ends < p_starts then
    raise exception 'MA_DATE_ORDER' using errcode = 'P0001';
  end if;
  return query
  select c.piece_id, c.fee, c.deposit, c.fee is null
    from public.ma_loan_calc(p_kind, p_starts, p_ends, p_pieces) c;
end;
$$;

-- Beträge je Ausleihe (C5.2), ohne Rechteprüfung: nur für andere Funktionen des Moduls
create function public.ma_loan_money(p_loans uuid[])
returns table (loan_id uuid, fee_calc numeric, fee_due numeric, fee_is_manual boolean, deposit_calc numeric,
               deposit_due numeric, deposit_is_manual boolean, fee_missing boolean, open_amount numeric,
               open_deposit numeric, late_fee_preview numeric, retain_max numeric, refund_amount numeric,
               refund_ready boolean, deposit_state text, is_settled boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select l.*,
           l.status in ('issued', 'returned') as fixed,
           coalesce(l.late_fee, 0) as late,
           l.fee_paid + l.deposit_paid as paid,
           -- Rückzahlung steht fest: Kaution freigegeben oder keine bezahlt
           l.status = 'returned' and (l.released_at is not null or l.deposit_paid = 0) as final,
           c.fee as c_fee, c.deposit as c_deposit, c.pieces
      from public.ma_loans l
     cross join lateral (
       select case when l.status in ('issued', 'returned')
                   then (select coalesce(sum(ch.fee_calc), 0) from public.ma_loan_charges ch where ch.loan_id = l.id)
                   when bool_or(k.fee is null) then null
                   else coalesce(sum(k.fee), 0) end as fee,
              case when l.status in ('issued', 'returned') then coalesce(l.deposit_manual_base, l.deposit)
                   else coalesce(sum(k.deposit), 0) end as deposit,
              count(*)::int as pieces
         from public.ma_loan_calc(l.borrower_kind, l.starts_on, l.ends_on,
                array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = l.id)) k) c
     where l.id = any (p_loans)
  ), manual as (
    select b.*,
           case when b.fixed then b.fee is distinct from b.c_fee
                else b.fee_manual is not null and b.fee_manual_base is not distinct from b.c_fee end as fee_is_manual,
           case when b.fixed then b.deposit_manual is not null
                else b.deposit_manual is not null and b.deposit_manual_base = b.c_deposit end as deposit_is_manual
      from base b
  ), due as (
    select m.*,
           case when m.status = 'cancelled' then 0 when m.fixed then m.fee
                when m.fee_is_manual then m.fee_manual else m.c_fee end as d_fee,
           case when m.status = 'cancelled' then 0 when m.fixed then m.deposit
                when m.deposit_is_manual then m.deposit_manual else m.c_deposit end as d_deposit
      from manual m
  ), result as (
    select d.*,
           case when d.status = 'cancelled' then 0
                when d.final then greatest(0, d.d_fee + d.late + d.retained - d.paid)
                else greatest(0, coalesce(d.d_fee, 0) + d.late - d.fee_paid) end as r_open,
           case when d.status in ('reserved', 'issued') then greatest(0, d.d_deposit - d.deposit_paid) else 0 end as r_open_deposit,
           case when d.refunded_on is not null then d.refund_amount
                when d.status = 'cancelled' then d.paid
                when d.final then greatest(0, d.paid - d.d_fee - d.late - d.retained)
                else 0 end as r_refund
      from due d
  )
  select r.id, r.c_fee, r.d_fee, r.fee_is_manual, r.c_deposit, r.d_deposit, r.deposit_is_manual,
         r.d_fee is null, r.r_open, r.r_open_deposit,
         case when r.status = 'issued' and r.ends_on < public.ma_today()
              then (public.ma_today() - r.ends_on) * r.pieces * (select s.late_fee_rate from public.ma_settings s) else 0 end,
         case when r.status = 'returned' and r.released_at is null
              then greatest(0, least(r.deposit_paid, r.paid - r.d_fee - r.late)) else 0 end,
         r.r_refund,
         r.refunded_on is null and r.r_refund > 0,
         case when r.refunded_on is not null then 'refunded'
              when r.released_at is not null or (r.status = 'cancelled' and r.deposit_paid > 0) then 'released'
              when r.d_deposit = 0 and r.deposit_paid = 0 then 'none'
              when r.r_open_deposit > 0 or r.deposit_paid = 0 then 'open'
              else 'received' end,
         (r.status = 'cancelled' or r.final) and r.r_open = 0 and (r.refunded_on is not null or r.r_refund = 0)
    from result r;
$$;

create function public.ma_loan_finance(p_loans uuid[])
returns table (loan_id uuid, fee_calc numeric, fee_due numeric, fee_is_manual boolean, deposit_calc numeric,
               deposit_due numeric, deposit_is_manual boolean, fee_missing boolean, open_amount numeric,
               open_deposit numeric, late_fee_preview numeric, retain_max numeric, refund_amount numeric,
               refund_ready boolean, deposit_state text, is_settled boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query select * from public.ma_loan_money(p_loans);
end;
$$;

-- Ausleihe sperren und ihren Zustand prüfen; jede schreibende Funktion beginnt damit (C2.3)
create function public.ma_lock_loan(p_id uuid, variadic p_status public.ma_loan_status[])
returns public.ma_loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
begin
  select * into v_loan from public.ma_loans l where l.id = p_id for update;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not (v_loan.status = any (p_status)) then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  return v_loan;
end;
$$;

-- Tag einer Ausgabe, Rücknahme oder Zahlung: Pflicht, nicht in der Zukunft (A34)
create function public.ma_check_day(p_on date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_on is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if p_on > public.ma_today() then
    raise exception 'MA_DATE_FUTURE' using errcode = 'P0001';
  end if;
end;
$$;

-- Grund: getrimmt, Pflicht wenn verlangt, höchstens 500 Zeichen
create function public.ma_check_reason(p_reason text, p_required boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if p_required and v_reason is null then
    raise exception 'MA_REASON_REQUIRED' using errcode = 'P0001';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  return v_reason;
end;
$$;

-- Beträge von Hand leeren, wenn sich der berechnete Betrag geändert hat (A38, A51)
create function public.ma_drop_stale_amounts(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ma_loans l
     set fee_manual = case when m.fee_is_manual then l.fee_manual end,
         fee_manual_base = case when m.fee_is_manual then l.fee_manual_base end,
         fee_reason = case when m.fee_is_manual then l.fee_reason end,
         deposit_manual = case when m.deposit_is_manual then l.deposit_manual end,
         deposit_manual_base = case when m.deposit_is_manual then l.deposit_manual_base end,
         deposit_reason = case when m.deposit_is_manual then l.deposit_reason end
    from public.ma_loan_money(array[p_id]) m
   where l.id = p_id and l.id = m.loan_id
     and ((l.fee_manual is not null and not m.fee_is_manual)
          or (l.deposit_manual is not null and not m.deposit_is_manual));
$$;

-- Einnahmen auf die Stücke verteilen: im Verhältnis der berechneten Beträge, sonst gleichmäßig; auf den Cent genau (A45)
create function public.ma_spread_income(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with weights as (
    select c.piece_id, l.fee, case when sum(c.fee_calc) over () > 0 then c.fee_calc else 1 end as weight
      from public.ma_loan_charges c
      join public.ma_loans l on l.id = c.loan_id
     where c.loan_id = p_id
  ), sums as (
    select w.piece_id, w.fee, w.weight, sum(w.weight) over (order by w.piece_id) as upto, sum(w.weight) over () as total
      from weights w
  )
  update public.ma_loan_charges c
     set income = round(s.fee * s.upto / s.total, 2) - round(s.fee * (s.upto - s.weight) / s.total, 2)
    from sums s
   where c.loan_id = p_id and c.piece_id = s.piece_id;
$$;

create function public.ma_set_loan_amounts(
  p_id uuid, p_fee numeric, p_fee_reason text, p_deposit numeric, p_deposit_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_money record;
  v_fee_reason text;
  v_deposit_reason text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'reserved', 'issued', 'returned');
  if v_loan.refunded_on is not null then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  if not public.ma_amount_ok(p_fee) or not public.ma_amount_ok(p_deposit) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  select * into v_money from public.ma_loan_money(array[p_id]);

  -- Von Hand gilt nur, was vom berechneten Betrag abweicht
  if p_fee is not distinct from v_money.fee_calc then
    p_fee := null;
  end if;
  v_fee_reason := public.ma_check_reason(p_fee_reason, p_fee is not null);
  update public.ma_loans
     set fee_manual = p_fee,
         fee_manual_base = case when p_fee is not null then v_money.fee_calc end,
         fee_reason = case when p_fee is not null then v_fee_reason end
   where id = p_id;

  if v_loan.status = 'reserved' then
    if p_deposit > v_money.deposit_calc then
      raise exception 'MA_DEPOSIT_TOO_HIGH'
        using errcode = 'P0001', detail = json_build_object('amount', v_money.deposit_calc)::text;
    end if;
    if p_deposit = v_money.deposit_calc then
      p_deposit := null;
    end if;
    v_deposit_reason := public.ma_check_reason(p_deposit_reason, p_deposit is not null);
    update public.ma_loans
       set deposit_manual = p_deposit,
           deposit_manual_base = case when p_deposit is not null then v_money.deposit_calc end,
           deposit_reason = case when p_deposit is not null then v_deposit_reason end
     where id = p_id;
  else
    update public.ma_loans set fee = coalesce(p_fee, v_money.fee_calc) where id = p_id;
    perform public.ma_spread_income(p_id);
  end if;
end;
$$;

-- Eingang bestätigen: der noch offene Betrag gilt als eingegangen (R48)
create function public.ma_confirm_receipt(p_id uuid, p_kind text, p_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_money record;
begin
  perform public.ma_require('edit');
  if p_kind = 'fee' then
    v_loan := public.ma_lock_loan(p_id, 'reserved', 'issued', 'returned');
  elsif p_kind = 'deposit' then
    v_loan := public.ma_lock_loan(p_id, 'reserved', 'issued');
  else
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if v_loan.refunded_on is not null then
    raise exception 'MA_LOAN_LOCKED' using errcode = 'P0001';
  end if;
  perform public.ma_check_day(p_on);
  select * into v_money from public.ma_loan_money(array[p_id]);
  if p_kind = 'fee' then
    if v_money.fee_missing then
      raise exception 'MA_FEE_MISSING' using errcode = 'P0001', detail = public.ma_fee_missing_detail(p_id);
    end if;
    update public.ma_loans set fee_paid = fee_paid + v_money.open_amount, fee_paid_on = p_on
     where id = p_id and v_money.open_amount > 0;
  else
    update public.ma_loans set deposit_paid = deposit_paid + v_money.open_deposit, deposit_paid_on = p_on
     where id = p_id and v_money.open_deposit > 0;
  end if;
end;
$$;

create function public.ma_undo_receipt(p_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  perform public.ma_lock_loan(p_id, 'reserved');
  if p_kind = 'fee' then
    update public.ma_loans set fee_paid = 0, fee_paid_on = null where id = p_id;
  elsif p_kind = 'deposit' then
    update public.ma_loans set deposit_paid = 0, deposit_paid_on = null where id = p_id;
  else
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
end;
$$;

-- Material ohne Ausleihgebühr für die Meldung MA_FEE_MISSING
create function public.ma_fee_missing_detail(p_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('material', min(m.name))::text
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
   where lp.loan_id = p_id and m.loan_fee is null;
$$;

create function public.ma_save_settings(p_rate numeric, p_handover text, p_office_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_handover text := btrim(coalesce(p_handover, ''));
  v_email text := btrim(coalesce(p_office_email, ''));
begin
  perform public.ma_require('manage');
  if p_rate is null or not public.ma_amount_ok(p_rate) or char_length(v_handover) not between 1 and 120 then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
    raise exception 'MA_EMAIL_INVALID' using errcode = 'P0001';
  end if;
  update public.ma_settings set late_fee_rate = p_rate, handover_text = v_handover, office_email = v_email where id;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_fee_periods(date, date) from public, anon, authenticated;
revoke all on function public.ma_loan_calc(public.ma_borrower_kind, date, date, uuid[]) from public, anon, authenticated;
revoke all on function public.ma_loan_quote(public.ma_borrower_kind, date, date, uuid[]) from public, anon, authenticated;
revoke all on function public.ma_loan_money(uuid[]) from public, anon, authenticated;
revoke all on function public.ma_loan_finance(uuid[]) from public, anon, authenticated;
revoke all on function public.ma_lock_loan(uuid, variadic public.ma_loan_status[]) from public, anon, authenticated;
revoke all on function public.ma_check_day(date) from public, anon, authenticated;
revoke all on function public.ma_check_reason(text, boolean) from public, anon, authenticated;
revoke all on function public.ma_drop_stale_amounts(uuid) from public, anon, authenticated;
revoke all on function public.ma_spread_income(uuid) from public, anon, authenticated;
revoke all on function public.ma_set_loan_amounts(uuid, numeric, text, numeric, text) from public, anon, authenticated;
revoke all on function public.ma_confirm_receipt(uuid, text, date) from public, anon, authenticated;
revoke all on function public.ma_undo_receipt(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_fee_missing_detail(uuid) from public, anon, authenticated;
revoke all on function public.ma_save_settings(numeric, text, text) from public, anon, authenticated;

grant execute on function public.ma_loan_quote(public.ma_borrower_kind, date, date, uuid[]) to authenticated;
grant execute on function public.ma_loan_finance(uuid[]) to authenticated;
grant execute on function public.ma_set_loan_amounts(uuid, numeric, text, numeric, text) to authenticated;
grant execute on function public.ma_confirm_receipt(uuid, text, date) to authenticated;
grant execute on function public.ma_undo_receipt(uuid, text) to authenticated;
grant execute on function public.ma_save_settings(numeric, text, text) to authenticated;
