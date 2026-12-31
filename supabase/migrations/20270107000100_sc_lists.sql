-- Listen für den Notbetrieb (nachtrag-listen.md, US-SC-26 bis US-SC-28, R42 bis R49; Betriebskonzept 5.3a, B13):
-- Inhalt der Excel-Dateien, die sc-backup nach den Tabellen unter JJJJ-MM-TT/listen/ ablegt.
-- Je Datei eine interne Funktion; sie liefert je Blatt eine Zeile mit allen Zeilen als JSON-Array. Spaltenköpfe, Breiten
-- und Formate stehen in supabase/functions/sc-backup/listen.ts: Reihenfolge der Werte hier = Reihenfolge der Spalten dort.
-- Blätter, deren Name mit @ beginnt, sind keine Blätter, sondern Angaben für die Datei (Auswahllisten, Beginn des Zeitraums).
-- Nicht enthalten (R49): Bankverbindungen der Aktiven, vertrauliche Eigenschaften, Vornamen aus Probetrainings.

-- 1. Hilfen (nur intern) ----------------------------------------------------------------------------------------------

-- Beginn des vorigen Halbjahres (Q-BK16, A34): 04.01.2027 -> 01.07.2026
create function public.sc_list_from()
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('year', d) + case when extract(month from d) <= 6 then interval '-6 months' else interval '0' end)::date
    from (select public.ad_today()::timestamp as d) t;
$$;

-- Heute gültiger Eintrag je Person und Eigenschaftsart, die es nur einmal gibt (Kontaktdaten, Geburtsdatum …)
create function public.sc_list_props(p_keys text[])
returns table (person_id uuid, system_key text, v jsonb, valid_from date)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (p.person_id, t.system_key) p.person_id, t.system_key, p.field_values, p.valid_from
    from public.ea_properties p
    join public.ea_property_types t on t.id = p.property_type_id
   where t.system_key = any (p_keys)
     and p.valid_from <= public.ad_today()
     and (p.valid_to is null or p.valid_to >= public.ad_today())
   order by p.person_id, t.system_key, p.valid_from desc, p.created_at desc;
$$;

-- So heißt eine Gruppe in allen Dateien (R45): Gruppennummer, sonst Name. Die Nummer einer aufgelösten Gruppe kann neu
-- vergeben sein, deshalb stehen aufgelöste Gruppen immer mit Namen und Zusatz.
create function public.sc_list_groups()
returns table (id uuid, label text, name text, is_open boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id,
         case when o.is_open then coalesce(g.group_number, g.name) else g.name || ' (aufgelöst)' end,
         g.name, o.is_open
    from public.gr_groups g
   cross join lateral (select g.dissolved_on is null or g.dissolved_on > public.ad_today() as is_open) o;
$$;

create function public.sc_list_yes_no(p_value boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_value when true then 'ja' when false then 'nein' end;
$$;

-- 2. aktive.xlsx ------------------------------------------------------------------------------------------------------

create function public.sc_list_volunteers()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with person as (
    select * from public.ea_persons where kind = 'human' and volunteer_status in ('active', 'dormant')
  ), prop as (
    select * from public.sc_list_props('{contact,member,birth_date,gender,police_clearance,code_of_conduct}')
  ), entry as (
    select t.system_key, p.*
      from public.ea_properties p
      join public.ea_property_types t on t.id = p.property_type_id
     where t.system_key in ('function', 'license', 'qualification')
       and (p.valid_to is null or p.valid_to >= public.sc_list_from())
  ), membership as (
    select f.person_id, string_agg(distinct g.label, ', ' order by g.label) as groups
      from public.ea_properties f
      join public.ea_property_types t on t.id = f.property_type_id and t.system_key = 'group_function'
      join public.sc_list_groups() g on g.id = f.related_group_id and g.is_open
     where f.valid_from <= public.ad_today() and (f.valid_to is null or f.valid_to >= public.ad_today())
     group by f.person_id
  )
  select 'Aktive', coalesce(jsonb_agg(jsonb_build_array(
           p.id, p.last_name, p.first_name, p.preferred_name,
           case p.volunteer_status when 'active' then 'aktiv' when 'dormant' then 'ruhend' end, p.volunteer_status_since,
           b.v ->> 'date', s.v ->> 'gender', m.v ->> 'member_number',
           c.v ->> 'email', c.v ->> 'dav_email', c.v ->> 'phone_mobile', c.v ->> 'phone_landline',
           c.v ->> 'street', c.v ->> 'postal_code', c.v ->> 'city',
           z.valid_from, k.valid_from, g.groups) order by p.last_name, p.first_name, p.id), '[]')
    from person p
    left join prop b on b.person_id = p.id and b.system_key = 'birth_date'
    left join prop s on s.person_id = p.id and s.system_key = 'gender'
    left join prop m on m.person_id = p.id and m.system_key = 'member'
    left join prop c on c.person_id = p.id and c.system_key = 'contact'
    left join prop z on z.person_id = p.id and z.system_key = 'police_clearance'
    left join prop k on k.person_id = p.id and k.system_key = 'code_of_conduct' and k.v ->> 'signed' = 'true'
    left join membership g on g.person_id = p.id
  union all
  select 'Funktionen', coalesce(jsonb_agg(jsonb_build_array(
           e.id, p.id, p.last_name, p.first_name, e.field_values ->> 'function', r.name,
           (e.field_values ->> 'training_units_per_week')::numeric, e.valid_from, e.valid_to)
           order by p.last_name, p.first_name, p.id, e.valid_from, e.id), '[]')
    from entry e
    join person p on p.id = e.person_id
    left join public.ea_referate r on r.id = e.related_referat_id
   where e.system_key = 'function'
  union all
  select 'Qualifikationen', coalesce(jsonb_agg(jsonb_build_array(
           e.id, p.id, p.last_name, p.first_name,
           case e.system_key when 'license' then 'Lizenz' else 'Qualifikation' end, coalesce(q.code, q.name), q.name,
           e.field_values ->> 'license_number', e.valid_from, e.field_values ->> 'valid_until',
           e.field_values ->> 'dosb_valid_until', e.field_values ->> 'last_training', e.field_values ->> 'detail', e.valid_to)
           order by p.last_name, p.first_name, p.id, e.system_key, e.valid_from, e.id), '[]')
    from entry e
    join person p on p.id = e.person_id
    left join public.ad_qualification_types q on q.id::text = e.field_values ->> 'qualification_type'
   where e.system_key in ('license', 'qualification')
  union all
  select '@Referat', coalesce(jsonb_agg(r.name order by r.sort_order, r.name), '[]') from public.ea_referate r where r.is_active
  union all
  select '@Kürzel', coalesce(jsonb_agg(coalesce(q.code, q.name) order by coalesce(q.code, q.name)), '[]')
    from public.ad_qualification_types q where q.status = 'current';
$$;

-- 3. gruppen.xlsx -----------------------------------------------------------------------------------------------------

create function public.sc_list_group_file()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with grp as (
    select g.*, l.label
      from public.gr_groups g
      join public.sc_list_groups() l on l.id = g.id and l.is_open
  )
  select 'Gruppen', coalesce(jsonb_agg(jsonb_build_array(
           g.id, g.group_number, g.name, r.name, g.nolimit_number, g.dissolved_on,
           (select count(*) from public.gr_memberships m
             where m.group_id = g.id and m.joined_on <= public.ad_today()
               and (m.left_on is null or m.left_on >= public.ad_today()))) order by r.sort_order, g.name), '[]')
    from grp g
    join public.ea_referate r on r.id = g.referat_id
  union all
  select 'Trainingszeiten', coalesce(jsonb_agg(jsonb_build_array(
           t.id, g.label, g.name,
           ('{Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag,Sonntag}'::text[])[t.weekday],
           t.starts_at, t.ends_at, t.valid_from, t.valid_to) order by g.name, t.valid_from, t.weekday, t.starts_at), '[]')
    from public.gr_training_times t
    join grp g on g.id = t.group_id
   where t.valid_to is null or t.valid_to >= public.sc_list_from()
  union all
  select 'Trainer und Helfer', coalesce(jsonb_agg(jsonb_build_array(
           f.id, g.label, g.name, p.id, p.last_name, p.first_name, f.field_values ->> 'function',
           (f.field_values ->> 'training_units_per_week')::numeric, f.valid_from, f.valid_to)
           order by g.name, p.last_name, p.first_name, f.valid_from, f.id), '[]')
    from public.ea_properties f
    join public.ea_property_types t on t.id = f.property_type_id and t.system_key = 'group_function'
    join grp g on g.id = f.related_group_id
    join public.ea_persons p on p.id = f.person_id
   where f.valid_to is null or f.valid_to >= public.sc_list_from()
  union all
  select '@Referat', coalesce(jsonb_agg(r.name order by r.sort_order, r.name), '[]') from public.ea_referate r where r.is_active;
$$;

-- 4. teilnehmer.xlsx (A34: Teilnahme läuft, beginnt erst oder endete im laufenden oder vorigen Halbjahr) ---------------

create function public.sc_list_participants()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with membership as (
    select m.*, g.label, g.name as group_name, p.last_name, p.first_name
      from public.gr_memberships m
      join public.sc_list_groups() g on g.id = m.group_id
      join public.ea_persons p on p.id = m.person_id
     where m.left_on is null or m.left_on >= public.sc_list_from()
  ), person as (
    select * from public.ea_persons p where p.id in (select m.person_id from membership m)
  ), prop as (
    select * from public.sc_list_props('{contact,member,birth_date}')
  ), contact as (
    select g.id, g.child_person_id, g.guardian_person_id as contact_person_id, 'erziehungsberechtigt' as kind, null::int as pos
      from public.gr_guardians g
    union all
    select e.id, e.child_person_id, e.contact_person_id, 'Notfallkontakt', e.sort_order from public.gr_emergency_contacts e
  )
  select 'Teilnehmer', coalesce(jsonb_agg(jsonb_build_array(
           p.id, p.last_name, p.first_name, p.preferred_name, b.v ->> 'date', m.v ->> 'member_number',
           c.v ->> 'email', c.v ->> 'phone_mobile', c.v ->> 'phone_landline', c.v ->> 'street', c.v ->> 'postal_code', c.v ->> 'city',
           public.sc_list_yes_no(f.granted), f.effective_on, public.sc_list_yes_no(h.granted), h.effective_on,
           -- ohne Einwilligung nicht lesbar, auch nicht hier (GR R11, R24)
           case when h.granted then n.note end)
           order by p.last_name, p.first_name, p.id), '[]')
    from person p
    left join prop b on b.person_id = p.id and b.system_key = 'birth_date'
    left join prop m on m.person_id = p.id and m.system_key = 'member'
    left join prop c on c.person_id = p.id and c.system_key = 'contact'
    left join lateral (select x.granted, x.effective_on from public.gr_photo_consents x
                        where x.person_id = p.id order by x.effective_on desc, x.created_at desc, x.id desc limit 1) f on true
    left join lateral (select x.granted, x.effective_on from public.gr_health_consents x
                        where x.person_id = p.id order by x.effective_on desc, x.created_at desc, x.id desc limit 1) h on true
    left join public.gr_health_notes n on n.person_id = p.id
  union all
  select 'Teilnahmen', coalesce(jsonb_agg(jsonb_build_array(
           m.id, m.person_id, m.last_name, m.first_name, m.label, m.group_name, m.joined_on, m.left_on)
           order by m.group_name, m.last_name, m.first_name, m.joined_on, m.id), '[]')
    from membership m
  union all
  select 'Kontakte', coalesce(jsonb_agg(jsonb_build_array(
           k.id, p.id, p.last_name, p.first_name, k.kind, k.pos, o.id, o.last_name, o.first_name,
           c.v ->> 'phone_mobile', c.v ->> 'phone_landline', c.v ->> 'email', c.v ->> 'street', c.v ->> 'postal_code', c.v ->> 'city')
           order by p.last_name, p.first_name, p.id, k.kind desc, k.pos, o.last_name, o.first_name, k.id), '[]')
    from contact k
    join person p on p.id = k.child_person_id
    join public.ea_persons o on o.id = k.contact_person_id
    left join prop c on c.person_id = o.id and c.system_key = 'contact'
  union all
  select 'Verträge', coalesce(jsonb_agg(jsonb_build_array(
           v.id, m.id, m.last_name, m.first_name, m.label, o.id, o.first_name || ' ' || o.last_name,
           v.account_holder, v.iban, v.mandate_reference, v.mandate_signed_on, v.purpose, v.monthly_amount,
           v.starts_on, v.cancelled_on, v.ends_on) order by m.last_name, m.first_name, v.starts_on, v.id), '[]')
    from public.gr_contracts v
    join membership m on m.id = v.membership_id
    join public.ea_persons o on o.id = v.holder_person_id
   where v.ends_on is null or v.ends_on >= public.sc_list_from();
$$;

-- 5. anwesenheiten.xlsx (Q-BK16: laufendes und voriges Halbjahr, dazu schon eingetragene künftige Einsätze) -------------

create function public.sc_list_attendance()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with event as (
    select e.*, g.label, g.name as group_name,
           case e.kind when 'training' then 'Training' when 'day_trip' then 'Tagesausflug' when 'multi_day_trip' then 'Mehrtagesfahrt'
                       when 'training_trip' then 'Ausbildungsfahrt' when 'competition' then 'Wettkampfbetreuung'
                       when 'work_assignment' then 'Arbeitseinsatz' when 'course' then 'Kurs' when 'tour' then 'Tour'
                       when 'training_camp' then 'Trainingslager' end as kind_name
      from public.ez_events e
      left join public.sc_list_groups() g on g.id = e.group_id
     where e.start_date >= public.sc_list_from()
  ), locked as (
    select distinct i.event_id
      from public.fi_settlement_items i
      join public.fi_settlements s on s.id = i.settlement_id
     where s.status in ('closed', 'submitted', 'expired', 'paid')
  ), team as (
    select f.related_group_id as group_id, f.person_id, f.field_values ->> 'function' as role, 1 as pos
      from public.ea_properties f
      join public.ea_property_types t on t.id = f.property_type_id and t.system_key = 'group_function'
     where f.valid_from <= public.ad_today() and (f.valid_to is null or f.valid_to >= public.ad_today())
    union
    select m.group_id, m.person_id, 'Teilnehmer:in', 2
      from public.gr_memberships m
     where m.joined_on <= public.ad_today() and (m.left_on is null or m.left_on >= public.ad_today())
  )
  select 'Einsätze', coalesce(jsonb_agg(jsonb_build_array(
           e.id, e.kind_name, r.name, e.label, e.group_name,
           (select string_agg(x.label, '; ' order by x.label)
              from public.ez_event_groups eg join public.sc_list_groups() x on x.id = eg.group_id where eg.event_id = e.id),
           e.start_date, e.end_date, e.start_time, e.end_time,
           case e.day_category when 'under_8h' then 'unter 8 Stunden' when 'at_least_8h' then 'mindestens 8 Stunden' end,
           l.name, e.title, o.id, o.first_name || ' ' || o.last_name, v.name, e.remark,
           public.sc_list_yes_no(e.cancelled_at is not null),
           public.sc_list_yes_no(e.settled_outside or e.id in (select k.event_id from locked k)))
           order by e.start_date, e.group_name nulls last, e.id), '[]')
    from event e
    join public.ea_referate r on r.id = e.referat_id
    left join public.ad_locations l on l.id = e.location_id
    left join public.ea_persons o on o.id = e.organizer_person_id
    left join public.ad_remuneration_kinds v on v.id = e.remuneration_kind_id
  union all
  select 'Anwesenheiten', coalesce(jsonb_agg(jsonb_build_array(
           a.id, e.id, e.start_date, e.kind_name, e.label, p.id, p.last_name, p.first_name,
           case a.role when 'trainer' then 'Trainer:in' when 'helper' then 'Helfer:in' when 'participant' then 'Teilnehmer:in' end,
           case a.status when 'registered' then 'eingetragen' when 'present' then 'anwesend' when 'absent' then 'nicht erschienen' end,
           public.sc_list_yes_no(a.is_substitute))
           order by e.start_date, e.group_name nulls last, e.id, a.role, p.last_name, p.first_name, a.id), '[]')
    from public.ez_attendances a
    join event e on e.id = a.event_id
    join public.ea_persons p on p.id = a.person_id
  union all
  select 'Leere Liste', coalesce(jsonb_agg(jsonb_build_array(g.label, g.name, t.role, p.last_name, p.first_name)
           order by g.name, t.pos, p.last_name, p.first_name, p.id), '[]')
    from team t
    join public.sc_list_groups() g on g.id = t.group_id and g.is_open
    join public.ea_persons p on p.id = t.person_id
  union all
  select '@Referat', coalesce(jsonb_agg(r.name order by r.sort_order, r.name), '[]') from public.ea_referate r where r.is_active
  union all
  select '@Ort', coalesce(jsonb_agg(l.name order by l.name), '[]') from public.ad_locations l where l.is_active
  union all
  select '@Vergütung', coalesce(jsonb_agg(v.name order by v.sort_order), '[]') from public.ad_remuneration_kinds v where v.is_active
  union all
  select '@ab', jsonb_build_array(public.sc_list_from());
$$;

-- 6. materialausleihe.xlsx (nur zum Lesen, Q-BK18) ----------------------------------------------------------------------

create function public.sc_list_loans()
returns table (sheet text, content jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with loan as (
    select * from public.ma_loans where status in ('reserved', 'issued')
  ), piece as (
    select lp.loan_id, c.name as category, m.name as material, p.number, s.name as size,
           row_number() over (partition by lp.loan_id order by c.name, m.name, p.number, p.id) as pos
      from public.ma_loan_pieces lp
      join loan l on l.id = lp.loan_id
      join public.ma_pieces p on p.id = lp.piece_id
      join public.ma_materials m on m.id = p.material_id
      join public.ma_categories c on c.id = m.category_id
      left join public.ma_sizes s on s.id = p.size_id
  )
  -- Gebühr und Kaution gelten je Ausleihe und stehen deshalb nur beim ersten Stück
  select 'Ausleihen', coalesce(jsonb_agg(jsonb_build_array(
           coalesce(l.issued_on, l.starts_on), l.ends_on,
           case l.status when 'reserved' then 'reserviert' when 'issued' then 'ausgegeben' end,
           public.ma_borrower_label(l.id),
           case l.borrower_kind when 'member' then 'Mitglied' when 'active' then 'Aktive:r'
                                when 'family' then 'Familie einer/eines Aktiven' end,
           coalesce(l.borrower_email, k.v ->> 'email'), coalesce(k.v ->> 'phone_mobile', k.v ->> 'phone_landline'),
           x.category, x.material, x.number, x.size,
           case when x.pos = 1 then b.fee_due end, case when x.pos = 1 then b.deposit_due end, l.note, null, null)
           order by l.ends_on, l.id, x.pos), '[]')
    from loan l
    join piece x on x.loan_id = l.id
    left join public.ma_loan_money(array(select id from loan)) b on b.loan_id = l.id
    left join public.sc_list_props('{contact}') k on k.person_id = l.person_id
  union all
  select 'Bestand', coalesce(jsonb_agg(jsonb_build_array(
           c.name, m.name, p.number, s.name,
           case p.condition when 'new' then 'neu' when 'good' then 'gut' when 'used' then 'gebraucht' when 'defective' then 'defekt' end,
           p.purchased_on, p.last_inspection_on,
           case when m.inspection_interval_months is not null
                then (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date end,
           (select max(l.ends_on) from loan l join public.ma_loan_pieces lp on lp.loan_id = l.id and lp.is_active
             where l.status = 'issued' and lp.piece_id = p.id))
           order by c.name, m.name, s.sort_order, p.number, p.id), '[]')
    from public.ma_pieces p
    join public.ma_materials m on m.id = p.material_id
    join public.ma_categories c on c.id = m.category_id
    left join public.ma_sizes s on s.id = p.size_id
   where p.condition <> 'retired';
$$;

-- 7. Für die Edge Function sc-backup (nur service_role, nur während ein Abzug läuft) -----------------------------------

create function public.sc_backup_list(p_run uuid, p_list text)
returns table (sheet text, content jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.sc_backup_running(p_run);
  case p_list
    when 'aktive' then return query select * from public.sc_list_volunteers();
    when 'gruppen' then return query select * from public.sc_list_group_file();
    when 'teilnehmer' then return query select * from public.sc_list_participants();
    when 'anwesenheiten' then return query select * from public.sc_list_attendance();
    when 'materialausleihe' then return query select * from public.sc_list_loans();
    else raise exception 'SC_BACKUP_LIST_UNKNOWN' using errcode = 'P0001';
  end case;
end;
$$;

revoke all on function public.sc_list_from() from public, anon, authenticated;
revoke all on function public.sc_list_props(text[]) from public, anon, authenticated;
revoke all on function public.sc_list_groups() from public, anon, authenticated;
revoke all on function public.sc_list_yes_no(boolean) from public, anon, authenticated;
revoke all on function public.sc_list_volunteers() from public, anon, authenticated, service_role;
revoke all on function public.sc_list_group_file() from public, anon, authenticated, service_role;
revoke all on function public.sc_list_participants() from public, anon, authenticated, service_role;
revoke all on function public.sc_list_attendance() from public, anon, authenticated, service_role;
revoke all on function public.sc_list_loans() from public, anon, authenticated, service_role;
revoke all on function public.sc_backup_list(uuid, text) from public, anon, authenticated;
grant execute on function public.sc_backup_list(uuid, text) to service_role;

-- 8. E-Mail „Abzug liegt bereit“ nennt die Listen. Eine vom Admin angepasste Vorlage bleibt, wie sie ist. ---------------

update public.sc_mail_occasions
   set body = replace(body, e'Zeilen.\n\nDu findest', e'Zeilen. Die Listen für den Notbetrieb (Excel) liegen im Unterordner „listen“.\n\nDu findest')
 where code = 'sc_backup_ready' and body like e'%Zeilen.\n\nDu findest%';
