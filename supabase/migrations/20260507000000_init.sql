-- Todos app schema + RLS
-- Run via: supabase db reset (local) or supabase db push (linked)

create extension if not exists "uuid-ossp";

-- profiles: 1-1 with auth.users, holds streak data
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  streak_count int not null default 0,
  longest_streak int not null default 0,
  last_completion_date date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are public read" on public.profiles
  for select using (true);

create policy "users update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- todos. owner_id FKs to profiles (which mirrors auth.users) so PostgREST embeds work.
create table public.todos (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 280),
  description text,
  deadline timestamptz,
  priority smallint not null default 0 check (priority between 0 and 3),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index todos_owner_idx on public.todos(owner_id);
create index todos_position_idx on public.todos(position);
create index todos_priority_idx on public.todos(priority desc);
create index todos_deadline_idx on public.todos(deadline);

alter table public.todos enable row level security;

create policy "todos public read" on public.todos
  for select using (deleted_at is null);

create policy "owner inserts" on public.todos
  for insert with check (auth.uid() = owner_id);

create policy "owner updates" on public.todos
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "owner deletes" on public.todos
  for delete using (auth.uid() = owner_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger todos_touch before update on public.todos
  for each row execute procedure public.touch_updated_at();

-- per-user checks
create table public.todo_checks (
  todo_id uuid not null references public.todos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checked_at timestamptz not null default now(),
  primary key (todo_id, user_id)
);

create index todo_checks_user_idx on public.todo_checks(user_id);

alter table public.todo_checks enable row level security;

create policy "checks public read" on public.todo_checks
  for select using (true);

create policy "users insert own checks" on public.todo_checks
  for insert with check (auth.uid() = user_id);

create policy "users delete own checks" on public.todo_checks
  for delete using (auth.uid() = user_id);

-- badges
create table public.badges (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  earned_at timestamptz not null default now(),
  unique (user_id, kind)
);

alter table public.badges enable row level security;

create policy "badges public read" on public.badges
  for select using (true);

create policy "users insert own badges" on public.badges
  for insert with check (auth.uid() = user_id);

-- streak update on completion. Call from the client when a user checks a task.
create or replace function public.bump_streak(p_user uuid)
returns public.profiles
language plpgsql
security definer set search_path = public
as $$
declare
  prof public.profiles;
  today date := current_date;
begin
  update public.profiles
  set
    streak_count = case
      when last_completion_date = today then streak_count
      when last_completion_date = today - 1 then streak_count + 1
      else 1
    end,
    last_completion_date = today
  where id = p_user
  returning * into prof;

  update public.profiles
  set longest_streak = greatest(longest_streak, streak_count)
  where id = p_user
  returning * into prof;

  if prof.streak_count >= 3 then
    insert into public.badges(user_id, kind) values (p_user, 'spark_3') on conflict do nothing;
  end if;
  if prof.streak_count >= 7 then
    insert into public.badges(user_id, kind) values (p_user, 'blaze_7') on conflict do nothing;
  end if;
  if prof.streak_count >= 30 then
    insert into public.badges(user_id, kind) values (p_user, 'inferno_30') on conflict do nothing;
  end if;

  return prof;
end;
$$;

grant execute on function public.bump_streak(uuid) to authenticated;

-- realtime
alter publication supabase_realtime add table public.todos;
alter publication supabase_realtime add table public.todo_checks;
