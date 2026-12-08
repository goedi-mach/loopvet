-- Income and population figures for the ZIP codes a clinic serves.
-- Used by the "Show demographics" table on Reports; admins upload them as a CSV
-- in Settings → Reports. Empty on a new install (nothing about a specific city
-- is built into the code).

create table if not exists public.zip_demographics (
  zip          text primary key check (zip ~ '^[0-9]{5}$'),
  med_income   integer not null check (med_income >= 0),               -- median household income, dollars
  pct_poverty  numeric(5,1) not null check (pct_poverty between 0 and 100),
  pct_hispanic numeric(5,1) not null check (pct_hispanic between 0 and 100),
  pct_black    numeric(5,1) not null check (pct_black between 0 and 100),
  updated_at   timestamptz not null default now()
);

alter table public.zip_demographics enable row level security;

grant select, insert, update, delete on public.zip_demographics to authenticated;
grant all on public.zip_demographics to service_role;

drop policy if exists zip_demographics_read on public.zip_demographics;
drop policy if exists zip_demographics_admin_insert on public.zip_demographics;
drop policy if exists zip_demographics_admin_update on public.zip_demographics;
drop policy if exists zip_demographics_admin_delete on public.zip_demographics;

-- Any signed-in user can read (Reports); only admins can change
create policy zip_demographics_read on public.zip_demographics
  for select to authenticated using (true);

create policy zip_demographics_admin_insert on public.zip_demographics
  for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy zip_demographics_admin_update on public.zip_demographics
  for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy zip_demographics_admin_delete on public.zip_demographics
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
