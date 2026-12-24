-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Umstellung auf public.ad_today() (Dashboard).
-- Sonst unverändert gegenüber der bisherigen Fassung.

create or replace function public.ds_budget_head(p_year smallint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_im record;
  v_r jsonb;
begin
  perform public.ds_budget_require_read();
  select * into v_im from public.fi_budget_imports where year = p_year and is_current;
  with o as (
    select i.kind, i.no_booking, coalesce(public.fi_budget_plan_current(i.id), 0) as plan,
           coalesce((select sum(a.amount) from public.fi_budget_assigned a where a.item_id = i.id), 0) as actual
      from public.fi_budget_items i where i.year = p_year and i.removed_at is null)
  select jsonb_build_object(
    'year', p_year,
    'has_plan', exists (select 1 from public.fi_budget_plans p where p.year = p_year),
    'expense_plan', coalesce(sum(plan) filter (where kind = 'expense'), 0),
    'expense_actual', coalesce(sum(actual) filter (where kind = 'expense'), 0),
    'expense_free', coalesce(sum(plan - actual) filter (where kind = 'expense'), 0),
    'income_plan', coalesce(sum(plan) filter (where kind = 'income'), 0),
    'income_actual', coalesce(sum(actual) filter (where kind = 'income'), 0),
    'income_missing', coalesce(sum(greatest(plan - actual, 0)) filter (where kind = 'income' and not no_booking), 0))
    into v_r from o;
  return v_r || jsonb_build_object(
    'data_until', v_im.data_until,
    'imported_at', v_im.imported_at,
    'progress', case when v_im.data_until is not null then
                  round((v_im.data_until - make_date(p_year, 1, 1) + 1)::numeric
                        / (make_date(p_year + 1, 1, 1) - make_date(p_year, 1, 1)) * 100, 1) end,
    'data_stale', p_year = extract(year from public.ad_today())
                  and (v_im.data_until is null or public.ad_today() - v_im.data_until > 42));
end;
$$;

create or replace function public.ds_budget_years()
returns setof smallint language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.ds_budget_require_read();
  return query select p.year from public.fi_budget_plans p
                where p.year >= extract(year from public.ad_today())::smallint - 1 order by p.year desc;
end;
$$;

create or replace function public.ds_todo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_year smallint := extract(year from public.ad_today())::smallint;
  v_r jsonb := '[]';
  v_n int;
  v_d date;
  v_maintain boolean := public.ad_has_budget_maintain();
begin
  -- Abrechnungen zur Bestätigung (Finanzen)
  select count(distinct s.id), min(public.ad_settlement_deadline(s.year, s.half)) into v_n, v_d
    from public.fi_settlements s join public.fi_settlement_items i on i.settlement_id = s.id
   where s.status = 'draft' and i.referat_id = any (public.fi_confirm_referate())
     and not exists (select 1 from public.fi_settlement_confirmations c
                      where c.settlement_id = s.id and c.referat_id = i.referat_id);
  if v_n > 0 then
    v_r := v_r || jsonb_build_object('type', 'settlements_confirm', 'count', v_n, 'deadline', v_d);
  end if;

  if not public.fi_budget_can_read() then
    return v_r;
  end if;

  -- eigene Anträge und Vorschläge: offen oder in den letzten 14 Tagen entschieden [ANNAHME]
  select v_r || coalesce(jsonb_agg(jsonb_build_object('type', 'own_' || t.request_type, 'id', t.id,
           'status', t.status, 'from_name', t.from_name, 'to_name', t.to_name, 'amount', t.amount,
           'decided_at', t.decided_at, 'decision_reason', t.decision_reason) order by t.requested_at desc), '[]')
    into v_r
    from public.ds_budget_requests(v_year) t
   where t.is_mine and (t.status in ('requested', 'proposed') or t.decided_at > now() - interval '14 days');

  if not v_maintain then
    return v_r;
  end if;

  select count(*) into v_n from public.fi_budget_reallocations
   where status = 'requested' and requested_by is distinct from auth.uid();
  if v_n > 0 then v_r := v_r || jsonb_build_object('type', 'reallocations_open', 'count', v_n); end if;
  select count(*) into v_n from public.fi_budget_proposals where status = 'proposed';
  if v_n > 0 then v_r := v_r || jsonb_build_object('type', 'proposals_open', 'count', v_n); end if;
  select count(*) into v_n from public.fi_budget_assigned where year = v_year and item_id is null;
  if v_n > 0 then v_r := v_r || jsonb_build_object('type', 'unassigned', 'count', v_n); end if;
  select count(*) into v_n from public.fi_budget_rules
   where year = v_year and valid_to is null and status in ('uncertain', 'open');
  if v_n > 0 then v_r := v_r || jsonb_build_object('type', 'rules_uncertain', 'count', v_n); end if;
  if exists (select 1 from public.fi_budget_plans where year = v_year) then
    v_d := public.fi_budget_data_until(v_year);
    if v_d is null or public.ad_today() - v_d > 42 then
      v_r := v_r || jsonb_build_object('type', 'data_stale', 'data_until', v_d);
    end if;
  end if;
  if exists (select 1 from public.fi_budget_log l where l.action = 'purge_failed'
                and not exists (select 1 from public.fi_budget_log k where k.action = 'purge' and k.at > l.at)) then
    v_r := v_r || jsonb_build_object('type', 'purge_failed');
  end if;
  return v_r;
end;
$$;
