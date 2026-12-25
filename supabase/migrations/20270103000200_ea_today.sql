-- „Heute“ nach deutscher Zeit: Die Datenbank läuft in UTC, current_date ist zwischen 0 und 1 Uhr (Sommer 2 Uhr) noch der
-- Vortag. Umstellung auf public.ad_today() (Ehrenamt).
-- Sonst unverändert gegenüber der bisherigen Fassung.

create or replace function public.ea_activate_person(
  p_person uuid, p_property_type uuid, p_referat uuid, p_field_values jsonb, p_valid_from date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person public.ea_persons%rowtype;
  v_from date := coalesce(p_valid_from, public.ad_today());
begin
  perform public.ea_create_path(p_property_type, p_referat, p_field_values);

  select * into v_person from public.ea_persons p where p.id = p_person;
  if not found or v_person.kind <> 'human' then
    raise exception 'AD_BAD_REQUEST' using errcode = 'P0001';
  end if;

  -- ruhend, ausgeschieden oder ohne Status → aktiv mit Historie; bei „aktiv“ bleibt der Status (R45a)
  if v_person.volunteer_status is distinct from 'active' then
    perform set_config('ea.status_change', 'on', true);
    update public.ea_persons
       set volunteer_status = 'active', volunteer_status_since = v_from
     where id = p_person;
    perform set_config('ea.status_change', '', true);
    insert into public.ea_volunteer_status_history (person_id, status, valid_from)
    values (p_person, 'active', v_from);
  end if;

  if p_property_type is not null then
    insert into public.ea_properties (person_id, property_type_id, field_values, related_referat_id, valid_from)
    values (p_person, p_property_type, coalesce(p_field_values, '{}'), p_referat, v_from);
  end if;
end;
$$;

create or replace function public.ea_change_volunteer_status(
  p_person uuid, p_status public.ea_volunteer_status, p_valid_from date)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status public.ea_volunteer_status;
  v_from date := coalesce(p_valid_from, public.ad_today());
  v_limit date := (public.ad_today() + interval '1 year')::date;
begin
  -- nach RLS: nicht lesbar → keine Auskunft über die Existenz (R33 AD)
  select pe.volunteer_status into v_status from public.ea_persons pe where pe.id = p_person;
  if not found or v_status is null or p_status = 'left' then
    raise exception 'EA_STATUS_FORBIDDEN' using errcode = 'P0001';
  end if;
  if v_from > v_limit then
    raise exception 'EA_STATUS_DATE' using errcode = 'P0001', detail = to_char(v_limit, 'DD.MM.YYYY');
  end if;
  if v_status = p_status then
    raise exception 'EA_STATUS_UNCHANGED' using errcode = 'P0001';
  end if;

  perform public.ea_set_volunteer_status(p_person, p_status, v_from);
end;
$$;

create or replace function public.ea_create_volunteer(
  p_first text, p_last text, p_preferred text, p_property_type uuid, p_referat uuid,
  p_field_values jsonb, p_valid_from date, p_contact_email text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_from date := coalesce(p_valid_from, public.ad_today());
  v_path text := public.ea_create_path(p_property_type, p_referat, p_field_values);
  v_email text := nullif(btrim(coalesce(p_contact_email, '')), '');
begin
  insert into public.ea_persons (first_name, last_name, preferred_name, created_in, volunteer_status, volunteer_status_since)
  values (p_first, p_last, p_preferred, v_path, 'active', v_from)
  returning id into v_id;

  insert into public.ea_volunteer_status_history (person_id, status, valid_from)
  values (v_id, 'active', v_from);

  if p_property_type is not null then
    insert into public.ea_properties (person_id, property_type_id, field_values, related_referat_id, valid_from)
    values (v_id, p_property_type, coalesce(p_field_values, '{}'), p_referat, v_from);
  end if;

  -- Kontakt-E-Mail (R45; Feldschlüssel nach 01-erhebung.md EA C2 Nr. 4)
  if v_email is not null then
    insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
    select v_id, t.id, jsonb_build_object('email', v_email), v_from
      from public.ea_property_types t where t.system_key = 'contact';
  end if;

  return v_id;
end;
$$;

create or replace function public.ea_expiry_status(p_valid_until date, p_today date default public.ad_today())
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_valid_until is null then 'none'
    when p_valid_until < p_today then 'expired'
    when p_valid_until <= (p_today + interval '3 months')::date then 'expiring'
    else 'valid'
  end;
$$;

create or replace function public.ea_import_volunteers(p_rows jsonb, p_cutoff date, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cutoff date := coalesce(p_cutoff, public.ad_today());
  v_errors jsonb := '[]';
  v_warnings jsonb := '[]';
  v_plans jsonb := '[]';
  v_counts jsonb;
  v_row jsonb;
  v_n int;
  v_props jsonb;
  v_text text;
  v_key text;
  v_value jsonb;
  v_ref record;
  v_qual public.ad_qualification_types;
  v_referat uuid;
  v_gremium uuid;
  v_until date;
  v_licenses int;
  v_numbers int;
  v_has_license boolean;
  v_contact jsonb;
  v_fields jsonb;
  v_from date;
  v_other jsonb;
  v_m int;
  v_person uuid;
  v_plan jsonb;
  v_prop jsonb;
  v_imported bigint;
  v_issue_columns constant jsonb := '{"schluessel_nolimit": "Schlüssel NoLimit", "schluessel_k4": "Schlüssel K4",
                                      "k4_karte": "K4-Karte", "vereinsjacke": "Vereinsjacke"}';
  v_access_columns constant jsonb := '{"dav360": "DAV360", "forms": "Forms", "jdav_verteiler": "JDAV Aktiven-Mailverteiler",
                                       "redaktion": "Redaktion", "mailingliste": "Mailingliste"}';
  v_contact_columns constant jsonb := '{"email": "email", "telefon_mobil": "phone_mobile", "telefon_festnetz": "phone_landline",
                                        "strasse": "street", "plz": "postal_code", "ort": "city", "dav_email": "dav_email"}';
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'AD_BAD_REQUEST' using errcode = 'P0001';
  end if;

  -- Wiederholungsschutz (B-07): Der Import legt Personen mit created_in = 'script' an. Gibt es solche schon,
  -- würde ein zweiter Lauf alle Personen samt Eigenschaften doppelt anlegen. Der schreibende Lauf sperrt
  -- (bis Transaktionsende), damit zwei gleichzeitige Läufe die Prüfung nicht beide bestehen.
  if not p_dry_run then
    perform pg_advisory_xact_lock(hashtext('public.ea_import_volunteers'));
  end if;
  select count(*) into v_imported from public.ea_persons p where p.created_in = 'script';
  if v_imported > 0 then
    if not p_dry_run then
      raise exception 'EA_IMPORT_ALREADY_RUN' using errcode = 'P0001',
        detail = format('%s Personen mit created_in = script vorhanden', v_imported);
    end if;
    v_errors := v_errors || jsonb_build_object('row', 0, 'code', 'EA_IMPORT_ALREADY_RUN', 'message',
      format('Der Import wurde bereits ausgeführt (%s Personen aus dem Migrationsskript vorhanden). '
             'Ein zweiter Lauf würde alle Personen doppelt anlegen.', v_imported));
  end if;

  -- 1. Prüfen und planen
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_n := coalesce((v_row ->> 'row')::int, 0);
    v_props := '[]';

    foreach v_key in array array['nachname', 'vorname', 'aktiv'] loop
      if nullif(btrim(coalesce(v_row ->> v_key, '')), '') is null then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: %s fehlt', v_n, v_key));
      end if;
    end loop;

    -- Lizenzen (L1–L3): Typ Lizenz prüft die Funktion selbst (R-EA-10), gültig bis leer → R5 mit Warnung
    v_licenses := 0;
    v_numbers := 0;
    v_has_license := false;
    for v_m in 1..3 loop
      v_text := nullif(btrim(coalesce(v_row ->> format('l%s_art', v_m), '')), '');
      continue when v_text is null;
      v_has_license := true;
      v_licenses := v_licenses + 1;
      if nullif(btrim(coalesce(v_row ->> format('l%s_nummer', v_m), '')), '') is not null then
        v_numbers := v_numbers + 1;
      end if;
      v_qual := public.ea_import_qualification(v_text);
      if v_qual.id is null then
        v_errors := v_errors || jsonb_build_object('row', v_n,
          'message', format('Zeile %s: Qualifikationsart %s unbekannt', v_n, v_text));
        continue;
      end if;
      if v_qual.kind <> 'license' then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: %s ist keine Lizenz', v_n, v_text));
        continue;
      end if;
      v_from := coalesce((v_row ->> format('l%s_erworben_am', v_m))::date, v_cutoff);
      v_until := (v_row ->> format('l%s_gueltig_bis', v_m))::date;
      if v_until is null then
        v_until := public.ea_default_valid_until(v_qual.id, v_from, (v_row ->> format('l%s_letzte_fb', v_m))::date);
        if v_until is null then
          v_errors := v_errors || jsonb_build_object('row', v_n,
            'message', format('Zeile %s: Lizenz %s ohne gültig bis', v_n, coalesce(v_qual.code, v_qual.name)));
          continue;
        end if;
        v_warnings := v_warnings || jsonb_build_object('row', v_n, 'message',
          format('Zeile %s: Lizenz %s ohne gültig bis, berechnet %s', v_n, coalesce(v_qual.code, v_qual.name),
                 to_char(v_until, 'DD.MM.YYYY')));
      end if;
      v_props := v_props || jsonb_build_object('system_key', 'license', 'valid_from', v_from,
        'field_values', jsonb_strip_nulls(jsonb_build_object(
          'qualification_type', v_qual.id,
          'valid_until', v_until,
          'license_number', nullif(btrim(coalesce(v_row ->> format('l%s_nummer', v_m), '')), ''),
          'dosb_valid_until', v_row ->> format('l%s_dosb_gueltig_bis', v_m),
          'last_training', v_row ->> format('l%s_letzte_fb', v_m))));
    end loop;
    if v_licenses > v_numbers then
      v_warnings := v_warnings || jsonb_build_object('row', v_n,
        'message', format('Zeile %s: %s Lizenzen, %s Lizenznummern', v_n, v_licenses, v_numbers));
    end if;

    -- Referate → je Referat eine Funktion (R15)
    for v_text in select btrim(x) from jsonb_array_elements_text(coalesce(v_row -> 'referate', '[]')) as x where btrim(x) <> '' loop
      select r.id into v_referat from public.ea_referate r where lower(r.name) = lower(v_text) and r.is_active;
      if v_referat is null then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: Referat %s unbekannt', v_n, v_text));
        continue;
      end if;
      v_props := v_props || jsonb_build_object('system_key', 'function', 'referat_id', v_referat,
        'valid_from', coalesce((v_row ->> 'aktiv_seit')::date, v_cutoff),
        'field_values', jsonb_strip_nulls(jsonb_build_object(
          'function', case when v_has_license then 'Trainer:in' else 'Helfer:in' end,
          'training_units_per_week', case when v_has_license then v_row -> 'te_pro_woche' end)));
      v_referat := null;
    end loop;

    -- Qualifikationen (Liste {code, date, valid_until, detail})
    for v_value in select value from jsonb_array_elements(coalesce(v_row -> 'qualifikationen', '[]')) loop
      v_text := btrim(coalesce(v_value ->> 'code', ''));
      continue when v_text = '';
      v_qual := public.ea_import_qualification(v_text);
      if v_qual.id is null then
        v_errors := v_errors || jsonb_build_object('row', v_n,
          'message', format('Zeile %s: Qualifikationsart %s unbekannt', v_n, v_text));
        continue;
      end if;
      -- Lizenzen gehören in l1–l3 (Feld „Qualifikationsart“ erlaubt keine Lizenz, R28 AD) [ANNAHME: Wortlaut]
      if v_qual.kind = 'license' then
        v_errors := v_errors || jsonb_build_object('row', v_n,
          'message', format('Zeile %s: %s ist eine Lizenz (Spalten l1–l3)', v_n, v_text));
        continue;
      end if;
      v_props := v_props || jsonb_build_object('system_key', 'qualification',
        'valid_from', coalesce((v_value ->> 'date')::date, v_cutoff),
        'field_values', jsonb_strip_nulls(jsonb_build_object(
          'qualification_type', v_qual.id, 'valid_until', v_value ->> 'valid_until', 'detail', nullif(btrim(coalesce(v_value ->> 'detail', '')), ''))));
    end loop;

    -- Mitglied, Geburtsdatum, Geschlecht
    if nullif(btrim(coalesce(v_row ->> 'mitgliedsnummer', '')), '') is not null then
      v_props := v_props || jsonb_build_object('system_key', 'member', 'valid_from', v_cutoff,
        'field_values', jsonb_build_object('is_member', true, 'member_number', btrim(v_row ->> 'mitgliedsnummer')));
    end if;
    if v_row ? 'geburtsdatum' then
      v_props := v_props || jsonb_build_object('system_key', 'birth_date', 'valid_from', v_cutoff,
        'field_values', jsonb_build_object('date', v_row ->> 'geburtsdatum'));
    end if;
    if nullif(btrim(coalesce(v_row ->> 'geschlecht', '')), '') is not null then
      v_text := btrim(v_row ->> 'geschlecht');
      if not exists (
        select 1 from public.ea_property_fields f join public.ea_property_types t on t.id = f.property_type_id
         where t.system_key = 'gender' and f.key = 'gender' and v_text = any (f.choice_values)
      ) then
        v_errors := v_errors || jsonb_build_object('row', v_n,
          'message', format('Zeile %s: Wert %s für Geschlecht unbekannt', v_n, v_text));
      else
        v_props := v_props || jsonb_build_object('system_key', 'gender', 'valid_from', v_cutoff,
          'field_values', jsonb_build_object('gender', v_text));
      end if;
    end if;

    -- Kontaktdaten (eine Eigenschaft)
    v_contact := '{}';
    for v_key, v_text in select key, value from jsonb_each_text(v_contact_columns) loop
      if nullif(btrim(coalesce(v_row ->> v_key, '')), '') is not null then
        v_contact := v_contact || jsonb_build_object(v_text, btrim(v_row ->> v_key));
      end if;
    end loop;
    if v_contact <> '{}' then
      v_props := v_props || jsonb_build_object('system_key', 'contact', 'valid_from', v_cutoff, 'field_values', v_contact);
    end if;

    -- Bankverbindung (R13)
    if v_row ? 'iban' or v_row ? 'kontoinhaber' then
      if not v_row ? 'kontoinhaber' or not v_row ? 'iban' then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message',
          format('Zeile %s: %s fehlt', v_n, case when v_row ? 'iban' then 'kontoinhaber' else 'iban' end));
      elsif not public.ea_iban_valid(v_row ->> 'iban') then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: Die IBAN ist ungültig.', v_n));
      else
        v_props := v_props || jsonb_build_object('system_key', 'bank_account', 'valid_from', v_cutoff,
          'field_values', jsonb_build_object('account_holder', btrim(v_row ->> 'kontoinhaber'), 'iban', v_row ->> 'iban'));
      end if;
    end if;

    -- Fortbildungen {"2019": "Titel"} (gültig von = 01.01. des Jahres)
    for v_key, v_text in select key, value from jsonb_each_text(coalesce(v_row -> 'fb', '{}')) loop
      continue when btrim(v_text) = '';
      v_props := v_props || jsonb_build_object('system_key', 'further_training', 'valid_from', make_date(v_key::int, 1, 1),
        'field_values', jsonb_build_object('year', v_key::int, 'title', btrim(v_text)));
    end loop;

    -- Ausweis, Führungszeugnis-Einsicht, Ehrenkodex, Trainervereinbarung
    if nullif(btrim(coalesce(v_row ->> 'ausweis_nr', '')), '') is not null then
      v_props := v_props || jsonb_build_object('system_key', 'id_card', 'valid_from', v_cutoff,
        'field_values', jsonb_strip_nulls(jsonb_build_object('card_number', btrim(v_row ->> 'ausweis_nr'),
                                                             'copy_available', v_row -> 'ausweis_kopie')));
    end if;
    if v_row ? 'fz_ausgestellt' then
      v_props := v_props || jsonb_build_object('system_key', 'police_clearance',
        'valid_from', coalesce((v_row ->> 'fz_eingesehen')::date, v_cutoff),
        'field_values', jsonb_build_object('issued_on', v_row ->> 'fz_ausgestellt'));
    elsif v_row ? 'fz_eingesehen' then
      v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: fz_ausgestellt fehlt', v_n));
    end if;
    if v_row ? 'ehrenkodex' then
      v_props := v_props || jsonb_build_object('system_key', 'code_of_conduct', 'valid_from', v_row ->> 'ehrenkodex',
        'field_values', jsonb_build_object('signed', true));
    end if;
    if v_row ? 'trainervereinbarung' then
      v_props := v_props || jsonb_build_object('system_key', 'trainer_agreement', 'valid_from', v_row ->> 'trainervereinbarung',
        'field_values', jsonb_build_object('signed', true));
    end if;

    -- Jahresspalten: Marke {jahr: datum}, Förderung {jahr: bool}, Jahreskarte {jahr: datum}
    for v_key, v_text in select key, value from jsonb_each_text(coalesce(v_row -> 'marke', '{}')) loop
      v_props := v_props || jsonb_build_object('system_key', 'license_stamp', 'valid_from', v_text,
        'field_values', jsonb_build_object('year', v_key::int));
    end loop;
    for v_key, v_value in select key, value from jsonb_each(coalesce(v_row -> 'foerderung', '{}')) loop
      v_props := v_props || jsonb_build_object('system_key', 'funding', 'valid_from', make_date(v_key::int, 1, 1),
        'field_values', jsonb_build_object('year', v_key::int, 'applied', v_value));
    end loop;
    for v_key, v_text in select key, value from jsonb_each_text(coalesce(v_row -> 'jahreskarte', '{}')) loop
      v_props := v_props || jsonb_build_object('system_key', 'issued_item', 'valid_from', v_text,
        'field_values', jsonb_build_object('item', 'Jahreskarte', 'year', v_key::int));
    end loop;

    -- Ehrenamtspass
    if v_row ? 'ehrenamtspass_ausgegeben' or v_row ? 'ehrenamtspass_gueltig_bis' then
      v_props := v_props || jsonb_build_object('system_key', 'volunteer_pass',
        'valid_from', coalesce((v_row ->> 'ehrenamtspass_ausgegeben')::date, v_cutoff),
        'field_values', jsonb_strip_nulls(jsonb_build_object('valid_until', v_row ->> 'ehrenamtspass_gueltig_bis')));
    end if;

    -- Ausgaben (Nummer oder „x“) und Zugänge extern („x“ oder Datum seit)
    for v_key, v_text in select key, value from jsonb_each_text(v_issue_columns) loop
      continue when nullif(btrim(coalesce(v_row ->> v_key, '')), '') is null;
      v_props := v_props || jsonb_build_object('system_key', 'issued_item',
        'valid_from', coalesce((v_row ->> (v_key || '_am'))::date, v_cutoff),
        'field_values', jsonb_strip_nulls(jsonb_build_object('item', v_text,
          'number', case when lower(btrim(v_row ->> v_key)) <> 'x' then btrim(v_row ->> v_key) end)));
    end loop;
    for v_key, v_text in select key, value from jsonb_each_text(v_access_columns) loop
      continue when nullif(btrim(coalesce(v_row ->> v_key, '')), '') is null;
      v_props := v_props || jsonb_build_object('system_key', 'external_access',
        'valid_from', case when (v_row ->> v_key) ~ '^\d{4}-\d{2}-\d{2}$' then (v_row ->> v_key)::date else v_cutoff end,
        'field_values', jsonb_build_object('system', v_text));
    end loop;

    -- Jugendausschuss (Gremium, Mitglied)
    if (v_row -> 'jugendausschuss') = 'true'::jsonb then
      select g.id into v_gremium from public.ea_gremien g where g.name = 'Jugendausschuss' and g.is_active;
      if v_gremium is null then
        v_errors := v_errors || jsonb_build_object('row', v_n, 'message', format('Zeile %s: Gremium Jugendausschuss unbekannt', v_n));
      else
        v_props := v_props || jsonb_build_object('system_key', 'committee', 'gremium_id', v_gremium,
          'valid_from', coalesce((v_row ->> 'jugendausschuss_seit')::date, v_cutoff),
          'field_values', jsonb_build_object('role', 'Mitglied'));
      end if;
      v_gremium := null;
    end if;

    -- Auszeichnung
    if nullif(btrim(coalesce(v_row ->> 'auszeichnung_art', '')), '') is not null then
      v_props := v_props || jsonb_build_object('system_key', 'award',
        'valid_from', coalesce((v_row ->> 'auszeichnung_datum')::date, v_cutoff),
        'field_values', jsonb_build_object('kind', btrim(v_row ->> 'auszeichnung_art')));
    end if;

    -- Gruppe, Gruppenleitung: nur Warnung (Gruppen-Import)
    foreach v_key in array array['gruppe', 'gruppenleitung'] loop
      if nullif(btrim(coalesce(v_row ->> v_key, '')), '') is not null then
        v_warnings := v_warnings || jsonb_build_object('row', v_n,
          'message', format('Zeile %s: Gruppe %s', v_n, btrim(v_row ->> v_key)));
      end if;
    end loop;

    -- Dublettenverdacht gegen vorhandene Personen (R3a AD: Nachname gleich, Vor- oder Rufname ähnlich; E-Mail gleich)
    for v_ref in
      select coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as name
        from public.ea_persons p
       where p.kind = 'human'
         and (
           (lower(p.last_name) = lower(btrim(coalesce(v_row ->> 'nachname', '')))
            and (public.ad_first_names_match(p.first_name, v_row ->> 'vorname')
                 or public.ad_first_names_match(p.preferred_name, v_row ->> 'vorname')
                 or public.ad_first_names_match(p.first_name, v_row ->> 'rufname')
                 or public.ad_first_names_match(p.preferred_name, v_row ->> 'rufname')))
           or exists (
             select 1 from public.ad_accesses a
              where a.person_id = p.id
                and lower(a.login_email::text) in (lower(v_row ->> 'email'), lower(v_row ->> 'dav_email')))
           or exists (
             select 1 from public.ea_properties c join public.ea_property_types t on t.id = c.property_type_id
              where c.person_id = p.id and t.system_key = 'contact'
                and (lower(c.field_values ->> 'email') in (lower(v_row ->> 'email'), lower(v_row ->> 'dav_email'))
                     or lower(c.field_values ->> 'dav_email') in (lower(v_row ->> 'email'), lower(v_row ->> 'dav_email'))))
         )
       order by p.last_name, p.first_name
    loop
      v_warnings := v_warnings || jsonb_build_object('row', v_n,
        'message', format('Zeile %s: Dublettenverdacht zu %s (vorhanden)', v_n, v_ref.name));
    end loop;

    -- Dublettenverdacht innerhalb der Datei (frühere Zeilen)
    for v_other in select value from jsonb_array_elements(v_plans) loop
      if lower(btrim(coalesce(v_other ->> 'nachname', ''))) = lower(btrim(coalesce(v_row ->> 'nachname', '')))
         and (public.ad_first_names_match(v_other ->> 'vorname', v_row ->> 'vorname')
              or public.ad_first_names_match(v_other ->> 'rufname', v_row ->> 'vorname')
              or public.ad_first_names_match(v_other ->> 'vorname', v_row ->> 'rufname')
              or public.ad_first_names_match(v_other ->> 'rufname', v_row ->> 'rufname')) then
        v_warnings := v_warnings || jsonb_build_object('row', v_n, 'message',
          format('Zeile %s: Dublettenverdacht zu %s %s (Zeile %s)', v_n,
                 coalesce(nullif(v_other ->> 'rufname', ''), v_other ->> 'vorname'), v_other ->> 'nachname', v_other ->> 'row'));
      end if;
    end loop;

    v_plans := v_plans || jsonb_build_object(
      'row', v_n, 'vorname', v_row ->> 'vorname', 'rufname', v_row ->> 'rufname', 'nachname', v_row ->> 'nachname',
      'aktiv', v_row -> 'aktiv', 'properties', v_props);
  end loop;

  -- Zählung je Art und „gültig von“ = Stichtag (R17)
  select jsonb_build_object('persons', jsonb_array_length(v_plans))
         || coalesce((select jsonb_object_agg(k, c) from (
              select pr ->> 'system_key' as k, count(*) as c
                from jsonb_array_elements(v_plans) pl, jsonb_array_elements(pl -> 'properties') pr
               group by 1) s), '{}')
         || jsonb_build_object('valid_from_cutoff', (
              select count(*) from jsonb_array_elements(v_plans) pl, jsonb_array_elements(pl -> 'properties') pr
               where (pr ->> 'valid_from')::date = v_cutoff))
    into v_counts;

  -- 2. Ohne Schreiben bei Probelauf oder Fehlern
  if p_dry_run or jsonb_array_length(v_errors) > 0 then
    return jsonb_build_object('errors', v_errors, 'warnings', v_warnings, 'counts', v_counts, 'written', false);
  end if;

  -- 3. Schreiben (eine Transaktion); Trigger prüfen jede Eigenschaft erneut (R35 AD)
  for v_plan in select value from jsonb_array_elements(v_plans) loop
    insert into public.ea_persons
      (first_name, last_name, preferred_name, kind, created_in, created_by, volunteer_status, volunteer_status_since)
    values (v_plan ->> 'vorname', v_plan ->> 'nachname', v_plan ->> 'rufname', 'human', 'script', null,
            case when (v_plan -> 'aktiv') = 'true'::jsonb then 'active' else 'dormant' end::public.ea_volunteer_status,
            v_cutoff)
    returning id into v_person;

    insert into public.ea_volunteer_status_history (person_id, status, valid_from, set_by)
    values (v_person,
            case when (v_plan -> 'aktiv') = 'true'::jsonb then 'active' else 'dormant' end::public.ea_volunteer_status,
            v_cutoff, null);

    for v_prop in select value from jsonb_array_elements(v_plan -> 'properties') loop
      insert into public.ea_properties
        (person_id, property_type_id, field_values, related_referat_id, related_gremium_id, valid_from)
      values (v_person,
              (select t.id from public.ea_property_types t where t.system_key = v_prop ->> 'system_key'),
              v_prop -> 'field_values',
              (v_prop ->> 'referat_id')::uuid,
              (v_prop ->> 'gremium_id')::uuid,
              (v_prop ->> 'valid_from')::date);
    end loop;
  end loop;

  return jsonb_build_object('errors', v_errors, 'warnings', v_warnings, 'counts', v_counts, 'written', true);
end;
$$;

create or replace function public.ea_leave(p_person uuid, p_valid_from date, p_end_property_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status public.ea_volunteer_status;
  v_from date := coalesce(p_valid_from, public.ad_today());
  v_limit date := (public.ad_today() + interval '1 year')::date;
  v_ids uuid[] := array(select distinct x from unnest(coalesce(p_end_property_ids, '{}'::uuid[])) as x where x is not null);
  v_id uuid;
  v_ok boolean;
  v_count int;
begin
  select pe.volunteer_status into v_status from public.ea_persons pe where pe.id = p_person;
  if not found or v_status is null then
    raise exception 'EA_STATUS_FORBIDDEN' using errcode = 'P0001';
  end if;
  if v_from > v_limit then
    raise exception 'EA_STATUS_DATE' using errcode = 'P0001', detail = to_char(v_limit, 'DD.MM.YYYY');
  end if;
  if v_status = 'left' then
    raise exception 'EA_STATUS_UNCHANGED' using errcode = 'P0001';
  end if;

  -- R20: jede ID gehört zur Person, ist aktuell, beginnt spätestens am Austrittsdatum und ist schreibbar
  foreach v_id in array v_ids loop
    select p.person_id = p_person
           and p.valid_from <= public.ad_today()
           and (p.valid_to is null or p.valid_to >= public.ad_today())
           and p.valid_from <= v_from
           and public.ea_property_writable(p.property_type_id, p.person_id, p.related_referat_id)
      into v_ok
      from public.ea_properties p
     where p.id = v_id;
    if not found or not coalesce(v_ok, false) then
      raise exception 'EA_LEAVE_PROPERTY' using errcode = 'P0001';
    end if;
  end loop;

  with status as (
    select public.ea_set_volunteer_status(p_person, 'left', v_from) as done
  )
  update public.ea_properties p
     set valid_to = v_from
   where p.id = any (v_ids)
     and (select count(*) from status) = 1;
  get diagnostics v_count = row_count;
  if v_count <> cardinality(v_ids) then
    raise exception 'EA_LEAVE_PROPERTY' using errcode = 'P0001';
  end if;

  -- ohne zu beendende Eigenschaften lief der Statusaufruf noch nicht
  if cardinality(v_ids) = 0 then
    perform public.ea_set_volunteer_status(p_person, 'left', v_from);
  end if;
end;
$$;

create or replace function public.ea_person_finance_data(p_person_ids uuid[], p_date date)
returns table (
  person_id uuid, account_holder text, iban text, trainer_agreement_from date, tax_free_confirmations jsonb, licenses jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_date date := coalesce(p_date, public.ad_today());
begin
  if not public.ad_has_level('FI', 'read') then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_person_ids), 0) > 500 then
    raise exception 'AD_TOO_MANY_IDS' using errcode = 'P0001';
  end if;

  return query
  select p.id,
         ba.field_values ->> 'account_holder',
         ba.field_values ->> 'iban',
         ta.valid_from,
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'year', nullif(c.field_values ->> 'year', '')::int,
                    'submitted_on', c.valid_from) order by c.valid_from)
             from public.ea_properties c
             join public.ea_property_types ct on ct.id = c.property_type_id
            where ct.system_key = 'tax_free_confirmation'
              and c.person_id = p.id
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'qualification_type_id', q.id,
                    'code', q.code,
                    'name', q.name,
                    'valid_from', l.valid_from,
                    'valid_until', nullif(l.field_values ->> 'valid_until', '')::date,
                    'is_fundable', coalesce(q.dosb_eligible, false)) order by l.valid_from)
             from public.ea_properties l
             join public.ea_property_types lt on lt.id = l.property_type_id
             join public.ad_qualification_types q on q.id = nullif(l.field_values ->> 'qualification_type', '')::uuid
            where lt.system_key = 'license'
              and l.person_id = p.id
              and q.kind = 'license'
         ), '[]'::jsonb)
    from public.ea_persons p
    left join lateral (
      select b.field_values
        from public.ea_properties b
        join public.ea_property_types bt on bt.id = b.property_type_id
       where bt.system_key = 'bank_account'
         and b.person_id = p.id
         and b.valid_from <= v_date
         and (b.valid_to is null or b.valid_to >= v_date)
       order by b.valid_from desc
       limit 1
    ) ba on true
    left join lateral (
      select a.valid_from
        from public.ea_properties a
        join public.ea_property_types tt on tt.id = a.property_type_id
       where tt.system_key = 'trainer_agreement'
         and a.person_id = p.id
         and a.valid_from <= v_date
         and (a.valid_to is null or a.valid_to >= v_date)
         and coalesce((a.field_values ->> 'signed')::boolean, false)
       order by a.valid_from desc
       limit 1
    ) ta on true
   where p.id = any (coalesce(p_person_ids, '{}'))
     and p.kind = 'human';
end;
$$;

create or replace function public.ea_person_ids_ea(p_min public.ad_level default 'read')
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_all boolean := public.ad_has_level('EA', p_min);
  v_manage boolean := public.ad_has_level('EA', 'manage');
  v_referate uuid[] := public.ad_my_referate('EA', p_min);
begin
  if not v_all and cardinality(v_referate) = 0 then
    return;
  end if;
  return query
  select pe.id
    from public.ea_persons pe
   where pe.kind = 'human'
     and pe.volunteer_status is not null
     and (
       (v_all and (pe.volunteer_status <> 'left' or v_manage))
       or (pe.volunteer_status <> 'left' and exists (
             select 1 from public.ea_properties p
              where p.person_id = pe.id
                and p.related_referat_id = any (v_referate)
                and p.valid_from <= public.ad_today()
                and (p.valid_to is null or p.valid_to >= public.ad_today())))
     );
end;
$$;

create or replace function public.ea_person_in_referate(p_person uuid, p_referate uuid[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select cardinality(p_referate) > 0 and exists (
    select 1 from public.ea_properties p
     where p.person_id = p_person
       and p.related_referat_id = any (p_referate)
       and p.valid_from <= public.ad_today()
       and (p.valid_to is null or p.valid_to >= public.ad_today())
  );
$$;

create or replace function public.ea_person_licenses(p_person_ids uuid[], p_date date)
returns table (
  person_id uuid, qualification_type_id uuid, qualification_code text, qualification_name text,
  valid_from date, valid_until date, is_fundable boolean, valid_on_date boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_date date := coalesce(p_date, public.ad_today());
  v_half_end date;
begin
  if not public.ad_has_any_level('TK', 'read') then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_person_ids), 0) > 50 then
    raise exception 'AD_TOO_MANY_IDS' using errcode = 'P0001';
  end if;
  v_half_end := case when extract(month from v_date) <= 6
                     then make_date(extract(year from v_date)::int, 6, 30)
                     else make_date(extract(year from v_date)::int, 12, 31) end;

  return query
  select l.person_id, q.id, q.code, q.name, l.valid_from, x.valid_until,
         coalesce(q.dosb_eligible, false),
         l.valid_from <= v_date and (x.valid_until is null or x.valid_until >= v_date)
    from public.ea_properties l
    join public.ea_property_types lt on lt.id = l.property_type_id and lt.system_key = 'license' and lt.read_level = 'all'
    join public.ea_persons p on p.id = l.person_id and p.kind = 'human' and p.volunteer_status in ('active', 'dormant')
    join public.ad_qualification_types q on q.id = nullif(l.field_values ->> 'qualification_type', '')::uuid
                                        and q.kind = 'license'
    cross join lateral (select nullif(l.field_values ->> 'valid_until', '')::date as valid_until) x
   where l.person_id = any (coalesce(p_person_ids, '{}'))
     and l.valid_from <= v_half_end
     and (l.valid_to is null or l.valid_to >= v_date)
     and (x.valid_until is null or x.valid_until >= v_date or l.valid_from > v_date)
   order by l.person_id, l.valid_from;
end;
$$;

create or replace function public.ea_person_referate(p_person uuid)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.name
    from public.ea_referate r
   where public.ea_person_visible_ea(p_person)
     and exists (
       select 1 from public.ea_properties p
        where p.person_id = p_person
          and p.related_referat_id = r.id
          and p.valid_from <= public.ad_today()
          and (p.valid_to is null or p.valid_to >= public.ad_today())
     )
   order by r.sort_order, r.name;
$$;

create or replace function public.ea_renew_property(
  p_property uuid, p_valid_from date, p_field_values jsonb, p_training jsonb default null)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old public.ea_properties%rowtype;
  v_key text;
  v_new uuid;
  v_training_type uuid;
  v_training_values jsonb;
  v_count int;
begin
  select p.* into v_old from public.ea_properties p where p.id = p_property;
  if not found then
    raise exception 'EA_RENEW_INVALID' using errcode = 'P0001';
  end if;
  select t.system_key into v_key from public.ea_property_types t where t.id = v_old.property_type_id;
  if v_key is null or v_key not in ('license', 'qualification')
     or v_old.valid_from > public.ad_today()
     or (v_old.valid_to is not null and v_old.valid_to < public.ad_today())
     or p_valid_from is null or p_valid_from <= v_old.valid_from then
    raise exception 'EA_RENEW_INVALID' using errcode = 'P0001';
  end if;

  update public.ea_properties p set valid_to = p_valid_from - 1 where p.id = p_property;
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'AD_FORBIDDEN' using errcode = 'P0001';
  end if;

  insert into public.ea_properties
    (person_id, property_type_id, field_values, related_referat_id, related_gremium_id, valid_from, valid_to)
  values (v_old.person_id, v_old.property_type_id,
          v_old.field_values || coalesce(p_field_values, '{}'::jsonb),
          v_old.related_referat_id, v_old.related_gremium_id, p_valid_from, null)
  returning id into v_new;

  if p_training is not null and jsonb_typeof(p_training) = 'object' then
    select t.id into v_training_type from public.ea_property_types t where t.system_key = 'further_training';
    v_training_values := jsonb_build_object(
      'year', (p_training ->> 'year')::int,
      'title', p_training ->> 'title');
    if v_key = 'license' and v_old.field_values ? 'qualification_type' then
      v_training_values := v_training_values
        || jsonb_build_object('qualification_type', v_old.field_values ->> 'qualification_type');
    end if;
    insert into public.ea_properties (person_id, property_type_id, field_values, valid_from)
    values (v_old.person_id, v_training_type, v_training_values, p_valid_from);
  end if;

  return v_new;
end;
$$;

create or replace function public.ea_set_volunteer_status(
  p_person uuid, p_status public.ea_volunteer_status, p_valid_from date default public.ad_today())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person public.ea_persons%rowtype;
begin
  select * into v_person from public.ea_persons p where p.id = p_person;
  if not found or v_person.kind <> 'human' or v_person.volunteer_status is null
     or not (public.ea_person_visible_ea(p_person, 'edit')
             or (v_person.volunteer_status = 'left' and public.ad_has_level('EA', 'edit'))) then
    raise exception 'EA_STATUS_FORBIDDEN' using errcode = 'P0001';
  end if;

  if v_person.volunteer_status = p_status then
    return;
  end if;

  perform set_config('ea.status_change', 'on', true);
  update public.ea_persons
     set volunteer_status = p_status, volunteer_status_since = coalesce(p_valid_from, public.ad_today())
   where id = p_person;
  perform set_config('ea.status_change', '', true);

  insert into public.ea_volunteer_status_history (person_id, status, valid_from)
  values (p_person, p_status, coalesce(p_valid_from, public.ad_today()));
end;
$$;

create or replace function public.ea_volunteer_list(
  p_search text default null,
  p_status public.ea_volunteer_status[] default '{active,dormant}',
  p_referate uuid[] default null,
  p_function text default null,
  p_position text default null,
  p_gremium uuid default null,
  p_qualification_type uuid default null,
  p_discipline text default null,
  p_expiry text[] default null,
  p_trainer_without_license boolean default false,
  p_without_assignment boolean default false,
  p_limit int default 50,
  p_offset int default 0)
returns table (
  id uuid, first_name text, preferred_name text, last_name text,
  volunteer_status public.ea_volunteer_status, volunteer_status_since date,
  referate text[], functions text[], positions text[], license_codes text[],
  worst_expiry text, trainer_without_license boolean, total_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select pe.id as pid, pe.first_name as pfirst, pe.preferred_name as ppreferred, pe.last_name as plast,
           pe.volunteer_status as pstatus, pe.volunteer_status_since as psince
      from public.ea_persons pe
     where pe.kind = 'human'
       and pe.volunteer_status = any (coalesce(p_status, '{active,dormant}'::public.ea_volunteer_status[]))
       and (nullif(btrim(p_search), '') is null
            or pe.first_name ilike '%' || btrim(p_search) || '%'
            or pe.preferred_name ilike '%' || btrim(p_search) || '%'
            or pe.last_name ilike '%' || btrim(p_search) || '%')
  ),
  cur as (
    select p.person_id, t.system_key, p.field_values, p.related_referat_id, p.related_gremium_id,
           r.name as referat_name, r.sort_order as referat_sort
      from public.ea_properties p
      join public.ea_property_types t
        on t.id = p.property_type_id and t.system_key in ('function', 'position', 'committee', 'license', 'group_function')
      left join public.ea_referate r on r.id = p.related_referat_id
     where p.person_id in (select b.pid from base b)
       and p.valid_from <= public.ad_today()
       and (p.valid_to is null or p.valid_to >= public.ad_today())
  ),
  exp as (
    select e.person_id,
           max(case e.expiry_status when 'expired' then 3 when 'expiring' then 2 when 'valid' then 1 else 0 end) as rank
      from public.ea_v_expiry e
     where e.person_id in (select b.pid from base b)
     group by e.person_id
  ),
  agg as (
    select b.pid, b.pfirst, b.ppreferred, b.plast, b.pstatus, b.psince,
           (select coalesce(array_agg(x.name order by x.sort_order, x.name), '{}'::text[])
              from (select distinct c.referat_name as name, c.referat_sort as sort_order
                      from cur c
                     where c.person_id = b.pid and c.system_key in ('function', 'position')
                       and c.referat_name is not null) as x) as referate,
           (select coalesce(array_agg(x.v order by x.sort_order, x.v), '{}'::text[])
              from (select distinct (c.field_values ->> 'function') || coalesce(' – ' || c.referat_name, '') as v,
                                    coalesce(c.referat_sort, 0) as sort_order
                      from cur c
                     where c.person_id = b.pid and c.system_key = 'function') as x) as functions,
           (select coalesce(array_agg(x.v order by x.sort_order, x.v), '{}'::text[])
              from (select distinct (c.field_values ->> 'position') || coalesce(' – ' || c.referat_name, '') as v,
                                    coalesce(c.referat_sort, 0) as sort_order
                      from cur c
                     where c.person_id = b.pid and c.system_key = 'position') as x) as positions,
           (select coalesce(array_agg(distinct q.code order by q.code), '{}'::text[])
              from cur c
              join public.ad_qualification_types q on q.id = nullif(c.field_values ->> 'qualification_type', '')::uuid
             where c.person_id = b.pid and c.system_key = 'license') as license_codes,
           case coalesce((select e.rank from exp e where e.person_id = b.pid), 0)
             when 3 then 'expired' when 2 then 'expiring' when 1 then 'valid' else 'none' end as worst_expiry,
           (exists (select 1 from cur c
                     where c.person_id = b.pid and c.system_key = 'function'
                       and c.field_values ->> 'function' = 'Trainer:in')
            and not exists (select 1 from public.ea_v_expiry e
                             where e.person_id = b.pid and e.kind = 'license'
                               and e.valid_until >= public.ad_today())) as trainer_without_license
      from base b
  ),
  filtered as (
    select a.*
      from agg a
     where (p_function is null or exists (
              select 1 from cur c
               where c.person_id = a.pid and c.system_key = 'function'
                 and c.field_values ->> 'function' = p_function
                 and (p_referate is null or c.related_referat_id = any (p_referate))))
       and (p_position is null or exists (
              select 1 from cur c
               where c.person_id = a.pid and c.system_key = 'position'
                 and c.field_values ->> 'position' = p_position
                 and (p_referate is null or c.related_referat_id = any (p_referate))))
       and (p_referate is null or p_function is not null or p_position is not null or exists (
              select 1 from cur c
               where c.person_id = a.pid and c.system_key in ('function', 'position')
                 and c.related_referat_id = any (p_referate)))
       and (p_gremium is null or exists (
              select 1 from cur c
               where c.person_id = a.pid and c.system_key = 'committee' and c.related_gremium_id = p_gremium))
       and (p_qualification_type is null or exists (
              select 1 from public.ea_v_expiry e
               where e.person_id = a.pid and e.qualification_type_id = p_qualification_type))
       and (nullif(btrim(p_discipline), '') is null or exists (
              select 1 from public.ea_v_expiry e
               where e.person_id = a.pid and e.discipline = btrim(p_discipline)))
       and (p_expiry is null or a.worst_expiry = any (p_expiry))
       and (not coalesce(p_trainer_without_license, false) or a.trainer_without_license)
       and (not coalesce(p_without_assignment, false)
            or (a.pstatus = 'active' and not exists (
                  select 1 from cur c
                   where c.person_id = a.pid and c.system_key in ('function', 'position', 'committee', 'group_function'))))
  )
  select f.pid, f.pfirst, f.ppreferred, f.plast, f.pstatus, f.psince,
         f.referate, f.functions, f.positions, f.license_codes, f.worst_expiry, f.trainer_without_license,
         count(*) over () as total_count
    from filtered f
   order by lower(f.plast), lower(coalesce(f.ppreferred, f.pfirst))
   limit greatest(1, least(coalesce(p_limit, 50), 200))
  offset greatest(0, coalesce(p_offset, 0));
$$;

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
 where p.valid_from <= public.ad_today()
   and (p.valid_to is null
        or p.valid_to >= public.ad_today()
        or (t.system_key = 'police_clearance'
            and not exists (
              select 1
                from public.ea_properties n
               where n.person_id = p.person_id
                 and n.property_type_id = p.property_type_id
                 and n.id <> p.id
                 and n.valid_from <= public.ad_today()
                 and (n.valid_from, n.created_at) > (p.valid_from, p.created_at))));
