-- More ACE breed spellings from our records (Dec 15, 2026), decided with Diego:
-- typos go to the breed meant; designer mixes go to the closest "___ MIXED" code (first-named breed
-- when two are named); any "bully" is MIXED BREED; "puro"/"purebred" with no breed named is UNKNOWN.
-- "poru and maltiz" (poodle and maltese) is MALTIPOO; "shit" is SHIH TZU; a plain "bulldog" is BULLDOG MIXED.
insert into public.ace_aliases (kind, species, alias, code)
select 'breed', 'dog', public.ace_norm(a), c from (values
  ('yorky','YRK'), ('yorki.','YRK'), ('yorque','YRK'),
  ('tea cup yorkie','TEY'),
  ('shitsu','SHT'), ('shits zue','SHT'), ('shit zu','SHT'), ('chitzu','SHT'),
  ('chichuacha','CHI'), ('chichaua mic','CIX'),
  ('poddle','POO'), ('mattise','MAL'), ('frechie','FRB'), ('american labrador','LAB'),
  ('mixes','MIX'), ('mixe','MIX'),
  ('yorkipoo','YRP'), ('yorker poo','YRP'),
  ('shih poo','POX'), ('shih-poo','POX'), ('shihpoo','POX'), ('shih poi','POX'), ('shih-pop','POX'),
  ('bernedoodle','POX'), ('berniedoodle','POX'), ('aussiedoodle','POX'), ('beradoodle/kokoni','POX'), ('bichpoo','POX'),
  ('gerberian shepsky','GSX'), ('german shepard husky','GSX'), ('german shepherd husky','GSX'), ('shepsky','GSX'),
  ('porkie','PMX'), ('pomchi','PMX'), ('pom-chi','PMX'), ('pomchon','PMX'),
  ('pitbull /boxer','PBX'), ('pitbull boxer','PBX'),
  ('puro','UNK'), ('pura','UNK'), ('pure','UNK'), ('mini puro','UNK'), ('purebred','UNK'), ('raza pura','UNK'),
  ('polik','MIX'),
  ('poru and maltiz','MAP'), ('shit','SHT'),
  ('bulldog','BUX')
) v(a, c)
on conflict (kind, species, alias) do update set code = excluded.code, updated_at = now();

-- Same as before, plus: any dog breed containing the word BULLY (American Bully, XL bully,
-- pocket bully...) is MIXED BREED. \mBULLY\M does not match BULLDOG.
create or replace function public.ace_guess_breed(txt text, sp text)
returns text
language plpgsql
stable
set search_path to 'public', 'extensions', 'pg_temp'
as $$
declare
  n text := public.ace_norm(txt);
  base text;
  c text;
begin
  if n is null then return null; end if;

  select b.code into c from ace_breeds b
  where not b.hidden and b.species in (sp, 'both')
    and (upper(b.code) = n
         or public.ace_norm(b.name) = n
         or public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')) = n)
  order by (b.species = sp) desc
  limit 1;
  if c is not null then return c; end if;

  select a.code into c from ace_aliases a where a.kind = 'breed' and a.species = coalesce(sp, '') and a.alias = n;
  if c is not null then return c; end if;

  if sp = 'dog' and n ~ '\mBULLY\M' then return 'MIX'; end if;

  if n ~ '\m(MIX|MIXED|MIXTO|MIXTA|MESTIZO|MESTIZA|MUTT)\M' then
    base := regexp_replace(n, '\m(MIX|MIXED|MIXTO|MIXTA|MESTIZO|MESTIZA|MUTT|BREED)\M|\(.*\)|[^A-Z ]', '', 'g');
    base := btrim(regexp_replace(base, '\s+', ' ', 'g'));
    if base <> '' then
      select b.code into c from ace_breeds b
      where not b.hidden and b.species in (sp, 'both') and upper(b.name) ~ ' MIX(ED)?$'
        and similarity(regexp_replace(upper(b.name), ' MIX(ED)?$', ''), base) >= 0.5
      order by similarity(regexp_replace(upper(b.name), ' MIX(ED)?$', ''), base) desc
      limit 1;
      if c is not null then return c; end if;
    end if;
    return case when sp = 'cat' then 'MXC' else 'MIX' end;
  end if;

  select b.code into c from ace_breeds b
  where not b.hidden and b.species in (sp, 'both')
    and greatest(similarity(public.ace_norm(b.name), n),
                 similarity(public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')), n)) >= 0.45
  order by greatest(similarity(public.ace_norm(b.name), n),
                    similarity(public.ace_norm(regexp_replace(b.name, '\s*\(.*\)', '', 'g')), n)) desc
  limit 1;
  if c is not null then return c; end if;

  if sp = 'cat' then return 'DSH'; end if;
  return null;
end;
$$;

update public.pets
set ace_breed_code = public.ace_guess_breed(breed, species)
where not ace_confirmed and ace_breed_code is null and btrim(coalesce(breed, '')) <> '';
