-- Sicherheitsprüfung 22.12.2026, Befund M-4 (Lücke im Schutz aus S-01, R14).
-- Der Notfall-Admin hat dieselbe Vorlage „Admin“ wie der Admin (prod-bootstrap.sql). Hatte eine zweite
-- Vorlage AD = verwalten, ließ sich die Stufe AD der Vorlage „Admin“ per PATCH auf ad_template_rights
-- herabsetzen: AD_LAST_ADMIN griff nicht (es blieb ein Admin), AD_EMERGENCY_PROTECTED nur beim Entziehen.
-- Folge: Der Notfall-Admin verlor still seine Rechte.
-- Neu: Der Trigger ad_template_rights_keep_admin prüft wie bisher zuerst den letzten Admin (AD_LAST_ADMIN) und lehnt
-- danach mit AD_EMERGENCY_PROTECTED ab, wenn danach ein
-- Notfallzugang, der die Vorlage wirksam zugewiesen hat, über keine wirksame Zuweisung mehr AD = verwalten
-- (Reichweite alle) hat. Status des Zugangs wie beim Entziehen (ad_revoke_template) ohne Bedeutung,
-- damit der Schutz auch vor der ersten Anmeldung (PROD: Status „kein Zugang“) greift.
-- Neue Fassung (create or replace) von ad_template_rights_keep_admin (20261108000500); Trigger unverändert.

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
       and (ta.valid_from is null or ta.valid_from <= current_date)
       and (ta.valid_to is null or ta.valid_to >= current_date)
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
       and (ta.valid_from is null or ta.valid_from <= current_date)
       and (ta.valid_to is null or ta.valid_to >= current_date)
       and not exists (
         select 1
           from public.ad_template_assignments ta2
           join public.ad_template_rights r on r.template_id = ta2.template_id
          where ta2.person_id = a.person_id
            and ta2.revoked_at is null
            and (ta2.valid_from is null or ta2.valid_from <= current_date)
            and (ta2.valid_to is null or ta2.valid_to >= current_date)
            and r.module_code = 'AD' and r.object is null and r.scope = 'all' and r.level = 'manage'
       )
  ) then
    raise exception 'AD_EMERGENCY_PROTECTED' using errcode = 'P0001';
  end if;
  return null;
end;
$$;

revoke all on function public.ad_template_rights_keep_admin() from public, anon, authenticated;
