-- Materialausleihe (spec.md MA v0.2, T1; US-MA-12; Annahmen A1, A2): Modul MA in ad_modules, Startwerte,
-- neue Vorlage „Materialausleihe“. is_available bleibt false; das setzt die Oberfläche (plan.md P14).
-- Idempotent; überschreibt keine Änderungen des Admins (nur Zeilen mit „kein Zugriff“, Reichweite „alle“).

-- Modul direkt nach der Planungshilfe Touren und Kurse
do $$
begin
  if not exists (select 1 from public.ad_modules where code = 'MA') then
    update public.ad_modules
       set sort_order = sort_order + 1
     where sort_order > (select sort_order from public.ad_modules where code = 'TK');
    insert into public.ad_modules (code, name, sort_order, is_available)
    select 'MA', 'Materialausleihe', t.sort_order + 1, false
      from public.ad_modules t where t.code = 'TK';
  end if;
end;
$$;

-- Je vorhandener Vorlage eine Zeile MA mit „kein Zugriff“; neue Vorlagen erhalten sie über ad_templates_init_rights
insert into public.ad_template_rights (template_id, module_code)
select t.id, 'MA' from public.ad_templates t
on conflict do nothing;

-- Startwerte (A2): Geschäftsstelle verwalten, alle übrigen vorhandenen Vorlagen lesen (Q-MA3: alle lesen den Bestand)
update public.ad_template_rights r
   set level = case when t.name = 'Geschäftsstelle' then 'manage'::public.ad_level else 'read'::public.ad_level end
  from public.ad_templates t
 where r.template_id = t.id
   and r.module_code = 'MA'
   and r.object is null
   and r.level = 'none'
   and r.scope = 'all'
   and not r.can_approve;

-- Vorlage „Materialausleihe“ (A1; der Trigger ad_templates_init_rights legt je Modul „kein Zugriff“ an)
insert into public.ad_templates (name, description)
select 'Materialausleihe', 'Ehrenamtliche der Materialausleihe: Bestand pflegen, Zustand und Prüfung erfassen.'
 where not exists (select 1 from public.ad_templates t where lower(t.name) = lower('Materialausleihe'));

update public.ad_template_rights r
   set level = 'edit'
  from public.ad_templates t
 where r.template_id = t.id
   and t.name = 'Materialausleihe'
   and r.module_code = 'MA'
   and r.object is null
   and r.level = 'none'
   and r.scope = 'all'
   and not r.can_approve;
