-- Materialausleihe (spec.md MA v0.2, T2; data-model.md): Typen, Tabellen, Trigger, RLS, Views.
-- Lesen über RLS mit MA lesen; Schreiben nur über Funktionen (A8, Migration 20261223000300), keine Schreib-Policies.

-- Typen
create type public.ma_condition as enum ('new', 'good', 'used', 'defective', 'retired');
create type public.ma_field_type as enum ('text', 'date', 'number');
create type public.ma_inspection_hint as enum ('none', 'not_inspected', 'due_soon', 'overdue');

-- „Heute“ in Europe/Berlin (Muster gr_today, plan.md P4)
create function public.ma_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

revoke all on function public.ma_today() from public, anon, authenticated;
grant execute on function public.ma_today() to authenticated;

-- Kategorie
create table public.ma_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  constraint ma_categories_name_len check (char_length(btrim(name)) between 1 and 60)
);

create unique index ma_categories_name_key on public.ma_categories (lower(btrim(name)));
comment on table public.ma_categories is 'Kategorie (Material), frei pflegbar (glossar.md v1.13).';

-- Material
create table public.ma_materials (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.ma_categories (id) on delete restrict,
  name text not null,
  description text,
  fee_day numeric(8, 2) not null,
  fee_week numeric(8, 2) not null,
  deposit numeric(8, 2),
  inspection_interval_months int,
  photo_path text,
  next_piece_number int not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  constraint ma_materials_name_len check (char_length(btrim(name)) between 1 and 80),
  constraint ma_materials_description_len check (description is null or char_length(description) <= 1000),
  constraint ma_materials_amounts check (fee_day >= 0 and fee_week >= 0 and (deposit is null or deposit >= 0)),
  constraint ma_materials_interval check (inspection_interval_months is null
                                          or inspection_interval_months between 1 and 120),
  constraint ma_materials_next_number check (next_piece_number >= 1)
);

create unique index ma_materials_name_key on public.ma_materials (category_id, lower(btrim(name)));
create index ma_materials_category_idx on public.ma_materials (category_id);
comment on table public.ma_materials is 'Material: Modell mit Kategorie, Größen, Foto, Gebühren, Kaution, Prüfabstand.';

-- Größe (sort_order = -1: ausgeblendet, A12)
create table public.ma_sizes (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.ma_materials (id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  constraint ma_sizes_name_len check (char_length(btrim(name)) between 1 and 20)
);

create unique index ma_sizes_name_key on public.ma_sizes (material_id, lower(btrim(name)));
comment on table public.ma_sizes is 'Größe eines Materials; sort_order -1 = ausgeblendet.';

-- Stück
create table public.ma_pieces (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.ma_materials (id) on delete cascade,
  size_id uuid references public.ma_sizes (id) on delete restrict,
  number int not null,
  condition public.ma_condition not null default 'new',
  condition_changed_at timestamptz not null default now(),
  retired_at timestamptz,
  purchased_on date,
  last_inspection_on date,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  constraint ma_pieces_number_key unique (material_id, number),
  constraint ma_pieces_number_min check (number >= 1),
  constraint ma_pieces_retired check ((condition = 'retired') = (retired_at is not null))
);

create index ma_pieces_material_condition_idx on public.ma_pieces (material_id, condition);
create index ma_pieces_size_idx on public.ma_pieces (size_id);
create index ma_pieces_retired_idx on public.ma_pieces (retired_at) where retired_at is not null;
comment on table public.ma_pieces is 'Stück: nummeriertes Exemplar eines Materials mit Zustand, Anschaffung, Prüfung.';

-- Verlauf des Zustands (R12)
create table public.ma_piece_conditions (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.ma_pieces (id) on delete cascade,
  condition public.ma_condition not null,
  note text,
  recorded_at timestamptz not null default clock_timestamp(),  -- eindeutige Reihenfolge auch in einer Transaktion
  recorded_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint ma_piece_conditions_note_len check (note is null or char_length(note) <= 500)
);

create index ma_piece_conditions_piece_idx on public.ma_piece_conditions (piece_id, recorded_at desc);

-- Zusatzfeld (Definition am Material, R14)
create table public.ma_fields (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.ma_materials (id) on delete cascade,
  name text not null,
  field_type public.ma_field_type not null,
  sort_order int not null default 0,
  constraint ma_fields_name_len check (char_length(btrim(name)) between 1 and 40)
);

create unique index ma_fields_name_key on public.ma_fields (material_id, lower(btrim(name)));

-- Wert eines Zusatzfelds am Stück (R7)
create table public.ma_field_values (
  piece_id uuid not null references public.ma_pieces (id) on delete cascade,
  field_id uuid not null references public.ma_fields (id) on delete cascade,
  value_text text,
  value_date date,
  value_number numeric,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (piece_id, field_id),
  constraint ma_field_values_one check (num_nonnulls(value_text, value_date, value_number) = 1),
  constraint ma_field_values_text_len check (value_text is null or char_length(value_text) <= 200)
);

create index ma_field_values_field_idx on public.ma_field_values (field_id);

-- Stempel bei Änderung (Muster ad_stamp_update)
create trigger ma_categories_stamp before update on public.ma_categories
  for each row execute function public.ad_stamp_update();
create trigger ma_materials_stamp before update on public.ma_materials
  for each row execute function public.ad_stamp_update();
create trigger ma_pieces_stamp before update on public.ma_pieces
  for each row execute function public.ad_stamp_update();

-- Stück: Größe gehört zum Material; Pflicht bei sichtbaren Größen, sonst leer (R9)
create function public.ma_pieces_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_has_sizes boolean;
begin
  if new.size_id is not null
     and not exists (select 1 from public.ma_sizes s where s.id = new.size_id and s.material_id = new.material_id) then
    raise exception 'MA_SIZE_REQUIRED' using errcode = 'P0001';
  end if;
  if new.condition <> 'retired' then
    select exists (select 1 from public.ma_sizes s where s.material_id = new.material_id and s.sort_order >= 0)
      into v_has_sizes;
    if v_has_sizes and new.size_id is null then
      raise exception 'MA_SIZE_REQUIRED' using errcode = 'P0001';
    end if;
    if not v_has_sizes and new.size_id is not null then
      raise exception 'MA_SIZE_REQUIRED' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.ma_pieces_guard() from public, anon, authenticated;

create trigger ma_pieces_guard before insert or update of material_id, size_id, condition on public.ma_pieces
  for each row execute function public.ma_pieces_guard();

-- Wert: Feld und Stück im selben Material, Spalte passt zur Art (R7)
create function public.ma_field_values_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_type public.ma_field_type;
begin
  select f.field_type into v_type
    from public.ma_fields f
    join public.ma_pieces p on p.material_id = f.material_id
   where f.id = new.field_id and p.id = new.piece_id;
  if v_type is null
     or (v_type = 'text' and new.value_text is null)
     or (v_type = 'date' and new.value_date is null)
     or (v_type = 'number' and new.value_number is null) then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

revoke all on function public.ma_field_values_guard() from public, anon, authenticated;

create trigger ma_field_values_guard before insert or update on public.ma_field_values
  for each row execute function public.ma_field_values_guard();

-- Zusatzfeld: Art gesperrt, sobald Werte existieren (A7); Material nicht wechselbar
create function public.ma_fields_type_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.material_id <> old.material_id then
    raise exception 'MA_VALUE_INVALID' using errcode = 'P0001';
  end if;
  if new.field_type <> old.field_type
     and exists (select 1 from public.ma_field_values v where v.field_id = old.id) then
    raise exception 'MA_FIELD_TYPE_LOCKED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.ma_fields_type_guard() from public, anon, authenticated;

create trigger ma_fields_type_guard before update on public.ma_fields
  for each row execute function public.ma_fields_type_guard();

-- RLS: lesen mit MA lesen; keine Schreib-Policies (A8)
alter table public.ma_categories enable row level security;
alter table public.ma_materials enable row level security;
alter table public.ma_sizes enable row level security;
alter table public.ma_pieces enable row level security;
alter table public.ma_piece_conditions enable row level security;
alter table public.ma_fields enable row level security;
alter table public.ma_field_values enable row level security;

revoke all on public.ma_categories, public.ma_materials, public.ma_sizes, public.ma_pieces,
  public.ma_piece_conditions, public.ma_fields, public.ma_field_values from public, anon, authenticated;
grant select on public.ma_categories, public.ma_materials, public.ma_sizes, public.ma_pieces,
  public.ma_piece_conditions, public.ma_fields, public.ma_field_values to authenticated;

create policy ma_categories_select on public.ma_categories
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_materials_select on public.ma_materials
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_sizes_select on public.ma_sizes
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_pieces_select on public.ma_pieces
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_piece_conditions_select on public.ma_piece_conditions
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_fields_select on public.ma_fields
  for select to authenticated using (public.ad_has_level('MA', 'read'));
create policy ma_field_values_select on public.ma_field_values
  for select to authenticated using (public.ad_has_level('MA', 'read'));

-- Views (security_invoker: RLS der Tabellen gilt)
create view public.ma_pieces_v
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
       p.condition in ('new', 'good', 'used') as is_available
  from public.ma_pieces p
  join public.ma_materials m on m.id = p.material_id
  left join public.ma_sizes s on s.id = p.size_id
  cross join lateral (
    select case when m.inspection_interval_months is not null and p.last_inspection_on is not null
                then (p.last_inspection_on + make_interval(months => m.inspection_interval_months))::date
           end as next_inspection_on
  ) n;

create view public.ma_materials_v
with (security_invoker = true)
as
select m.id, m.category_id, c.name as category_name, m.name, m.description, m.fee_day, m.fee_week, m.deposit,
       m.inspection_interval_months, m.photo_path, m.created_at, m.updated_at,
       coalesce(k.pieces_total, 0) as pieces_total,
       coalesce(k.pieces_in_stock, 0) as pieces_in_stock,
       coalesce(k.pieces_available, 0) as pieces_available,
       coalesce(k.pieces_due_soon, 0) as pieces_due_soon,
       coalesce(k.pieces_overdue, 0) as pieces_overdue,
       coalesce(k.pieces_not_inspected, 0) as pieces_not_inspected,
       coalesce(k.pieces_total, 0) > 0 and coalesce(k.pieces_in_stock, 0) = 0 as all_retired,
       coalesce((
         select jsonb_agg(jsonb_build_object(
                  'id', s.id, 'name', s.name,
                  'in_stock', (select count(*) from public.ma_pieces p
                                where p.size_id = s.id and p.condition <> 'retired'),
                  'available', (select count(*) from public.ma_pieces p
                                 where p.size_id = s.id and p.condition in ('new', 'good', 'used')))
                  order by s.sort_order, lower(s.name))
           from public.ma_sizes s
          where s.material_id = m.id and s.sort_order >= 0
       ), '[]'::jsonb) as sizes
  from public.ma_materials m
  join public.ma_categories c on c.id = m.category_id
  left join lateral (
    select count(*) as pieces_total,
           count(*) filter (where pv.condition <> 'retired') as pieces_in_stock,
           count(*) filter (where pv.is_available) as pieces_available,
           count(*) filter (where pv.inspection_hint = 'due_soon') as pieces_due_soon,
           count(*) filter (where pv.inspection_hint = 'overdue') as pieces_overdue,
           count(*) filter (where pv.inspection_hint = 'not_inspected') as pieces_not_inspected
      from public.ma_pieces_v pv
     where pv.material_id = m.id
  ) k on true;

revoke all on public.ma_pieces_v, public.ma_materials_v from public, anon, authenticated;
grant select on public.ma_pieces_v, public.ma_materials_v to authenticated;
