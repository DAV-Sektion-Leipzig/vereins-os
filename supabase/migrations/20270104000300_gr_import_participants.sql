-- US-GR-16 v0.10, spec T18 (GR spec.md v0.7 Abschnitte 2.3 und 7, contracts/import-script.md): Import der Teilnehmer:innen
-- aus der Bestands-Excel in die vorhandenen Gruppen (Startbestand 20261226000200_gr_groups_bestand.sql). Legt keine Gruppen
-- und keine Trainingszeiten an.
--
-- Aufruf nur durch das Skript scripts/gr-import/ mit dem Secret Key (Grant nur an service_role, wie ea_import_volunteers;
-- begründete Ausnahme plan.md GR, Constitution III): Schreiben ohne Nutzerkontext in einer Transaktion (AK4).
--
-- Probelauf und Lauf führen dieselben Schreibschritte aus. Jede Zeile läuft in einem eigenen Block: Ein Fehler wird mit
-- Blatt und Zeile gesammelt und nimmt nur diese Zeile zurück. Am Ende wird alles zurückgenommen, wenn es ein Probelauf ist
-- oder Fehler gab (alles oder nichts, AK4). So meldet der Probelauf genau das, was der Lauf schreiben würde.
--
-- Wiederholbar (AK9): Ein Kind, das am Vertragsbeginn schon Teilnehmer:in der Gruppe ist (gleicher Name nach R3a und gleiches
-- Geburtsdatum), wird übersprungen und als Warnung gemeldet.

-- Geburtsdatum einer Person aus der Eigenschaft mit system_key = 'birth_date'; intern
create function public.gr_import_birth_date(p_person uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (p.field_values ->> 'date')::date
    from public.ea_properties p
    join public.ea_property_types t on t.id = p.property_type_id and t.system_key = 'birth_date'
   where p.person_id = p_person
   order by p.valid_from desc
   limit 1;
$$;

-- Vorhandenes Kind: gleicher Nachname, Vor- oder Rufname passt (R3a), gleiches Geburtsdatum; bei mehreren das älteste; intern
create function public.gr_import_find_child(p_first text, p_last text, p_birth date)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select pe.id
    from public.ea_persons pe
   where pe.kind = 'human'
     and lower(pe.last_name) = lower(btrim(p_last))
     and (public.ad_first_names_match(p_first, pe.first_name) or public.ad_first_names_match(p_first, pe.preferred_name))
     and public.gr_import_birth_date(pe.id) = p_birth
   order by pe.created_at, pe.id
   limit 1;
$$;

-- Vorhandene erziehungsberechtigte Person: gleicher Vor- und Nachname und gleiche E-Mail in den Kontaktdaten; intern
create function public.gr_import_find_guardian(p_first text, p_last text, p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select pe.id
    from public.ea_persons pe
    join public.ea_properties c on c.person_id = pe.id
    join public.ea_property_types t on t.id = c.property_type_id and t.system_key = 'contact'
   where pe.kind = 'human'
     and nullif(btrim(coalesce(p_email, '')), '') is not null
     and lower(pe.last_name) = lower(btrim(p_last))
     and lower(pe.first_name) = lower(btrim(p_first))
     and lower(c.field_values ->> 'email') = lower(btrim(p_email))
   order by pe.created_at, pe.id
   limit 1;
$$;

-- Verständliche Meldung zu einem Fehlercode; intern
create function public.gr_import_message(p_code text, p_detail text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_code
    when 'GR_IMPORT_FIELDS_REQUIRED' then 'Pflichtfeld fehlt: ' || coalesce(p_detail, '')
    when 'GR_IMPORT_DATE_INVALID' then 'Datum nicht lesbar: ' || coalesce(p_detail, '')
    when 'GR_PARTICIPANT_FIELDS_REQUIRED' then 'Kind: Vorname, Nachname, Geburtsdatum und Adresse der erziehungsberechtigten Person sind Pflicht.'
    when 'GR_GUARDIAN_FIELDS_REQUIRED' then 'Erziehungsberechtigte:r: Vorname, Nachname und Adresse sind Pflicht.'
    when 'GR_CONTACT_REACHABILITY' then 'Notfallkontakt ohne Telefon und E-Mail.'
    when 'GR_CONTRACT_FIELDS_REQUIRED' then 'Vertragsdaten unvollständig (Kontoinhaber:in, IBAN, Mandatsreferenz, Unterschriftsdatum, Verwendungszweck, Betrag, Vertragsbeginn).'
    when 'GR_IBAN_INVALID' then 'IBAN ungültig.'
    when 'GR_MANDATE_FORMAT' then 'Mandatsreferenz ungültig (höchstens 35 Zeichen, nur Buchstaben, Ziffern und + ? / : ( ) . , '' -).'
    when 'GR_MANDATE_TAKEN' then 'Mandatsreferenz kommt schon vor (in der Datei oder im Vereins OS).'
    when 'GR_AMOUNT_INVALID' then 'Betrag ungültig (muss größer als 0 sein).'
    when 'GR_TEXT_TOO_LONG' then 'Text zu lang (höchstens ' || coalesce(p_detail, '') || ' Zeichen).'
    when 'GR_DATE_IN_FUTURE' then 'Unterschriftsdatum liegt in der Zukunft.'
    when 'GR_HOLDER_INVALID' then 'Vertragsinhaber:in ist nicht erziehungsberechtigt.'
    when 'GR_GUARDIAN_LIMIT' then 'Das Kind hat schon zwei Erziehungsberechtigte.'
    when 'GR_ALREADY_MEMBER' then 'Das Kind ist schon Teilnehmer:in dieser Gruppe.'
    when 'GR_HEALTH_NOTE_INVALID' then 'Gesundheitsangabe zu lang (höchstens 2000 Zeichen).'
    when 'AD_NAME_REQUIRED' then 'Vor- und Nachname sind Pflicht.'
    else 'Zeile nicht übernommen: ' || p_code
  end;
$$;

revoke all on function public.gr_import_birth_date(uuid) from public, anon, authenticated;
revoke all on function public.gr_import_find_child(text, text, date) from public, anon, authenticated;
revoke all on function public.gr_import_find_guardian(text, text, text) from public, anon, authenticated;
revoke all on function public.gr_import_message(text, text) from public, anon, authenticated;

create function public.gr_import_participants(p_sheets jsonb, p_import_date date, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date := coalesce(p_import_date, public.ad_today());
  v_errors jsonb := '[]';
  v_warnings jsonb := '[]';
  v_written boolean := false;
  v_sheet jsonb;
  v_row jsonb;
  v_name text;
  v_n int;
  v_group uuid;
  v_existing int;
  v_child_in jsonb;
  v_guardian_in jsonb;
  v_contract_in jsonb;
  v_contact jsonb;
  v_child uuid;
  v_guardian uuid;
  v_person uuid;
  v_starts date;
  v_birth date;
  v_key text;
  v_missing text[];
  v_values jsonb;
  v_membership uuid;
  v_sort int;
  v_note text;
  v_code text;
  v_detail text;
  -- Personen aus diesem Lauf (Schlüssel → ID); erst nach erfolgreicher Zeile ergänzt, weil Variablen beim Zurücknehmen
  -- einer Zeile ihren Wert behalten
  v_children jsonb := '{}';
  v_guardians jsonb := '{}';
  v_new_children jsonb;
  v_new_guardians jsonb;
  v_contacts jsonb := '{}';
  v_new_contacts jsonb;
  v_contact_key text;
  v_child_key text;
  v_guardian_key text;
  -- Zähler
  c_sheets int := 0;
  c_rows int := 0;
  c_children_new int := 0;
  c_children_existing int := 0;
  c_guardians_new int := 0;
  c_guardians_existing int := 0;
  c_contacts int := 0;
  c_memberships int := 0;
  c_skipped int := 0;
  c_photo int := 0;
  c_health int := 0;
  r_children_new int;
  r_children_existing int;
  r_guardians_new int;
  r_guardians_existing int;
  r_contacts int;
  r_photo int;
  r_health int;
begin
  if p_sheets is null or jsonb_typeof(p_sheets) <> 'array' then
    raise exception 'AD_BAD_REQUEST' using errcode = 'P0001';
  end if;
  if v_date > public.ad_today() then
    raise exception 'GR_DATE_IN_FUTURE' using errcode = 'P0001';
  end if;

  -- zwei gleichzeitige Läufe würden dieselben Kinder anlegen
  perform pg_advisory_xact_lock(hashtext('public.gr_import_participants'));

  begin
    for v_sheet in select value from jsonb_array_elements(p_sheets) loop
      v_name := btrim(coalesce(v_sheet ->> 'sheet', ''));
      c_sheets := c_sheets + 1;

      select g.id into v_group
        from public.gr_groups g
       where g.dissolved_on is null and lower(g.name) = lower(btrim(coalesce(v_sheet ->> 'group_name', '')))
       limit 1;
      if v_group is null then
        v_errors := v_errors || jsonb_build_object('sheet', v_name, 'row', 0, 'code', 'GR_IMPORT_GROUP_UNKNOWN',
          'message', format('Gruppe „%s“ gibt es nicht (oder sie ist aufgelöst).', btrim(coalesce(v_sheet ->> 'group_name', ''))));
        continue;
      end if;

      select count(*) into v_existing
        from public.gr_memberships m
       where m.group_id = v_group and (m.left_on is null or m.left_on >= v_date);
      if v_existing > 0 then
        v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', 0,
          'message', format('Die Gruppe hat schon %s Teilnehmer:innen. Wer davon in der Datei steht, wird übersprungen.', v_existing));
      end if;

      for v_row in select value from jsonb_array_elements(coalesce(v_sheet -> 'rows', '[]')) loop
        v_n := coalesce((v_row ->> 'row')::int, 0);
        c_rows := c_rows + 1;
        v_child_in := coalesce(v_row -> 'child', '{}');
        v_guardian_in := coalesce(v_row -> 'guardian', '{}');
        v_contract_in := coalesce(v_row -> 'contract', '{}');

        -- Pflichtfelder (R2, R16) vorab, damit der Bericht alle fehlenden Felder einer Zeile auf einmal nennt
        v_missing := array[]::text[];
        foreach v_key in array array['first_name', 'last_name', 'birth_date'] loop
          if public.gr_text(v_child_in, v_key) is null then
            v_missing := v_missing || ('Kind ' || v_key);
          end if;
        end loop;
        foreach v_key in array array['first_name', 'last_name', 'street', 'postal_code', 'city'] loop
          if public.gr_text(v_guardian_in, v_key) is null then
            v_missing := v_missing || ('Erziehungsberechtigte:r ' || v_key);
          end if;
        end loop;
        foreach v_key in array array['account_holder', 'iban', 'mandate_reference', 'mandate_signed_on', 'purpose',
                                     'monthly_amount', 'starts_on'] loop
          if public.gr_text(v_contract_in, v_key) is null then
            v_missing := v_missing || ('Vertrag ' || v_key);
          end if;
        end loop;
        if cardinality(v_missing) > 0 then
          v_errors := v_errors || jsonb_build_object('sheet', v_name, 'row', v_n, 'code', 'GR_IMPORT_FIELDS_REQUIRED',
            'message', public.gr_import_message('GR_IMPORT_FIELDS_REQUIRED', array_to_string(v_missing, ', ')));
          continue;
        end if;

        begin
          v_birth := (v_child_in ->> 'birth_date')::date;
          v_starts := (v_contract_in ->> 'starts_on')::date;
          perform (v_contract_in ->> 'mandate_signed_on')::date;
        exception when others then
          v_errors := v_errors || jsonb_build_object('sheet', v_name, 'row', v_n, 'code', 'GR_IMPORT_DATE_INVALID',
            'message', public.gr_import_message('GR_IMPORT_DATE_INVALID', 'Geburtsdatum, Vertragsbeginn oder Unterschriftsdatum'));
          continue;
        end;

        r_children_new := 0; r_children_existing := 0; r_guardians_new := 0; r_guardians_existing := 0;
        r_contacts := 0; r_photo := 0; r_health := 0;
        v_new_children := '{}';
        v_new_guardians := '{}';
        v_new_contacts := '{}';

        begin
          -- Kind: aus diesem Lauf, vorhanden oder neu
          v_child_key := lower(btrim(v_child_in ->> 'first_name')) || '|' || lower(btrim(v_child_in ->> 'last_name'))
                         || '|' || v_birth::text;
          v_child := (v_children ->> v_child_key)::uuid;
          if v_child is null then
            v_child := public.gr_import_find_child(v_child_in ->> 'first_name', v_child_in ->> 'last_name', v_birth);
          end if;

          -- AK9: schon Teilnehmer:in dieser Gruppe → überspringen
          if v_child is not null and exists (
               select 1 from public.gr_memberships m
                where m.person_id = v_child and m.group_id = v_group and (m.left_on is null or m.left_on >= v_starts)) then
            v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
              'message', 'Das Kind ist schon Teilnehmer:in dieser Gruppe. Zeile übersprungen.');
            c_skipped := c_skipped + 1;
            continue;
          end if;

          -- Erziehungsberechtigte:r: aus diesem Lauf (gleicher Name und gleiche E-Mail oder Adresse), vorhanden oder neu
          v_guardian_key := lower(btrim(v_guardian_in ->> 'first_name')) || '|' || lower(btrim(v_guardian_in ->> 'last_name'))
                            || '|' || coalesce(lower(public.gr_text(v_guardian_in, 'email')),
                                               lower(btrim(v_guardian_in ->> 'street')) || '|' || btrim(v_guardian_in ->> 'postal_code'));
          v_guardian := (v_guardians ->> v_guardian_key)::uuid;
          if v_guardian is null then
            v_guardian := public.gr_import_find_guardian(v_guardian_in ->> 'first_name', v_guardian_in ->> 'last_name',
                                                         v_guardian_in ->> 'email');
            if v_guardian is not null then
              r_guardians_existing := 1;
            else
              if exists (select 1 from public.ea_persons pe
                          where pe.kind = 'human'
                            and lower(pe.last_name) = lower(btrim(v_guardian_in ->> 'last_name'))
                            and lower(pe.first_name) = lower(btrim(v_guardian_in ->> 'first_name'))) then
                v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
                  'message', 'Dublettenverdacht: Eine Person mit dem Namen der erziehungsberechtigten Person gibt es schon (andere oder keine E-Mail). Neue Person angelegt.');
              end if;
              v_guardian := public.gr_create_person(v_guardian_in, 'guardian', 'script');
              r_guardians_new := 1;
            end if;
            v_new_guardians := jsonb_build_object(v_guardian_key, v_guardian);
          else
            r_guardians_existing := 1;
          end if;

          if v_child is null then
            if exists (select 1 from public.ea_persons pe
                        where pe.kind = 'human'
                          and lower(pe.last_name) = lower(btrim(v_child_in ->> 'last_name'))
                          and (public.ad_first_names_match(v_child_in ->> 'first_name', pe.first_name)
                               or public.ad_first_names_match(v_child_in ->> 'first_name', pe.preferred_name))) then
              v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
                'message', 'Dublettenverdacht: Eine Person mit ähnlichem Namen gibt es schon (anderes oder kein Geburtsdatum). Neue Person angelegt.');
            end if;
            -- Adresse des Kindes = Adresse der erziehungsberechtigten Person (spec.md 7)
            v_child := public.gr_create_person(
              jsonb_build_object('first_name', v_child_in ->> 'first_name', 'last_name', v_child_in ->> 'last_name',
                                 'birth_date', v_birth::text, 'member_number', v_child_in ->> 'member_number',
                                 'street', v_guardian_in ->> 'street', 'postal_code', v_guardian_in ->> 'postal_code',
                                 'city', v_guardian_in ->> 'city'),
              'participant', 'script');
            r_children_new := 1;
          else
            r_children_existing := 1;
          end if;
          v_new_children := jsonb_build_object(v_child_key, v_child);

          if not exists (select 1 from public.gr_guardians g
                          where g.child_person_id = v_child and g.guardian_person_id = v_guardian) then
            insert into public.gr_guardians (child_person_id, guardian_person_id) values (v_child, v_guardian);
          end if;

          -- Notfallkontakte (R7): gleicher Name wie die erziehungsberechtigte Person → diese Person; gleicher Name wie ein
          -- vorhandener Notfallkontakt des Kindes → nichts; gleicher Name und gleiche Erreichbarkeit wie ein Kontakt aus
          -- diesem Lauf (Geschwister) → dieselbe Person
          select coalesce(max(e.sort_order), 0) into v_sort from public.gr_emergency_contacts e where e.child_person_id = v_child;
          for v_contact in select value from jsonb_array_elements(coalesce(v_row -> 'emergency_contacts', '[]')) loop
            if lower(btrim(coalesce(v_contact ->> 'first_name', ''))) = lower(btrim(v_guardian_in ->> 'first_name'))
               and lower(btrim(coalesce(v_contact ->> 'last_name', ''))) = lower(btrim(v_guardian_in ->> 'last_name')) then
              v_person := v_guardian;
            else
              select e.contact_person_id into v_person
                from public.gr_emergency_contacts e
                join public.ea_persons pe on pe.id = e.contact_person_id
               where e.child_person_id = v_child
                 and lower(pe.first_name) = lower(btrim(coalesce(v_contact ->> 'first_name', '')))
                 and lower(pe.last_name) = lower(btrim(coalesce(v_contact ->> 'last_name', '')))
               limit 1;
              if v_person is null then
                v_contact_key := lower(btrim(coalesce(v_contact ->> 'first_name', ''))) || '|'
                                 || lower(btrim(coalesce(v_contact ->> 'last_name', ''))) || '|'
                                 || coalesce(regexp_replace(coalesce(public.gr_text(v_contact, 'phone_mobile'),
                                                                     public.gr_text(v_contact, 'phone_landline'), ''), '\D', '', 'g'), '')
                                 || '|' || coalesce(lower(public.gr_text(v_contact, 'email')), '');
                v_person := coalesce((v_new_contacts ->> v_contact_key)::uuid, (v_contacts ->> v_contact_key)::uuid);
                if v_person is null then
                  v_person := public.gr_create_person(v_contact, 'contact', 'script');
                  v_new_contacts := v_new_contacts || jsonb_build_object(v_contact_key, v_person);
                end if;
              end if;
            end if;
            if not exists (select 1 from public.gr_emergency_contacts e
                            where e.child_person_id = v_child and e.contact_person_id = v_person) then
              v_sort := v_sort + 1;
              insert into public.gr_emergency_contacts (child_person_id, contact_person_id, sort_order)
              values (v_child, v_person, v_sort);
              r_contacts := r_contacts + 1;
            end if;
          end loop;

          -- Teilnahme mit Vertrag (R16); Eintrittsdatum = Vertragsbeginn (A10); Prüfung R4–R6, R27 wie in der Oberfläche
          v_values := public.gr_check_contract(v_child, v_contract_in || jsonb_build_object('holder_person_id', v_guardian));
          if exists (select 1 from public.gr_memberships m
                      where m.person_id = v_child and m.group_id = v_group and (m.left_on is null or m.left_on >= v_starts)) then
            raise exception 'GR_ALREADY_MEMBER' using errcode = 'P0001';
          end if;
          insert into public.gr_memberships (group_id, person_id, joined_on)
          values (v_group, v_child, v_starts)
          returning id into v_membership;
          perform public.gr_insert_contract(v_membership, v_values);

          -- Fotoerlaubnis (R12): nur „ja“ wird eingetragen, ohne Eintrag gilt „nein“
          if coalesce((v_row ->> 'photo_consent')::boolean, false)
             and coalesce((select c.granted from public.gr_photo_consents c where c.person_id = v_child
                            order by c.effective_on desc, c.created_at desc, c.id desc limit 1), false) = false then
            insert into public.gr_photo_consents (person_id, granted, effective_on) values (v_child, true, v_date);
            r_photo := 1;
          end if;

          -- Gesundheitsangabe mit Einwilligung (R11, R24) [ANNAHME: Einwilligung liegt mit dem Anmeldebogen vor]
          v_note := public.gr_text(v_row, 'health_note');
          if v_note is not null then
            if char_length(v_note) > 2000 then
              raise exception 'GR_HEALTH_NOTE_INVALID' using errcode = 'P0001';
            end if;
            if coalesce((select c.granted from public.gr_health_consents c where c.person_id = v_child
                          order by c.effective_on desc, c.created_at desc, c.id desc limit 1), false) = false then
              insert into public.gr_health_consents (person_id, granted, effective_on) values (v_child, true, v_date);
            end if;
            insert into public.gr_health_notes (person_id, note) values (v_child, v_note)
            on conflict (person_id) do update set note = excluded.note, updated_at = now(), updated_by = null
              where public.gr_health_notes.note is distinct from excluded.note;
            r_health := 1;
          end if;

          -- Zeile erfolgreich: Personen und Zähler übernehmen
          v_children := v_children || v_new_children;
          v_guardians := v_guardians || v_new_guardians;
          v_contacts := v_contacts || v_new_contacts;
          c_children_new := c_children_new + r_children_new;
          c_children_existing := c_children_existing + r_children_existing;
          c_guardians_new := c_guardians_new + r_guardians_new;
          c_guardians_existing := c_guardians_existing + r_guardians_existing;
          c_contacts := c_contacts + r_contacts;
          c_memberships := c_memberships + 1;
          c_photo := c_photo + r_photo;
          c_health := c_health + r_health;
        exception when others then
          get stacked diagnostics v_code = message_text, v_detail = pg_exception_detail;
          v_errors := v_errors || jsonb_build_object('sheet', v_name, 'row', v_n, 'code', v_code,
            'message', public.gr_import_message(v_code, nullif(v_detail, '')));
        end;
      end loop;
    end loop;

    if p_dry_run or jsonb_array_length(v_errors) > 0 then
      raise exception 'GR_IMPORT_ROLLBACK' using errcode = 'P0001';
    end if;
    v_written := true;
  exception when sqlstate 'P0001' then
    get stacked diagnostics v_code = message_text;
    if v_code <> 'GR_IMPORT_ROLLBACK' then
      raise;
    end if;
    v_written := false;
  end;

  return jsonb_build_object(
    'errors', v_errors,
    'warnings', v_warnings,
    'written', v_written,
    'counts', jsonb_build_object(
      'sheets', c_sheets, 'rows', c_rows, 'children_new', c_children_new, 'children_existing', c_children_existing,
      'guardians_new', c_guardians_new, 'guardians_existing', c_guardians_existing, 'emergency_contacts', c_contacts,
      'memberships', c_memberships, 'contracts', c_memberships, 'skipped', c_skipped, 'photo_consents', c_photo,
      'health_notes', c_health));
end;
$$;

comment on function public.gr_import_participants(jsonb, date, boolean) is
  'US-GR-16 v0.10: Teilnehmer:innen aus der Bestands-Excel in vorhandene Gruppen; nur über scripts/gr-import (service_role).';

revoke all on function public.gr_import_participants(jsonb, date, boolean) from public, anon, authenticated;
grant execute on function public.gr_import_participants(jsonb, date, boolean) to service_role;
