-- Testdaten Materialausleihe (spec.md MA v0.2 Abschnitt 9, T7; US-MA-13) – nur fiktive Daten, nur für den lokalen Stack
-- und vereins-os-test. Wird von supabase/seed.sh nach seed.sql geladen, wenn SEED_WITH_MA=1 gesetzt ist (in CI erst nach den Datenbanktests; die
-- pgTAP-Tests legen ihre Daten selbst an). Idempotent: Der Bestand entsteht nur, solange es die Kategorie „Klettergurt“
-- nicht gibt. Datumsangaben relativ zum Tag des Seed-Laufs (ma_today()).
--
-- Testzugang Mia Ausleihe (a…801/b…801, test.ausleihe@dav-leipzig.de) mit der Vorlage „Materialausleihe“ (MA bearbeiten).
-- Den Bestand legt die Test-Geschäftsstelle (b…02) über die Funktionen an; der Verlauf zeigt deshalb ihren Namen.

-- Testzugang Mia Ausleihe
insert into public.ea_persons (id, first_name, last_name, kind, created_in) values
  ('a0000000-0000-4000-8000-000000000801', 'Mia', 'Ausleihe', 'human', 'AD')
on conflict (id) do nothing;

insert into public.ad_accesses (person_id, login_email, status, is_emergency, last_invited_at, locked_at) values
  ('a0000000-0000-4000-8000-000000000801', 'test.ausleihe@dav-leipzig.de', 'active', false, now() - interval '30 days', null)
on conflict (person_id) do nothing;

insert into public.ad_template_assignments (person_id, template_id)
select 'a0000000-0000-4000-8000-000000000801', t.id
  from public.ad_templates t
 where t.name = 'Materialausleihe'
   and not exists (select 1 from public.ad_template_assignments a
                    where a.person_id = 'a0000000-0000-4000-8000-000000000801' and a.template_id = t.id
                      and a.revoked_at is null);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, invited_at, banned_until,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  created_at, updated_at
)
select '00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-000000000801', 'authenticated', 'authenticated',
       'test.ausleihe@dav-leipzig.de', extensions.crypt(:'test_password', extensions.gen_salt('bf')),
       now(), now() - interval '30 days', null,
       '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '',
       now() - interval '30 days', now()
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       null, now(), now()
  from auth.users u
 where u.id = 'b0000000-0000-4000-8000-000000000801'
on conflict (provider_id, provider) do nothing;

update public.ad_accesses set auth_user_id = 'b0000000-0000-4000-8000-000000000801'
 where person_id = 'a0000000-0000-4000-8000-000000000801' and auth_user_id is null;

-- Bestand (spec 9 Nr. 1–8) als Test-Geschäftsstelle
do $$
begin
  perform set_config('request.jwt.claims',
                     json_build_object('sub', 'b0000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
end;
$$;

do $$
declare
  v_today date := public.ma_today();
  c_gurt uuid; c_helm uuid; c_lvs uuid; c_schaufel uuid; c_sonde uuid; c_eisen uuid; c_ks uuid;
  m uuid;
  v_field uuid;
  v_date_field uuid;
  v_piece record;
begin
  if exists (select 1 from public.ma_categories where lower(name) = 'klettergurt') then
    raise notice 'Materialausleihe: Testdaten bestehen schon, nichts geändert.';
    return;
  end if;

  c_gurt := public.ma_save_category(null, 'Klettergurt');
  c_helm := public.ma_save_category(null, 'Helm');
  c_lvs := public.ma_save_category(null, 'LVS-Gerät');
  c_schaufel := public.ma_save_category(null, 'Lawinenschaufel');
  c_sonde := public.ma_save_category(null, 'Lawinensonde');
  c_eisen := public.ma_save_category(null, 'Steigeisen');
  c_ks := public.ma_save_category(null, 'Klettersteigset');
  perform public.ma_save_category(null, 'Bibliothek (Test)');

  -- 1 Kindergurt: S 3, L 5; Stück 2 defekt; Stück 4 bald fällig, übrige geprüft vor 2 Monaten
  m := public.ma_save_material(null, c_gurt, 'Kindergurt', 'Hüftgurt für Kinder, fiktiver Testbestand.', 10.00,
                               50.00, 12, '[{"name": "S", "numbers": ["KIG-01", "KIG-02", "KIG-03"]},
                                 {"name": "L", "numbers": ["KIG-04", "KIG-05", "KIG-06", "KIG-07", "KIG-08"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '2 months')::date, false, true);
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number = 'KIG-04'), null,
                              (v_today - interval '11 months 15 days')::date, false, true);
  perform public.ma_set_condition(array(select id from public.ma_pieces where material_id = m and number = 'KIG-02'),
                                  'defective', 'Schnalle klemmt');

  -- 2 Erwachsenengurt: S 2, M 4, L 4; Stück 1 überfällig, übrige geprüft vor 2 Monaten
  m := public.ma_save_material(null, c_gurt, 'Erwachsenengurt', 'Hüftgurt für Erwachsene, fiktiver Testbestand.', 10.00, 50.00, 12,
                               '[{"name": "S", "numbers": ["EG-01", "EG-02"]},
                                 {"name": "M", "numbers": ["EG-03", "EG-04", "EG-05", "EG-06"]},
                                 {"name": "L", "numbers": ["EG-07", "EG-08", "EG-09", "EG-10"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '2 months')::date, false, true);
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number = 'EG-01'), null,
                              (v_today - interval '13 months')::date, false, true);

  -- 3 Helm Test: 5 Stück; Stück 3 ausgesondert; Stück 5 ohne Prüfung
  m := public.ma_save_material(null, c_helm, 'Helm Test', null, 10.00, 50.00, 12,
                               '[{"name": null, "numbers": ["HE-01", "HE-02", "HE-03", "HE-04", "HE-05"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number <> 'HE-05'), null,
                              (v_today - interval '3 months')::date, false, true);
  perform public.ma_set_condition(array(select id from public.ma_pieces where material_id = m and number = 'HE-03'),
                                  'retired', 'Riss in der Schale');

  -- 4 LVS-Gerät Test: 4 Stück; Seriennummer (Text), Batterie gewechselt (Datum) bei Stück 1
  m := public.ma_save_material(null, c_lvs, 'LVS-Gerät Test', 'Lawinenverschüttetensuchgerät, fiktiver Testbestand.',
                               25.00, 240.00, 12, '[{"name": null, "numbers": ["LVS-01", "LVS-02", "LVS-03", "LVS-04"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '4 months')::date, false, true);
  v_field := public.ma_save_field(null, m, 'Seriennummer', 'text', 0);
  v_date_field := public.ma_save_field(null, m, 'Batterie gewechselt', 'date', 1);
  for v_piece in select id, number from public.ma_pieces where material_id = m order by number loop
    perform public.ma_set_field_value(v_piece.id, v_field, 'SN-TEST-00' || right(v_piece.number, 2));
  end loop;
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 'LVS-01'),
                                    v_date_field, to_char(v_today - interval '1 month', 'YYYY-MM-DD'));

  -- 5 Lawinenschaufel Test, 6 Lawinensonde Test: ohne Prüfung
  perform public.ma_save_material(null, c_schaufel, 'Lawinenschaufel Test', null, 10.00, 60.00, null,
                                  '[{"name": null, "numbers": ["LS-01", "LS-02", "LS-03", "LS-04"]}]');
  perform public.ma_save_material(null, c_sonde, 'Lawinensonde Test', null, 10.00, 60.00, null,
                                  '[{"name": null, "numbers": ["SO-01", "SO-02", "SO-03", "SO-04"]}]');

  -- 7 Steigeisen Test: 3 Stück, Prüfabstand 24 Monate, Zusatzfeld Bindung (Text)
  m := public.ma_save_material(null, c_eisen, 'Steigeisen Test', null, 15.00, 100.00, 24,
                               '[{"name": null, "numbers": ["ST-01", "ST-02", "ST-03"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '6 months')::date, false, true);
  v_field := public.ma_save_field(null, m, 'Bindung', 'text', 0);
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 'ST-01'), v_field,
                                    'Kipphebel');
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 'ST-02'), v_field,
                                    'Riemen');

  -- 8 Klettersteigset Test: 4 Stück, Anschaffung vor 3 Jahren
  m := public.ma_save_material(null, c_ks, 'Klettersteigset Test', null, 15.00, 100.00, 12,
                               '[{"name": null, "numbers": ["KS-01", "KS-02", "KS-03", "KS-04"]}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m),
                              (v_today - interval '3 years')::date, (v_today - interval '1 month')::date, true, true);

  raise notice 'Materialausleihe: Testdaten angelegt.';
end;
$$;

do $$
begin
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Iteration 1a (spec.md MA v0.5 B9, B-T5): Erik Ehrenamt, Anschaffungspreise, Ausleihen L1–L8 -----------------------

-- Erik Ehrenamt: fiktive aktive Person ohne Zugang, Helfer:in
insert into public.ea_persons (id, first_name, last_name, kind, created_in, volunteer_status, volunteer_status_since) values
  ('a0000000-0000-4000-8000-000000000802', 'Erik', 'Ehrenamt', 'human', 'EA', 'active', date '2025-01-01')
on conflict (id) do nothing;

insert into public.ea_volunteer_status_history (person_id, status, valid_from)
select p.id, p.volunteer_status, p.volunteer_status_since
  from public.ea_persons p
 where p.id = 'a0000000-0000-4000-8000-000000000802' and p.volunteer_status is not null
   and not exists (select 1 from public.ea_volunteer_status_history h where h.person_id = p.id);

insert into public.ea_properties (id, person_id, property_type_id, field_values, related_referat_id, valid_from)
select 'e0000000-0000-4000-8000-000000000802', 'a0000000-0000-4000-8000-000000000802', t.id,
       '{"function": "Helfer:in"}'::jsonb, (select r.id from public.ea_referate r where r.name = 'Klettern'),
       date '2025-01-01'
  from public.ea_property_types t
 where t.system_key = 'function'
on conflict (id) do nothing;

-- Ausleihen direkt eingefügt, weil die Funktionen Ausgaben in der Vergangenheit ablehnen (L1, L7, L8). Nur solange es
-- keine Ausleihe gibt; fehlt ein Stück (in TEST geändert oder gelöscht), wird es übersprungen.
do $$
declare
  v_today date := public.ma_today();
  v_wed date := public.ma_today() + ((2 - extract(isodow from public.ma_today())::int + 7) % 7 + 1);
  v_mia uuid := 'b0000000-0000-4000-8000-000000000801';
  v_loan record;
  v_piece record;
begin
  if exists (select 1 from public.ma_loans) then
    raise notice 'Materialausleihe: Ausleihen bestehen schon, nichts geändert.';
    return;
  end if;

  update public.ma_pieces p
     set purchase_price = v.price
    from public.ma_materials m,
         (values ('Helm Test', 40.00), ('LVS-Gerät Test', 280.00), ('Kindergurt', 45.00)) v(name, price)
   where m.id = p.material_id and m.name = v.name and p.purchase_price is null;

  for v_loan in
    select ('f8000000-0000-4000-8000-0000000000' || lpad(x.n::text, 2, '0'))::uuid as id, x.*
      from (values
        (1, 'Paula Probe', 'paula.probe@example.test', v_today - 2, v_today + 5, 'issued',
         '{"LVS-Gerät Test": "LVS-01", "Lawinenschaufel Test": "LS-01", "Lawinensonde Test": "SO-01"}'::jsonb),
        (2, null, null, v_wed, v_wed + 7, 'active', '{"Kindergurt": "KIG-03", "Helm Test": "HE-01"}'),
        (3, 'Paul Muster', 'paul.muster@example.test', v_today + 14, v_today + 21, '', '{"LVS-Gerät Test": "LVS-02"}'),
        (4, 'Petra Probe', 'petra.probe@example.test', v_today + 7, v_today + 14, '', '{"LVS-Gerät Test": "LVS-02"}'),
        (5, 'Paula Probe', 'paula.probe@example.test', v_today + 10, v_today + 12, '', '{"Kindergurt": "KIG-02"}'),
        (6, 'Peter Test', 'peter.test@example.test', v_today + 3, v_today + 6, 'cancelled', '{"Helm Test": "HE-02"}'),
        (7, null, null, (v_today - interval '8 months')::date, (v_today - interval '7 months')::date, 'anonymized',
         '{"Steigeisen Test": "ST-01"}'),
        (8, 'Paula Probe', 'paula.probe@example.test', v_today - 40, v_today - 33, 'returned', '{"Helm Test": "HE-04"}'),
        -- Iteration 1b (spec.md C10): überfällig, heute zurück, heute auszugeben, nicht abgeholt, Kaution offen, Familie
        (9, 'Paula Probe', 'paula.probe@example.test', v_today - 10, v_today - 3, 'issued', '{"Helm Test": "HE-04"}'),
        (10, 'Paul Muster', 'paul.muster@example.test', v_today - 7, v_today, 'issued', '{"LVS-Gerät Test": "LVS-03"}'),
        (11, 'Petra Probe', 'petra.probe@example.test', v_today, v_today + 7, 'paid', '{"Klettersteigset Test": "KS-01"}'),
        (12, 'Peter Test', 'peter.test@example.test', v_today - 2, v_today + 5, 'paid', '{"Klettersteigset Test": "KS-02"}'),
        (13, 'Paula Probe', 'paula.probe@example.test', v_today - 20, v_today - 13, 'released',
         '{"Klettersteigset Test": "KS-03"}'),
        (14, 'Frieda Familie', 'frieda.familie@example.test', v_today + 7, v_today + 14, 'family',
         '{"Klettersteigset Test": "KS-04"}')
      ) x(n, name, email, starts, ends, special, pieces)
  loop
    insert into public.ma_loans (id, borrower_kind, person_id, borrower_name, borrower_email, starts_on, ends_on, status,
                                 cancel_reason, cancelled_at, cancelled_by, anonymized_at, created_by)
    values (v_loan.id, case when v_loan.special in ('active', 'family') then v_loan.special else 'member' end::public.ma_borrower_kind,
            case when v_loan.special = 'active' then 'a0000000-0000-4000-8000-000000000802'::uuid end,
            v_loan.name, v_loan.email, v_loan.starts, v_loan.ends,
            case when v_loan.special = 'cancelled' then 'cancelled' else 'reserved' end::public.ma_loan_status,
            case when v_loan.special = 'cancelled' then 'Tour fällt aus' end,
            case when v_loan.special = 'cancelled' then now() end,
            case when v_loan.special = 'cancelled' then v_mia end,
            case when v_loan.special = 'anonymized' then now() end, v_mia);
    for v_piece in
      select e.key as material, (select p.id from public.ma_pieces p
                                   join public.ma_materials m on m.id = p.material_id
                                  where m.name = e.key and p.number = e.value
                                  order by m.created_at limit 1) as id
        from jsonb_each_text(v_loan.pieces) e
    loop
      if v_piece.id is null then
        raise notice 'Materialausleihe: Stück von „%“ fehlt, Ausleihe L% ohne dieses Stück.', v_piece.material, v_loan.n;
      else
        insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on, is_active)
        values (v_loan.id, v_piece.id, v_loan.starts, v_loan.ends, v_loan.special <> 'cancelled');
      end if;
    end loop;

    -- Gebühr und Kaution eingegangen
    if v_loan.special in ('paid', 'issued', 'returned', 'released') then
      update public.ma_loans l
         set fee_paid = m.fee_due, fee_paid_on = v_loan.starts, deposit_paid = m.deposit_due, deposit_paid_on = v_loan.starts
        from public.ma_loan_money(array[v_loan.id]) m
       where l.id = v_loan.id;
    end if;
    -- Ausgegeben: Beträge festhalten wie ma_issue_loan
    if v_loan.special in ('issued', 'returned', 'released', 'anonymized') then
      insert into public.ma_loan_charges (loan_id, piece_id, unit_fee, fee_calc, income)
      select v_loan.id, c.piece_id, c.unit_fee, c.fee, c.fee
        from public.ma_loan_calc('member', v_loan.starts, v_loan.ends,
               array(select lp.piece_id from public.ma_loan_pieces lp where lp.loan_id = v_loan.id)) c;
      update public.ma_loans l
         set status = 'issued', issued_on = v_loan.starts, issued_by = v_mia, fee = m.fee_due,
             deposit = case when v_loan.special = 'anonymized' then 0 else m.deposit_due end,
             fee_paid = m.fee_due
        from public.ma_loan_money(array[v_loan.id]) m
       where l.id = v_loan.id;
    end if;
    if v_loan.special in ('returned', 'released', 'anonymized') then
      update public.ma_loans l
         set status = 'returned', returned_on = v_loan.ends, returned_by = v_mia, late_fee_calc = 0, late_fee = 0,
             released_at = case when l.deposit_paid > 0 then v_loan.ends::timestamptz + interval '17 hours' end,
             released_by = case when l.deposit_paid > 0 then v_mia end,
             retained = case when v_loan.special = 'released' then 20 else 0 end,
             retained_reason = case when v_loan.special = 'released' then 'Karabiner fehlt' end
       where l.id = v_loan.id;
    end if;
    -- L8 ist ganz erledigt
    if v_loan.special = 'returned' then
      update public.ma_loans l
         set refund_amount = l.deposit_paid, refunded_on = v_loan.ends + 2, refunded_by = v_mia
       where l.id = v_loan.id;
    end if;
  end loop;

  raise notice 'Materialausleihe: Ausleihen L1 bis L14 angelegt.';
end;
$$;

-- Iteration 2 (spec.md MA Teil D, D10, D-T7): Material auf der Homepage, Einstellungen, Reservierungen L15–L17 -----------

-- Nur beim ersten Mal, damit in TEST geänderte Einstellungen bleiben
do $$
declare
  v_first date := (select min(d) from public.ma_public_starts() d);
  v_mia uuid := 'b0000000-0000-4000-8000-000000000801';
  v_loan record;
  v_piece uuid;
begin
  if exists (select 1 from public.ma_loan_requests) or exists (select 1 from public.ma_loans where source = 'homepage') then
    raise notice 'Materialausleihe: Reservierungen von der Homepage bestehen schon, nichts geändert.';
    return;
  end if;

  update public.ma_materials set is_public = true
   where name in ('LVS-Gerät Test', 'Lawinenschaufel Test', 'Lawinensonde Test') and loan_fee is not null;
  update public.ma_settings
     set public_enabled = true, bank_recipient = 'Sektion Test', bank_iban = 'DE89370400440532013000',
         rules_url = 'https://www.example.org/ausleihordnung', privacy_url = 'https://www.example.org/datenschutz'
   where bank_iban is null;

  for v_loan in
    select ('f8000000-0000-4000-8000-0000000000' || x.n)::uuid as id, x.*
      from (values
        (15, 'Hanna Homepage', 'hanna.homepage@example.test', 'requested', 'MA-HANNA2', 'LS-02'),
        (16, 'Hannes Homepage', 'hannes.homepage@example.test', 'reserved', 'MA-HANNE2', 'LS-03'),
        (17, 'Heidi Homepage', 'heidi.homepage@example.test', 'cancelled', 'MA-HEYDY2', 'LS-04')
      ) x(n, name, email, status, reference, piece)
  loop
    select p.id into v_piece from public.ma_pieces p where p.number = v_loan.piece;
    if v_piece is null or public.ma_taken_detail(array[v_piece], v_first, v_first + 7, null) is not null then
      raise notice 'Materialausleihe: Stück % fehlt oder ist belegt, L% ausgelassen.', v_loan.piece, v_loan.n;
      continue;
    end if;
    insert into public.ma_loans (id, borrower_kind, borrower_name, borrower_email, member_number, starts_on, ends_on, status,
                                 source, reference, confirm_by, terms_accepted_at, cancel_reason, cancelled_at, cancelled_by)
    values (v_loan.id, 'member', v_loan.name, v_loan.email, '318/00/0000' || v_loan.n, v_first, v_first + 7,
            v_loan.status::public.ma_loan_status, 'homepage', v_loan.reference, now() + interval '20 hours',
            now() - interval '4 hours', case when v_loan.status = 'cancelled' then 'Mitgliedschaft nicht gefunden' end,
            case when v_loan.status = 'cancelled' then now() end, case when v_loan.status = 'cancelled' then v_mia end);
    insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on, is_active)
    values (v_loan.id, v_piece, v_first, v_first + 7, v_loan.status <> 'cancelled');
    -- Fester Schlüssel je Reservierung, nur für Testdaten: 60 Nullen und die Nummer, z. B. …0015
    insert into public.ma_loan_requests (token_hash, loan_id, state)
    values (extensions.digest(lpad(v_loan.n::text, 64, '0'), 'sha256'), v_loan.id,
            case when v_loan.status = 'requested' then 'open' else 'confirmed' end);
  end loop;
  insert into public.ma_loan_requests (token_hash, state) values (extensions.digest(lpad('99', 64, '0'), 'sha256'), 'expired');

  raise notice 'Materialausleihe: Reservierungen von der Homepage angelegt (L15 bis L17).';
end;
$$;
