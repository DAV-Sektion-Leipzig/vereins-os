-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Gemeinsame Funktion ad_today() und Umstellung der Administration.
-- Sonst unverändert gegenüber der bisherigen Fassung.

create function public.ad_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

comment on function public.ad_today() is 'Heute in Europe/Berlin. Statt current_date verwenden (docs/architektur.md).';

revoke all on function public.ad_today() from public, anon, authenticated;
grant execute on function public.ad_today() to authenticated, service_role;

-- Gab es schon doppelt; beide Namen bleiben, weil Funktionen, Ansichten und Specs sie verwenden
create or replace function public.gr_today()
returns date
language sql
stable
set search_path = ''
as $$
  select public.ad_today();
$$;

create or replace function public.ma_today()
returns date
language sql
stable
set search_path = ''
as $$
  select public.ad_today();
$$;

create or replace function public.ad_find_similar_persons(p_first text, p_last text, p_email text)
returns table (person_id uuid, first_name text, last_name text, preferred_name text, birth_year int,
               volunteer_status public.ea_volunteer_status, left_since date, is_visible boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_birth_type uuid;
  v_birth_level public.ea_read_level;
  v_show_birth boolean := false;
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not (public.ad_has_level('AD', 'edit') or public.ad_has_any_level('EA', 'edit') or public.ad_has_level('GR', 'edit')
          or public.ad_has_any_level('EZ', 'edit') or public.ad_has_any_level('TK', 'edit')) then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;

  -- Geburtsjahr nur nach der Lesestufe der Art Geburtsdatum (R40, Ü2)
  select t.id, t.read_level into v_birth_type, v_birth_level
    from public.ea_property_types t where t.system_key = 'birth_date';
  v_show_birth := case v_birth_level
    when 'all' then true
    when 'office' then public.ad_has_level('AD', 'read') or public.ad_has_level('EA', 'manage')
                       or public.ad_has_level('GR', 'manage')
    when 'confidential' then public.ad_has_level('AD', 'read')
    else false
  end;

  return query
  select p.id, p.first_name, p.last_name, p.preferred_name,
         case when v_show_birth then (
           select extract(year from (b.field_values ->> 'date')::date)::int
             from public.ea_properties b
            where b.person_id = p.id
              and b.property_type_id = v_birth_type
              and b.field_values ? 'date'
            order by (b.valid_from <= public.ad_today() and (b.valid_to is null or b.valid_to >= public.ad_today())) desc,
                     b.valid_from desc
            limit 1
         ) end,
         p.volunteer_status,
         case when p.volunteer_status = 'left' then p.volunteer_status_since end,
         public.ea_person_visible(p.id)
    from public.ea_persons p
   where p.kind = 'human'
     and (
       (lower(btrim(p.last_name)) = lower(btrim(coalesce(p_last, '')))
        and (public.ad_first_names_match(p_first, p.first_name)
             or public.ad_first_names_match(p_first, p.preferred_name)))
       or (v_email <> '' and (
             exists (select 1 from public.ad_accesses a
                      where a.person_id = p.id and lower(a.login_email::text) = v_email)
             or exists (
               select 1
                 from public.ea_properties c
                 join public.ea_property_types ct on ct.id = c.property_type_id and ct.system_key = 'contact'
                where c.person_id = p.id
                  and (lower(c.field_values ->> 'email') = v_email or lower(c.field_values ->> 'dav_email') = v_email)
             )))
     )
   order by p.last_name, p.first_name;
end;
$$;

create or replace function public.ad_has_approve(p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.ad_accesses a
      join public.ad_template_assignments ta on ta.person_id = a.person_id
      join public.ad_template_rights r on r.template_id = ta.template_id
     where a.auth_user_id = auth.uid()
       and a.status = 'active'
       and ta.revoked_at is null
       and (ta.valid_from is null or ta.valid_from <= public.ad_today())
       and (ta.valid_to is null or ta.valid_to >= public.ad_today())
       and r.module_code = p_module
       and r.object is null
       and r.scope = 'all'
       and r.can_approve
  );
$$;

create or replace function public.ad_has_budget_maintain()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.ad_accesses a
      join public.ad_template_assignments ta on ta.person_id = a.person_id
      join public.ad_template_rights r on r.template_id = ta.template_id
     where a.auth_user_id = auth.uid()
       and a.status = 'active'
       and ta.revoked_at is null
       and (ta.valid_from is null or ta.valid_from <= public.ad_today())
       and (ta.valid_to is null or ta.valid_to >= public.ad_today())
       and r.module_code = 'DS'
       and r.object is null
       and r.scope = 'all'
       and r.level <> 'none'
       and r.can_maintain_budget
  );
$$;

create or replace function public.ad_manage_remains(p_exclude_person uuid default null, p_exclude_assignment uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.ad_accesses a
      join public.ad_template_assignments ta on ta.person_id = a.person_id
      join public.ad_template_rights r on r.template_id = ta.template_id
     where a.status = 'active'
       and (p_exclude_person is null or a.person_id <> p_exclude_person)
       and (p_exclude_assignment is null or ta.id <> p_exclude_assignment)
       and ta.revoked_at is null
       and (ta.valid_from is null or ta.valid_from <= public.ad_today())
       and (ta.valid_to is null or ta.valid_to >= public.ad_today())
       and r.module_code = 'AD'
       and r.object is null
       and r.scope = 'all'
       and r.level = 'manage'
  );
$$;

create or replace function public.ad_my_approve_referate(p_module text)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct ar.referat_id), '{}')
    from public.ad_accesses a
    join public.ad_template_assignments ta on ta.person_id = a.person_id
    join public.ad_template_rights r on r.template_id = ta.template_id
    join public.ad_assignment_referate ar on ar.assignment_id = ta.id
   where a.auth_user_id = auth.uid()
     and a.status = 'active'
     and ta.revoked_at is null
     and (ta.valid_from is null or ta.valid_from <= public.ad_today())
     and (ta.valid_to is null or ta.valid_to >= public.ad_today())
     and r.module_code = p_module
     and r.object is null
     and r.scope = 'referat'
     and r.can_approve;
$$;

create or replace function public.ad_my_modules()
returns table (code text, name text, level public.ad_level)
language sql
stable
security definer
set search_path = ''
as $$
  with lv as (
    select m.code, m.name, m.sort_order,
           greatest(
             public.ad_user_level(m.code),
             coalesce((
               select max(r.level)
                 from public.ad_accesses a
                 join public.ad_template_assignments ta on ta.person_id = a.person_id
                 join public.ad_template_rights r on r.template_id = ta.template_id
                where a.auth_user_id = auth.uid()
                  and a.status = 'active'
                  and ta.revoked_at is null
                  and (ta.valid_from is null or ta.valid_from <= public.ad_today())
                  and (ta.valid_to is null or ta.valid_to >= public.ad_today())
                  and r.module_code = m.code
                  and r.object is null
                  and r.scope = 'referat'
                  and exists (select 1 from public.ad_assignment_referate ar where ar.assignment_id = ta.id)
             ), 'none')
           ) as level
      from public.ad_modules m
     where m.is_available
  )
  select lv.code, lv.name, lv.level
    from lv
   where lv.level >= 'read'
   order by lv.sort_order;
$$;

create or replace function public.ad_my_referate(p_module text, p_min public.ad_level)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct ar.referat_id), '{}')
    from public.ad_accesses a
    join public.ad_template_assignments ta on ta.person_id = a.person_id
    join public.ad_template_rights r on r.template_id = ta.template_id
    join public.ad_assignment_referate ar on ar.assignment_id = ta.id
   where a.auth_user_id = auth.uid()
     and a.status = 'active'
     and ta.revoked_at is null
     and (ta.valid_from is null or ta.valid_from <= public.ad_today())
     and (ta.valid_to is null or ta.valid_to >= public.ad_today())
     and r.module_code = p_module
     and r.object is null
     and r.scope = 'referat'
     and r.level >= p_min;
$$;

create or replace function public.ad_payout_settings_at(p_date date)
returns table (debtor_name text, iban text, bic text, ledger_account text, valid_from date, creditor_id text,
               ledger_account_collection text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.ad_has_level('AD', 'read') or public.ad_has_level('FI', 'manage')) then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  return query
  select s.debtor_name, s.iban, s.bic, s.ledger_account, s.valid_from, s.creditor_id, s.ledger_account_collection
    from public.ad_payout_settings s
   where s.valid_from <= coalesce(p_date, public.ad_today())
   order by s.valid_from desc
   limit 1;
end;
$$;

create or replace function public.ad_qualification_usage_all()
returns table (qualification_type_id uuid, persons int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_can_edit_qualification_types() then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  return query
    select (p.field_values ->> f.key)::uuid as qualification_type_id,
           count(distinct p.person_id)::int as persons
      from public.ea_properties p
      join public.ea_property_fields f
        on f.property_type_id = p.property_type_id and f.data_type = 'qualification_type'
     where nullif(p.field_values ->> f.key, '') is not null
       and p.valid_from <= public.ad_today()
       and (p.valid_to is null or p.valid_to >= public.ad_today())
     group by 1;
end;
$$;

create or replace function public.ad_rates_at(p_date date)
returns table (
  rate_key text, label text, rate_group public.ad_rate_group, unit text, value numeric, percent numeric,
  fixed numeric, active boolean, valid_from date, source text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_can_read_rates() then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  return query
  select distinct on (r.rate_key)
         r.rate_key, r.label, r.rate_group, r.unit, r.value, r.percent, r.fixed, r.active, r.valid_from, r.source
    from public.ad_rates r
   where r.valid_from <= coalesce(p_date, public.ad_today())
   order by r.rate_key, r.valid_from desc;
end;
$$;

create or replace function public.ad_remuneration_default_at(p_event_kind text, p_span text, p_date date)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind uuid;
begin
  if not public.ad_can_read_remuneration() then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  select d.kind_id into v_kind
    from public.ad_remuneration_defaults d
   where d.event_kind = p_event_kind
     and d.span = p_span
     and d.valid_from <= coalesce(p_date, public.ad_today())
   order by d.valid_from desc
   limit 1;
  return v_kind;
end;
$$;

create or replace function public.ad_revoke_template(p_person uuid, p_template uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_assignment uuid;
begin
  if not public.ad_has_level('AD', 'edit') then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;

  -- Aktive Zugänge sperren, damit parallele Entzüge nicht beide den vorletzten Admin sehen
  perform 1 from public.ad_accesses a where a.status = 'active' for update;

  select ta.id into v_assignment
    from public.ad_template_assignments ta
   where ta.person_id = p_person and ta.template_id = p_template and ta.revoked_at is null;

  if v_assignment is not null then
    -- Notfall-Admin (R14): die Vorlage, über die er AD = verwalten hat, bleibt
    if exists (
      select 1 from public.ad_accesses a where a.person_id = p_person and a.is_emergency
    ) and exists (
      select 1 from public.ad_template_rights r
       where r.template_id = p_template and r.module_code = 'AD' and r.object is null
         and r.scope = 'all' and r.level = 'manage'
    ) and not exists (
      select 1
        from public.ad_template_assignments ta
        join public.ad_template_rights r on r.template_id = ta.template_id
       where ta.person_id = p_person
         and ta.id <> v_assignment
         and ta.revoked_at is null
         and (ta.valid_from is null or ta.valid_from <= public.ad_today())
         and (ta.valid_to is null or ta.valid_to >= public.ad_today())
         and r.module_code = 'AD' and r.object is null and r.scope = 'all' and r.level = 'manage'
    ) then
      raise exception 'AD_EMERGENCY_PROTECTED' using errcode = 'P0001';
    end if;

    if public.ad_manage_remains() and not public.ad_manage_remains(p_exclude_assignment => v_assignment) then
      raise exception 'AD_LAST_ADMIN' using errcode = 'P0001';
    end if;
  end if;

  update public.ad_template_assignments ta
     set revoked_at = now(), revoked_by = auth.uid()
   where ta.person_id = p_person and ta.template_id = p_template and ta.revoked_at is null;

  if found then
    select t.name into v_name from public.ad_templates t where t.id = p_template;
    insert into public.ad_audit_log (subject_person_id, action, details)
    values (p_person, 'template_revoked', v_name);
  end if;
end;
$$;

create or replace function public.ad_template_rights_keep_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Letzter aktiver Admin (unverändert)
  if exists (
    select 1
      from public.ad_accesses a
      join public.ad_template_assignments ta on ta.person_id = a.person_id
     where ta.template_id = old.template_id
       and a.status = 'active'
       and ta.revoked_at is null
       and (ta.valid_from is null or ta.valid_from <= public.ad_today())
       and (ta.valid_to is null or ta.valid_to >= public.ad_today())
  ) and not public.ad_manage_remains() then
    raise exception 'AD_LAST_ADMIN' using errcode = 'P0001';
  end if;

  -- Notfallzugang behält AD = verwalten (R14)
  if exists (
    select 1
      from public.ad_accesses a
      join public.ad_template_assignments ta on ta.person_id = a.person_id
     where a.is_emergency
       and ta.template_id = old.template_id
       and ta.revoked_at is null
       and (ta.valid_from is null or ta.valid_from <= public.ad_today())
       and (ta.valid_to is null or ta.valid_to >= public.ad_today())
       and not exists (
         select 1
           from public.ad_template_assignments ta2
           join public.ad_template_rights r on r.template_id = ta2.template_id
          where ta2.person_id = a.person_id
            and ta2.revoked_at is null
            and (ta2.valid_from is null or ta2.valid_from <= public.ad_today())
            and (ta2.valid_to is null or ta2.valid_to >= public.ad_today())
            and r.module_code = 'AD' and r.object is null and r.scope = 'all' and r.level = 'manage'
       )
  ) then
    raise exception 'AD_EMERGENCY_PROTECTED' using errcode = 'P0001';
  end if;
  return null;
end;
$$;

create or replace function public.ad_user_level(p_module text)
returns public.ad_level
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_level public.ad_level;
begin
  select max(r.level)
    into v_level
    from public.ad_accesses a
    join public.ad_template_assignments ta on ta.person_id = a.person_id
    join public.ad_template_rights r on r.template_id = ta.template_id
   where a.auth_user_id = auth.uid()
     and a.status = 'active'
     and ta.revoked_at is null
     and (ta.valid_from is null or ta.valid_from <= public.ad_today())
     and (ta.valid_to is null or ta.valid_to >= public.ad_today())
     and r.module_code = p_module
     and r.object is null
     and r.scope = 'all';

  return coalesce(v_level, 'none');
end;
$$;

create or replace view public.ad_v_person_overview
with (security_invoker = true)
as
select p.id as person_id,
       p.first_name,
       p.preferred_name,
       p.last_name,
       p.kind,
       p.created_in,
       p.volunteer_status,
       p.volunteer_status_since,
       a.login_email,
       coalesce(a.status, 'none') as access_status,
       coalesce(public.gr_person_has_group_relation(p.id), false) as has_group_relation,
       coalesce((
         select array_agg(
                  t.name || coalesce(' (' || (
                    select string_agg(r.name, ', ' order by r.sort_order, r.name)
                      from public.ad_assignment_referate ar
                      join public.ea_referate r on r.id = ar.referat_id
                     where ar.assignment_id = ta.id
                  ) || ')', '')
                  order by t.name)
           from public.ad_template_assignments ta
           join public.ad_templates t on t.id = ta.template_id
          where ta.person_id = p.id
            and ta.revoked_at is null
            and (ta.valid_from is null or ta.valid_from <= public.ad_today())
            and (ta.valid_to is null or ta.valid_to >= public.ad_today())
       ), '{}') as templates
  from public.ea_persons p
  left join public.ad_accesses a on a.person_id = p.id;
