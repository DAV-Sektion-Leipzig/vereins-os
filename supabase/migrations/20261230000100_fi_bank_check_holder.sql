-- Finanzen (FI): Hinweis „Bankverbindung seit der Freigabe geändert“ (R21) auch bei geändertem Kontoinhaber.
-- Bisher deckte der Prüfwert der Auszahlung nur die IBAN ab; der Einzug prüft IBAN und Kontoinhaber:in (R43).
-- Neue Prüfwerte beginnen mit „v2:“. Bereits freigegebene Runden behalten ihren Wert (nur IBAN) und werden weiter
-- nur auf die IBAN verglichen, sonst erschiene dort jede Zeile als geändert.

create function public.fi_bank_check(p_iban text, p_account_holder text)
returns text language sql immutable set search_path = '' as $$
  select case when p_iban is null then null
              else 'v2:' || md5(p_iban || '|' || coalesce(p_account_holder, '')) end;
$$;

revoke all on function public.fi_bank_check(text, text) from public, anon, authenticated;

comment on column public.fi_payout_lines.bank_check is
  'Prüfwert der Bankverbindung bei der Freigabe: „v2:“ + md5 aus IBAN und Kontoinhaber:in, ältere Zeilen md5 der IBAN; nur für den Hinweis „Bankverbindung seit der Freigabe geändert“ (R21), keine IBAN.';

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
                    and a.valid_from <= current_date and (a.valid_to is null or a.valid_to >= current_date)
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
                     and b.valid_from <= current_date and (b.valid_to is null or b.valid_to >= current_date)
                   order by b.valid_from desc
                   limit 1) ba on true;
$$;


-- Wie bisher, nur bank_changed geändert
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
                     c.confirmed_at::date as date, c.is_substitute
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
        left join public.ea_person_finance_data(v_ids, current_date) fd on fd.person_id = pl.person_id
       where pl.run_id = p_run), '[]'));
end;
$$;
