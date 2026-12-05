-- Run this in Supabase SQL Editor after creating a project.
create type public.app_role as enum ('admin','customer');
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now()
);
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tag text,
  price numeric(12,2) not null default 0,
  days integer not null default 1,
  features text[] not null default '{}',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  event_type text,
  event_days integer default 1,
  package_id uuid references public.packages(id) on delete set null,
  estimated_total numeric(12,2),
  notes text,
  quote_details jsonb not null default '{}'::jsonb,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_title text,
  event_date date,
  location text,
  caption text,
  media_url text not null,
  storage_path text,
  thumbnail_url text,
  media_type text not null default 'image',
  category text,
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.packages enable row level security;
alter table public.enquiries enable row level security;
alter table public.gallery_items enable row level security;
alter table public.site_settings enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
create policy "profiles read own or admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
-- Profile role is not user-editable; assign admin roles only through trusted SQL.
revoke update on table public.profiles from authenticated, anon;
create policy "admin read packages" on public.packages for select to authenticated using (public.is_admin());
create policy "admin manage packages" on public.packages for all using (public.is_admin()) with check (public.is_admin());
create policy "admin insert quotations" on public.enquiries for insert to authenticated with check (public.is_admin());
create policy "admin read quotations" on public.enquiries for select to authenticated using (public.is_admin());
create policy "admin update quotations" on public.enquiries for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete quotations" on public.enquiries for delete to authenticated using (public.is_admin());
grant select, insert, update, delete on table public.enquiries to authenticated;
create policy "public read gallery" on public.gallery_items for select using (true);
create policy "admin manage gallery" on public.gallery_items for all using (public.is_admin()) with check (public.is_admin());
create policy "public read contact settings" on public.site_settings for select to anon, authenticated using (key = 'public_contact' or public.is_admin());
create policy "admin manage site settings" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

-- Create the first admin user in Supabase Authentication, then run this with that user's UUID:
-- update public.profiles set role = 'admin' where id = 'PASTE_AUTH_USER_UUID_HERE';
-- Never publish service-role keys or put privileged credentials in frontend code.

-- Automatically create a customer profile for every newly registered user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into public.profiles(id,full_name,role) values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'customer'); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Required table privileges; row-level security above limits admin-only writes.
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.packages, public.gallery_items, public.site_settings TO anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT, SELECT, UPDATE ON public.enquiries TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.packages, public.gallery_items, public.site_settings TO authenticated;

-- Keep event media public, but allow only an administrator to upload or remove it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-portfolio','event-portfolio',true,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
create policy "Public can view Atelier event media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'event-portfolio');
create policy "Admins can upload Atelier event media" on storage.objects
  for insert to authenticated with check (bucket_id = 'event-portfolio' and public.is_admin());
create policy "Admins can update Atelier event media" on storage.objects
  for update to authenticated using (bucket_id = 'event-portfolio' and public.is_admin())
  with check (bucket_id = 'event-portfolio' and public.is_admin());
create policy "Admins can delete Atelier event media" on storage.objects
  for delete to authenticated using (bucket_id = 'event-portfolio' and public.is_admin());

insert into public.site_settings(key,value)
values ('public_contact','{"email":"sarath9.araveti@gmail.com","phone":"","city":"Hyderabad, India"}'::jsonb)
on conflict (key) do nothing;


