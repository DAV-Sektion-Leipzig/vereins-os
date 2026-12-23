-- GR (Product Owner 23.12.2026): Startbestand der Gruppen des Kinder- und Jugendbereichs mit Gruppennummer,
-- NoLimit-Nummer und Trainingszeit. Referat „Kinder und Jugend“, Trainingszeiten gültig ab 01.01.2027.
-- Läuft in allen Umgebungen (lokal, TEST, PROD); keine Personendaten.
-- Idempotent: Gibt es bereits eine nicht aufgelöste Gruppe mit gleichem Namen (ohne Groß-/Kleinschreibung, R1),
-- wird sie nicht neu angelegt; fehlende Nummern werden ergänzt, vorhandene nicht überschrieben. Eine Trainingszeit
-- wird nur angelegt, wenn die Gruppe am Wochentag noch keine Trainingszeit mit überschneidender Gültigkeit hat (R19).
-- Ohne Nutzerkontext (created_by = null), wie der Seed.

create temporary table gr_bestand (
  group_number text,
  name text not null,
  nolimit_number text,
  weekday smallint,
  starts_at time,
  ends_at time
);

insert into gr_bestand (group_number, name, nolimit_number, weekday, starts_at, ends_at) values
  ('1',  'Jugendgruppe',      '18', 3, '17:15', '19:15'),
  ('2',  'Murmeltiere',       '13', 1, '17:00', '19:00'),
  ('3',  'Kletterexxen',      '14', 3, '16:30', '18:30'),
  ('4',  'Expresso Clippers', '15', 1, '17:15', '19:15'),
  ('5',  'Kletteraffen',      '36', 2, '16:45', '18:15'),
  ('5a', 'Kletteraffen 2',    '36', 2, '16:45', '18:15'),
  ('6',  'Bouldergruppe',     '20', 3, '17:30', '19:30'),
  ('7',  'Wilde 13',          '19', 5, '16:45', '18:45'),
  ('8',  'Bergauf mit Acht',  '21', 4, '17:00', '19:00'),
  ('9',  'Sandsteinrockies',  '16', 5, '17:00', '19:00'),
  ('10', 'Kletterlinge',      null, 1, '17:00', '19:00'),
  -- Alpingruppe: keine Gruppennummer, kein NoLimit-Konto, keine Trainingszeit
  (null, 'Alpingruppe',       null, null, null, null);

-- Gruppen anlegen
insert into public.gr_groups (name, referat_id, group_number, nolimit_number)
select b.name, r.id, b.group_number, b.nolimit_number
  from gr_bestand b
  cross join public.ea_referate r
 where r.name = 'Kinder und Jugend'
   and not exists (
     select 1 from public.gr_groups g where lower(g.name) = lower(b.name) and g.dissolved_on is null
   );

-- Nummern bei bereits vorhandenen Gruppen ergänzen (nur leere Felder; Gruppennummer nur, wenn noch frei)
update public.gr_groups g
   set group_number = b.group_number
  from gr_bestand b
 where lower(g.name) = lower(b.name)
   and g.dissolved_on is null
   and g.group_number is null
   and b.group_number is not null
   and not exists (
     select 1 from public.gr_groups o
      where o.dissolved_on is null and lower(o.group_number) = lower(b.group_number)
   );

update public.gr_groups g
   set nolimit_number = b.nolimit_number
  from gr_bestand b
 where lower(g.name) = lower(b.name)
   and g.dissolved_on is null
   and g.nolimit_number is null
   and b.nolimit_number is not null;

-- Trainingszeiten ab 01.01.2027
insert into public.gr_training_times (group_id, weekday, starts_at, ends_at, valid_from, valid_to)
select g.id, b.weekday, b.starts_at, b.ends_at, date '2027-01-01', null
  from gr_bestand b
  join public.gr_groups g on lower(g.name) = lower(b.name) and g.dissolved_on is null
 where b.weekday is not null
   and not exists (
     select 1 from public.gr_training_times tt
      where tt.group_id = g.id
        and tt.weekday = b.weekday
        and daterange(tt.valid_from, tt.valid_to, '[]') && daterange(date '2027-01-01', null, '[]')
   );

drop table gr_bestand;
