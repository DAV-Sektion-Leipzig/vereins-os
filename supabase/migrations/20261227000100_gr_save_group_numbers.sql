-- GR spec.md v0.6 (Product Owner 23.12.2026): Gruppennummer und NoLimit-Nummer im Formular der Gruppe pflegen.
-- Neue Fassung gr_save_group mit p_group_number und p_nolimit_number (leer = keine Nummer). Die bisherige Fassung
-- mit drei Parametern bleibt und lässt die Nummern unverändert: Eine noch nicht aktualisierte Oberfläche löscht
-- beim Speichern keine Nummern (Vorschau und Testsystem laufen gegen dieselbe Datenbank).

create function public.gr_save_group(
  p_id uuid, p_name text, p_referat_id uuid, p_group_number text, p_nolimit_number text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_number text := nullif(btrim(coalesce(p_group_number, '')), '');
  v_nolimit text := nullif(btrim(coalesce(p_nolimit_number, '')), '');
  v_group public.gr_groups%rowtype;
  v_id uuid;
begin
  if not public.ad_has_level('GR', 'edit') then
    raise exception 'GR_FORBIDDEN' using errcode = 'P0001';
  end if;
  if v_name = '' or p_referat_id is null then
    raise exception 'GR_GROUP_FIELDS_REQUIRED' using errcode = 'P0001';
  end if;
  if char_length(v_name) > 80 then
    raise exception 'GR_TEXT_TOO_LONG' using errcode = 'P0001', detail = '80';
  end if;
  if char_length(v_number) > 10 then
    raise exception 'GR_TEXT_TOO_LONG' using errcode = 'P0001', detail = '10';
  end if;
  if char_length(v_nolimit) > 20 then
    raise exception 'GR_TEXT_TOO_LONG' using errcode = 'P0001', detail = '20';
  end if;
  if p_id is not null then
    v_group := public.gr_check_group_open(p_id);
  end if;

  if (p_id is null or p_referat_id is distinct from v_group.referat_id)
     and not exists (select 1 from public.ea_referate r where r.id = p_referat_id and r.is_active) then
    raise exception 'GR_REFERAT_INACTIVE' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.gr_groups g
     where lower(g.name) = lower(v_name) and g.dissolved_on is null and g.id is distinct from p_id
  ) then
    raise exception 'GR_GROUP_NAME_TAKEN' using errcode = 'P0001';
  end if;

  if v_number is not null and exists (
    select 1 from public.gr_groups g
     where lower(g.group_number) = lower(v_number) and g.dissolved_on is null and g.id is distinct from p_id
  ) then
    raise exception 'GR_GROUP_NUMBER_TAKEN' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.gr_groups (name, referat_id, group_number, nolimit_number)
    values (v_name, p_referat_id, v_number, v_nolimit)
    returning id into v_id;
  else
    update public.gr_groups
       set name = v_name, referat_id = p_referat_id, group_number = v_number, nolimit_number = v_nolimit
     where id = p_id;
    v_id := p_id;
  end if;
  return v_id;
end;
$$;

revoke all on function public.gr_save_group(uuid, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.gr_save_group(uuid, text, uuid, text, text) to authenticated;

-- Bisherige Fassung: Nummern bleiben, wie sie sind (beim Anlegen leer)
create or replace function public.gr_save_group(p_id uuid, p_name text, p_referat_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number text;
  v_nolimit text;
begin
  if p_id is not null then
    select g.group_number, g.nolimit_number into v_number, v_nolimit from public.gr_groups g where g.id = p_id;
  end if;
  return public.gr_save_group(p_id, p_name, p_referat_id, v_number, v_nolimit);
end;
$$;
