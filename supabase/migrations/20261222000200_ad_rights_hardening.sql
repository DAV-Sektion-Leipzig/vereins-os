-- Sicherheitsprüfung 22.12.2026 (Auftrag Product Owner 22.12.2026).
--
-- Befund M-1: Wer EA = verwalten hat (Geschäftsstelle), konnte per PATCH auf ea_property_types die Lesestufe
-- von System-Eigenschaftsarten absenken, z. B. Bankverbindung oder Geburtsdatum von „nur Geschäftsstelle und
-- Admin“ auf „alle mit Zugriff“. Danach lasen Referent:innen IBANs und Geburtsdaten ihrer Aktiven.
-- Neu: Die Lesestufe einer System-Eigenschaftsart (system_key gesetzt) ändert nur, wer AD ≥ bearbeiten hat
-- (Fehler AD_CONFIDENTIAL_ONLY_AD, „Nur mit Rechten auf die Administration möglich.“). Eigene
-- Eigenschaftsarten bleiben wie bisher (R29). Ohne Nutzerkontext (Migration, SQL-Editor) gilt keine Prüfung.
--
-- Befund M-2: Änderungen an den Rechten einer Vorlage (Stufe, Reichweite, „darf freigeben“, „darf Budget
-- pflegen“) standen nicht im Protokoll. Neu: je geänderter Zeile ein Eintrag „rights_changed“. Das Protokoll
-- ist personenbezogen (subject_person_id Pflicht); betroffene Person ist deshalb die Person, die ändert
-- [ANNAHME, Bestätigung Product Owner]. Ohne Nutzerkontext oder ohne Zugang entsteht kein Eintrag.

-- M-1 ---------------------------------------------------------------------------------------------

create function public.ea_property_types_system_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and old.system_key is not null
     and new.read_level is distinct from old.read_level
     and not public.ad_has_level('AD', 'edit') then
    raise exception 'AD_CONFIDENTIAL_ONLY_AD' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.ea_property_types_system_guard() from public, anon, authenticated;

create trigger ea_property_types_system_guard
  before update of read_level on public.ea_property_types
  for each row execute function public.ea_property_types_system_guard();

-- M-2 ---------------------------------------------------------------------------------------------

create function public.ad_level_label(p_level public.ad_level)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_level
           when 'none' then 'kein Zugriff'
           when 'read' then 'lesen'
           when 'edit' then 'bearbeiten'
           when 'manage' then 'verwalten'
         end
$$;

revoke all on function public.ad_level_label(public.ad_level) from public, anon, authenticated;

create function public.ad_template_rights_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_template text;
  v_module text;
  v_changes text[] := '{}';
begin
  if auth.uid() is null then
    return null;
  end if;
  select a.person_id into v_actor from public.ad_accesses a where a.auth_user_id = auth.uid();
  if v_actor is null then
    return null;
  end if;

  if new.level is distinct from old.level then
    v_changes := v_changes || ('Stufe ' || public.ad_level_label(old.level) || ' → ' || public.ad_level_label(new.level));
  end if;
  if new.scope is distinct from old.scope then
    v_changes := v_changes || ('Reichweite '
      || case old.scope::text when 'referat' then 'Referat' else 'alle' end || ' → '
      || case new.scope::text when 'referat' then 'Referat' else 'alle' end);
  end if;
  if new.can_approve is distinct from old.can_approve then
    v_changes := v_changes || ('darf freigeben ' || case when new.can_approve then 'nein → ja' else 'ja → nein' end);
  end if;
  if new.can_maintain_budget is distinct from old.can_maintain_budget then
    v_changes := v_changes || ('darf Budget pflegen ' || case when new.can_maintain_budget then 'nein → ja' else 'ja → nein' end);
  end if;
  if cardinality(v_changes) = 0 then
    return null;
  end if;

  select t.name into v_template from public.ad_templates t where t.id = new.template_id;
  select m.name into v_module from public.ad_modules m where m.code = new.module_code;

  insert into public.ad_audit_log (subject_person_id, action, details)
  values (v_actor, 'rights_changed',
          'Vorlage „' || coalesce(v_template, '?') || '“, ' || coalesce(v_module, new.module_code) || ': '
          || array_to_string(v_changes, '; '));
  return null;
end;
$$;

revoke all on function public.ad_template_rights_audit() from public, anon, authenticated;

create trigger ad_template_rights_audit
  after update of level, scope, can_approve, can_maintain_budget on public.ad_template_rights
  for each row execute function public.ad_template_rights_audit();
