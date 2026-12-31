-- Materialausleihe Iteration 2 (spec.md MA Teil D, D4.1, D5; D-T3, D-T5; US-MA-37 bis US-MA-40): Material ansehen, freie
-- Zeiträume, reservieren und bestätigen. Die Funktionen ma_public_… ruft nur die Edge Function ma-public auf (grant nur an
-- service_role, kein Recht für anon). Antworten enthalten nie Namen, Nummern oder Kennungen von Stücken (R52).

-- Anlässe ----------------------------------------------------------------------------------------------------------

insert into public.sc_mail_occasions (code, module_code, name, description, placeholders, link_path, subject, body)
values
  ('ma_loan_confirm_request', 'MA', 'Reservierung bestätigen (Homepage)',
   'Kommt nach dem Absenden einer Reservierung auf der Homepage. {link} muss im Text stehen bleiben, sonst kann niemand bestätigen.',
   '{ausgabe,rueckgabe,material,frist,kontakt,link}', '/ausleihe#bestaetigen={schluessel}',
   'Bitte bestätige deine Reservierung',
   e'Hallo,\n\ndu hast bei uns Material vom {ausgabe} bis zum {rueckgabe} reserviert:\n\n{material}\n\nBitte bestätige die Reservierung bis zum {frist} über diesen Link:\n{link}\n\nOhne Bestätigung verfällt sie, und wir löschen deine Angaben.\n\nDu hast nichts reserviert? Dann musst du nichts tun.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.'),
  ('ma_loan_confirmed', 'MA', 'Reservierung bestätigt (Homepage)',
   'Kommt, sobald das Mitglied die Reservierung bestätigt hat, mit Betrag und Bankverbindung.',
   '{ausgabe,rueckgabe,material,gebuehr,kaution,summe,empfaenger,iban,verwendungszweck,uebergabezeit,ausleihordnung,kontakt}',
   '/materialausleihe',
   'Deine Reservierung ab dem {ausgabe}',
   e'Hallo,\n\ndeine Reservierung vom {ausgabe} bis zum {rueckgabe} gilt:\n\n{material}\n\nAusleihgebühr: {gebuehr}\nKaution: {kaution}\nZusammen: {summe}\n\nBitte überweise den Betrag so, dass er vor der Ausgabe bei uns ist:\nEmpfänger: {empfaenger}\nIBAN: {iban}\nVerwendungszweck: {verwendungszweck}\n\nDie Kaution bekommst du nach der Rückgabe zurück.\n\nAbholen und zurückgeben kannst du das Material {uebergabezeit}. Es gilt die Ausleihordnung: {ausleihordnung}\n\nDu möchtest etwas ändern oder absagen? Dann schreib bitte an {kontakt}.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.'),
  ('ma_loan_cancelled', 'MA', 'Reservierung abgesagt (Homepage)',
   'Kommt, wenn Bearbeitende eine Reservierung von der Homepage absagen und „Per E-Mail Bescheid geben“ wählen.',
   '{ausgabe,rueckgabe,material,grund,kontakt}', '/materialausleihe',
   'Deine Reservierung ab dem {ausgabe} ist abgesagt',
   e'Hallo,\n\nwir mussten deine Reservierung vom {ausgabe} bis zum {rueckgabe} absagen:\n\n{material}\n\nGrund: {grund}\n\nHast du schon überwiesen? Dann bekommst du das Geld zurück.\n\nFragen? Schreib bitte an {kontakt}.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.')
on conflict (code) do nothing;

-- Hilfsfunktionen ----------------------------------------------------------------------------------------------------

create function public.ma_mail_key(p_loan uuid, p_step text)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'ma_loan:' || p_loan || ':' || p_step;
$$;

create function public.ma_euro(p_value numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(to_char(p_value, 'FM999990.00'), '.', ',') || ' €';
$$;

-- Material einer Ausleihe mit Größe und Anzahl, ohne Nummern der Stücke
create function public.ma_public_loan_items(p_loan uuid)
returns table (name text, size text, count int)
language sql
stable
security definer
set search_path = ''
as $$
  select m.name, s.name, count(*)::int
    from public.ma_loan_pieces lp
    join public.ma_pieces p on p.id = lp.piece_id
    join public.ma_materials m on m.id = p.material_id
    left join public.ma_sizes s on s.id = p.size_id
   where lp.loan_id = p_loan
   group by m.id, m.name, s.id, s.name, s.sort_order
   order by lower(m.name), s.sort_order;
$$;

-- E-Mail zu einer Reservierung der Homepage (D5.6). Bei confirm_request bricht ein Fehler alles ab, weil ohne die E-Mail
-- niemand bestätigen könnte; sonst steht er im Protokoll und als Hinweis an der Ausleihe.
create function public.ma_send_public_mail(p_loan uuid, p_step text, p_extra jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loan public.ma_loans;
  v_key text := public.ma_mail_key(p_loan, p_step);
  v_occasion text := case p_step when 'confirm_request' then 'ma_loan_confirm_request'
                                 when 'confirmed' then 'ma_loan_confirmed'
                                 else 'ma_loan_cancelled' end;
  v_values jsonb;
  v_outbox uuid;
begin
  select * into v_loan from public.ma_loans l where l.id = p_loan;
  select jsonb_build_object(
           'ausgabe', to_char(v_loan.starts_on, 'DD.MM.YYYY'), 'rueckgabe', to_char(v_loan.ends_on, 'DD.MM.YYYY'),
           'material', (select string_agg('- ' || i.count || ' × ' || i.name || coalesce(' (' || i.size || ')', ''), e'\n')
                          from public.ma_public_loan_items(p_loan) i),
           'kontakt', s.office_email) || p_extra
    into v_values
    from public.ma_settings s;
  if p_step = 'confirm_request' then
    v_outbox := public.sc_mail_enqueue_address(v_occasion, v_loan.borrower_email, v_values, v_key);
  else
    v_outbox := public.sc_mail_try_enqueue_address(v_occasion, v_loan.borrower_email, v_values, v_key);
  end if;
  insert into public.ma_loan_mails (loan_id, reference_on, step, outbox_id, result)
  values (p_loan, v_loan.starts_on, p_step, v_outbox, case when v_outbox is null then 'rejected' else 'queued' end)
  on conflict (loan_id, reference_on, step) do nothing;
end;
$$;

-- Unbestätigte Anfrage vollständig löschen, auch die E-Mail mit der Adresse im Postausgang (D5.4)
create function public.ma_drop_request(p_loan uuid, p_state text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ma_loan_requests set state = p_state, state_changed_at = now() where loan_id = p_loan;
  perform public.sc_mail_forget(public.ma_mail_key(p_loan, 'confirm_request'));
  delete from public.ma_loans where id = p_loan and status = 'requested';
end;
$$;

-- Abgelaufene Anfragen freigeben, alte Einträge löschen. Rückgabe: Anzahl abgelaufener Anfragen.
create function public.ma_expire_requests()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count int := 0;
begin
  for v_id in select l.id from public.ma_loans l
               where l.status = 'requested' and l.confirm_by <= now() order by l.id for update skip locked loop
    perform public.ma_drop_request(v_id, 'expired');
    v_count := v_count + 1;
  end loop;
  delete from public.ma_loan_requests where state <> 'open' and state_changed_at < now() - interval '30 days';
  delete from public.ma_public_hits where hit_at < now() - interval '24 hours';
  return v_count;
end;
$$;

-- Online reservieren möglich: eingeschaltet und E-Mails gehen raus
create function public.ma_public_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select s.public_enabled and public.sc_mail_ready('MA') from public.ma_settings s;
$$;

-- Wählbare Mittwoche von p_from bis p_to, ohne Tage ohne Übergabe (A59, A69)
create function public.ma_public_days(p_from date, p_to date)
returns setof date
language sql
stable
security definer
set search_path = ''
as $$
  select d::date
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
   where extract(isodow from d) = 3
     and not (d::date = any ((select s.public_closed_days from public.ma_settings s)::date[]))
   order by d;
$$;

-- Wählbare Ausgabetage: ab heute + Vorlauf, höchstens 6 Monate voraus (A60)
create function public.ma_public_starts()
returns setof date
language sql
stable
security definer
set search_path = ''
as $$
  select d from public.ma_settings s,
         lateral public.ma_public_days(public.ma_today() + s.public_lead_days,
                                       (public.ma_today() + interval '6 months')::date) d;
$$;

-- Ist der Zeitraum wählbar? (D5.1)
create function public.ma_public_period_ok(p_starts date, p_ends date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_ends - p_starts between 7 and 7 * s.public_max_weeks, false)
         and exists (select 1 from public.ma_public_starts() d where d = p_starts)
         and exists (select 1 from public.ma_public_days(p_ends, p_ends) d)
    from public.ma_settings s;
$$;

create function public.ma_public_check_period(p_starts date, p_ends date)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.ma_public_period_ok(p_starts, p_ends) then
    raise exception 'MA_PUBLIC_DATE' using errcode = 'P0001',
      detail = (select json_build_object('lead_days', s.public_lead_days, 'max_weeks', s.public_max_weeks)::text
                  from public.ma_settings s);
  end if;
end;
$$;

-- Material, das auf der Homepage steht: ausgewählt, mit Ausleihgebühr
create function public.ma_public_materials()
returns setof public.ma_materials
language sql
stable
security definer
set search_path = ''
as $$
  select m.* from public.ma_materials m where m.is_public and m.loan_fee is not null;
$$;

-- Freie Stücke im Zeitraum (D5.2): nutzbar, Prüfung am Ausgabetag gültig, nicht belegt. Belegung wie in ma_taken_detail:
-- Ein überfälliges Stück ist bis einschließlich heute belegt.
create function public.ma_public_free(p_starts date, p_ends date)
returns table (piece_id uuid, material_id uuid, size_id uuid, number text)
language sql
volatile
security definer
set search_path = ''
as $$
  select p.id, p.material_id, p.size_id, p.number
    from public.ma_pieces p
    join public.ma_public_materials() m on m.id = p.material_id
   where p.condition in ('new', 'good', 'used')
     and (m.inspection_interval_months is null
          or (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date >= p_starts)
     and not exists (
       select 1
         from public.ma_loan_pieces lp
         join public.ma_loans l on l.id = lp.loan_id
        where lp.piece_id = p.id
          and lp.is_active
          and public.ma_loan_range(lp.starts_on,
                case when l.status = 'issued' and lp.ends_on < public.ma_today() then public.ma_today() + 1
                     else lp.ends_on end) && public.ma_loan_range(p_starts, p_ends));
$$;

-- Auswahl prüfen und zusammenfassen: 1 bis 10 Stücke, gleiche Zeilen werden addiert
create function public.ma_public_items(p_items jsonb)
returns table (material_id uuid, size_id uuid, count int)
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_uuid text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'MA_PIECES_REQUIRED' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 50
     or exists (select 1 from jsonb_array_elements(p_items) e
                 where coalesce(e ->> 'material_id', '') !~ c_uuid
                    or coalesce(e ->> 'size_id', '00000000-0000-0000-0000-000000000000') !~ c_uuid
                    or coalesce(e ->> 'count', '') !~ '^[1-9][0-9]{0,2}$') then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if (select sum((e ->> 'count')::int) from jsonb_array_elements(p_items) e) > 10 then
    raise exception 'MA_PUBLIC_TOO_MANY' using errcode = 'P0001';
  end if;
  return query
  select (e ->> 'material_id')::uuid, (e ->> 'size_id')::uuid, sum((e ->> 'count')::int)::int
    from jsonb_array_elements(p_items) e
   group by 1, 2
   order by 1, 2;
end;
$$;

-- Öffentliche Funktionen ---------------------------------------------------------------------------------------------

-- Material und Angaben zur Auswahl. photo_path wertet nur die Edge Function aus und ersetzt ihn durch eine signierte Adresse.
create function public.ma_public_catalog()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', public.ma_public_ready(),
    'office_email', s.office_email,
    'handover', s.handover_text,
    'rules_url', s.rules_url,
    'privacy_url', s.privacy_url,
    'lead_days', s.public_lead_days,
    'max_weeks', s.public_max_weeks,
    'starts', (select coalesce(jsonb_agg(d order by d), '[]') from public.ma_public_starts() d),
    'ends', (select coalesce(jsonb_agg(d order by d), '[]')
               from public.ma_public_days(public.ma_today() + s.public_lead_days + 7,
                      (public.ma_today() + interval '6 months')::date + 7 * s.public_max_weeks) d),
    'materials', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'name', m.name, 'category', c.name, 'fee', m.loan_fee, 'deposit', coalesce(m.deposit, 0),
               'photo_path', m.photo_path,
               'sizes', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'name', z.name)
                                                   order by z.sort_order, lower(z.name)), '[]')
                           from public.ma_sizes z
                          where z.material_id = m.id
                            and exists (select 1 from public.ma_pieces p
                                         where p.size_id = z.id and p.condition in ('new', 'good', 'used'))))
               order by lower(c.name), lower(m.name)), '[]')
        from public.ma_public_materials() m
        join public.ma_categories c on c.id = m.category_id
       where exists (select 1 from public.ma_pieces p
                      where p.material_id = m.id and p.condition in ('new', 'good', 'used'))))
    from public.ma_settings s;
$$;

-- Freie Stücke je Material und Größe; ist nichts frei, der nächste Mittwoch mit derselben Dauer (gern nach dem gewählten
-- Tag, sonst davor)
create function public.ma_public_availability(p_starts date, p_ends date)
returns table (material_id uuid, size_id uuid, free int, next_starts_on date)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.ma_expire_requests();
  perform public.ma_public_check_period(p_starts, p_ends);
  return query
  with offer as (
    select distinct p.material_id, p.size_id
      from public.ma_pieces p
      join public.ma_public_materials() m on m.id = p.material_id
     where p.condition in ('new', 'good', 'used')
  ), counted as (
    select o.material_id, o.size_id, count(f.piece_id)::int as free
      from offer o
      left join public.ma_public_free(p_starts, p_ends) f
        on f.material_id = o.material_id and f.size_id is not distinct from o.size_id
     group by o.material_id, o.size_id
  ), later as materialized (
    select d as starts_on, f.material_id, f.size_id
      from public.ma_public_starts() d
     cross join lateral public.ma_public_free(d, d + (p_ends - p_starts)) f
     where exists (select 1 from counted c where c.free = 0)
       and public.ma_public_period_ok(d, d + (p_ends - p_starts))
  )
  select c.material_id, c.size_id, c.free,
         case when c.free = 0 then
           (select l.starts_on from later l
             where l.material_id = c.material_id and l.size_id is not distinct from c.size_id
             order by l.starts_on < p_starts, l.starts_on limit 1) end
    from counted c
   order by c.material_id, c.size_id;
end;
$$;

-- Kosten vor dem Absenden, je Zeile und zusammen
create function public.ma_public_quote(p_starts date, p_ends date, p_items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform public.ma_public_check_period(p_starts, p_ends);
  if exists (select 1 from public.ma_public_items(p_items) i
              where not exists (select 1 from public.ma_public_materials() m where m.id = i.material_id)) then
    raise exception 'MA_NOT_FOUND' using errcode = 'P0001';
  end if;
  select jsonb_build_object(
           'items', jsonb_agg(jsonb_build_object('material_id', x.material_id, 'size_id', x.size_id, 'count', x.count,
                                                 'fee', x.fee, 'deposit', x.deposit)),
           'fee', sum(x.fee), 'deposit', sum(x.deposit), 'total', sum(x.fee + x.deposit))
    into v_result
    from (select i.material_id, i.size_id, i.count,
                 i.count * m.loan_fee * public.ma_fee_periods(p_starts, p_ends) as fee,
                 i.count * coalesce(m.deposit, 0) as deposit
            from public.ma_public_items(p_items) i
            join public.ma_public_materials() m on m.id = i.material_id) x;
  return v_result;
end;
$$;

-- Reservieren (D5.3): sofort blockiert, 24 Stunden Zeit zum Bestätigen. Rückgabe: Ende der Frist.
create function public.ma_public_reserve(
  p_name text, p_email text, p_member_number text, p_starts date, p_ends date, p_items jsonb, p_terms boolean,
  p_key_hash text)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_letters constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_email text := btrim(coalesce(p_email, ''));
  v_number text := btrim(coalesce(p_member_number, ''));
  v_confirm_by timestamptz := now() + interval '24 hours';
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_random bytea;
  v_reference text;
  v_item record;
  v_found uuid[];
  v_pieces uuid[] := '{}';
  v_id uuid;
begin
  -- Reservierungen der Homepage nacheinander, sonst ließen sich die Grenzen durch gleichzeitige Aufrufe umgehen (D5.5)
  perform pg_advisory_xact_lock(hashtext('ma_public_reserve'));
  perform public.ma_expire_requests();

  if not public.ma_public_ready() then
    raise exception 'MA_PUBLIC_OFF' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 1 and 120 then
    raise exception 'MA_NAME_REQUIRED' using errcode = 'P0001';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
    raise exception 'MA_EMAIL_INVALID' using errcode = 'P0001';
  end if;
  if v_number !~ '^[0-9/*\- ]{3,30}$' or v_number !~ '[0-9]' then
    raise exception 'MA_MEMBER_NUMBER' using errcode = 'P0001';
  end if;
  if p_terms is distinct from true then
    raise exception 'MA_TERMS_REQUIRED' using errcode = 'P0001';
  end if;
  if coalesce(p_key_hash, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  perform public.ma_public_check_period(p_starts, p_ends);
  perform 1 from public.ma_public_items(p_items);

  if exists (select 1 from public.ma_loans l where l.status = 'requested' and lower(l.borrower_email) = lower(v_email)) then
    raise exception 'MA_PUBLIC_PENDING' using errcode = 'P0001';
  end if;
  if (select count(*) from public.ma_loans l where l.status = 'requested') >= 20
     or (select count(*) from public.ma_public_hits h
          where h.key_hash = p_key_hash and h.hit_at > now() - interval '1 hour') >= 3 then
    raise exception 'MA_PUBLIC_BUSY' using errcode = 'P0001';
  end if;

  -- Stücke in fester Reihenfolge sperren wie ma_save_loan, dann zuordnen (R56)
  perform 1 from public.ma_pieces p
    where p.material_id in (select i.material_id from public.ma_public_items(p_items) i) order by p.id for update;
  for v_item in select * from public.ma_public_items(p_items) loop
    v_found := array(select f.piece_id from public.ma_public_free(p_starts, p_ends) f
                      where f.material_id = v_item.material_id and f.size_id is not distinct from v_item.size_id
                      order by lower(f.number), f.piece_id limit v_item.count);
    if cardinality(v_found) < v_item.count then
      raise exception 'MA_PUBLIC_TAKEN' using errcode = 'P0001',
        detail = (select json_build_object('material', min(m.name), 'free', cardinality(v_found))::text
                    from public.ma_public_materials() m where m.id = v_item.material_id);
    end if;
    v_pieces := v_pieces || v_found;
  end loop;

  loop
    v_random := extensions.gen_random_bytes(6);
    select 'MA-' || string_agg(substr(c_letters, get_byte(v_random, i) % 32 + 1, 1), '') into v_reference
      from generate_series(0, 5) i;
    exit when not exists (select 1 from public.ma_loans l where l.reference = v_reference);
  end loop;

  insert into public.ma_loans (borrower_kind, borrower_name, borrower_email, member_number, starts_on, ends_on, status, source,
                               reference, confirm_by, terms_accepted_at)
  values ('member', v_name, v_email, v_number, p_starts, p_ends, 'requested', 'homepage', v_reference, v_confirm_by, now())
  returning id into v_id;
  begin
    insert into public.ma_loan_pieces (loan_id, piece_id, starts_on, ends_on)
    select v_id, x, p_starts, p_ends from unnest(v_pieces) x;
  exception when exclusion_violation then
    raise exception 'MA_PUBLIC_TAKEN' using errcode = 'P0001';
  end;
  insert into public.ma_loan_requests (token_hash, loan_id) values (extensions.digest(v_token, 'sha256'), v_id);
  insert into public.ma_public_hits (key_hash) values (p_key_hash);

  begin
    perform public.ma_send_public_mail(v_id, 'confirm_request', jsonb_build_object(
      'frist', to_char(v_confirm_by at time zone 'Europe/Berlin', 'DD.MM.YYYY, HH24:MI') || ' Uhr', 'schluessel', v_token));
  exception when raise_exception then
    raise exception 'MA_PUBLIC_OFF' using errcode = 'P0001';
  end;
  return v_confirm_by;
end;
$$;

-- Link aus der E-Mail: p_confirm false = nur ansehen, true = bestätigen (US-MA-40)
create function public.ma_public_confirm(p_token text, p_confirm boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hash bytea;
  v_request public.ma_loan_requests;
  v_loan public.ma_loans;
  v_money record;
  v_settings public.ma_settings;
  v_details jsonb;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('state', 'invalid');
  end if;
  v_hash := extensions.digest(p_token, 'sha256');
  -- Zuerst die Ausleihe sperren wie alle anderen Funktionen, dann den Zustand des Links lesen
  perform 1 from public.ma_loans l
    where l.id = (select r.loan_id from public.ma_loan_requests r where r.token_hash = v_hash) for update;
  select * into v_request from public.ma_loan_requests r where r.token_hash = v_hash;
  if not found then
    return jsonb_build_object('state', 'invalid');
  end if;
  if v_request.state <> 'open' then
    return jsonb_build_object('state', case v_request.state when 'confirmed' then 'already' else v_request.state end);
  end if;
  select * into v_loan from public.ma_loans l where l.id = v_request.loan_id;
  if v_loan.id is null or v_loan.confirm_by <= now() then
    return jsonb_build_object('state', 'expired');
  end if;

  v_details := jsonb_build_object('starts_on', v_loan.starts_on, 'ends_on', v_loan.ends_on, 'confirm_by', v_loan.confirm_by,
    'items', (select jsonb_agg(to_jsonb(i)) from public.ma_public_loan_items(v_loan.id) i));
  if p_confirm is distinct from true then
    return v_details || jsonb_build_object('state', 'open');
  end if;

  update public.ma_loans set status = 'reserved' where id = v_loan.id;
  update public.ma_loan_requests set state = 'confirmed', state_changed_at = now() where token_hash = v_hash;
  select * into v_settings from public.ma_settings;
  select * into v_money from public.ma_loan_money(array[v_loan.id]);
  perform public.ma_send_public_mail(v_loan.id, 'confirmed', jsonb_build_object(
    'gebuehr', public.ma_euro(v_money.open_amount), 'kaution', public.ma_euro(v_money.open_deposit),
    'summe', public.ma_euro(v_money.open_amount + v_money.open_deposit),
    'empfaenger', v_settings.bank_recipient,
    'iban', btrim(regexp_replace(v_settings.bank_iban, '(.{4})', '\1 ', 'g')),
    'verwendungszweck', v_loan.reference, 'uebergabezeit', v_settings.handover_text,
    'ausleihordnung', v_settings.rules_url));
  return v_details || jsonb_build_object('state', 'confirmed');
end;
$$;

-- Rechte -----------------------------------------------------------------------------------------------------------

revoke all on function public.ma_mail_key(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_euro(numeric) from public, anon, authenticated;
revoke all on function public.ma_public_loan_items(uuid) from public, anon, authenticated;
revoke all on function public.ma_send_public_mail(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.ma_drop_request(uuid, text) from public, anon, authenticated;
revoke all on function public.ma_expire_requests() from public, anon, authenticated;
revoke all on function public.ma_public_ready() from public, anon, authenticated;
revoke all on function public.ma_public_days(date, date) from public, anon, authenticated;
revoke all on function public.ma_public_starts() from public, anon, authenticated;
revoke all on function public.ma_public_period_ok(date, date) from public, anon, authenticated;
revoke all on function public.ma_public_check_period(date, date) from public, anon, authenticated;
revoke all on function public.ma_public_materials() from public, anon, authenticated;
revoke all on function public.ma_public_free(date, date) from public, anon, authenticated;
revoke all on function public.ma_public_items(jsonb) from public, anon, authenticated;
revoke all on function public.ma_public_catalog() from public, anon, authenticated;
revoke all on function public.ma_public_availability(date, date) from public, anon, authenticated;
revoke all on function public.ma_public_quote(date, date, jsonb) from public, anon, authenticated;
revoke all on function public.ma_public_reserve(text, text, text, date, date, jsonb, boolean, text)
  from public, anon, authenticated;
revoke all on function public.ma_public_confirm(text, boolean) from public, anon, authenticated;

grant execute on function public.ma_public_catalog() to service_role;
grant execute on function public.ma_public_availability(date, date) to service_role;
grant execute on function public.ma_public_quote(date, date, jsonb) to service_role;
grant execute on function public.ma_public_reserve(text, text, text, date, date, jsonb, boolean, text) to service_role;
grant execute on function public.ma_public_confirm(text, boolean) to service_role;

select cron.schedule('ma_expire_requests', '*/10 * * * *', 'select public.ma_expire_requests()');
