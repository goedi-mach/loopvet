-- Provider Account # from Animal Control, used in the state rabies vaccination file
-- (Staff Home → Certificate Management → State Rabies File). Set it in Settings.
alter table public.org_settings add column if not exists rabies_provider_account text;
