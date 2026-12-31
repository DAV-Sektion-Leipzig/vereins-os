-- Materialausleihe Iteration 2 (spec.md MA Teil D, D3, D8; D-T2; US-MA-43, US-MA-44): Material für die Homepage,
-- Reservierungen von der Homepage, Link zum Bestätigen, Schutz vor Missbrauch, Einstellungen.

alter table public.ma_materials add column is_public boolean not null default false;
comment on column public.ma_materials.is_public is 'Auf der Homepage zeigen (A63); sichtbar erst mit Ausleihgebühr.';

alter table public.ma_loans
  add column source text not null default 'office',
  add column member_number text,
  add column reference text,
  add column confirm_by timestamptz,
  add column terms_accepted_at timestamptz,
  add constraint ma_loans_source check (source in ('office', 'homepage')),
  add constraint ma_loans_member_number check (member_number ~ '^[0-9/*\- ]{3,30}$'),
  add constraint ma_loans_reference check (reference ~ '^MA-[2-9A-HJ-NP-Z]{6}$'),
  add constraint ma_loans_reference_key unique (reference),
  add constraint ma_loans_homepage check (
    source = 'homepage' or (member_number is null and reference is null and confirm_by is null)),
  add constraint ma_loans_requested check (
    status <> 'requested'
    or (source = 'homepage' and borrower_kind = 'member' and member_number is not null and reference is not null
        and confirm_by is not null and terms_accepted_at is not null and anonymized_at is null));
-- Höchstens eine offene Anfrage je Adresse (D5.5)
create unique index ma_loans_requested_email_key on public.ma_loans (lower(borrower_email)) where status = 'requested';
comment on column public.ma_loans.source is 'office = von Bearbeitenden angelegt, homepage = von der Homepage reserviert.';
comment on column public.ma_loans.member_number is
  'Mitgliedsnummer bei Reservierungen von der Homepage, nicht geprüft (A67); wird mit den Personendaten gelöscht.';
comment on column public.ma_loans.reference is 'Verwendungszweck der Überweisung, z. B. MA-7K3P9X (A68).';

-- Link zum Bestätigen, ohne Personendaten. Der Schlüssel selbst steht nur in der E-Mail.
create table public.ma_loan_requests (
  token_hash bytea primary key,
  loan_id uuid references public.ma_loans (id) on delete set null,
  state text not null default 'open',
  created_at timestamptz not null default now(),
  state_changed_at timestamptz not null default now(),
  constraint ma_loan_requests_state check (state in ('open', 'confirmed', 'expired', 'cancelled'))
);
create index ma_loan_requests_loan_idx on public.ma_loan_requests (loan_id);
comment on table public.ma_loan_requests is
  'Intern: Link zum Bestätigen einer Reservierung (SHA-256 des Schlüssels) mit Zustand; Löschung 30 Tage nach der letzten Änderung.';

-- Reservierungen je Internetanschluss (D5.5)
create table public.ma_public_hits (
  id bigint generated always as identity primary key,
  key_hash text not null,
  hit_at timestamptz not null default now()
);
create index ma_public_hits_key_idx on public.ma_public_hits (key_hash, hit_at);
comment on table public.ma_public_hits is
  'Intern: Schutz vor Missbrauch; key_hash = HMAC der IP-Adresse aus der Edge Function, Löschung nach 24 Stunden.';

alter table public.ma_loan_requests enable row level security;
alter table public.ma_public_hits enable row level security;
revoke all on public.ma_loan_requests, public.ma_public_hits from public, anon, authenticated;

alter table public.ma_settings
  add column public_enabled boolean not null default false,
  add column public_lead_days int not null default 3,
  add column public_max_weeks int not null default 6,
  add column public_closed_days date[] not null default '{}',
  add column bank_recipient text,
  add column bank_iban text,
  add column rules_url text,
  add column privacy_url text,
  add constraint ma_settings_lead check (public_lead_days between 0 and 30),
  add constraint ma_settings_weeks check (public_max_weeks between 1 and 12),
  add constraint ma_settings_recipient check (char_length(bank_recipient) between 1 and 70),
  add constraint ma_settings_iban check (bank_iban is null or public.ea_iban_valid(bank_iban)),
  add constraint ma_settings_rules_url check (rules_url ~ '^https://\S+$' and char_length(rules_url) <= 500),
  add constraint ma_settings_privacy_url check (privacy_url ~ '^https://\S+$' and char_length(privacy_url) <= 500),
  add constraint ma_settings_public check (
    not public_enabled
    or (bank_recipient is not null and bank_iban is not null and rules_url is not null and privacy_url is not null));
comment on column public.ma_settings.public_closed_days is 'Mittwoche ohne Übergabe, online nicht wählbar (A69).';

-- Neue Schritte der E-Mails (D5.6)
alter table public.ma_loan_mails
  drop constraint ma_loan_mails_step,
  add constraint ma_loan_mails_step check (step in (
    'not_collected', 'before_return', 'overdue_1', 'overdue_8', 'overdue_15', 'overdue_22', 'office_7',
    'confirm_request', 'confirmed', 'cancelled'));
