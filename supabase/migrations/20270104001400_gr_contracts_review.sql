-- Gruppen: Kennzeichen „prüfen“ am Vertrag (Product Owner 26.12.2026).
-- Im Import werden ungültige IBAN und schon vorhandene Mandatsreferenzen nicht abgelehnt, sondern der Vertrag wird mit
-- dem Kennzeichen „prüfen“ und dem Grund angelegt. Solche Verträge kommen nicht in den Einzug. In der Oberfläche gelten
-- R5 und R6 unverändert; wer den Vertrag mit gültigen Angaben speichert, entfernt das Kennzeichen.

alter table public.gr_contracts
  add column needs_review boolean not null default false,
  add column review_note text,
  add constraint gr_contracts_review_note check (review_note is null or char_length(review_note) <= 200);

comment on column public.gr_contracts.needs_review is 'Kennzeichen „prüfen“: IBAN oder Mandatsreferenz aus dem Import nachprüfen; nicht im Einzug.';
comment on column public.gr_contracts.review_note is 'Grund für das Kennzeichen „prüfen“, ohne IBAN.';

-- R5 nur ohne Kennzeichen; normalisiert bleibt die IBAN immer
alter table public.gr_contracts drop constraint gr_contracts_iban;
alter table public.gr_contracts add constraint gr_contracts_iban
  check (iban = public.ea_iban_normalize(iban) and (needs_review or public.ea_iban_valid(iban)));

-- R6 nur unter den Verträgen ohne Kennzeichen; die Oberfläche prüft weiter gegen alle (gr_check_contract)
drop index public.gr_contracts_mandate_reference;
create unique index gr_contracts_mandate_reference on public.gr_contracts (lower(mandate_reference)) where not needs_review;

create or replace function public.gr_update_contract(p_contract uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.gr_contracts%rowtype;
  v_m public.gr_memberships%rowtype;
  v_merged jsonb;
  v_values jsonb;
begin
  if not public.ad_has_level('GR', 'edit') then
    raise exception 'GR_FORBIDDEN' using errcode = 'P0001';
  end if;
  select * into v_c from public.gr_contracts c where c.id = p_contract;
  if not found then
    raise exception 'GR_FORBIDDEN' using errcode = 'P0001';
  end if;
  v_m := public.gr_check_membership(v_c.membership_id);

  v_merged := jsonb_build_object(
    'holder_person_id', v_c.holder_person_id, 'starts_on', v_c.starts_on, 'account_holder', v_c.account_holder,
    'iban', v_c.iban, 'mandate_reference', v_c.mandate_reference, 'mandate_signed_on', v_c.mandate_signed_on,
    'purpose', v_c.purpose, 'monthly_amount', v_c.monthly_amount)
    || (select coalesce(jsonb_object_agg(e.key, e.value), '{}')
          from jsonb_each(coalesce(p_data, '{}')) e
         where e.key in ('holder_person_id', 'account_holder', 'iban', 'mandate_reference', 'mandate_signed_on',
                         'purpose', 'monthly_amount'));
  v_values := public.gr_check_contract(v_m.person_id, v_merged, p_contract);

  update public.gr_contracts
     set holder_person_id = (v_values ->> 'holder_person_id')::uuid,
         account_holder = v_values ->> 'account_holder',
         iban = v_values ->> 'iban',
         mandate_reference = v_values ->> 'mandate_reference',
         mandate_signed_on = (v_values ->> 'mandate_signed_on')::date,
         purpose = v_values ->> 'purpose',
         monthly_amount = (v_values ->> 'monthly_amount')::numeric,
         -- gültige Angaben gespeichert (R5, R6 geprüft): Kennzeichen „prüfen“ entfällt
         needs_review = false,
         review_note = null
   where id = p_contract;
end;
$$;


create or replace function public.gr_contracts_for_collection(p_month date, p_ids uuid[] default null)
returns table (
  contract_id uuid, membership_id uuid, group_id uuid, group_name text, referat_id uuid,
  participant_person_id uuid, participant_first_name text, participant_preferred_name text, participant_last_name text,
  holder_person_id uuid, holder_first_name text, holder_preferred_name text, holder_last_name text,
  account_holder text, iban text, mandate_reference text, mandate_signed_on date, purpose text, monthly_amount numeric,
  starts_on date, ends_on date, bank_check text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ad_has_level('FI', 'manage') then
    raise exception 'GR_FORBIDDEN' using errcode = 'P0001';
  end if;
  return query
  select c.id, m.id, g.id, g.name, g.referat_id,
         p.id, p.first_name, p.preferred_name, p.last_name,
         h.id, h.first_name, h.preferred_name, h.last_name,
         c.account_holder, c.iban, c.mandate_reference, c.mandate_signed_on, c.purpose, c.monthly_amount,
         c.starts_on, c.ends_on, md5(c.iban || '|' || c.account_holder)
    from public.gr_contracts c
    join public.gr_memberships m on m.id = c.membership_id
    join public.gr_groups g on g.id = m.group_id
    join public.ea_persons p on p.id = m.person_id
    join public.ea_persons h on h.id = c.holder_person_id
   where case when p_ids is not null then c.id = any (p_ids)
              else c.starts_on <= p_month and (c.ends_on is null or c.ends_on >= p_month)
                   -- Verträge mit Kennzeichen „prüfen“ kommen nicht in den Einzug (Product Owner 26.12.2026)
                   and not c.needs_review end;
end;
$$;


create or replace function public.gr_import_participants(p_sheets jsonb, p_import_date date, p_dry_run boolean)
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
  v_guardians_in jsonb;
  v_first_guardian jsonb;
  v_guardian_ids uuid[];
  v_holder uuid;
  v_self boolean;
  v_review text[];
  v_iban_in text;
  v_mandate_in text;
  c_review int := 0;
  r_review int;
  v_i int;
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
       where g.dissolved_on is null
         and (case when public.gr_text(v_sheet, 'group_number') is not null
                   then lower(g.group_number) = lower(btrim(v_sheet ->> 'group_number'))
                   else lower(g.name) = lower(btrim(coalesce(v_sheet ->> 'group_name', ''))) end)
       limit 1;
      if v_group is null then
        v_errors := v_errors || jsonb_build_object('sheet', v_name, 'row', 0, 'code', 'GR_IMPORT_GROUP_UNKNOWN',
          'message', case when public.gr_text(v_sheet, 'group_number') is not null
                          then format('Gruppe Nr. %s gibt es nicht (oder sie ist aufgelöst).', btrim(v_sheet ->> 'group_number'))
                          else format('Gruppe „%s“ gibt es nicht (oder sie ist aufgelöst).', btrim(coalesce(v_sheet ->> 'group_name', ''))) end);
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
        -- v0.11: mehrere Erziehungsberechtigte je Kind (guardians); guardian (eine Person) bleibt lesbar
        v_guardians_in := coalesce(v_row -> 'guardians',
                                   case when v_row ? 'guardian' then jsonb_build_array(v_row -> 'guardian') end);
        if v_guardians_in is null or jsonb_typeof(v_guardians_in) <> 'array' or jsonb_array_length(v_guardians_in) = 0 then
          v_guardians_in := jsonb_build_array('{}'::jsonb);
        end if;
        v_first_guardian := v_guardians_in -> 0;
        v_contract_in := coalesce(v_row -> 'contract', '{}');

        -- v0.13: volljährig am Vertragsbeginn (R4) und keine erziehungsberechtigte Person angegeben – leerer Name oder
        -- der eigene Name: ohne Erziehungsberechtigte, Vertragsinhaber:in ist die Teilnehmer:in, Adresse und Kontakt aus
        -- G–K gehören ihr (Product Owner 26.12.2026: Jugendgruppen bis 27 Jahre)
        v_self := false;
        begin
          v_self := ((v_child_in ->> 'birth_date')::date + interval '18 years')::date <= (v_contract_in ->> 'starts_on')::date
                    and jsonb_array_length(v_guardians_in) = 1
                    and ((public.gr_text(v_first_guardian, 'first_name') is null and public.gr_text(v_first_guardian, 'last_name') is null)
                         or (lower(btrim(v_first_guardian ->> 'first_name')) = lower(btrim(v_child_in ->> 'first_name'))
                             and lower(btrim(v_first_guardian ->> 'last_name')) = lower(btrim(v_child_in ->> 'last_name'))));
        exception when others then
          v_self := false;
        end;
        if v_self then
          v_guardians_in := '[]'::jsonb;
        end if;

        -- Pflichtfelder (R2, R16) vorab, damit der Bericht alle fehlenden Felder einer Zeile auf einmal nennt
        v_missing := array[]::text[];
        foreach v_key in array array['first_name', 'last_name', 'birth_date'] loop
          if public.gr_text(v_child_in, v_key) is null then
            v_missing := v_missing || ('Kind ' || v_key);
          end if;
        end loop;
        for v_i in 0 .. jsonb_array_length(v_guardians_in) - 1 loop
          v_guardian_in := v_guardians_in -> v_i;
          foreach v_key in array array['first_name', 'last_name', 'street', 'postal_code', 'city'] loop
            if public.gr_text(v_guardian_in, v_key) is null then
              v_missing := v_missing || ('Erziehungsberechtigte:r ' || case when v_i > 0 then (v_i + 1)::text || ' ' else '' end
                                         || v_key);
            end if;
          end loop;
        end loop;
        if v_self then
          foreach v_key in array array['street', 'postal_code', 'city'] loop
            if public.gr_text(v_first_guardian, v_key) is null then
              v_missing := v_missing || ('Teilnehmer:in ' || v_key);
            end if;
          end loop;
        end if;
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

          -- Erziehungsberechtigte: je Person aus diesem Lauf (gleicher Name und gleiche E-Mail oder Adresse), vorhanden oder neu
          v_guardian_ids := array[]::uuid[];
          for v_i in 0 .. jsonb_array_length(v_guardians_in) - 1 loop
            v_guardian_in := v_guardians_in -> v_i;
            v_guardian_key := lower(btrim(v_guardian_in ->> 'first_name')) || '|' || lower(btrim(v_guardian_in ->> 'last_name'))
                              || '|' || coalesce(lower(public.gr_text(v_guardian_in, 'email')),
                                                 lower(btrim(v_guardian_in ->> 'street')) || '|' || btrim(v_guardian_in ->> 'postal_code'));
            v_guardian := coalesce((v_new_guardians ->> v_guardian_key)::uuid, (v_guardians ->> v_guardian_key)::uuid);
            if v_guardian is null then
              v_guardian := public.gr_import_find_guardian(v_guardian_in ->> 'first_name', v_guardian_in ->> 'last_name',
                                                           v_guardian_in ->> 'email');
              if v_guardian is not null then
                r_guardians_existing := r_guardians_existing + 1;
              else
                if exists (select 1 from public.ea_persons pe
                            where pe.kind = 'human'
                              and lower(pe.last_name) = lower(btrim(v_guardian_in ->> 'last_name'))
                              and lower(pe.first_name) = lower(btrim(v_guardian_in ->> 'first_name'))) then
                  v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
                    'message', 'Dublettenverdacht: Eine Person mit dem Namen der erziehungsberechtigten Person gibt es schon (andere oder keine E-Mail). Neue Person angelegt.');
                end if;
                v_guardian := public.gr_create_person(v_guardian_in, 'guardian', 'script');
                r_guardians_new := r_guardians_new + 1;
              end if;
              v_new_guardians := v_new_guardians || jsonb_build_object(v_guardian_key, v_guardian);
            else
              r_guardians_existing := r_guardians_existing + 1;
            end if;
            if not v_guardian = any(v_guardian_ids) then
              v_guardian_ids := v_guardian_ids || v_guardian;
            end if;
          end loop;

          if v_child is null then
            if exists (select 1 from public.ea_persons pe
                        where pe.kind = 'human'
                          and lower(pe.last_name) = lower(btrim(v_child_in ->> 'last_name'))
                          and (public.ad_first_names_match(v_child_in ->> 'first_name', pe.first_name)
                               or public.ad_first_names_match(v_child_in ->> 'first_name', pe.preferred_name))) then
              v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
                'message', 'Dublettenverdacht: Eine Person mit ähnlichem Namen gibt es schon (anderes oder kein Geburtsdatum). Neue Person angelegt.');
            end if;
            -- Adresse des Kindes = Adresse der ersten erziehungsberechtigten Person (spec.md 7)
            v_child := public.gr_create_person(
              jsonb_build_object('first_name', v_child_in ->> 'first_name', 'last_name', v_child_in ->> 'last_name',
                                 'birth_date', v_birth::text, 'member_number', v_child_in ->> 'member_number',
                                 'street', v_first_guardian ->> 'street', 'postal_code', v_first_guardian ->> 'postal_code',
                                 'city', v_first_guardian ->> 'city')
              || case when v_self then jsonb_strip_nulls(jsonb_build_object(
                   'phone_mobile', public.gr_text(v_first_guardian, 'phone_mobile'),
                   'phone_landline', public.gr_text(v_first_guardian, 'phone_landline'),
                   'email', public.gr_text(v_first_guardian, 'email'))) else '{}'::jsonb end,
              'participant', 'script');
            r_children_new := 1;
          else
            r_children_existing := 1;
          end if;
          v_new_children := jsonb_build_object(v_child_key, v_child);

          foreach v_guardian in array v_guardian_ids loop
            if not exists (select 1 from public.gr_guardians g
                            where g.child_person_id = v_child and g.guardian_person_id = v_guardian) then
              insert into public.gr_guardians (child_person_id, guardian_person_id) values (v_child, v_guardian);
            end if;
          end loop;

          -- Notfallkontakte (R7): gleicher Name wie die erziehungsberechtigte Person → diese Person; gleicher Name wie ein
          -- vorhandener Notfallkontakt des Kindes → nichts; gleicher Name und gleiche Erreichbarkeit wie ein Kontakt aus
          -- diesem Lauf (Geschwister) → dieselbe Person
          select coalesce(max(e.sort_order), 0) into v_sort from public.gr_emergency_contacts e where e.child_person_id = v_child;
          for v_contact in select value from jsonb_array_elements(coalesce(v_row -> 'emergency_contacts', '[]')) loop
            v_person := null;
            -- v0.13: die Teilnehmer:in selbst ist kein Notfallkontakt (Volljährige mit dem eigenen Namen in der Zeile)
            continue when lower(btrim(coalesce(v_contact ->> 'first_name', ''))) = lower(btrim(v_child_in ->> 'first_name'))
                      and lower(btrim(coalesce(v_contact ->> 'last_name', ''))) = lower(btrim(v_child_in ->> 'last_name'));
            for v_i in 0 .. jsonb_array_length(v_guardians_in) - 1 loop
              if lower(btrim(coalesce(v_contact ->> 'first_name', ''))) = lower(btrim(v_guardians_in -> v_i ->> 'first_name'))
                 and lower(btrim(coalesce(v_contact ->> 'last_name', ''))) = lower(btrim(v_guardians_in -> v_i ->> 'last_name')) then
                v_person := v_guardian_ids[v_i + 1];
              end if;
            end loop;
            if v_person is null then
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
          -- Vertragsinhaber:in: die erziehungsberechtigte Person mit dem Namen der Kontoinhaber:in, sonst die erste
          v_holder := case when v_self then v_child end;
          if v_self then
            v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
              'message', 'Volljährig am Vertragsbeginn: ohne erziehungsberechtigte Person angelegt, Vertragsinhaber:in ist die Teilnehmer:in.');
          end if;
          for v_i in 0 .. jsonb_array_length(v_guardians_in) - 1 loop
            if v_holder is null
               and lower(regexp_replace(btrim(v_contract_in ->> 'account_holder'), '\s+', ' ', 'g'))
                   = lower(regexp_replace(btrim(v_guardians_in -> v_i ->> 'first_name') || ' ' || btrim(v_guardians_in -> v_i ->> 'last_name'),
                                          '\s+', ' ', 'g')) then
              v_holder := v_guardian_ids[v_i + 1];
            end if;
          end loop;
          if v_holder is null and not v_self then
            v_holder := v_guardian_ids[1];
            v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
              'message', 'Kontoinhaber:in (Spalte P) passt zu keiner erziehungsberechtigten Person. Vertragsinhaber:in ist die erste erziehungsberechtigte Person.');
          end if;
          -- v0.14 (Product Owner 26.12.2026): ungültige IBAN, schon vorhandene Mandatsreferenz oder IBAN in der Datei als
          -- nicht korrekt markiert → Vertrag mit Kennzeichen „prüfen“ statt Fehler; nicht im Einzug. Die übrigen Prüfungen
          -- (R4, R27, Betrag, Datum, Länge) laufen mit Platzhaltern für IBAN und Mandatsreferenz wie in der Oberfläche.
          v_iban_in := public.ea_iban_normalize(v_contract_in ->> 'iban');
          v_mandate_in := btrim(v_contract_in ->> 'mandate_reference');
          v_review := array[]::text[];
          if not public.ea_iban_valid(v_iban_in) then
            v_review := v_review || 'IBAN ungültig'::text;
          elsif coalesce((v_contract_in ->> 'iban_marked_wrong')::boolean, false) then
            v_review := v_review || 'IBAN in der Datei als nicht korrekt markiert'::text;
          end if;
          if exists (select 1 from public.gr_contracts c where lower(c.mandate_reference) = lower(v_mandate_in)) then
            v_review := v_review || 'Mandatsreferenz kommt schon vor'::text;
          end if;
          v_values := public.gr_check_contract(v_child, v_contract_in || jsonb_build_object('holder_person_id', v_holder)
            || case when cardinality(v_review) > 0
                    then jsonb_build_object('iban', 'DE89370400440532013000',
                                            'mandate_reference', 'PRUEFEN-' || left(replace(gen_random_uuid()::text, '-', ''), 20))
                    else '{}'::jsonb end);
          if exists (select 1 from public.gr_memberships m
                      where m.person_id = v_child and m.group_id = v_group and (m.left_on is null or m.left_on >= v_starts)) then
            raise exception 'GR_ALREADY_MEMBER' using errcode = 'P0001';
          end if;
          insert into public.gr_memberships (group_id, person_id, joined_on)
          values (v_group, v_child, v_starts)
          returning id into v_membership;
          r_review := 0;
          if cardinality(v_review) = 0 then
            perform public.gr_insert_contract(v_membership, v_values);
          else
            -- Format der Mandatsreferenz (R27) bleibt Pflicht, auch mit Kennzeichen
            if char_length(v_mandate_in) > 35 or v_mandate_in !~ '^[A-Za-z0-9+?/:().,'' -]+$' then
              raise exception 'GR_MANDATE_FORMAT' using errcode = 'P0001';
            end if;
            insert into public.gr_contracts (membership_id, holder_person_id, starts_on, account_holder, iban, mandate_reference,
                                             mandate_signed_on, purpose, monthly_amount, needs_review, review_note)
            values (v_membership, (v_values ->> 'holder_person_id')::uuid, (v_values ->> 'starts_on')::date,
                    v_values ->> 'account_holder', v_iban_in, v_mandate_in, (v_values ->> 'mandate_signed_on')::date,
                    v_values ->> 'purpose', (v_values ->> 'monthly_amount')::numeric, true, array_to_string(v_review, '; '));
            v_warnings := v_warnings || jsonb_build_object('sheet', v_name, 'row', v_n,
              'message', format('Vertrag mit Kennzeichen „prüfen“ angelegt (%s), nicht im Einzug.', array_to_string(v_review, ', ')));
            r_review := 1;
          end if;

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
          c_review := c_review + r_review;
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
      'memberships', c_memberships, 'contracts', c_memberships, 'contracts_review', c_review, 'skipped', c_skipped, 'photo_consents', c_photo,
      'health_notes', c_health));
end;
$$;

comment on function public.gr_import_participants(jsonb, date, boolean) is
  'US-GR-16 v0.14: Teilnehmer:innen aus der Bestands-Excel in vorhandene Gruppen; nur über scripts/gr-import (service_role).';

revoke all on function public.gr_import_participants(jsonb, date, boolean) from public, anon, authenticated;
grant execute on function public.gr_import_participants(jsonb, date, boolean) to service_role;
