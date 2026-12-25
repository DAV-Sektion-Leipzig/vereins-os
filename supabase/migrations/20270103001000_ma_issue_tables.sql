-- Materialausleihe Iteration 1b (spec.md MA Teil C, C2.2, C3, C8; C-T2; US-MA-35): Ausgabe, Rücknahme, Beträge und
-- Einstellungen. Beträge einer Ausleihe sind nur mit MA bearbeiten lesbar.

alter table public.ma_loans
  add column issued_on date,
  add column issued_by uuid references auth.users (id) on delete set null,
  add column returned_on date,
  add column returned_by uuid references auth.users (id) on delete set null,
  add column fee_manual numeric(8, 2),
  add column fee_manual_base numeric(8, 2),
  add column fee_reason text,
  add column deposit_manual numeric(8, 2),
  add column deposit_manual_base numeric(8, 2),
  add column deposit_reason text,
  add column fee numeric(8, 2),
  add column deposit numeric(8, 2),
  add column fee_paid numeric(8, 2) not null default 0,
  add column fee_paid_on date,
  add column deposit_paid numeric(8, 2) not null default 0,
  add column deposit_paid_on date,
  add column late_fee_calc numeric(8, 2),
  add column late_fee numeric(8, 2),
  add column late_fee_reason text,
  add column retained numeric(8, 2) not null default 0,
  add column retained_reason text,
  add column released_at timestamptz,
  add column released_by uuid references auth.users (id) on delete set null,
  add column refund_amount numeric(8, 2),
  add column refunded_on date,
  add column refunded_by uuid references auth.users (id) on delete set null;

-- Umstellung (C8): vergangene Ausleihen aus Iteration 1a gelten als zurückgegeben, ohne Beträge. Ohne Stempel, sonst
-- stünde an jeder „geändert von unbekannt“.
alter table public.ma_loans disable trigger ma_loans_stamp;
update public.ma_loans
   set status = 'returned', issued_on = starts_on, returned_on = ends_on, fee = 0, deposit = 0
 where status = 'reserved' and ends_on < public.ad_today();
alter table public.ma_loans enable trigger ma_loans_stamp;

alter table public.ma_loans
  drop constraint ma_loans_borrower,
  add constraint ma_loans_borrower check (
    anonymized_at is not null
    or (borrower_kind = 'active' and person_id is not null and borrower_name is null and borrower_email is null)
    or (borrower_kind in ('member', 'family') and person_id is null and borrower_name is not null
        and borrower_email is not null)),
  add constraint ma_loans_issued check (
    (status in ('issued', 'returned')) = (issued_on is not null and fee is not null and deposit is not null)),
  add constraint ma_loans_returned check ((status = 'returned') = (returned_on is not null)),
  add constraint ma_loans_return_order check (returned_on >= issued_on),
  add constraint ma_loans_released check (released_at is null or status = 'returned'),
  add constraint ma_loans_refunded check (
    (refunded_on is null) = (refund_amount is null) and (refunded_on is null or status in ('returned', 'cancelled'))),
  add constraint ma_loans_amounts check (
    fee_manual >= 0 and fee_manual_base >= 0 and deposit_manual >= 0 and deposit_manual_base >= 0 and fee >= 0
    and deposit >= 0 and fee_paid >= 0 and deposit_paid >= 0 and late_fee_calc >= 0 and late_fee >= 0
    and retained >= 0 and refund_amount >= 0),
  add constraint ma_loans_reasons_len check (
    char_length(fee_reason) <= 500 and char_length(deposit_reason) <= 500 and char_length(late_fee_reason) <= 500
    and char_length(retained_reason) <= 500);

comment on column public.ma_loans.fee is 'Ausleihgebühr, bei der Ausgabe festgehalten (R36); wächst mit Verlängerungen.';
comment on column public.ma_loans.fee_manual_base is
  'Berechneter Betrag beim Ändern von Hand; ändert er sich, gilt der Betrag von Hand nicht mehr (A38, A51).';

-- Beträge je Stück: eigene Tabelle, weil ma_loan_pieces mit MA lesen lesbar ist
create table public.ma_loan_charges (
  loan_id uuid not null references public.ma_loans (id) on delete cascade,
  piece_id uuid not null references public.ma_pieces (id) on delete cascade,
  unit_fee numeric(8, 2) not null,
  fee_calc numeric(8, 2) not null,
  income numeric(8, 2) not null,
  primary key (loan_id, piece_id),
  constraint ma_loan_charges_amounts check (unit_fee >= 0 and fee_calc >= 0 and income >= 0)
);
create index ma_loan_charges_piece_idx on public.ma_loan_charges (piece_id);
comment on table public.ma_loan_charges is
  'Beträge je Stück ab der Ausgabe: Gebühr für 3 Wochen, berechnete Gebühr, Anteil an den Einnahmen (A45).';

-- Versendete Erinnerungen: verhindert Doppelversand auch nach der Löschung im Postausgang (C5.4)
create table public.ma_loan_mails (
  loan_id uuid not null references public.ma_loans (id) on delete cascade,
  reference_on date not null,
  step text not null,
  outbox_id uuid,
  result text not null,
  created_at timestamptz not null default now(),
  primary key (loan_id, reference_on, step),
  constraint ma_loan_mails_step check (step in (
    'not_collected', 'before_return', 'overdue_1', 'overdue_8', 'overdue_15', 'overdue_22', 'office_7')),
  constraint ma_loan_mails_result check (result in ('queued', 'no_email', 'rejected', 'skipped'))
);
comment on column public.ma_loan_mails.result is
  'queued = eingestellt, no_email = keine Adresse, rejected = abgelehnt, skipped = bewusst nicht versendet (Umstellung C8).';

-- Laufende Ausleihen aus Iteration 1a lösen keine Nachfrage „nicht abgeholt“ aus (C8)
insert into public.ma_loan_mails (loan_id, reference_on, step, result)
select l.id, l.starts_on, 'not_collected', 'skipped'
  from public.ma_loans l
 where l.status = 'reserved' and l.starts_on < public.ad_today();

create table public.ma_settings (
  id boolean primary key default true,
  late_fee_rate numeric(8, 2) not null default 5.00,
  handover_text text not null default 'mittwochs in der Geschäftsstelle',
  office_email text not null default 'geschaeftsstelle@dav-leipzig.de',
  constraint ma_settings_single check (id),
  constraint ma_settings_rate check (late_fee_rate >= 0),
  constraint ma_settings_handover check (char_length(btrim(handover_text)) between 1 and 120),
  constraint ma_settings_email check (char_length(office_email) <= 254)
);
insert into public.ma_settings (id) values (true);
comment on table public.ma_settings is 'Einstellungen der Materialausleihe, genau eine Zeile (A54).';

alter table public.ma_loan_charges enable row level security;
alter table public.ma_loan_mails enable row level security;
alter table public.ma_settings enable row level security;

revoke all on public.ma_loan_charges, public.ma_loan_mails, public.ma_settings from public, anon, authenticated;
grant select on public.ma_loan_charges, public.ma_loan_mails, public.ma_settings to authenticated;

create policy ma_loan_charges_select on public.ma_loan_charges
  for select to authenticated using ((select public.ad_has_level('MA', 'edit')));
create policy ma_loan_mails_select on public.ma_loan_mails
  for select to authenticated using ((select public.ad_has_level('MA', 'edit')));
create policy ma_settings_select on public.ma_settings
  for select to authenticated using ((select public.ad_has_level('MA', 'edit')));
