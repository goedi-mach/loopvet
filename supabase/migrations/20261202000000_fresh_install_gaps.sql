-- Things the live database already had but no migration recorded, so a brand-new
-- install (baseline + migrations) would have missed them:
--   1. the attachments, pet-photos and templates storage buckets and their rules
--   2. staff-only write rules on email_templates and triggers
-- Safe to run on a database that already has all of this: nothing changes there.

-- 1. Storage buckets ---------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('attachments', 'attachments', false),  -- client files (signed-in users only)
  ('pet-photos',  'pet-photos',  true),   -- pet photos shown in records
  ('templates',   'templates',   true)    -- rabies certificate template, email assets
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can read attachments') then
    create policy "authenticated can read attachments" on storage.objects
      for select to authenticated using (bucket_id = 'attachments');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can upload attachments') then
    create policy "authenticated can upload attachments" on storage.objects
      for insert to authenticated with check (bucket_id = 'attachments');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can delete attachments') then
    create policy "authenticated can delete attachments" on storage.objects
      for delete to authenticated using (bucket_id = 'attachments');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can read pet-photos') then
    create policy "authenticated can read pet-photos" on storage.objects
      for select to authenticated using (bucket_id = 'pet-photos');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can upload pet-photos') then
    create policy "authenticated can upload pet-photos" on storage.objects
      for insert to authenticated with check (bucket_id = 'pet-photos');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'authenticated can update pet-photos') then
    create policy "authenticated can update pet-photos" on storage.objects
      for update to authenticated using (bucket_id = 'pet-photos') with check (bucket_id = 'pet-photos');
  end if;
end $$;

-- 2. Only staff and admins may change email templates and triggers -----------

drop policy if exists "staff can update templates" on public.email_templates;
drop policy if exists "triggers_insert" on public.triggers;
drop policy if exists "triggers_update" on public.triggers;
drop policy if exists "triggers_delete" on public.triggers;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'email_templates'
                 and policyname = 'email_templates_insert_staff') then
    create policy email_templates_insert_staff on public.email_templates
      for insert to authenticated
      with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'email_templates'
                 and policyname = 'email_templates_update_staff') then
    create policy email_templates_update_staff on public.email_templates
      for update to authenticated
      using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'triggers'
                 and policyname = 'triggers_insert_staff') then
    create policy triggers_insert_staff on public.triggers
      for insert to authenticated
      with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'triggers'
                 and policyname = 'triggers_update_staff') then
    create policy triggers_update_staff on public.triggers
      for update to authenticated
      using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'triggers'
                 and policyname = 'triggers_delete_staff') then
    create policy triggers_delete_staff on public.triggers
      for delete to authenticated
      using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin'));
  end if;
end $$;
