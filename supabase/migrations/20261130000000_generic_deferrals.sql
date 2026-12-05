-- "Give at next clinic" works with any vaccine type and the organization's time zone.
-- • Vaccine names now come from the vaccine_types table (Settings → Medical → Vaccines),
--   so the fixed list of four names is removed.
-- • The flag's date uses the organization's time zone (org_today(), from the time zone
--   migration) instead of the built-in America/Chicago; signed-in users may call it.
-- Idempotent: safe to run more than once. Must run after 20261124000000_org_timezone.sql.

alter table public.vaccine_deferrals drop constraint if exists vaccine_deferrals_vaccine_check;
alter table public.vaccine_deferrals alter column deferred_on set default public.org_today();

-- The default above runs as the signed-in user, so they need to be able to call
-- org_today() (it only returns today's date in the organization's time zone).
grant execute on function public.org_today() to authenticated;
