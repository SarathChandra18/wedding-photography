-- Run once in Supabase SQL Editor for the live Atelier project.
-- Customer pages show event media and public contact details only.
-- Prices, packages, settings, enquiries and quotations remain admin-only.

alter table public.gallery_items add column if not exists event_title text;
alter table public.gallery_items add column if not exists event_date date;
alter table public.gallery_items add column if not exists location text;
alter table public.gallery_items add column if not exists caption text;
alter table public.gallery_items add column if not exists storage_path text;
alter table public.gallery_items add column if not exists thumbnail_url text;

update public.gallery_items
set event_title = coalesce(nullif(event_title, ''), nullif(title, ''), nullif(category, ''), 'Atelier story')
where event_title is null or event_title = '';

-- Retire the former public quote form, including if its policy was already installed.
drop policy if exists "public submit quote requests" on public.enquiries;
revoke insert on table public.enquiries from anon;

-- Do not expose collection prices or service rates through the public REST API.
drop policy if exists "public read active packages" on public.packages;
drop policy if exists "admin read packages" on public.packages;
create policy "admin read packages" on public.packages
  for select to authenticated using (public.is_admin());
revoke select on table public.packages from anon;
grant select on table public.packages to authenticated;

-- Keep site settings private, except the separate contact card shown on the website.
drop policy if exists "public read site settings" on public.site_settings;
drop policy if exists "public read contact settings" on public.site_settings;
create policy "public read contact settings" on public.site_settings
  for select to anon, authenticated using (key = 'public_contact' or public.is_admin());
revoke select on table public.site_settings from anon;
grant select on table public.site_settings to anon, authenticated;
grant insert, update on table public.site_settings to authenticated;

insert into public.site_settings(key, value)
values ('public_contact', '{"email":"sarath9.araveti@gmail.com","phone":"","city":"Hyderabad, India"}'::jsonb)
on conflict (key) do nothing;

-- Images and videos are publicly viewable; only an authenticated admin can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-portfolio', 'event-portfolio', true, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view Atelier event media" on storage.objects;
drop policy if exists "Admins can upload Atelier event media" on storage.objects;
drop policy if exists "Admins can update Atelier event media" on storage.objects;
drop policy if exists "Admins can delete Atelier event media" on storage.objects;

create policy "Public can view Atelier event media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'event-portfolio');
create policy "Admins can upload Atelier event media" on storage.objects
  for insert to authenticated with check (bucket_id = 'event-portfolio' and public.is_admin());
create policy "Admins can update Atelier event media" on storage.objects
  for update to authenticated using (bucket_id = 'event-portfolio' and public.is_admin())
  with check (bucket_id = 'event-portfolio' and public.is_admin());
create policy "Admins can delete Atelier event media" on storage.objects
  for delete to authenticated using (bucket_id = 'event-portfolio' and public.is_admin());

notify pgrst, 'reload schema';

