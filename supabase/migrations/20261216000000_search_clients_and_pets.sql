-- Clinic page search: finds owners by name, email or phone, and by their pets' names
-- (accents ignored). One row per owner with all their (non-archived) pets, plus which pets
-- matched the search. Runs as the signed-in user, so row security still applies.
-- The waiver signature and text are left out: they're large and the list doesn't need them.
create or replace function public.search_clients_and_pets(search_term text)
returns table (client jsonb, pets jsonb, matched_pet_ids uuid[])
language sql
stable
set search_path to 'public', 'pg_temp'
as $$
  with term as (
    select unaccent(lower('%' || search_term || '%')) as plain,
           lower('%' || search_term || '%') as raw
  ),
  pet_hits as (
    select p.id, p.client_id
    from pets p, term
    where p.archived = false and unaccent(lower(p.name)) ilike term.plain
  ),
  owner_ids as (
    select c.id
    from clients c, term
    where c.archived = false
      and (unaccent(lower(c.name)) ilike term.plain
           or lower(c.email) ilike term.raw
           or lower(c.phone) ilike term.raw)
    union
    select ph.client_id from pet_hits ph
  ),
  owners as (
    select c.*
    from clients c
    where c.archived = false and c.id in (select id from owner_ids)
    order by c.name
    limit 50
  )
  select
    to_jsonb(o) - 'waiver_signature' - 'waiver_text' as client,
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'name', p.name, 'species', p.species,
               'birth_year', p.birth_year, 'birth_month', p.birth_month, 'birth_estimated', p.birth_estimated,
               'age', p.age, 'age_unit', p.age_unit, 'tags', p.tags)
             order by p.name)
      from pets p
      where p.client_id = o.id and p.archived = false
    ), '[]'::jsonb) as pets,
    array(select ph.id from pet_hits ph where ph.client_id = o.id) as matched_pet_ids
  from owners o
  order by o.name;
$$;

revoke execute on function public.search_clients_and_pets(text) from public, anon;
grant execute on function public.search_clients_and_pets(text) to authenticated;
