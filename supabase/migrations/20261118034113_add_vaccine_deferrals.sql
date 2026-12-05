-- "Give at next clinic": vaccines the vet chose to give at a later clinic.
-- Applied to the live project on 2026-11-18 (migration 20261118034113); this file records it.
create table public.vaccine_deferrals (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  vaccine text not null check (vaccine in ('Rabies','DAPP','Lepto','FVRCP')),
  note text,
  deferred_on date not null default ((now() at time zone 'America/Chicago')::date),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  resolved_on date,
  resolved_vaccination_id uuid references public.vaccinations(id) on delete set null,
  cleared_manually boolean not null default false
);

comment on table public.vaccine_deferrals is 'Vaccines the vet chose to give at a later clinic. Open while resolved_on is null.';

create index vaccine_deferrals_pet_idx on public.vaccine_deferrals (pet_id);
create unique index vaccine_deferrals_one_open on public.vaccine_deferrals (pet_id, vaccine) where resolved_on is null;

alter table public.vaccine_deferrals enable row level security;

revoke all on public.vaccine_deferrals from anon;
grant select, insert, update, delete on public.vaccine_deferrals to authenticated;

create policy "authenticated can read deferrals" on public.vaccine_deferrals for select to authenticated using (true);
create policy "authenticated can insert deferrals" on public.vaccine_deferrals for insert to authenticated with check (true);
create policy "authenticated can update deferrals" on public.vaccine_deferrals for update to authenticated using (true) with check (true);
create policy "authenticated can delete deferrals" on public.vaccine_deferrals for delete to authenticated using (true);

-- When a vaccine is logged, close any open deferral for that pet and vaccine.
create or replace function public.resolve_vaccine_deferral()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.vaccine_deferrals d
     set resolved_on = new.date_given,
         resolved_vaccination_id = new.id
   where d.pet_id = new.pet_id
     and d.resolved_on is null
     and (new.vaccine_name = d.vaccine or new.vaccine_name like d.vaccine || ' %');
  return new;
end;
$$;

create trigger vaccination_resolves_deferral
after insert on public.vaccinations
for each row execute function public.resolve_vaccine_deferral();
