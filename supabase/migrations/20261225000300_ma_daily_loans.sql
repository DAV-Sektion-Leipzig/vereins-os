-- Materialausleihe Iteration 1a (spec.md MA v0.5 Teil B, B-T3; R24, A23; US-MA-22; plan.md P22): ma_daily() leert
-- zusätzlich 6 Monate nach dem Rückgabedatum die Personendaten der Ausleihen, auch der abgesagten. Stücke, Zeitraum und
-- Status bleiben für die Auswertung. Der bestehende Cron-Eintrag ma_daily ruft die Funktion weiter auf.

create or replace function public.ma_daily()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  update public.ma_loans
     set person_id = null, borrower_name = null, borrower_email = null, note = null, cancel_reason = null,
         anonymized_at = now()
   where anonymized_at is null
     and ends_on < (public.ma_today() - interval '6 months')::date;

  delete from public.ma_pieces
   where condition = 'retired'
     and retired_at < now() - interval '5 years';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.ma_daily() from public, anon, authenticated;
