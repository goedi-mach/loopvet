-- The picture on the public home page. Admins upload it under Settings →
-- Organization → Branding (stored in the public "branding" bucket, like the logo).
-- Empty means the built-in paw print drawing, which follows the organization's colors.
alter table public.org_settings add column if not exists hero_image_url text;
