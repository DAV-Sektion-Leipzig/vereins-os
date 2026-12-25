-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Umstellung auf public.ad_today() (Schnittstellen).
-- Sonst unverändert gegenüber der bisherigen Fassung.

create or replace function public.sc_persons_with_level(p_module text, p_min public.ad_level)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.person_id
    from public.ad_accesses a
    join public.ad_template_assignments ta on ta.person_id = a.person_id
    join public.ad_template_rights r on r.template_id = ta.template_id
   where a.status = 'active'
     and ta.revoked_at is null
     and (ta.valid_from is null or ta.valid_from <= public.ad_today())
     and (ta.valid_to is null or ta.valid_to >= public.ad_today())
     and r.module_code = p_module
     and r.object is null
     and r.scope = 'all'
   group by a.person_id
  having max(r.level) >= p_min;
$$;

create or replace function public.sc_recipient_email(p_person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select a.login_email::text from public.ad_accesses a where a.person_id = p_person and a.status = 'active'),
    (select nullif(btrim(c.field_values ->> 'email'), '')
       from public.ea_properties c
       join public.ea_property_types ct on ct.id = c.property_type_id and ct.system_key = 'contact'
      where c.person_id = p_person
        and c.valid_from <= public.ad_today()
        and (c.valid_to is null or c.valid_to >= public.ad_today())
        and nullif(btrim(c.field_values ->> 'email'), '') is not null
      order by c.valid_from desc
      limit 1)
  );
$$;
