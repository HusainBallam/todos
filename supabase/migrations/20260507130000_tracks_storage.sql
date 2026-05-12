-- Tracks: metadata table + public storage bucket + admin-only writes.
-- Admin role is read from the JWT's app_metadata.role, which only the
-- service_role can mutate, so users cannot self-elevate.

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

create table public.tracks (
  id uuid primary key default uuid_generate_v4(),
  title text not null check (length(title) between 1 and 120),
  subtitle text,
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  duration_ms int,
  sort_order int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index tracks_sort_idx on public.tracks(sort_order, created_at);

alter table public.tracks enable row level security;

create policy "tracks public read"   on public.tracks for select using (true);
create policy "admins insert tracks" on public.tracks for insert with check (public.is_admin());
create policy "admins update tracks" on public.tracks for update using (public.is_admin()) with check (public.is_admin());
create policy "admins delete tracks" on public.tracks for delete using (public.is_admin());

-- Storage bucket: public read so anyone can stream, admin-only write.
insert into storage.buckets (id, name, public)
values ('tracks', 'tracks', true)
on conflict (id) do update set public = true;

drop policy if exists "tracks bucket public read"   on storage.objects;
drop policy if exists "tracks bucket admin insert"  on storage.objects;
drop policy if exists "tracks bucket admin update"  on storage.objects;
drop policy if exists "tracks bucket admin delete"  on storage.objects;

create policy "tracks bucket public read" on storage.objects
  for select using (bucket_id = 'tracks');

create policy "tracks bucket admin insert" on storage.objects
  for insert with check (bucket_id = 'tracks' and public.is_admin());

create policy "tracks bucket admin update" on storage.objects
  for update using (bucket_id = 'tracks' and public.is_admin())
              with check (bucket_id = 'tracks' and public.is_admin());

create policy "tracks bucket admin delete" on storage.objects
  for delete using (bucket_id = 'tracks' and public.is_admin());

alter publication supabase_realtime add table public.tracks;
