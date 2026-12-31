-- Auswertung der Gruppen im Dashboard (spec.md DS v0.3 Abschnitt 12, US-DS-23 bis US-DS-26): Kennzahlen je Gruppe und
-- Halbjahr, Betreuungsschlüssel, Gruppendetail. Nur lesend, keine neuen Tabellen. Das Alter der Teilnehmer:innen wird nur
-- intern berechnet und nie ausgegeben. „legacy“ = Übernahmezeit bis Ende 2026 (R30, Daten aus Microsoft Forms).

-- Nötige Betreuer:innen je Training (R41–R43); need = null heißt nicht prüfbar (Geburtsdatum fehlt). Alle Trainings einer
-- Gruppe in einem Aufruf, damit jedes Geburtsdatum nur einmal gesucht wird. Intern.
create function public.gr_supervision_needs(p_events uuid[])
returns table (event_id uuid, need int)
language sql
stable
security definer
set search_path = ''
as $$
  with att as materialized (
    select a.event_id, a.person_id, e.start_date
      from public.ez_attendances a join public.ez_events e on e.id = a.event_id
     where a.event_id = any (p_events) and a.role = 'participant' and a.status = 'present'
  ), birth as materialized (
    select distinct on (b.person_id) b.person_id, (b.field_values ->> 'date')::date as day
      from public.ea_properties b
      join public.ea_property_types t on t.id = b.property_type_id and t.system_key = 'birth_date'
     where b.person_id = any (array(select distinct person_id from att)) and b.field_values ? 'date'
     order by b.person_id, b.valid_from desc
  ), shares as (
    -- Anteile in Zwölfteln: 1:3 bis einschließlich 8, 1:4 bis einschließlich 14, darüber 1:6 (Glossar)
    select a.event_id,
           case when b.day is null then null
                when extract(year from age(a.start_date, b.day)) <= 8 then 4
                when extract(year from age(a.start_date, b.day)) <= 14 then 3
                else 2 end as share
      from att a left join birth b on b.person_id = a.person_id
  ), s as (
    select event_id, count(*) as n, count(share) as known, coalesce(sum(share), 0) as total, max(share) as youngest
      from shares group by event_id
  ), trials as (
    select t.event_id, count(*) as n from public.ez_trial_participants t where t.event_id = any (p_events) group by t.event_id
  )
  select ev.id,
         case when s.known < s.n or (coalesce(tr.n, 0) > 0 and s.youngest is null) then null
              else ceil((coalesce(s.total, 0) + coalesce(tr.n, 0) * coalesce(s.youngest, 0)) / 12.0)::int end
    from unnest(p_events) as ev (id)
    left join s on s.event_id = ev.id
    left join trials tr on tr.event_id = ev.id;
$$;

-- Betreuung einer Gruppe am Datum nach Funktion in Gruppe, mit der am längsten gültigen förderfähigen Lizenz (R36, G5). Intern.
create function public.ea_group_supervisors(p_group uuid, p_date date)
returns table (person_id uuid, first_name text, preferred_name text, last_name text, role text, since date,
               licensed boolean, license_name text, license_until date)
language sql
stable
security definer
set search_path = ''
as $$
  select f.person_id, pe.first_name, pe.preferred_name, pe.last_name, f.role, f.since,
         l.name is not null, l.name, l.valid_until
    from (
      select distinct on (p.person_id) p.person_id, public.gr_role(p.field_values ->> 'function') as role, p.valid_from as since
        from public.ea_properties p
        join public.ea_property_types t on t.id = p.property_type_id and t.system_key = 'group_function'
       where p.related_group_id = p_group
         and p.valid_from <= p_date and (p.valid_to is null or p.valid_to >= p_date)
         and public.gr_role(p.field_values ->> 'function') is not null
       order by p.person_id, array_position(array['group_lead', 'trainer', 'helper'],
                                            public.gr_role(p.field_values ->> 'function')), p.valid_from
    ) f
    join public.ea_persons pe on pe.id = f.person_id and pe.kind = 'human'
    left join lateral (
      select q.name, x.valid_until
        from public.ea_properties l
        join public.ea_property_types lt on lt.id = l.property_type_id and lt.system_key = 'license' and lt.read_level = 'all'
        join public.ad_qualification_types q on q.id = nullif(l.field_values ->> 'qualification_type', '')::uuid
                                            and q.kind = 'license' and q.dosb_eligible
        cross join lateral (select nullif(l.field_values ->> 'valid_until', '')::date as valid_until) x
       where l.person_id = f.person_id
         and l.valid_from <= p_date and (l.valid_to is null or l.valid_to >= p_date)
         and (x.valid_until is null or x.valid_until >= p_date)
       order by x.valid_until desc nulls first
       limit 1
    ) l on true;
$$;

-- Kennzahlen einer Gruppe im Zeitraum (R31–R35, R41–R43); einzige Rechenlogik für Übersicht, Vorjahr und Verlauf. Intern.
create function public.ez_group_figures(p_group uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_legacy boolean := p_from < date '2027-01-01';
  v_events uuid[];
  v_trainings int;
  v_cancelled int;
  v_tn int;
  v_present int;
  v_expected int;
  v_kids int;
  v_supervisors int;
  v_under int;
  v_unchecked int;
  v_trials int;
begin
  select coalesce(array_agg(e.id) filter (where e.cancelled_at is null and exists (
           select 1 from public.ez_attendances a where a.event_id = e.id and a.status = 'present')), '{}'),
         count(*) filter (where e.cancelled_at is not null)
    into v_events, v_cancelled
    from public.ez_events e
   where e.kind = 'training' and e.group_id = p_group and e.start_date between p_from and p_to;
  v_trainings := cardinality(v_events);

  if v_legacy then
    -- Ehemalige haben keine Teilnahme: Es zählen alle, die mindestens einmal da waren
    select count(distinct a.person_id) filter (where a.role = 'participant'),
           count(*) filter (where a.role = 'participant'),
           count(*) filter (where a.role <> 'participant')
      into v_tn, v_kids, v_supervisors
      from public.ez_attendances a
     where a.event_id = any (v_events) and a.status = 'present';
    v_present := v_kids;
    v_expected := v_tn * v_trainings;
  else
    select count(distinct m.person_id) into v_tn
      from public.gr_memberships m
     where m.group_id = p_group and m.joined_on <= p_to and (m.left_on is null or m.left_on >= p_to);
    select count(*), count(*) filter (where exists (
             select 1 from public.ez_attendances a
              where a.event_id = x.event_id and a.person_id = x.person_id and a.role = 'participant' and a.status = 'present'))
      into v_expected, v_present
      from (select distinct e.id as event_id, m.person_id
              from public.ez_events e
              join public.gr_memberships m on m.group_id = p_group and m.joined_on <= e.start_date
                                          and (m.left_on is null or m.left_on >= e.start_date)
             where e.id = any (v_events)) x;
    select count(*) filter (where x.need > x.supervisors), count(*) filter (where x.need is null)
      into v_under, v_unchecked
      from (select n.need,
                   (select count(*) from public.ez_attendances a
                     where a.event_id = n.event_id and a.status = 'present' and a.role <> 'participant') as supervisors
              from public.gr_supervision_needs(v_events) n) x;
    select count(*) into v_trials
      from public.ez_trial_participants t join public.ez_events e on e.id = t.event_id
     where e.kind = 'training' and e.group_id = p_group and e.cancelled_at is null
       and e.start_date > (p_to - interval '3 months')::date and e.start_date <= p_to;
  end if;

  return jsonb_build_object(
    'estimated', v_legacy,
    'trainings', v_trainings,
    'cancelled', case when not v_legacy then v_cancelled end,
    'participants', v_tn,
    'present', v_present,
    'expected', v_expected,
    'attendance', case when v_expected > 0 then round(v_present * 100.0 / v_expected, 1) end,
    'under_ratio', v_under,
    'unchecked', v_unchecked,
    'kids_per_supervisor', case when v_legacy and v_supervisors > 0 then round(v_kids::numeric / v_supervisors, 1) end,
    'trials', v_trials);
end;
$$;

-- Kennzahlen mit Betreuung, Ampeln und Status (R36, R38, R44). Intern.
create function public.ds_group_rated(p_group uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_f jsonb := public.ez_group_figures(p_group, p_from, p_to);
  v_trainings int := (v_f ->> 'trainings')::int;
  v_cancelled int := (v_f ->> 'cancelled')::int;
  v_present int := (v_f ->> 'present')::int;
  v_expected int := (v_f ->> 'expected')::int;
  v_licensed int;
  v_helpers int;
  v_a text;
  v_c text;
  v_r text;
  v_s text;
  v_status text;
begin
  -- Funktionen in Gruppen sind erst seit Ende 2026 eingetragen (R36)
  if p_from >= date '2026-07-01' then
    select count(*) filter (where s.role <> 'helper' and s.licensed), count(*) filter (where s.role = 'helper')
      into v_licensed, v_helpers
      from public.ea_group_supervisors(p_group, p_to) s;
    v_s := case when v_licensed = 0 then 'bad' else 'ok' end;
  end if;
  -- ganzzahlig verglichen, damit der ungerundete Wert zählt
  v_a := case when v_expected = 0 then null when v_present * 100 < v_expected * 30 then 'bad'
              when v_present * 100 < v_expected * 50 then 'warn' else 'ok' end;
  v_c := case when v_cancelled is null or v_cancelled + v_trainings = 0 then null
              when v_cancelled * 5 > v_cancelled + v_trainings then 'warn' else 'ok' end;
  v_r := case when v_f ->> 'under_ratio' is null or v_trainings = 0 then null
              when (v_f ->> 'under_ratio')::int >= 3 then 'bad' when (v_f ->> 'under_ratio')::int >= 1 then 'warn'
              when (v_f ->> 'unchecked')::int = v_trainings then null else 'ok' end;
  v_status := case
    when v_trainings + coalesce(v_cancelled, 0) = 0 then 'none'
    when 'bad' in (coalesce(v_a, ''), coalesce(v_r, ''), coalesce(v_s, '')) then 'bad'
    when 'warn' in (coalesce(v_a, ''), coalesce(v_c, ''), coalesce(v_r, '')) then 'warn'
    when (v_f ->> 'trials')::int >= 3 and v_expected > 0 and v_present * 100 >= v_expected * 80 then 'high'
    else 'ok' end;
  return v_f || jsonb_build_object('licensed', v_licensed, 'helpers', v_helpers, 'rating_attendance', v_a,
    'rating_cancelled', v_c, 'rating_ratio', v_r, 'rating_licensed', v_s, 'status', v_status);
end;
$$;

-- Erster Tag des Halbjahrs. Intern.
create function public.ds_half_start(p_date date)
returns date
language sql
immutable
set search_path = ''
as $$
  select make_date(extract(year from p_date)::int, case when extract(month from p_date) <= 6 then 1 else 7 end, 1);
$$;

-- Prüft das gewünschte Halbjahr (R27) bzw. wählt es: laufendes, ohne Training das vorherige. Intern.
create function public.ds_group_half(p_half date, p_groups uuid[])
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current date := public.ds_half_start(public.ad_today());
begin
  if p_half is not null then
    if p_half <> public.ds_half_start(p_half) or p_half > v_current or p_half < (v_current - interval '18 months')::date then
      raise exception 'DS_HALF_INVALID' using errcode = 'P0001';
    end if;
    return p_half;
  end if;
  if exists (select 1 from public.ez_events e
              where e.kind = 'training' and e.group_id = any (p_groups) and e.cancelled_at is null
                and e.start_date between v_current and public.ad_today()) then
    return v_current;
  end if;
  return (v_current - interval '6 months')::date;
end;
$$;

-- Lesen der Kennzahlen eines Referats (spec 12.2). Intern.
create function public.ds_group_can_read(p_referat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.ad_has_level('DS', 'read') or coalesce(p_referat = any (public.ad_my_referate('DS', 'read')), false);
$$;

-- Trainingszeiten am Datum. Intern.
create function public.gr_training_times_at(p_group uuid, p_date date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('weekday', t.weekday, 'starts_at', to_char(t.starts_at, 'HH24:MI'),
                                               'ends_at', to_char(t.ends_at, 'HH24:MI')) order by t.weekday, t.starts_at), '[]')
    from public.gr_training_times t
   where t.group_id = p_group and t.valid_from <= p_date and (t.valid_to is null or t.valid_to >= p_date);
$$;

-- Teilnehmer:innen eines Referats, jede Person einmal, und Fahrten im Zeitraum (R40). Intern.
create function public.ds_referat_extras(p_referat uuid, p_groups uuid[], p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'participants', case when p_from < date '2027-01-01' then (
        select count(distinct a.person_id)
          from public.ez_events e join public.ez_attendances a on a.event_id = e.id
         where e.kind = 'training' and e.group_id = any (p_groups) and e.cancelled_at is null
           and e.start_date between p_from and p_to and a.role = 'participant' and a.status = 'present')
      else (select count(distinct m.person_id) from public.gr_memberships m
             where m.group_id = any (p_groups) and m.joined_on <= p_to and (m.left_on is null or m.left_on >= p_to)) end,
    'trips', coalesce((
      select jsonb_object_agg(x.kind, jsonb_build_object('count', x.n, 'participants', x.tn))
        from (select e.kind, count(distinct e.id) as n, count(a.id) as tn
                from public.ez_events e
                left join public.ez_attendances a on a.event_id = e.id and a.role = 'participant' and a.status = 'present'
               where e.referat_id = p_referat and e.cancelled_at is null and e.start_date between p_from and p_to
                 and e.kind in ('day_trip', 'multi_day_trip', 'training_trip', 'training_camp', 'competition')
               group by e.kind) x), '{}'));
$$;

-- US-DS-23: Kennzahlen des Referats und je Gruppe mit Vorjahr
create function public.ds_group_overview(p_referat uuid, p_half date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_groups uuid[];
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
  v_rows jsonb;
begin
  if not public.ds_group_can_read(p_referat) then
    raise exception 'DS_GROUP_FORBIDDEN' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(g.id), '{}') into v_groups from public.gr_groups g where g.referat_id = p_referat;
  v_from := public.ds_group_half(p_half, v_groups);
  v_to := least(public.ad_today(), (v_from + interval '6 months')::date - 1);
  v_prev_from := (v_from - interval '1 year')::date;
  v_prev_to := (v_to - interval '1 year')::date;
  select coalesce(array_agg(g.id), '{}') into v_groups
    from public.gr_groups g where g.referat_id = p_referat and (g.dissolved_on is null or g.dissolved_on >= v_from);

  select coalesce(jsonb_agg(public.ds_group_rated(g.id, v_from, v_to) || jsonb_build_object(
           'id', g.id, 'name', g.name, 'training_times', public.gr_training_times_at(g.id, v_to),
           'previous', public.ez_group_figures(g.id, v_prev_from, v_prev_to)) order by g.name), '[]')
    into v_rows from public.gr_groups g where g.id = any (v_groups);

  return jsonb_build_object(
    'half', v_from, 'until', v_to, 'current_half', public.ds_half_start(public.ad_today()),
    'estimated', v_from < date '2027-01-01', 'previous_estimated', v_prev_from < date '2027-01-01',
    'groups', v_rows,
    'total', public.ds_referat_extras(p_referat, v_groups, v_from, v_to),
    'previous_total', public.ds_referat_extras(
      p_referat, (select coalesce(array_agg(g.id), '{}') from public.gr_groups g where g.referat_id = p_referat),
      v_prev_from, v_prev_to));
end;
$$;

-- US-DS-25, US-DS-26: Gruppendetail
create function public.ds_group_detail(p_group uuid, p_half date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.ad_today();
  v_g record;
  v_from date;
  v_to date;
  v_legacy boolean;
  v_names boolean;
  v_rated jsonb;
  v_persons jsonb;
  v_supervisors jsonb;
begin
  select g.id, g.name, g.referat_id, r.name as referat_name into v_g
    from public.gr_groups g join public.ea_referate r on r.id = g.referat_id where g.id = p_group;
  if not found then
    -- ohne Recht nicht verraten, ob es die Gruppe gibt
    raise exception using errcode = 'P0001',
      message = case when public.ad_has_any_level('DS', 'read') then 'DS_GROUP_NOT_FOUND' else 'DS_GROUP_FORBIDDEN' end;
  end if;
  if not public.ds_group_can_read(v_g.referat_id) then
    raise exception 'DS_GROUP_FORBIDDEN' using errcode = 'P0001';
  end if;
  -- Namen der Teilnehmer:innen nur im eigenen Referat oder mit Recht auf Gruppen (Q-DS20)
  v_names := v_g.referat_id = any (public.ad_my_referate('DS', 'read')) or public.ad_has_level('GR', 'read');
  v_from := public.ds_group_half(p_half, array[p_group]);
  v_to := least(v_today, (v_from + interval '6 months')::date - 1);
  v_legacy := v_from < date '2027-01-01';
  v_rated := public.ds_group_rated(p_group, v_from, v_to);

  if v_names then
    with ev as (
      select e.id, e.start_date from public.ez_events e
       where e.kind = 'training' and e.group_id = p_group and e.cancelled_at is null and e.start_date between v_from and v_to
         and exists (select 1 from public.ez_attendances a where a.event_id = e.id and a.status = 'present')
    ), att as (
      select a.person_id, e.start_date from ev e join public.ez_attendances a on a.event_id = e.id
       where a.role = 'participant' and a.status = 'present'
    ), people as (
      select distinct a.person_id from att a where v_legacy
      union
      select m.person_id from public.gr_memberships m
       where not v_legacy and m.group_id = p_group and m.joined_on <= v_to and (m.left_on is null or m.left_on >= v_to)
    ), rows as (
      select pe.id, pe.first_name, pe.preferred_name, pe.last_name, m.joined_on,
             (select count(*) from att a where a.person_id = pe.id
                 and (v_legacy or a.start_date between m.joined_on and coalesce(m.left_on, 'infinity'::date))) as present,
             (select count(*) from ev e
               where v_legacy or e.start_date between m.joined_on and coalesce(m.left_on, 'infinity'::date)) as total,
             m.active and not exists (select 1 from public.gr_contracts c where c.membership_id = m.id
                                         and (c.ends_on is null or c.ends_on >= v_today)) as clarify,
             m.active and not exists (select 1 from public.gr_emergency_contacts c where c.child_person_id = pe.id) as no_emergency,
             m.active and not public.gr_is_adult(pe.id, v_today)
               and not exists (select 1 from public.gr_guardians c where c.child_person_id = pe.id) as no_guardian
        from people p
        join public.ea_persons pe on pe.id = p.person_id
        left join lateral (
          select m.id, m.joined_on, m.left_on,
                 m.joined_on <= v_today and (m.left_on is null or m.left_on >= v_today) as active
            from public.gr_memberships m where m.group_id = p_group and m.person_id = pe.id
             and (v_legacy or m.joined_on <= v_to)
           order by m.joined_on desc limit 1) m on true
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', r.id, 'first_name', r.first_name, 'preferred_name', r.preferred_name, 'last_name', r.last_name,
             'joined_on', r.joined_on, 'present', r.present, 'total', r.total, 'clarify', coalesce(r.clarify, false),
             'no_emergency', coalesce(r.no_emergency, false), 'no_guardian', coalesce(r.no_guardian, false))
             order by coalesce(r.clarify or r.no_emergency or r.no_guardian, false) desc,
                      r.present::numeric / greatest(r.total, 1), r.last_name, r.first_name, r.id), '[]')
      into v_persons from rows r;
  end if;

  if v_from >= date '2026-07-01' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'first_name', s.first_name, 'preferred_name', s.preferred_name, 'last_name', s.last_name, 'role', s.role,
             'since', s.since, 'license_name', s.license_name, 'license_until', s.license_until,
             'expires_soon', s.license_until is not null and s.license_until between v_today and v_today + 90
                             and v_from >= public.ds_group_half(null, array[p_group]))
             order by array_position(array['group_lead', 'trainer', 'helper'], s.role), s.last_name, s.first_name), '[]')
      into v_supervisors from public.ea_group_supervisors(p_group, v_to) s;
  end if;

  return jsonb_build_object(
    'id', v_g.id, 'name', v_g.name, 'referat_id', v_g.referat_id, 'referat_name', v_g.referat_name,
    'training_times', public.gr_training_times_at(p_group, v_to),
    'half', v_from, 'until', v_to, 'current_half', public.ds_half_start(v_today),
    'figures', v_rated,
    'previous', public.ez_group_figures(p_group, (v_from - interval '1 year')::date, (v_to - interval '1 year')::date),
    'history', (
      select coalesce(jsonb_agg(x.f || jsonb_build_object('half', x.h) order by x.h), '[]')
        from (select h::date as h, public.ez_group_figures(p_group, h::date,
                       least(v_today, (h + interval '6 months')::date - 1)) as f
                from generate_series(v_from - interval '18 months', v_from::timestamp, interval '6 months') h) x
       where (x.f ->> 'trainings')::int > 0),
    'supervisors', v_supervisors,
    'persons', v_persons,
    'can_open_events', public.ez_can_read(v_g.referat_id),
    'trainings', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', t.id, 'date', t.start_date, 'cancelled', t.cancelled_at is not null, 'cancel_reason', t.cancel_reason,
               'participants', t.kids, 'trials', t.trials, 'supervisors', t.supervisors, 'need', t.need,
               'ratio', case when t.cancelled_at is not null or v_legacy then null when t.need is null then 'unchecked'
                             when t.need > t.supervisors then 'under' else 'ok' end)
               order by t.start_date desc, t.id), '[]')
        from (select e.id, e.start_date, e.cancelled_at, e.cancel_reason,
                     (select count(*) from public.ez_attendances a
                       where a.event_id = e.id and a.status = 'present' and a.role = 'participant') as kids,
                     (select count(*) from public.ez_attendances a
                       where a.event_id = e.id and a.status = 'present' and a.role <> 'participant') as supervisors,
                     (select count(*) from public.ez_trial_participants a where a.event_id = e.id) as trials,
                     n.need
                from public.ez_events e
                left join public.gr_supervision_needs(array(
                  select x.id from public.ez_events x
                   where not v_legacy and x.kind = 'training' and x.group_id = p_group and x.cancelled_at is null
                     and x.start_date between v_from and v_to)) n on n.event_id = e.id
               where e.kind = 'training' and e.group_id = p_group and e.start_date between v_from and v_to
                 and (e.cancelled_at is not null or exists (
                      select 1 from public.ez_attendances a where a.event_id = e.id and a.status = 'present'))) t));
end;
$$;

revoke all on function public.gr_supervision_needs(uuid[]) from public, anon, authenticated;
revoke all on function public.ea_group_supervisors(uuid, date) from public, anon, authenticated;
revoke all on function public.ez_group_figures(uuid, date, date) from public, anon, authenticated;
revoke all on function public.ds_group_rated(uuid, date, date) from public, anon, authenticated;
revoke all on function public.ds_half_start(date) from public, anon, authenticated;
revoke all on function public.ds_group_half(date, uuid[]) from public, anon, authenticated;
revoke all on function public.ds_group_can_read(uuid) from public, anon, authenticated;
revoke all on function public.gr_training_times_at(uuid, date) from public, anon, authenticated;
revoke all on function public.ds_referat_extras(uuid, uuid[], date, date) from public, anon, authenticated;
revoke all on function public.ds_group_overview(uuid, date) from public, anon, authenticated;
revoke all on function public.ds_group_detail(uuid, date) from public, anon, authenticated;
grant execute on function public.ds_group_overview(uuid, date) to authenticated;
grant execute on function public.ds_group_detail(uuid, date) to authenticated;
