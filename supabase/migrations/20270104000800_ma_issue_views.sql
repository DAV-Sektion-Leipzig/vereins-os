-- Materialausleihe Iteration 1b (spec.md MA Teil C, C2.3, C5.5; C-T5; US-MA-29, 32, 33): Belegung, Aufgaben, Auswertung,
-- Löschung der Personendaten.

drop function public.ma_occupancy(date, date);
drop function public.ma_failed_loans();
drop function public.ma_loan_labels(uuid[]);
drop function public.ma_piece_stats(date, date);

-- Name der Person zu einem Zugang; p_done false = nicht geschehen
create function public.ma_user_name(p_user uuid, p_done boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_done then
    coalesce((select public.ma_person_name(a.person_id) from public.ad_accesses a where a.auth_user_id = p_user limit 1),
             'unbekannt') end;
$$;

create function public.ma_loan_labels(p_loans uuid[])
returns table (loan_id uuid, borrower_label text, created_by_name text, updated_by_name text,
               issued_by_name text, returned_by_name text, released_by_name text, refunded_by_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query
  select l.id, public.ma_borrower_label(l.id),
         public.ma_user_name(l.created_by, true), public.ma_user_name(l.updated_by, l.updated_at is not null),
         public.ma_user_name(l.issued_by, l.issued_on is not null),
         public.ma_user_name(l.returned_by, l.returned_on is not null),
         public.ma_user_name(l.released_by, l.released_at is not null),
         public.ma_user_name(l.refunded_by, l.refunded_on is not null)
    from public.ma_loans l
   where l.id = any (p_loans);
end;
$$;

create function public.ma_occupancy(p_from date, p_to date)
returns table (loan_id uuid, piece_id uuid, starts_on date, ends_on date, borrower_label text, piece_fails boolean,
               is_issued boolean, is_overdue boolean)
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
  select lp.loan_id, lp.piece_id, lp.starts_on, x.ends_on,
         case when v_edit then public.ma_borrower_label(lp.loan_id) end,
         l.status = 'reserved' and p.condition in ('defective', 'retired') and lp.ends_on >= public.ma_today(),
         case when v_edit then l.status in ('issued', 'returned') end,
         case when v_edit then x.is_overdue end
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_loans l on l.id = lp.loan_id
   cross join lateral (
     select l.status = 'issued' and lp.ends_on < public.ma_today() as is_overdue,
            case when l.status = 'issued' then greatest(lp.ends_on, public.ma_today()) else lp.ends_on end as ends_on) x
   where lp.is_active
     and lp.starts_on <= p_to
     and x.ends_on >= p_from
   order by lp.starts_on, lp.piece_id;
end;
$$;

-- Reservierungen, bei denen ein Stück ausfällt (R22) oder aus einer überfälligen Ausleihe noch fehlt (R41)
create function public.ma_failed_loans()
returns table (loan_id uuid, starts_on date, pieces text, reason text, piece_ids uuid[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query
  select l.id, l.starts_on, string_agg(m.name || ' Nr. ' || p.number, ', ' order by lower(m.name), p.number), r.reason,
         array_agg(p.id order by lower(m.name), p.number)
    from public.ma_loans l
    join public.ma_loan_pieces lp on lp.loan_id = l.id
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
   cross join lateral (
     select 'condition' as reason where p.condition in ('defective', 'retired')
     union all
     select 'not_back'
      where exists (select 1 from public.ma_loan_pieces o
                      join public.ma_loans ol on ol.id = o.loan_id
                     where o.piece_id = p.id and ol.id <> l.id and ol.status = 'issued'
                       and ol.ends_on < public.ma_today())) r
   where l.status = 'reserved'
     and l.ends_on >= public.ma_today()
   group by l.id, l.starts_on, r.reason
   order by l.starts_on, l.id, r.reason;
end;
$$;

create function public.ma_loan_todo()
returns table (overdue int, due_today int, issue_today int, not_collected int, refunds int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  return query
  select (count(*) filter (where l.status = 'issued' and l.ends_on < public.ma_today()))::int,
         (count(*) filter (where l.status = 'issued' and l.ends_on = public.ma_today()))::int,
         (count(*) filter (where l.status = 'reserved' and l.starts_on = public.ma_today()))::int,
         (count(*) filter (where l.status = 'reserved' and l.starts_on < public.ma_today()))::int,
         (select count(*)::int
            from public.ma_loan_money(array(select c.id from public.ma_loans c
                                             where c.status in ('returned', 'cancelled') and c.refunded_on is null
                                               and c.fee_paid + c.deposit_paid > 0)) m
           where m.refund_ready)
    from public.ma_loans l;
end;
$$;

-- Häufigkeit und Einnahmen je Stück (R25, R31, A45, A53): gezählt wird ab der Ausgabe
create function public.ma_piece_stats(p_from date, p_to date)
returns table (piece_id uuid, loan_count int, loan_days int, income numeric, income_total numeric)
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
  select p.id,
         (count(l.id) filter (where l.issued_on between p_from and p_to))::int,
         coalesce(sum(coalesce(l.returned_on, public.ma_today()) - l.issued_on + 1)
                    filter (where l.issued_on between p_from and p_to), 0)::int,
         coalesce(sum(c.income) filter (where l.issued_on between p_from and p_to), 0),
         coalesce(sum(c.income), 0)
    from public.ma_pieces p
    left join public.ma_loan_pieces lp on lp.piece_id = p.id
    left join public.ma_loans l on l.id = lp.loan_id and l.status in ('issued', 'returned')
    left join public.ma_loan_charges c on c.loan_id = l.id and c.piece_id = p.id
   group by p.id;
end;
$$;

-- Person gelöscht: Ausleihe unkenntlich, auch die Gründe
create or replace function public.ma_loans_person_removed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.borrower_kind = 'active' and new.person_id is null and new.anonymized_at is null then
    new.anonymized_at := now();
    new.note := null;
    new.cancel_reason := null;
    new.fee_reason := null;
    new.deposit_reason := null;
    new.late_fee_reason := null;
    new.retained_reason := null;
  end if;
  return new;
end;
$$;

-- Löschung 6 Monate nach dem Stichtag, nur wenn die Ausleihe erledigt ist (R24, R42, C5.5)
create or replace function public.ma_daily()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit date := (public.ma_today() - interval '6 months')::date;
  v_count int;
begin
  with due as (
    select l.id
      from public.ma_loans l
      join public.ma_loan_money(array(select x.id from public.ma_loans x
                                       where x.anonymized_at is null and x.starts_on < v_limit)) m on m.loan_id = l.id
     where case l.status
             when 'returned' then
               m.is_settled
               and greatest(l.returned_on, l.fee_paid_on, l.deposit_paid_on, l.refunded_on,
                            (l.released_at at time zone 'Europe/Berlin')::date) < v_limit
             when 'cancelled' then m.is_settled and greatest(l.ends_on, l.refunded_on) < v_limit
             when 'reserved' then l.fee_paid + l.deposit_paid = 0 and l.ends_on < v_limit
             else false
           end
  )
  update public.ma_loans l
     set person_id = null, borrower_name = null, borrower_email = null, note = null, cancel_reason = null,
         fee_reason = null, deposit_reason = null, late_fee_reason = null, retained_reason = null, anonymized_at = now()
    from due
   where l.id = due.id;

  delete from public.ma_pieces
   where condition = 'retired'
     and retired_at < now() - interval '5 years';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Rechte der Funktionen
revoke all on function public.ma_user_name(uuid, boolean) from public, anon, authenticated;
revoke all on function public.ma_loan_labels(uuid[]) from public, anon, authenticated;
revoke all on function public.ma_occupancy(date, date) from public, anon, authenticated;
revoke all on function public.ma_failed_loans() from public, anon, authenticated;
revoke all on function public.ma_loan_todo() from public, anon, authenticated;
revoke all on function public.ma_piece_stats(date, date) from public, anon, authenticated;
revoke all on function public.ma_loans_person_removed() from public, anon, authenticated;
revoke all on function public.ma_daily() from public, anon, authenticated;

grant execute on function public.ma_loan_labels(uuid[]) to authenticated;
grant execute on function public.ma_occupancy(date, date) to authenticated;
grant execute on function public.ma_failed_loans() to authenticated;
grant execute on function public.ma_loan_todo() to authenticated;
grant execute on function public.ma_piece_stats(date, date) to authenticated;
