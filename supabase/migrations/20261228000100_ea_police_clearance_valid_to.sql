-- EA Ablauf: Führungszeugnis-Einsicht mit von Hand gesetztem „gültig bis“ (Product Owner 23.12.2026).
-- Bisher galt immer Ausstellungsdatum + 3 Jahre (R10). Ist bei der Eigenschaft „gültig bis“ (valid_to) gesetzt,
-- gilt jetzt dieses Datum; sonst weiter Ausstellungsdatum + 3 Jahre. Spalten und Rechte der View bleiben gleich.
-- Ist dieses Datum vorbei, bleibt die jeweils neueste Führungszeugnis-Einsicht der Person als „abgelaufen“ in der
-- View, bis eine neuere eingetragen ist (Product Owner 23.12.2026). Lizenzen und Qualifikationen unverändert.

create or replace view public.ea_v_expiry
with (security_invoker = true)
as
select p.person_id,
       p.id as property_id,
       p.property_type_id,
       t.system_key,
       t.system_key as kind,
       q.id as qualification_type_id,
       q.code as qualification_code,
       q.name as qualification_name,
       q.discipline,
       vu.valid_until,
       public.ea_expiry_status(vu.valid_until) as expiry_status
  from public.ea_properties p
  join public.ea_property_types t
    on t.id = p.property_type_id and t.system_key in ('license', 'qualification', 'police_clearance')
  join public.ea_persons pe
    on pe.id = p.person_id and pe.volunteer_status in ('active', 'dormant')
  cross join lateral (
    select case
      when t.system_key = 'police_clearance'
        then coalesce(p.valid_to, ((p.field_values ->> 'issued_on')::date + interval '3 years')::date)
      else (p.field_values ->> 'valid_until')::date
    end as valid_until
  ) as vu
  left join public.ad_qualification_types q
    on t.system_key <> 'police_clearance'
   and q.id = nullif(p.field_values ->> 'qualification_type', '')::uuid
 where p.valid_from <= current_date
   and (p.valid_to is null
        or p.valid_to >= current_date
        or (t.system_key = 'police_clearance'
            and not exists (
              select 1
                from public.ea_properties n
               where n.person_id = p.person_id
                 and n.property_type_id = p.property_type_id
                 and n.id <> p.id
                 and n.valid_from <= current_date
                 and (n.valid_from, n.created_at) > (p.valid_from, p.created_at))));

comment on view public.ea_v_expiry is
  'Ablauf von Lizenzen, Qualifikationen und Führungszeugnis-Einsicht (R9, R10; Führungszeugnis: „gültig bis“ der Eigenschaft vor Ausstellungsdatum + 3 Jahre, neueste bleibt nach Ablauf); security invoker, Zeilen nach RLS.';

grant select on public.ea_v_expiry to authenticated;
