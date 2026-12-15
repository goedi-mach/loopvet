-- Pet ages that count up on their own. A pet's age is now kept as a birth month and year:
--   birth_year       required for a birth date
--   birth_month      optional (1-12)
--   birth_estimated  true when worked out from an age ("2 years") rather than given as a birth date
-- The old age / age_unit columns stay for history; the app shows the age from the birth date.

alter table public.pets add column if not exists birth_year int;
alter table public.pets add column if not exists birth_month int;
alter table public.pets add column if not exists birth_estimated boolean not null default false;

do $$ begin
  alter table public.pets add constraint pets_birth_month_range check (birth_month between 1 and 12);
exception when duplicate_object then null; end $$;

-- Existing pets: count back from the day the age was given (the client's registration date,
-- else the pet's first vaccination, else today). Only fills pets that have no birth date yet,
-- so it is safe to run again.
update public.pets p
set birth_year = extract(year from x.born)::int,
    birth_month = extract(month from x.born)::int,
    birth_estimated = true
from (
  select p2.id,
         (date_trunc('month', coalesce(
            c.event_date,
            (select min(v.date_given) from public.vaccinations v where v.pet_id = p2.id),
            current_date))
          - make_interval(months => round(case when p2.age_unit = 'months' then p2.age else p2.age * 12 end)::int)
         )::date as born
  from public.pets p2
  join public.clients c on c.id = p2.client_id
  where p2.age is not null and p2.birth_year is null
) x
where x.id = p.id;

-- Public registration: accepts a birth date (birth_year, birth_month) and/or an age.
-- A birth date wins over an age. An age alone is turned into an estimated birth month here too,
-- so it works even from an older copy of the registration page. A new estimate never
-- replaces a birth date someone gave earlier.
create or replace function public.register_visit(payload jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  c jsonb := payload -> 'client';
  pet_list jsonb := coalesce(payload -> 'pets', '[]'::jsonb);
  p jsonb;
  v_name text := left(nullif(btrim(c ->> 'name'), ''), 200);
  v_email text := left(nullif(btrim(c ->> 'email'), ''), 200);
  v_phone text := left(nullif(btrim(c ->> 'phone'), ''), 40);
  v_street text := left(nullif(btrim(c ->> 'street'), ''), 200);
  v_city text := left(nullif(btrim(c ->> 'city'), ''), 100);
  v_state text := left(upper(nullif(btrim(c ->> 'state'), '')), 2);
  v_zip text := left(nullif(btrim(c ->> 'zip'), ''), 10);
  v_lang text := c ->> 'preferred_language';
  v_sig text := c ->> 'waiver_signature';
  v_today date := public.org_today();
  v_waiver jsonb;
  v_client uuid;
  v_pet uuid;
  v_pet_name text;
  v_species text;
  v_age numeric;
  v_age_unit text;
  v_birth_year int;
  v_birth_month int;
  v_birth_est boolean;
  v_born date;
  n int := 0;
begin
  if v_name is null then raise exception 'Name is required'; end if;
  if coalesce(v_lang, '') not in ('en', 'es') then raise exception 'Preferred language is required'; end if;
  if v_sig is null or v_sig not like 'data:image/png;base64,%' or length(v_sig) > 500000 then
    raise exception 'A signature is required';
  end if;
  if jsonb_typeof(pet_list) <> 'array' or jsonb_array_length(pet_list) < 1 or jsonb_array_length(pet_list) > 3 then
    raise exception 'One to three pets are required';
  end if;

  select jsonb_build_object(
           'org', org_name,
           'en', replace(waiver_en, '{{org_name}}', org_name),
           'es', replace(waiver_es, '{{org_name}}', org_name))
    into v_waiver
    from org_settings limit 1;

  select id into v_client from clients
  where (v_email is not null and lower(email) = lower(v_email))
     or (v_phone is not null and phone = v_phone)
  order by created_at desc
  limit 1;

  if v_client is not null then
    update clients set
      email = coalesce(email, v_email),
      phone = coalesce(phone, v_phone),
      street = coalesce(street, v_street),
      city = coalesce(city, v_city),
      state = coalesce(state, v_state),
      zip = coalesce(zip, v_zip),
      preferred_language = v_lang,
      event_date = v_today,
      status = 'registered',
      waiver_signed_at = now(),
      waiver_signature = v_sig,
      waiver_text = v_waiver
    where id = v_client;
  else
    insert into clients (name, email, phone, street, city, state, zip, preferred_language,
                         event_date, status, waiver_signed_at, waiver_signature, waiver_text)
    values (v_name, v_email, v_phone, v_street, v_city, v_state, v_zip, v_lang,
            v_today, 'registered', now(), v_sig, v_waiver)
    returning id into v_client;
  end if;

  for p in select value from jsonb_array_elements(pet_list) loop
    v_pet_name := left(nullif(btrim(p ->> 'name'), ''), 100);
    continue when v_pet_name is null;
    v_species := p ->> 'species';
    if coalesce(v_species, '') not in ('dog', 'cat') then
      raise exception 'Species must be dog or cat';
    end if;
    n := n + 1;

    -- Age and birth date: the birth date wins; an age alone becomes an estimated birth month
    v_age := (p ->> 'age')::numeric;
    v_age_unit := case when p ->> 'age_unit' = 'months' then 'months' else 'years' end;
    v_birth_year := (p ->> 'birth_year')::int;
    v_birth_month := (p ->> 'birth_month')::int;
    v_birth_est := false;
    if v_birth_year is not null then
      if v_birth_year < extract(year from v_today)::int - 30 or v_birth_year > extract(year from v_today)::int then
        raise exception 'Please check the birth year';
      end if;
      if v_birth_month is not null and (v_birth_month < 1 or v_birth_month > 12) then
        raise exception 'Please check the birth month';
      end if;
      v_age := null;
    elsif v_age is not null and v_age >= 0 then
      v_born := (date_trunc('month', v_today)
                 - make_interval(months => round(case when v_age_unit = 'months' then v_age else v_age * 12 end)::int))::date;
      v_birth_year := extract(year from v_born)::int;
      v_birth_month := extract(month from v_born)::int;
      v_birth_est := true;
    else
      v_birth_month := null;
    end if;

    v_pet := null;
    select id into v_pet from pets
    where client_id = v_client and lower(name) = lower(v_pet_name)
    limit 1;

    if v_pet is not null then
      update pets set
        breed = coalesce(breed, left(nullif(btrim(p ->> 'breed'), ''), 100)),
        age = coalesce(v_age, age),
        age_unit = case when v_age is not null then v_age_unit else age_unit end,
        weight = coalesce((p ->> 'weight')::numeric, weight),
        sex = case when coalesce(sex, 'unknown') = 'unknown' then coalesce(p ->> 'sex', 'unknown') else sex end,
        altered = case when coalesce(altered, 'unknown') = 'unknown' then coalesce(p ->> 'altered', 'unknown') else altered end,
        microchipped = case when coalesce(microchipped, 'unknown') = 'unknown' then coalesce(p ->> 'microchipped', 'unknown') else microchipped end,
        colors_markings = coalesce(colors_markings, left(nullif(btrim(p ->> 'colors_markings'), ''), 200))
      where id = v_pet;

      -- Save the new birth date unless it's only an estimate and a real one is already on file
      if v_birth_year is not null then
        update pets set
          birth_year = v_birth_year,
          birth_month = v_birth_month,
          birth_estimated = v_birth_est
        where id = v_pet
          and not (v_birth_est and birth_year is not null and not birth_estimated);
      end if;
    else
      insert into pets (client_id, name, species, breed, age, age_unit, birth_year, birth_month, birth_estimated,
                        weight, sex, altered, microchipped, colors_markings)
      values (
        v_client, v_pet_name, v_species,
        left(nullif(btrim(p ->> 'breed'), ''), 100),
        v_age,
        v_age_unit,
        v_birth_year,
        v_birth_month,
        v_birth_est,
        (p ->> 'weight')::numeric,
        coalesce(p ->> 'sex', 'unknown'),
        coalesce(p ->> 'altered', 'unknown'),
        coalesce(p ->> 'microchipped', 'unknown'),
        left(nullif(btrim(p ->> 'colors_markings'), ''), 200)
      );
    end if;
  end loop;

  if n = 0 then raise exception 'At least one pet is required'; end if;
end;
$function$;
