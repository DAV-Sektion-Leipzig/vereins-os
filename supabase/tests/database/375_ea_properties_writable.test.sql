-- ea_properties_writable: bündelt ea_property_writable, gleiche Entscheidung je Paar, gleiche Reihenfolge.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Jede Eigenschaftsart einmal ohne und einmal mit jedem Referat, für Lena (Klettern) und Anton (Ausbildung)
create temp table pairs as
select row_number() over (order by t.id, r.id nulls first) as n, t.id as property_type, r.id as referat
  from public.ea_property_types t
 cross join (select null::uuid as id union all select id from public.ea_referate) r;
grant select on pairs to authenticated;

create function pg_temp.bundled(p_person uuid) returns boolean[] language sql as $$
  select public.ea_properties_writable(p_person, array_agg(property_type order by n), array_agg(referat order by n)) from pairs
$$;
create function pg_temp.single(p_person uuid) returns boolean[] language sql as $$
  select array_agg(public.ea_property_writable(property_type, p_person, referat) order by n) from pairs
$$;

select pg_temp.as_user('b0000000-0000-4000-8000-000000000002');
select is(pg_temp.bundled('a0000000-0000-4000-8000-000000000019'), pg_temp.single('a0000000-0000-4000-8000-000000000019'),
  'Geschäftsstelle: wie Einzelprüfung');
select ok(true = any (pg_temp.bundled('a0000000-0000-4000-8000-000000000019')), 'Geschäftsstelle darf etwas schreiben');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000009');
select is(pg_temp.bundled('a0000000-0000-4000-8000-000000000019'), pg_temp.single('a0000000-0000-4000-8000-000000000019'),
  'Referent:in: wie Einzelprüfung');
select ok(true = any (pg_temp.bundled('a0000000-0000-4000-8000-000000000019'))
      and false = any (pg_temp.bundled('a0000000-0000-4000-8000-000000000019')),
  'Referent:in: im eigenen Referat ja, sonst nein');

select pg_temp.as_user('b0000000-0000-4000-8000-000000000003');
select ok(not (true = any (pg_temp.bundled('a0000000-0000-4000-8000-000000000019'))), 'Vorstand: nichts');
select is(public.ea_properties_writable('a0000000-0000-4000-8000-000000000019', '{}', '{}'), '{}'::boolean[], 'leere Liste');
select is(public.ea_properties_writable('a0000000-0000-4000-8000-000000000019', array['00000000-0000-4000-8000-000000000000']::uuid[],
  array[null]::uuid[]), '{f}'::boolean[], 'unbekannte Art');

reset role;
select ok(not has_function_privilege('anon', 'public.ea_properties_writable(uuid, uuid[], uuid[])', 'execute'), 'anon ohne Zugriff');
select ok(has_function_privilege('authenticated', 'public.ea_properties_writable(uuid, uuid[], uuid[])', 'execute'),
  'authenticated mit Zugriff');

select * from finish();
rollback;
