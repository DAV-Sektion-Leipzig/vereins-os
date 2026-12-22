-- Testdaten Materialausleihe (spec.md MA v0.2 Abschnitt 9, T7; US-MA-13) – nur fiktive Daten, nur für den lokalen Stack
-- und vereins-os-test. Wird von supabase/seed.sh nach seed.sql geladen, wenn SEED_WITH_MA=1 gesetzt ist (nicht in CI; die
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
  m := public.ma_save_material(null, c_gurt, 'Kindergurt', 'Hüftgurt für Kinder, fiktiver Testbestand.', 2.00, 8.00,
                               30.00, 12, '[{"name": "S", "add_count": 3}, {"name": "L", "add_count": 5}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '2 months')::date, false, true);
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number = 4), null,
                              (v_today - interval '11 months 15 days')::date, false, true);
  perform public.ma_set_condition(array(select id from public.ma_pieces where material_id = m and number = 2),
                                  'defective', 'Schnalle klemmt');

  -- 2 Erwachsenengurt: S 2, M 4, L 4; Stück 1 überfällig, übrige geprüft vor 2 Monaten
  m := public.ma_save_material(null, c_gurt, 'Erwachsenengurt', 'Hüftgurt für Erwachsene, fiktiver Testbestand.', 2.00,
                               8.00, 30.00, 12,
                               '[{"name": "S", "add_count": 2}, {"name": "M", "add_count": 4}, {"name": "L", "add_count": 4}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '2 months')::date, false, true);
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number = 1), null,
                              (v_today - interval '13 months')::date, false, true);

  -- 3 Helm Test: 5 Stück; Stück 3 ausgesondert; Stück 5 ohne Prüfung
  m := public.ma_save_material(null, c_helm, 'Helm Test', null, 1.00, 4.00, 20.00, 12,
                               '[{"name": null, "add_count": 5}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m and number < 5), null,
                              (v_today - interval '3 months')::date, false, true);
  perform public.ma_set_condition(array(select id from public.ma_pieces where material_id = m and number = 3),
                                  'retired', 'Riss in der Schale');

  -- 4 LVS-Gerät Test: 4 Stück; Seriennummer (Text), Batterie gewechselt (Datum) bei Stück 1
  m := public.ma_save_material(null, c_lvs, 'LVS-Gerät Test', 'Lawinenverschüttetensuchgerät, fiktiver Testbestand.',
                               5.00, 20.00, 100.00, 12, '[{"name": null, "add_count": 4}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '4 months')::date, false, true);
  v_field := public.ma_save_field(null, m, 'Seriennummer', 'text', 0);
  v_date_field := public.ma_save_field(null, m, 'Batterie gewechselt', 'date', 1);
  for v_piece in select id, number from public.ma_pieces where material_id = m order by number loop
    perform public.ma_set_field_value(v_piece.id, v_field, 'SN-TEST-' || lpad(v_piece.number::text, 4, '0'));
  end loop;
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 1),
                                    v_date_field, to_char(v_today - interval '1 month', 'YYYY-MM-DD'));

  -- 5 Lawinenschaufel Test, 6 Lawinensonde Test: ohne Kaution, ohne Prüfung
  perform public.ma_save_material(null, c_schaufel, 'Lawinenschaufel Test', null, 1.00, 4.00, null, null,
                                  '[{"name": null, "add_count": 4}]');
  perform public.ma_save_material(null, c_sonde, 'Lawinensonde Test', null, 1.00, 4.00, null, null,
                                  '[{"name": null, "add_count": 4}]');

  -- 7 Steigeisen Test: 3 Stück, Prüfabstand 24 Monate, Zusatzfeld Bindung (Text)
  m := public.ma_save_material(null, c_eisen, 'Steigeisen Test', null, 3.00, 12.00, 50.00, 24,
                               '[{"name": null, "add_count": 3}]');
  perform public.ma_set_dates(array(select id from public.ma_pieces where material_id = m), null,
                              (v_today - interval '6 months')::date, false, true);
  v_field := public.ma_save_field(null, m, 'Bindung', 'text', 0);
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 1), v_field,
                                    'Kipphebel');
  perform public.ma_set_field_value((select id from public.ma_pieces where material_id = m and number = 2), v_field,
                                    'Riemen');

  -- 8 Klettersteigset Test: 4 Stück, Anschaffung vor 3 Jahren
  m := public.ma_save_material(null, c_ks, 'Klettersteigset Test', null, 3.00, 12.00, 50.00, 12,
                               '[{"name": null, "add_count": 4}]');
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
