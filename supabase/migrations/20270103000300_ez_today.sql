-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Umstellung auf public.ad_today() (Anwesenheitserfassung).
-- Sonst unverändert gegenüber der bisherigen Fassung.

create or replace function public.ez_remuneration_default(p_kind public.ez_event_kind, p_span public.ez_span, p_date date)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.kind_id from public.ad_remuneration_defaults d
   where d.event_kind = p_kind::text and d.span = p_span::text and d.valid_from <= coalesce(p_date, public.ad_today())
   order by d.valid_from desc limit 1;
$$;
