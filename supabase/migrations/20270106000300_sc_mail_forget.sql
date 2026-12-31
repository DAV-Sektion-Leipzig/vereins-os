-- Schnittstellen-Connector (spec.md SC Abschnitt 15; MA D-T5): E-Mail auf Wunsch des Fachmoduls löschen, Bereitschaft der
-- E-Mail-Anbindung abfragen, Beispielwerte für die Anlässe der Homepage. Kein Grant: nur über Funktionen der Fachmodule.

-- Löscht die E-Mail mit diesem Schlüssel aus dem Postausgang, auch vor Ablauf der 90 Tage. Wartende gehen nicht mehr raus;
-- sc_report ignoriert E-Mails, die es nicht mehr gibt.
create function public.sc_mail_forget(p_dedupe_key text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.sc_outbox where dedupe_key = p_dedupe_key;
$$;

-- Kann das Modul gerade E-Mails versenden? Anbindung aktiv und für das Modul freigegeben (R2)
create function public.sc_mail_ready(p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1
                   from public.sc_connection_modules m
                   join public.sc_connections c on c.id = m.connection_id
                  where c.kind = 'email_brevo' and c.state = 'active' and m.module_code = p_module);
$$;

-- Fassung aus 20270104000900, neue Platzhalter ergänzt
create or replace function public.sc_sample_values(p_placeholders text[], p_link_path text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(p, case p
           when 'link' then public.sc_app_url() || regexp_replace(p_link_path, '\{[a-z_]+\}', 'beispiel', 'g')
           when 'zeitpunkt' then '27.10.2026 10:15'
           when 'ablaufdatum' then '30.06.2027'
           when 'tage' then '30'
           when 'anbindung' then 'E-Mail Sektion'
           when 'datum' then '04.01.2027'
           when 'dateien' then '94'
           when 'zeilen' then '18.250'
           when 'bucket' then 'vereins-os-abzuege'
           when 'ordner' then '2027-01-04'
           when 'speicher_link' then 'https://dash.cloudflare.com/?to=/:account/r2/overview'
           when 'grund' then 'Hochladen fehlgeschlagen: tabellen/ea_persons.csv (HTTP 403)'
           when 'ausgabe' then '13.01.2027'
           when 'rueckgabe' then '20.01.2027'
           when 'stuecke' then e'- LVS-Gerät Nr. LVS-01\n- Klettergurt Nr. KG-03 (M)'
           when 'uebergabezeit' then 'mittwochs in der Geschäftsstelle'
           when 'satz' then '5,00 €'
           when 'kontakt' then 'geschaeftsstelle@dav-leipzig.de'
           when 'material' then e'- 1 × LVS-Gerät\n- 1 × Klettergurt (M)'
           when 'frist' then '08.01.2027, 18:30 Uhr'
           when 'gebuehr' then '35,00 €'
           when 'kaution' then '300,00 €'
           when 'summe' then '335,00 €'
           when 'empfaenger' then 'DAV Sektion Leipzig'
           when 'iban' then 'DE89 3704 0044 0532 0130 00'
           when 'verwendungszweck' then 'MA-7K3P9X'
           when 'ausleihordnung' then 'https://www.example.org/ausleihordnung'
           else 'Beispiel' end), '{}')
    from unnest(p_placeholders) p;
$$;

revoke all on function public.sc_mail_forget(text) from public, anon, authenticated;
revoke all on function public.sc_mail_ready(text) from public, anon, authenticated;
