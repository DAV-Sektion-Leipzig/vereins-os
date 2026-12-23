-- GR spec.md v0.5 (Product Owner 23.12.2026): Gruppenübersicht mit Gruppennummer und NoLimit-Nummer.
-- Neue Fassung von gr_group_overview (geänderter Rückgabetyp, daher drop/create). Reihenfolge: Gruppennummer
-- (Zahl, dann Zusatz wie „5a“), Gruppen ohne Nummer danach, jeweils nach Name.

drop function public.gr_group_overview(boolean);

create function public.gr_group_overview(p_include_dissolved boolean default false)
returns table (id uuid, name text, referat_id uuid, referat_name text, dissolved_on date, training_times_today text,
               active_count int, clarify_count int, no_emergency_count int, pending_count int,
               group_number text, nolimit_number text)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id, g.name, g.referat_id, r.name, g.dissolved_on,
         (select string_agg(public.gr_weekday_label(tt.weekday) || ' ' || to_char(tt.starts_at, 'HH24:MI') || '–'
                            || to_char(tt.ends_at, 'HH24:MI'), ' · ' order by tt.weekday, tt.starts_at)
            from public.gr_training_times tt
           where tt.group_id = g.id and tt.valid_from <= public.gr_today()
             and (tt.valid_to is null or tt.valid_to >= public.gr_today())),
         (select count(*)::int from public.gr_memberships m
           where m.group_id = g.id and m.joined_on <= public.gr_today()
             and (m.left_on is null or m.left_on >= public.gr_today())),
         (select count(*)::int from public.gr_v_memberships v where v.group_id = g.id and v.needs_clarification),
         (select count(*)::int from public.gr_v_memberships v
           where v.group_id = g.id and (v.left_on is null or v.left_on >= public.gr_today()) and not v.has_emergency_contact),
         (select count(*)::int from public.gr_pending_admissions a where a.group_id = g.id),
         g.group_number, g.nolimit_number
    from public.gr_groups g
    join public.ea_referate r on r.id = g.referat_id
   where public.ad_has_level('GR', 'read')
     and (p_include_dissolved or g.dissolved_on is null)
   order by g.group_number is null,
            (substring(g.group_number from '^[0-9]+'))::int nulls last,
            lower(g.group_number),
            g.name;
$$;

revoke all on function public.gr_group_overview(boolean) from public, anon, authenticated;
grant execute on function public.gr_group_overview(boolean) to authenticated;
