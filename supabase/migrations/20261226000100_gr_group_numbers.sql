-- GR spec.md v0.5, 2.1 (Product Owner 23.12.2026): Gruppennummer und NoLimit-Nummer an der Gruppe.
-- Beide optional, Text (Gruppennummer z. B. „5a“). Gruppennummer eindeutig unter nicht aufgelösten Gruppen,
-- NoLimit-Nummer nicht eindeutig (zwei Gruppen können ein Konto teilen). Nur Datenbank; die Oberfläche
-- zeigt die Felder noch nicht, gr_save_group lässt sie unverändert.

alter table public.gr_groups
  add column group_number text,
  add column nolimit_number text,
  add constraint gr_groups_group_number_format
    check (group_number is null or (group_number = btrim(group_number) and char_length(group_number) between 1 and 10)),
  add constraint gr_groups_nolimit_number_format
    check (nolimit_number is null or (nolimit_number = btrim(nolimit_number) and char_length(nolimit_number) between 1 and 20));

comment on column public.gr_groups.group_number is 'Gruppennummer der Sektion (z. B. 1, 5a); optional, eindeutig unter nicht aufgelösten Gruppen.';
comment on column public.gr_groups.nolimit_number is 'Nummer des Kontos der Gruppe im NoLimit; optional, leer = kein Konto.';

create unique index gr_groups_group_number_active
  on public.gr_groups (lower(group_number))
  where dissolved_on is null and group_number is not null;
