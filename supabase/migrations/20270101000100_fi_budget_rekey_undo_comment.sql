-- Umschlüsselung zurücknehmen: Die Bemerkung aus dem Dialog wird an der beendeten Regel gespeichert, wie bei
-- fi_budget_rule_end. Ohne p_comment bleibt der bisherige Aufruf gültig.
drop function public.fi_budget_rekey_undo(uuid);

create function public.fi_budget_rekey_undo(p_rule uuid, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_year smallint;
begin
  perform public.fi_budget_require_maintain();
  update public.fi_budget_rules
     set valid_to = now(), comment = coalesce(nullif(left(btrim(coalesce(p_comment, '')), 500), ''), comment)
   where id = p_rule and rule_type = 'booking' and valid_to is null
  returning year into v_year;
  if v_year is null then
    raise exception 'FI_BUDGET_RULE_UNKNOWN' using errcode = 'P0001';
  end if;
  perform public.fi_budget_write_log(v_year, 'rekey_undo', p_rule, '{}');
end;
$$;

revoke all on function public.fi_budget_rekey_undo(uuid, text) from public, anon;
grant execute on function public.fi_budget_rekey_undo(uuid, text) to authenticated;
