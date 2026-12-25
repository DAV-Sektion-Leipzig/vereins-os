-- Materialausleihe Iteration 1b (spec.md MA Teil C, C5.4; C-T12; US-MA-31, US-MA-36 AK1): Erinnerungen per E-Mail.
-- Versand nur, wenn der Admin die Materialausleihe im Schnittstellen-Connector für E-Mails freigegeben hat (SC R2).

-- Anlässe (Texte des Admins bleiben bei erneutem Lauf erhalten). {link} nur an die Geschäftsstelle; der Pfad enthält die
-- Ausleihe, der Platzhalter {ausleihe} gilt nur dort.
insert into public.sc_mail_occasions (code, module_code, name, description, placeholders, link_path, subject, body)
values
  ('ma_loan_not_collected', 'MA', 'Ausleihe nicht abgeholt',
   'Kommt einmal am Tag nach der geplanten Ausgabe an die ausleihende Person, wenn das Material noch nicht abgeholt ist.',
   '{ausgabe,rueckgabe,stuecke,uebergabezeit,satz,kontakt}', '/materialausleihe',
   'Dein Material liegt noch bereit – brauchst du es noch?',
   e'Hallo,\n\ndu hast bei uns Material ab dem {ausgabe} reserviert. Es liegt noch bereit:\n\n{stuecke}\n\nBrauchst du es noch? Dann schreib bitte an {kontakt}. Wir verschieben den Zeitraum für dich.\n\nBrauchst du es nicht mehr? Dann sag uns bitte auch kurz Bescheid.\n\nAbholen kannst du das Material {uebergabezeit}.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.'),
  ('ma_loan_before_return', 'MA', 'Erinnerung vor der Rückgabe',
   'Kommt 2 Tage vor der Rückgabe an die ausleihende Person.',
   '{ausgabe,rueckgabe,stuecke,uebergabezeit,satz,kontakt}', '/materialausleihe',
   'Bitte denk an die Rückgabe am {rueckgabe}',
   e'Hallo,\n\nbitte gib das ausgeliehene Material bis zum {rueckgabe} zurück:\n\n{stuecke}\n\nZurückgeben kannst du es {uebergabezeit}.\n\nBrauchst du es länger? Dann schreib bitte vor dem Ende der Ausleihe an {kontakt}.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.'),
  ('ma_loan_overdue', 'MA', 'Rückgabe überfällig',
   'Kommt 1, 8, 15 und 22 Tage nach dem Rückgabedatum an die ausleihende Person, wenn das Material noch nicht zurück ist.',
   '{ausgabe,rueckgabe,stuecke,uebergabezeit,satz,kontakt}', '/materialausleihe',
   'Bitte gib das ausgeliehene Material zurück',
   e'Hallo,\n\ndie Rückgabe war am {rueckgabe} geplant. Dieses Material fehlt uns noch:\n\n{stuecke}\n\nBitte gib es so bald wie möglich zurück, {uebergabezeit}. Andere warten vielleicht schon darauf.\n\nFür jedes Teil und jeden Tag nach dem {rueckgabe} kommt eine Überziehungsgebühr von {satz} dazu.\n\nKlappt etwas nicht? Dann schreib bitte an {kontakt}.\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf, sondern schreib an {kontakt}.'),
  ('ma_loan_overdue_office', 'MA', 'Rückgabe überfällig (Geschäftsstelle)',
   'Kommt einmal an die Geschäftsstelle, wenn Material 7 Tage nach dem Rückgabedatum noch nicht zurück ist.',
   '{ausgabe,rueckgabe,stuecke,uebergabezeit,satz,kontakt,link}', '/materialausleihe/ausleihen/{ausleihe}',
   'Vereins OS: Material seit dem {rueckgabe} überfällig',
   e'Hallo,\n\neine Ausleihe ist seit mindestens 7 Tagen überfällig. Die Rückgabe war am {rueckgabe} geplant. Es fehlt:\n\n{stuecke}\n\nBitte frag bei der ausleihenden Person nach. Wer das ist, siehst du in der Ausleihe: {link}\n\nDiese E-Mail wurde automatisch versendet. Bitte antworte nicht darauf.')
on conflict (code) do nothing;

-- Eine Erinnerung einstellen und in ma_loan_mails festhalten. true = eingestellt. Ein Fehler betrifft nur diese E-Mail;
-- im Protokoll steht nur der Fehlercode, weil die Meldung der Datenbank Name oder Adresse enthalten könnte.
create function public.ma_send_reminder(p_loan public.ma_loans, p_step text, p_reference date, p_settings public.ma_settings)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_office boolean := p_step = 'office_7';
  v_occasion text := case p_step when 'not_collected' then 'ma_loan_not_collected'
                                 when 'before_return' then 'ma_loan_before_return'
                                 when 'office_7' then 'ma_loan_overdue_office'
                                 else 'ma_loan_overdue' end;
  v_key text := 'ma_loan:' || p_loan.id || ':' || p_reference || ':' || p_step;
  v_email text;
  v_values jsonb;
  v_outbox uuid;
  v_result text;
begin
  v_email := btrim(case when v_office then p_settings.office_email
                        when p_loan.borrower_kind = 'active' then public.sc_recipient_email(p_loan.person_id)
                        else p_loan.borrower_email end);
  if not public.sc_email_valid(v_email) then
    v_result := 'no_email';
  else
    select jsonb_build_object(
             'ausgabe', to_char(coalesce(p_loan.issued_on, p_loan.starts_on), 'DD.MM.YYYY'),
             'rueckgabe', to_char(p_loan.ends_on, 'DD.MM.YYYY'),
             'stuecke', coalesce(string_agg(
                format('- %s Nr. %s', m.name, p.number) || coalesce(' (' || s.name || ')', ''), e'\n'
                order by m.name, s.sort_order, p.number), '–'),
             'uebergabezeit', p_settings.handover_text,
             'satz', replace(to_char(p_settings.late_fee_rate, 'FM999990.00'), '.', ',') || ' €',
             'kontakt', p_settings.office_email)
      into v_values
      from public.ma_loan_pieces lp
      join public.ma_pieces p on p.id = lp.piece_id
      join public.ma_materials m on m.id = p.material_id
      left join public.ma_sizes s on s.id = p.size_id
     where lp.loan_id = p_loan.id;
    if v_office then
      v_values := v_values || jsonb_build_object('ausleihe', p_loan.id);
    end if;

    if p_loan.borrower_kind = 'active' and not v_office then
      v_outbox := public.sc_mail_try_enqueue(v_occasion, p_loan.person_id, v_values, v_key);
    else
      v_outbox := public.sc_mail_try_enqueue_address(v_occasion, v_email, v_values, v_key);
    end if;
    v_result := case when v_outbox is null then 'rejected' else 'queued' end;
  end if;

  insert into public.ma_loan_mails as lm (loan_id, reference_on, step, outbox_id, result)
  values (p_loan.id, p_reference, p_step, v_outbox, v_result)
  on conflict (loan_id, reference_on, step) do update
     set outbox_id = excluded.outbox_id, result = excluded.result, created_at = now()
   where lm.result = 'rejected';
  return v_result = 'queued';
exception when others then
  perform public.sc_log_write(null, 'MA', 'enqueue_rejected', 'rejected',
    format('%s: Fehler %s bei Ausleihe %s', v_occasion, sqlstate, p_loan.id));
  return false;
end;
$$;

-- Täglicher Lauf (C5.4). An die ausleihende Person geht nur der letzte fällige Schritt; ist er schon erledigt, werden
-- ältere nicht nachgeholt. Abgelehnte Schritte (z. B. fehlende Freigabe) versucht der nächste Lauf erneut, solange sie der
-- letzte fällige sind. Rückgabe: Anzahl eingestellter E-Mails.
create function public.ma_reminders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.ma_today();
  v_settings public.ma_settings;
  v_count int := 0;
  r record;
begin
  select * into v_settings from public.ma_settings;
  for r in
    select l as loan, d.step, d.reference_on
      from public.ma_loans l
      cross join lateral (
        select 'not_collected' as step, l.starts_on as reference_on
         where l.status = 'reserved' and l.starts_on < v_today and l.ends_on >= v_today
        union all
        select 'before_return', l.ends_on
         where l.status = 'issued' and l.ends_on between v_today and v_today + 2 and l.ends_on - l.issued_on >= 2
        union all
        select 'overdue_' || (select max(t) from unnest(array[1, 8, 15, 22]) t where t <= v_today - l.ends_on), l.ends_on
         where l.status = 'issued' and l.ends_on < v_today
        union all
        select 'office_7', l.ends_on
         where l.status = 'issued' and l.ends_on <= v_today - 7
      ) d
     where l.status in ('reserved', 'issued')
       and l.anonymized_at is null
       and not exists (select 1 from public.ma_loan_mails lm
                        where lm.loan_id = l.id and lm.reference_on = d.reference_on and lm.step = d.step
                          and lm.result <> 'rejected')
     order by l.ends_on, l.id
  loop
    if public.ma_send_reminder(r.loan, r.step, r.reference_on, v_settings) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Hinweise an der Ausleihe (US-MA-31 AK6, AK7): Zustand je Schritt. Der Postausgang selbst braucht das Recht SC lesen,
-- deshalb hier nur der Zustand, ohne Adresse und Inhalt. unknown = nach 90 Tagen im Postausgang gelöscht (SC R12).
-- is_current = der Schritt gilt noch: Bezugsdatum und Status passen zur Ausleihe, und kein späterer Schritt hat ihn abgelöst.
create function public.ma_loan_mail_state(p_loan uuid)
returns table (step text, reference_on date, happened_on date, state text, is_current boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order text[] := array['before_return', 'overdue_1', 'overdue_8', 'overdue_15', 'overdue_22'];
begin
  perform public.ma_require('edit');
  return query
  select lm.step, lm.reference_on,
         (coalesce(o.sent_at, lm.created_at) at time zone 'Europe/Berlin')::date,
         case when lm.result <> 'queued' then lm.result
              when o.id is null then 'unknown'
              when o.state = 'waiting' then 'queued'
              when o.state = 'sent' then 'sent'
              else 'failed' end,
         case when lm.step = 'not_collected' then l.status = 'reserved' and lm.reference_on = l.starts_on
              else l.status = 'issued' and lm.reference_on = l.ends_on
                   and not exists (select 1 from public.ma_loan_mails n
                                    where n.loan_id = lm.loan_id and n.reference_on = lm.reference_on
                                      and array_position(v_order, n.step) > array_position(v_order, lm.step)) end
    from public.ma_loan_mails lm
    join public.ma_loans l on l.id = lm.loan_id
    left join public.sc_outbox o on o.id = lm.outbox_id
   where lm.loan_id = p_loan and lm.result <> 'skipped'
   order by lm.created_at, lm.reference_on, lm.step;
end;
$$;

revoke all on function public.ma_send_reminder(public.ma_loans, text, date, public.ma_settings) from public, anon, authenticated;
revoke all on function public.ma_reminders() from public, anon, authenticated;
revoke all on function public.ma_loan_mail_state(uuid) from public, anon, authenticated;
grant execute on function public.ma_loan_mail_state(uuid) to authenticated;

select cron.schedule('ma_reminders', '0 7 * * *', 'select public.ma_reminders()');
