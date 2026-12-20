-- Easy Accounting: initial authentication and per-user backup foundation
-- Run this script once in Supabase SQL Editor as the project owner.
-- Never place a service_role/secret key in the mobile or web application.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('admin', 'user')),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.is_active = true
      and (p.expires_at is null or p.expires_at > now())
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.is_active = true
      and (p.expires_at is null or p.expires_at > now())
  );
$$;

create table if not exists public.user_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_backups enable row level security;

drop policy if exists "Users can read own profile or admins can read all" on public.profiles;
create policy "Users can read own profile or admins can read all"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Users can read own backup while active" on public.user_backups;
create policy "Users can read own backup while active"
  on public.user_backups for select to authenticated
  using (user_id = auth.uid() and public.is_active_user());

drop policy if exists "Users can create own backup while active" on public.user_backups;
create policy "Users can create own backup while active"
  on public.user_backups for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_user());

drop policy if exists "Users can update own backup while active" on public.user_backups;
create policy "Users can update own backup while active"
  on public.user_backups for update to authenticated
  using (user_id = auth.uid() and public.is_active_user())
  with check (user_id = auth.uid() and public.is_active_user());

drop policy if exists "Users can delete own backup while active" on public.user_backups;
create policy "Users can delete own backup while active"
  on public.user_backups for delete to authenticated
  using (user_id = auth.uid() and public.is_active_user());

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.user_backups to authenticated;

-- After the administrator has signed up and confirmed the email, run this
-- separately to promote ONLY the designated owner account:
-- update public.profiles
-- set role = 'admin', updated_at = now()
-- where lower(email) = lower('firoozahmadee@gmail.com');
