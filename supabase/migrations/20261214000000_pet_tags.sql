-- Quick emoji tags on a pet for volunteers (reactive, fearful, etc.). Screen only:
-- never shown on printouts or emails. Stores tag keys; labels/emojis live in lib/petTags.ts.
alter table public.pets add column if not exists tags text[] not null default '{}';
