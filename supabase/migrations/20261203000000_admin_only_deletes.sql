-- Only admins may delete clients and pets.
-- The app already hides the Delete buttons from everyone else; this makes the
-- database enforce the same rule, so a volunteer or staff account can't delete
-- records by calling the API directly.
-- (Merging clients still works for staff: merge_clients runs with elevated rights.)

drop policy if exists "authenticated can delete" on public.clients;
drop policy if exists "authenticated can delete" on public.pets;
drop policy if exists "admins can delete clients" on public.clients;
drop policy if exists "admins can delete pets" on public.pets;

create policy "admins can delete clients" on public.clients
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admins can delete pets" on public.pets
  for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
