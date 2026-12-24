-- Schreibrechte einer Person in einem Aufruf: Die Personenseite fragte ea_property_writable je Eigenschaft und Art einzeln
-- ab (über 30 Aufrufe). Die Entscheidung bleibt bei ea_property_writable, hier wird nur gebündelt.
-- p_property_types und p_referate gehören paarweise zusammen; das Ergebnis hat dieselbe Reihenfolge.
create function public.ea_properties_writable(p_person uuid, p_property_types uuid[], p_referate uuid[])
returns boolean[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(public.ea_property_writable(i.property_type, p_person, i.referat) order by i.position), '{}')
    from unnest(p_property_types, p_referate) with ordinality as i (property_type, referat, position);
$$;

revoke all on function public.ea_properties_writable(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.ea_properties_writable(uuid, uuid[], uuid[]) to authenticated;
