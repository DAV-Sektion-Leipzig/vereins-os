-- Materialausleihe Iteration 1a (spec.md MA v0.5 Teil B, B-T1; US-MA-16, 20, 23; plan.md P15, P16, P18, P21):
-- Anschaffungspreis je Stück, Ausleihen mit ihren Stücken, Schutz vor Doppelbelegung in der Datenbank.
-- Mit der Oberfläche des MVP verträglich (nur Ergänzungen).

create extension if not exists btree_gist with schema extensions;

create type public.ma_loan_status as enum ('reserved', 'cancelled');
create type public.ma_borrower_kind as enum ('active', 'member');

-- Anschaffungspreis (R26, A20)
alter table public.ma_pieces
  add column purchase_price numeric(8, 2),
  add constraint ma_pieces_purchase_price check (purchase_price is null or purchase_price >= 0);

create or replace view public.ma_pieces_v
with (security_invoker = true)
as
select p.id, p.material_id, p.size_id, p.number, p.condition, p.condition_changed_at, p.retired_at,
       p.purchased_on, p.last_inspection_on, p.created_at, p.created_by, p.updated_at, p.updated_by,
       s.name as size_name,
       s.sort_order as size_sort,
       n.next_inspection_on,
       case
         when p.condition = 'retired' or m.inspection_interval_months is null then 'none'
         when p.last_inspection_on is null then 'not_inspected'
         when n.next_inspection_on < public.ma_today() then 'overdue'
         when n.next_inspection_on <= public.ma_today() + 30 then 'due_soon'
         else 'none'
       end::public.ma_inspection_hint as inspection_hint,
       p.condition in ('new', 'good', 'used') as is_available,
       p.purchase_price
  from public.ma_pieces p
  join public.ma_materials m on m.id = p.material_id
  left join public.ma_sizes s on s.id = p.size_id
  cross join lateral (
    select case when m.inspection_interval_months is not null and p.last_inspection_on is not null
                then (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date
           end as next_inspection_on
  ) n;

revoke all on public.ma_pieces_v from public, anon, authenticated;
grant select on public.ma_pieces_v to authenticated;

-- Ausleihe
create table public.ma_loans (
  id uuid primary key default gen_random_uuid(),
  borrower_kind public.ma_borrower_kind not null,
  person_id uuid references public.ea_persons (id) on delete set null,
  borrower_name text,
  borrower_email text,
  starts_on date not null,
  ends_on date not null,
  status public.ma_loan_status not null default 'reserved',
  note text,
  cancel_reason text,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  constraint ma_loans_dates check (ends_on >= starts_on),
  constraint ma_loans_borrower check (
    anonymized_at is not null
    or (borrower_kind = 'active' and person_id is not null and borrower_name is null and borrower_email is null)
    or (borrower_kind = 'member' and person_id is null and borrower_name is not null and borrower_email is not null)),
  constraint ma_loans_name_len check (borrower_name is null or char_length(btrim(borrower_name)) between 1 and 120),
  constraint ma_loans_email_len check (borrower_email is null or char_length(borrower_email) <= 254),
  constraint ma_loans_note_len check (note is null or char_length(note) <= 500),
  constraint ma_loans_reason_len check (cancel_reason is null or char_length(cancel_reason) <= 500),
  constraint ma_loans_cancelled check ((status = 'cancelled') = (cancelled_at is not null))
);

create index ma_loans_ends_idx on public.ma_loans (ends_on);
create index ma_loans_starts_idx on public.ma_loans (starts_on);
create index ma_loans_status_idx on public.ma_loans (status);
create index ma_loans_person_idx on public.ma_loans (person_id) where person_id is not null;
comment on table public.ma_loans is
  'Ausleihe: Zeitraum und Ausleihende:r (Aktive:r als Verweis, Mitglied mit Name und E-Mail). Personendaten werden 6 Monate nach der Rückgabe geleert (R24).';

-- Stück einer Ausleihe; Zeitraum und is_active sind Kopien der Ausleihe (nur von den Funktionen gepflegt).
-- Halboffener Zeitraum: am Rückgabetag darf die nächste Ausleihe beginnen; eine eintägige Ausleihe belegt ihren Tag.
create table public.ma_loan_pieces (
  loan_id uuid not null references public.ma_loans (id) on delete cascade,
  piece_id uuid not null references public.ma_pieces (id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  is_active boolean not null default true,
  primary key (loan_id, piece_id),
  constraint ma_loan_pieces_dates check (ends_on >= starts_on),
  constraint ma_loan_pieces_no_overlap exclude using gist (
    piece_id extensions.gist_uuid_ops with =,
    daterange(starts_on, greatest(ends_on, starts_on + 1), '[)') with &&
  ) where (is_active)
);

create index ma_loan_pieces_piece_idx on public.ma_loan_pieces (piece_id, starts_on);
comment on table public.ma_loan_pieces is 'Stücke einer Ausleihe; ohne Personendaten, lesbar mit MA lesen.';

create trigger ma_loans_stamp before update on public.ma_loans
  for each row execute function public.ad_stamp_update();

-- Wird die Person gelöscht (on delete set null), gilt die Ausleihe als unkenntlich (plan.md P18)
create function public.ma_loans_person_removed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.borrower_kind = 'active' and new.person_id is null and new.anonymized_at is null then
    new.anonymized_at := now();
    new.note := null;
    new.cancel_reason := null;
  end if;
  return new;
end;
$$;

revoke all on function public.ma_loans_person_removed() from public, anon, authenticated;

create trigger ma_loans_person_removed before update of person_id on public.ma_loans
  for each row when (old.person_id is not null and new.person_id is null)
  execute function public.ma_loans_person_removed();

-- RLS: Ausleihen mit Personendaten nur mit bearbeiten (R29), Stücke mit lesen; keine Schreib-Policies (A8)
alter table public.ma_loans enable row level security;
alter table public.ma_loan_pieces enable row level security;

revoke all on public.ma_loans, public.ma_loan_pieces from public, anon, authenticated;
grant select on public.ma_loans, public.ma_loan_pieces to authenticated;

create policy ma_loans_select on public.ma_loans
  for select to authenticated using ((select public.ad_has_level('MA', 'edit')));
create policy ma_loan_pieces_select on public.ma_loan_pieces
  for select to authenticated using ((select public.ad_has_level('MA', 'read')));
