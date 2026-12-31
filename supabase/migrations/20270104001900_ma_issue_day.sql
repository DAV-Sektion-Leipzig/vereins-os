-- Materialausleihe: Beginn einer reservierten Ausleihe vor der Ausgabe auf den tatsächlichen Tag setzen (US-MA-26, R47).
-- Steigt dadurch die Ausleihgebühr, lässt sich der neue Betrag erst danach als eingegangen bestätigen. ma_save_loan
-- nimmt keinen Beginn in der Vergangenheit an, deshalb ein eigener Weg für nachgetragene Ausgaben.
create function public.ma_set_issue_day(p_id uuid, p_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_pieces uuid[];
  v_detail text;
begin
  perform public.ma_require('edit');
  v_loan := public.ma_lock_loan(p_id, 'reserved');
  perform public.ma_check_day(p_on);
  if p_on > v_loan.ends_on then
    raise exception 'MA_LOAN_EXPIRED' using errcode = 'P0001';
  end if;
  v_pieces := array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = p_id order by lp.piece_id);
  perform 1 from public.ma_pieces p where p.id = any (v_pieces) order by p.id for update;
  v_detail := public.ma_taken_detail(v_pieces, p_on, v_loan.ends_on, p_id);
  if v_detail is not null then
    raise exception 'MA_PIECE_TAKEN' using errcode = 'P0001', detail = v_detail;
  end if;
  update public.ma_loans set starts_on = p_on where id = p_id;
  update public.ma_loan_pieces set starts_on = p_on where loan_id = p_id;
  perform public.ma_drop_stale_amounts(p_id);
end;
$$;

revoke all on function public.ma_set_issue_day(uuid, date) from public, anon, authenticated;
grant execute on function public.ma_set_issue_day(uuid, date) to authenticated;
