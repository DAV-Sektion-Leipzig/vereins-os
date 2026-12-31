-- Materialausleihe Iteration 2 (spec.md MA Teil D, D4.2, D5.4; D-T4; US-MA-41, US-MA-43, US-MA-44): Bearbeitung im
-- Vereins OS, Ablauf und Löschung.

-- Angefragte Ausleihen haben keinen offenen Betrag; sonst Fassung aus 20270104000600
create or replace function public.ma_loan_money(p_loans uuid[])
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
           case when d.status in ('cancelled', 'requested') then 0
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

-- Zusätzlich is_requested und confirm_by; sonst Fassung aus 20270104000800
drop function public.ma_occupancy(date, date);
create function public.ma_occupancy(p_from date, p_to date)
returns table (loan_id uuid, piece_id uuid, starts_on date, ends_on date, borrower_label text, piece_fails boolean,
               is_issued boolean, is_overdue boolean, is_requested boolean, confirm_by timestamptz)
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
         case when v_edit then x.is_overdue end,
         case when v_edit then l.status = 'requested' end,
         case when v_edit and l.status = 'requested' then l.confirm_by end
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

-- „angelegt von“: Homepage
create or replace function public.ma_loan_labels(p_loans uuid[])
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
         case when l.source = 'homepage' then 'Homepage' else public.ma_user_name(l.created_by, true) end, public.ma_user_name(l.updated_by, l.updated_at is not null),
         public.ma_user_name(l.issued_by, l.issued_on is not null),
         public.ma_user_name(l.returned_by, l.returned_on is not null),
         public.ma_user_name(l.released_by, l.released_at is not null),
         public.ma_user_name(l.refunded_by, l.refunded_on is not null)
    from public.ma_loans l
   where l.id = any (p_loans);
end;
$$;

-- Löschung auch der Mitgliedsnummer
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
     set person_id = null, borrower_name = null, borrower_email = null, member_number = null, note = null, cancel_reason = null,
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

create or replace function public.ma_loans_person_removed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.borrower_kind = 'active' and new.person_id is null and new.anonymized_at is null then
    new.anonymized_at := now();
    new.member_number := null;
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

-- Schritte der Homepage ergänzt
create or replace function public.ma_loan_mail_state(p_loan uuid)
returns table (step text, reference_on date, happened_on date, state text, is_current boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order text[] := array['before_return', 'overdue_1', 'overdue_8', 'overdue_15', 'overdue_22'];
begin
  perform public.ma_require('edit');
  return query
  select lm.step, lm.reference_on,
         (coalesce(o.sent_at, lm.created_at) at time zone 'Europe/Berlin')::date,
         case when lm.result <> 'queued' then lm.result
              when o.id is null then 'unknown'
              when o.state = 'waiting' then 'queued'
              when o.state = 'sent' then 'sent'
              else 'failed' end,
         case when lm.step = 'confirm_request' then l.status = 'requested'
              when lm.step = 'confirmed' then l.status = 'reserved'
              when lm.step = 'cancelled' then l.status = 'cancelled'
              when lm.step = 'not_collected' then l.status = 'reserved' and lm.reference_on = l.starts_on
              else l.status = 'issued' and lm.reference_on = l.ends_on
                   and not exists (select 1 from public.ma_loan_mails n
                                    where n.loan_id = lm.loan_id and n.reference_on = lm.reference_on
                                      and array_position(v_order, n.step) > array_position(v_order, lm.step)) end
    from public.ma_loan_mails lm
    join public.ma_loans l on l.id = lm.loan_id
    left join public.sc_outbox o on o.id = lm.outbox_id
   where lm.loan_id = p_loan and lm.result <> 'skipped'
   order by lm.created_at, lm.reference_on, lm.step;
end;
$$;

-- Spalte is_public ergänzt; sonst Fassung aus 20270103000800
create or replace view public.ma_materials_v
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
       ), '[]'::jsonb) as sizes,
       m.is_public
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

create function public.ma_set_material_public(p_id uuid, p_public boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ma_require('edit');
  if p_public is null then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  update public.ma_materials set is_public = p_public where id = p_id;
  if not found then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

-- Einstellungen der Homepage. Einschalten nur mit Bankverbindung, Ausleihordnung und Datenschutzhinweis (A72).
create function public.ma_save_public_settings(
  p_enabled boolean, p_lead_days int, p_max_weeks int, p_closed_days date[], p_bank_recipient text, p_bank_iban text,
  p_rules_url text, p_privacy_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient text := nullif(btrim(coalesce(p_bank_recipient, '')), '');
  v_iban text := nullif(public.ea_iban_normalize(coalesce(p_bank_iban, '')), '');
  v_rules text := nullif(btrim(coalesce(p_rules_url, '')), '');
  v_privacy text := nullif(btrim(coalesce(p_privacy_url, '')), '');
  v_closed date[] := array(select distinct d from unnest(p_closed_days) d where d is not null order by d);
begin
  perform public.ma_require('manage');
  if p_enabled is null or p_lead_days is null or p_lead_days not between 0 and 30
     or p_max_weeks is null or p_max_weeks not between 1 and 12 or char_length(v_recipient) > 70
     or exists (select 1 from unnest(v_closed) d where extract(isodow from d) <> 3) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if v_iban is not null and not public.ea_iban_valid(v_iban) then
    raise exception 'MA_IBAN_INVALID' using errcode = 'P0001';
  end if;
  if v_rules !~ '^https://\S+$' or v_privacy !~ '^https://\S+$' or char_length(v_rules) > 500
     or char_length(v_privacy) > 500 then
    raise exception 'MA_URL_INVALID' using errcode = 'P0001';
  end if;
  if p_enabled and (v_recipient is null or v_iban is null or v_rules is null or v_privacy is null) then
    raise exception 'MA_PUBLIC_SETTINGS' using errcode = 'P0001';
  end if;
  update public.ma_settings
     set public_enabled = p_enabled, public_lead_days = p_lead_days, public_max_weeks = p_max_weeks,
         public_closed_days = v_closed, bank_recipient = v_recipient, bank_iban = v_iban, rules_url = v_rules,
         privacy_url = v_privacy
   where id;
end;
$$;

-- Absagen: Reservierungen der Homepage auf Wunsch mit E-Mail (US-MA-41 AK3); eine unbestätigte Anfrage wird mit allen
-- Angaben gelöscht, ohne E-Mail (A73)
drop function public.ma_cancel_loan(uuid, text);
create function public.ma_cancel_loan(p_id uuid, p_reason text, p_notify boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_notify boolean := coalesce(p_notify, false);
  v_reason text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'reserved', 'requested');
  if v_loan.status = 'requested' then
    perform public.ma_drop_request(p_id, 'cancelled');
    return;
  end if;
  if v_notify and v_loan.source <> 'homepage' then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  v_reason := public.ma_check_reason(p_reason, v_notify);
  update public.ma_loans
     set status = 'cancelled', cancel_reason = v_reason, cancelled_at = now(), cancelled_by = auth.uid()
   where id = p_id;
  update public.ma_loan_pieces set is_active = false where loan_id = p_id;
  if v_notify then
    perform public.ma_send_public_mail(p_id, 'cancelled', jsonb_build_object('grund', v_reason));
  end if;
end;
$$;

revoke all on function public.ma_occupancy(date, date) from public, anon, authenticated;
revoke all on function public.ma_set_material_public(uuid, boolean) from public, anon, authenticated;
revoke all on function public.ma_save_public_settings(boolean, int, int, date[], text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.ma_cancel_loan(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.ma_occupancy(date, date) to authenticated;
grant execute on function public.ma_set_material_public(uuid, boolean) to authenticated;
grant execute on function public.ma_save_public_settings(boolean, int, int, date[], text, text, text, text) to authenticated;
grant execute on function public.ma_cancel_loan(uuid, text, boolean) to authenticated;
