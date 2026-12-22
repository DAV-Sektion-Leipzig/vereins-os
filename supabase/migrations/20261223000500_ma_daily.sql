-- Materialausleihe (spec.md MA v0.2, T5; Abschnitt 2.3 Job, A9): ausgesonderte Stücke werden 5 Jahre nach dem
-- Aussondern mit Verlauf und Werten gelöscht (Projektregel Historie und Löschung). Materialien bleiben bestehen.
-- ad_modules.is_available für MA setzt erst die Oberfläche (plan.md P14).

create function public.ma_daily()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  delete from public.ma_pieces
   where condition = 'retired'
     and retired_at < now() - interval '5 years';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.ma_daily() from public, anon, authenticated;

select cron.schedule('ma_daily', '10 3 * * *', 'select public.ma_daily()');
