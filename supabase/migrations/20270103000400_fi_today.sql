-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Umstellung auf public.ad_today() (Finanzen).
-- Sonst unverändert gegenüber der bisherigen Fassung.

create or replace function public.fi_budget_purge()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_limit smallint := extract(year from public.ad_today())::smallint - 2;
  v_old smallint := extract(year from public.ad_today())::smallint - 6;
  v_bookings int;
  v_totals int;
  v_rules int;
  v_proposals int;
  v_months int;
  v_plans int;
  v_r jsonb;
begin
  begin
    delete from public.fi_budget_account_totals t using public.fi_budget_imports im
     where im.id = t.import_id and im.year <= v_limit;
    get diagnostics v_totals = row_count;
    delete from public.fi_budget_bookings where year <= v_limit;
    get diagnostics v_bookings = row_count;
    delete from public.fi_budget_proposals where year <= v_limit;
    get diagnostics v_proposals = row_count;
    delete from public.fi_budget_rules where year <= v_limit and rule_type = 'booking';
    get diagnostics v_rules = row_count;
    delete from public.fi_budget_month_totals where year <= v_old;
    get diagnostics v_months = row_count;
    -- Finanzplan mit allem, was daran hängt; Reihenfolge wegen „on delete restrict“
    delete from public.fi_budget_reallocations where year <= v_old;
    delete from public.fi_budget_proposals where year <= v_old;
    delete from public.fi_budget_rules where year <= v_old;
    delete from public.fi_budget_items where year <= v_old;
    delete from public.fi_budget_plans where year <= v_old;
    get diagnostics v_plans = row_count;
    delete from public.fi_budget_log where at < now() - interval '5 years';
    v_r := jsonb_build_object('bookings', v_bookings, 'account_totals', v_totals, 'booking_rules', v_rules,
      'proposals', v_proposals, 'month_totals', v_months, 'plans', v_plans);
    perform public.fi_budget_write_log(null, 'purge', null, v_r);
    return v_r;
  exception when others then
    insert into public.fi_budget_log (action, details, actor)
    values ('purge_failed', jsonb_build_object('error', sqlerrm), null);
    return jsonb_build_object('error', sqlerrm);
  end;
end;
$$;

create or replace function public.fi_create_collection_run(p_month date, p_due_date date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_due date := coalesce(p_due_date, public.fi_default_due_date());
  v_start date := public.ad_collection_start();
  v_number smallint;
  v_id uuid;
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  -- R36: kein vergangener Monat, nicht vor dem Stichtag (ohne Stichtag kein Buchungslauf)
  if v_month is null or v_start is null or v_month < v_start
     or v_month < date_trunc('month', public.ad_today())::date then
    raise exception 'FI_COLLECTION_MONTH' using errcode = 'P0001';
  end if;
  if v_due < public.fi_next_business_day(public.ad_today()) then
    raise exception 'FI_DUE_DATE' using errcode = 'P0001';
  end if;
  insert into public.fi_collection_counters (month, last_number) values (v_month, 1)
  on conflict (month) do update set last_number = public.fi_collection_counters.last_number + 1
  returning last_number into v_number;
  insert into public.fi_collection_runs (month, number, due_date) values (v_month, v_number, v_due)
  returning id into v_id;
  perform public.fi_fill_collection_run(v_id);
  return v_id;
end;
$$;

create or replace function public.fi_create_payout_run(p_year smallint, p_half smallint, p_execution_date date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number smallint;
  v_id uuid;
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  if p_half is null or p_half not in (1, 2) or p_year is null or p_year not between 2026 and 2100 then
    raise exception 'FI_PERIOD_INVALID' using errcode = 'P0001';
  end if;
  if p_execution_date is null or p_execution_date < public.ad_today() then
    raise exception 'FI_EXECUTION_DATE' using errcode = 'P0001';
  end if;
  insert into public.fi_run_counters (year, half, last_number) values (p_year, p_half, 1)
  on conflict (year, half) do update set last_number = public.fi_run_counters.last_number + 1
  returning last_number into v_number;
  insert into public.fi_payout_runs (year, half, number, execution_date)
  values (p_year, p_half, v_number, p_execution_date)
  returning id into v_id;
  update public.fi_settlements s
     set payout_run_id = v_id
   where s.year = p_year and s.half = p_half and s.status = 'submitted' and s.payout_run_id is null
     and public.fi_payable(s.id);
  return v_id;
end;
$$;

create or replace function public.fi_default_due_date(p_today date default public.ad_today())
returns date language sql stable set search_path = '' as $$
  select case extract(isodow from p_today + 3)::int when 6 then p_today + 5 when 7 then p_today + 4 else p_today + 3 end;
$$;

create or replace function public.fi_expire(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_s public.fi_settlements%rowtype;
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  foreach v_id in array coalesce(p_ids, '{}') loop
    v_s := public.fi_lock_settlement(v_id);
    if v_s.status <> 'closed' then
      raise exception 'FI_STATUS' using errcode = 'P0001', detail = v_id::text;
    end if;
    if public.ad_today() <= public.ad_settlement_deadline(v_s.year, v_s.half) then
      raise exception 'FI_DEADLINE_NOT_PASSED' using errcode = 'P0001', detail = v_id::text;
    end if;
    update public.fi_settlements set status = 'expired', expired_at = now(), expired_by = auth.uid() where id = v_id;
    perform public.fi_log(v_id, 'expired');
  end loop;
end;
$$;

create or replace function public.fi_get_collection_run(p_run uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_r public.fi_collection_runs%rowtype;
  v_ids uuid[];
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_r from public.fi_collection_runs r where r.id = p_run;
  if not found then
    raise exception 'FI_NOT_FOUND' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(c.contract_id), '{}') into v_ids from public.fi_collections c where c.run_id = p_run;
  return jsonb_build_object(
    'run', to_jsonb(v_r) - 'released_by' - 'created_by'
           || jsonb_build_object('released_by_name', public.fi_person_label(v_r.released_by_person_id)),
    'settings_ok', exists (select 1 from public.ad_payout_settings_at(v_r.due_date) s where s.creditor_id is not null),
    'min_due_date', public.fi_next_business_day(public.ad_today()),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'contract_id', c.contract_id, 'included', c.included, 'excluded_reason', c.excluded_reason,
               'participant_name', public.fi_person_label(c.participant_person_id),
               'participant_last_name', p.last_name,
               'holder_name', public.fi_person_label(c.holder_person_id),
               'group_id', c.group_id, 'group_label', c.group_label,
               'mandate_reference', c.mandate_reference, 'mandate_signed_on', c.mandate_signed_on,
               'iban_last4', right(g.iban, 4), 'sequence', c.sequence,
               'monthly_amount', c.monthly_amount, 'extra_amount', c.extra_amount, 'extra_text', c.extra_text,
               'extra_reason', c.extra_reason, 'amount', c.amount, 'remittance', c.remittance,
               'end_to_end_id', c.end_to_end_id, 'sort_no', c.sort_no,
               -- R44: Bankverbindung seit dem letzten freigegebenen Einzug geändert
               'bank_changed_since_last', coalesce((
                 select l.bank_check <> c.bank_check
                   from public.fi_collections l join public.fi_collection_runs lr on lr.id = l.run_id
                  where l.contract_id = c.contract_id and lr.status = 'released' and l.run_id <> p_run
                    and l.month < c.month
                  order by l.month desc limit 1), false))
             order by c.sort_no nulls last, c.group_label, p.last_name, coalesce(p.preferred_name, p.first_name))
        from public.fi_collections c
        join public.ea_persons p on p.id = c.participant_person_id
        left join public.gr_contracts_for_collection(null, v_ids) g on g.contract_id = c.contract_id
       where c.run_id = p_run), '[]'));
end;
$$;

create or replace function public.fi_list_settlements(
  p_year smallint, p_half smallint, p_status public.fi_settlement_status default null, p_group uuid default null,
  p_with_hint boolean default null, p_to_confirm boolean default null, p_deadline_passed boolean default null,
  p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, person_id uuid, display_name text, groups text[], amount numeric, status public.fi_settlement_status,
  hints text[], referate jsonb, payable boolean, has_new_events boolean, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_confirm uuid[] := public.fi_confirm_referate();
  v_deadline date;
begin
  if not (public.fi_can_read_all() or cardinality(public.fi_read_referate()) > 0) then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  if p_deadline_passed then
    v_deadline := public.ad_settlement_deadline(p_year, p_half);
  end if;
  return query
  with s as (
    select s.*, public.fi_settlement_info(s.id) as info
      from public.fi_settlements s
     where s.year = p_year and s.half = p_half
       and public.fi_can_read_settlement(s.id)
       and (p_status is null or s.status = p_status)
       and (p_group is null or exists (select 1 from public.fi_settlement_items i
                                        where i.settlement_id = s.id and i.group_id = p_group))
       and (not coalesce(p_to_confirm, false)
            or (s.status = 'draft' and exists (
                  select 1 from public.fi_settlement_items i
                   where i.settlement_id = s.id and i.referat_id = any (v_confirm)
                     and not exists (select 1 from public.fi_settlement_confirmations c
                                      where c.settlement_id = s.id and c.referat_id = i.referat_id))))
       and (not coalesce(p_deadline_passed, false) or (s.status = 'closed' and public.ad_today() > v_deadline))
  )
  select s.id, s.person_id, public.fi_person_label(s.person_id),
         array(select distinct coalesce(g.name, r.name) from public.fi_settlement_items i
                 join public.ea_referate r on r.id = i.referat_id
                 left join public.gr_groups g on g.id = i.group_id
                where i.settlement_id = s.id order by 1),
         s.amount, s.status,
         array(select jsonb_array_elements_text(s.info -> 'hints')),
         (select jsonb_agg(jsonb_build_object(
                   'referat_id', x.referat_id, 'name', r.name,
                   'confirmed', exists (select 1 from public.fi_settlement_confirmations c
                                         where c.settlement_id = s.id and c.referat_id = x.referat_id))
                 order by r.name)
            from (select distinct i.referat_id from public.fi_settlement_items i where i.settlement_id = s.id) x
            join public.ea_referate r on r.id = x.referat_id),
         (s.info ->> 'payable')::boolean, s.has_new_events, count(*) over ()
    from s
    join public.ea_persons p on p.id = s.person_id
   where p_with_hint is null or (jsonb_array_length(s.info -> 'hints') > 0) = p_with_hint
   order by p.last_name, coalesce(p.preferred_name, p.first_name)
   limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.fi_payout_export(p_run uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_r public.fi_payout_runs%rowtype;
  v_ids uuid[];
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_r from public.fi_payout_runs r where r.id = p_run;
  if not found then
    raise exception 'FI_NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_r.status <> 'released' then
    raise exception 'FI_STATUS' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(distinct pl.person_id), '{}') into v_ids from public.fi_payout_lines pl where pl.run_id = p_run;

  return jsonb_build_object(
    'run', jsonb_build_object('id', v_r.id, 'year', v_r.year, 'half', v_r.half, 'number', v_r.number,
                              'execution_date', v_r.execution_date, 'msg_id', v_r.msg_id, 'pmt_inf_id', v_r.pmt_inf_id,
                              'line_count', v_r.line_count, 'total', v_r.total, 'released_at', v_r.released_at,
                              'released_by_name', public.fi_person_label(v_r.released_by_person_id)),
    'debtor', (select to_jsonb(d) from public.ad_payout_settings_at(v_r.execution_date) d),
    'confirmations', coalesce((
      select jsonb_agg(jsonb_build_object('referat_name', x.referat_name, 'name', x.name, 'date', x.date,
                                          'is_substitute', x.is_substitute) order by x.referat_name, x.name)
        from (select distinct r.name as referat_name, public.fi_person_label(c.confirmed_by_person_id) as name,
                     (c.confirmed_at at time zone 'Europe/Berlin')::date as date, c.is_substitute
                from public.fi_settlement_confirmations c
                join public.ea_referate r on r.id = c.referat_id
               where c.settlement_id in (select pl.settlement_id from public.fi_payout_lines pl where pl.run_id = p_run)) x),
      '[]'),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
               'sort_no', pl.sort_no, 'last_name', p.last_name, 'first_name', p.first_name, 'amount', pl.amount,
               'group_label', pl.group_label, 'remittance', pl.remittance, 'end_to_end_id', pl.end_to_end_id,
               'account_holder', fd.account_holder, 'iban', fd.iban,
               'bank_changed', pl.bank_check is distinct from
                 (case when pl.bank_check like 'v2:%' or fd.iban is null
                       then public.fi_bank_check(fd.iban, fd.account_holder) else md5(fd.iban) end))
             order by pl.sort_no)
        from public.fi_payout_lines pl
        join public.ea_persons p on p.id = pl.person_id
        left join public.ea_person_finance_data(v_ids, public.ad_today()) fd on fd.person_id = pl.person_id
       where pl.run_id = p_run), '[]'));
end;
$$;

create or replace function public.fi_person_flags(p_person uuid, p_year int)
returns table (has_bank boolean, has_agreement boolean, has_tax_confirmation boolean, bank_check text)
language sql
stable
security definer
set search_path = ''
as $$
  select ba.iban is not null,
         exists (select 1 from public.ea_properties a
                   join public.ea_property_types t on t.id = a.property_type_id
                  where t.system_key = 'trainer_agreement' and a.person_id = p_person
                    and a.valid_from <= public.ad_today() and (a.valid_to is null or a.valid_to >= public.ad_today())
                    and coalesce((a.field_values ->> 'signed')::boolean, false)),
         exists (select 1 from public.ea_properties c
                   join public.ea_property_types t on t.id = c.property_type_id
                  where t.system_key = 'tax_free_confirmation' and c.person_id = p_person
                    and (nullif(c.field_values ->> 'year', '') is null
                         or nullif(c.field_values ->> 'year', '')::int = p_year)),
         public.fi_bank_check(ba.iban, ba.account_holder)
    from (select 1) one
    left join lateral (select b.field_values ->> 'iban' as iban, b.field_values ->> 'account_holder' as account_holder
                    from public.ea_properties b
                    join public.ea_property_types t on t.id = b.property_type_id
                   where t.system_key = 'bank_account' and b.person_id = p_person
                     and b.valid_from <= public.ad_today() and (b.valid_to is null or b.valid_to >= public.ad_today())
                   order by b.valid_from desc
                   limit 1) ba on true;
$$;

create or replace function public.fi_record_submission(p_id uuid, p_date date, p_late_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.fi_settlements%rowtype;
  v_deadline date;
  v_reason text := nullif(btrim(coalesce(p_late_reason, '')), '');
begin
  if not public.fi_can_manage() then
    raise exception 'FI_FORBIDDEN' using errcode = 'P0001';
  end if;
  v_s := public.fi_lock_settlement(p_id);
  if v_s.status <> 'closed' then
    raise exception 'FI_STATUS' using errcode = 'P0001';
  end if;
  if p_date is null or p_date > public.ad_today() then
    raise exception 'FI_DATE_FUTURE' using errcode = 'P0001';
  end if;
  v_deadline := public.ad_settlement_deadline(v_s.year, v_s.half);
  if p_date > v_deadline and (v_reason is null or char_length(v_reason) > 500) then
    raise exception 'FI_LATE_REASON_REQUIRED' using errcode = 'P0001', detail = v_deadline::text;
  end if;
  update public.fi_settlements
     set status = 'submitted', submitted_on = p_date,
         submitted_late_reason = case when p_date > v_deadline then v_reason end
   where id = p_id;
  perform public.fi_log(p_id, 'submitted', jsonb_build_object('date', p_date, 'late_reason',
    case when p_date > v_deadline then v_reason end));
end;
$$;

create or replace function public.fi_release_collection_run(p_run uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.fi_collection_runs%rowtype;
  v_changed text;
  v_prefix text;
  v_msg text;
begin
  v_r := public.fi_lock_collection_run(p_run);
  if not exists (select 1 from public.fi_collections c where c.run_id = p_run and c.included) then
    raise exception 'FI_COLLECTION_EMPTY' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.ad_payout_settings_at(v_r.due_date) s where s.creditor_id is not null) then
    raise exception 'FI_COLLECTION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;
  if v_r.due_date < public.fi_next_business_day(public.ad_today()) then
    raise exception 'FI_DUE_DATE' using errcode = 'P0001';
  end if;
  -- Verträge seit dem Erstellen bzw. Aktualisieren unverändert und am Monatsersten aktiv
  select public.fi_person_label(c.participant_person_id) into v_changed
    from public.fi_collections c
    left join public.gr_contracts_for_collection(v_r.month) g on g.contract_id = c.contract_id
   where c.run_id = p_run and c.included
     and (g.contract_id is null or g.monthly_amount <> c.monthly_amount or g.mandate_reference <> c.mandate_reference
          or g.mandate_signed_on <> c.mandate_signed_on or g.mandate_signed_on > v_r.due_date)
   limit 1;
  if v_changed is not null then
    raise exception 'FI_COLLECTION_CHANGED' using errcode = 'P0001', detail = v_changed;
  end if;

  delete from public.fi_collections c where c.run_id = p_run and not c.included;

  v_prefix := 'FI-L-' || to_char(v_r.month, 'YYYY-MM') || '-' || lpad(v_r.number::text, 2, '0');
  v_msg := v_prefix || '-' || substr(md5(gen_random_uuid()::text), 1, 8);
  with ordered as (
    select c.id,
           row_number() over (order by regexp_replace(c.group_label, '\d+', '', 'g'),
                                       nullif(substring(c.group_label from '\d+'), '')::int nulls first,
                                       c.group_label, p.last_name, coalesce(p.preferred_name, p.first_name), c.id) as n
      from public.fi_collections c
      join public.ea_persons p on p.id = c.participant_person_id
     where c.run_id = p_run
  )
  update public.fi_collections c
     set sequence = public.fi_collection_sequence(c.contract_id, gc.starts_on),
         sort_no = o.n,
         end_to_end_id = v_prefix || '-' || lpad(o.n::text, 4, '0'),
         remittance = left(c.group_label || ' Beitragszahlung ' || public.fi_month_name(c.month)
                           || coalesce(' ' || c.extra_text, ''), 140)
    from ordered o, public.gr_contracts gc
   where o.id = c.id and gc.id = c.contract_id;

  update public.fi_collection_runs r
     set status = 'released', msg_id = v_msg,
         pmt_inf_id_frst = case when x.frst_count > 0 then v_msg || '-FRST' end,
         pmt_inf_id_rcur = case when x.rcur_count > 0 then v_msg || '-RCUR' end,
         line_count = x.cnt, total = x.total, total_frst = x.total_frst, total_rcur = x.total_rcur,
         released_at = now(), released_by = auth.uid(), released_by_person_id = public.fi_my_person_id()
    from (select count(*)::int as cnt, coalesce(sum(c.amount), 0) as total,
                 count(*) filter (where c.sequence = 'FRST') as frst_count,
                 count(*) filter (where c.sequence = 'RCUR') as rcur_count,
                 coalesce(sum(c.amount) filter (where c.sequence = 'FRST'), 0) as total_frst,
                 coalesce(sum(c.amount) filter (where c.sequence = 'RCUR'), 0) as total_rcur
            from public.fi_collections c where c.run_id = p_run) x
   where r.id = p_run;
  return p_run;
end;
$$;

create or replace function public.fi_release_payout_run(p_run uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.fi_payout_runs%rowtype := public.fi_lock_run(p_run);
  v_ids uuid[];
  v_id uuid;
  v_prefix text;
  v_count int;
  v_total numeric;
begin
  if v_r.status <> 'draft' then
    raise exception 'FI_STATUS' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.ad_payout_settings_at(v_r.execution_date)) then
    raise exception 'FI_PAYOUT_SETTINGS_MISSING' using errcode = 'P0001';
  end if;
  perform 1 from public.fi_settlements s where s.payout_run_id = p_run for update;
  select coalesce(array_agg(s.id), '{}') into v_ids from public.fi_settlements s where s.payout_run_id = p_run;
  if cardinality(v_ids) = 0 then
    raise exception 'FI_RUN_EMPTY' using errcode = 'P0001';
  end if;
  foreach v_id in array v_ids loop
    if not public.fi_payable(v_id)
       or not exists (select 1 from public.fi_settlements s where s.id = v_id and s.status = 'submitted') then
      raise exception 'FI_NOT_PAYABLE' using errcode = 'P0001',
        detail = coalesce((select public.fi_person_label(s.person_id) from public.fi_settlements s where s.id = v_id), '');
    end if;
  end loop;
  if v_r.execution_date < public.ad_today() then
    raise exception 'FI_EXECUTION_DATE' using errcode = 'P0001';
  end if;

  v_prefix := 'FI-' || v_r.year || '-' || v_r.half || '-' || lpad(v_r.number::text, 2, '0');
  insert into public.fi_payout_lines (run_id, settlement_id, person_id, group_id, referat_id, group_label, amount,
                                      remittance, end_to_end_id, bank_check, sort_no)
  select p_run, l.settlement_id, l.person_id, l.group_id, l.referat_id, l.group_label, l.amount,
         left('ÜL-Vergütung ' || v_r.half || '. Hj ' || v_r.year || ' ' || l.group_label, 140),
         v_prefix || '-' || lpad(l.sort_no::text, 4, '0'),
         (select f.bank_check from public.fi_person_flags(l.person_id, v_r.year) f),
         l.sort_no
    from public.fi_lines_for(v_ids) l;
  select count(*), coalesce(sum(pl.amount), 0) into v_count, v_total from public.fi_payout_lines pl where pl.run_id = p_run;
  if v_count = 0 then
    raise exception 'FI_RUN_EMPTY' using errcode = 'P0001';
  end if;

  update public.fi_payout_runs
     set status = 'released', msg_id = v_prefix || '-' || substr(md5(gen_random_uuid()::text), 1, 8),
         pmt_inf_id = v_prefix || '-P', line_count = v_count, total = v_total,
         released_at = now(), released_by = auth.uid(), released_by_person_id = public.fi_my_person_id()
   where id = p_run;
  update public.fi_settlements set status = 'paid' where id = any (v_ids);
  foreach v_id in array v_ids loop
    perform public.fi_log(v_id, 'paid', jsonb_build_object('run', p_run, 'number', v_r.number,
                                                          'execution_date', v_r.execution_date));
  end loop;
  return p_run;
end;
$$;

create or replace function public.fi_update_collection_run(p_run uuid, p_due_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.fi_lock_collection_run(p_run);
  if p_due_date is null or p_due_date < public.fi_next_business_day(public.ad_today()) then
    raise exception 'FI_DUE_DATE' using errcode = 'P0001';
  end if;
  update public.fi_collection_runs set due_date = p_due_date where id = p_run;
  perform public.fi_fill_collection_run(p_run);
end;
$$;

create or replace function public.fi_update_payout_run(p_run uuid, p_execution_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.fi_payout_runs%rowtype := public.fi_lock_run(p_run);
begin
  if v_r.status <> 'draft' then
    raise exception 'FI_STATUS' using errcode = 'P0001';
  end if;
  if p_execution_date is null or p_execution_date < public.ad_today() then
    raise exception 'FI_EXECUTION_DATE' using errcode = 'P0001';
  end if;
  update public.fi_payout_runs set execution_date = p_execution_date where id = p_run;
end;
$$;
