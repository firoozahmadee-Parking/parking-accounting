-- Release hardening for the existing Easy Accounting Supabase project.
-- Safe to apply to the existing profiles/user_backups tables; does not delete user data.

alter table public.profiles
  add column if not exists subscription_plan text not null default 'free',
  add column if not exists subscription_expires_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_subscription_plan_check'
  ) then
    alter table public.profiles
      add constraint profiles_subscription_plan_check
      check (subscription_plan in ('free', 'premium'));
  end if;
end $$;


-- Required by the already-written device-sessions Edge Function.
create table if not exists public.active_device_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.active_device_sessions enable row level security;
revoke all on table public.active_device_sessions from anon, authenticated;

-- Required by the already-written premium-requests Edge Function.
create table if not exists public.premium_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_months integer not null check (requested_months in (1, 6, 12, 9999)),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'AFN',
  payment_reference text not null,
  payment_note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists premium_requests_user_created_idx
  on public.premium_requests(user_id, created_at desc);
create index if not exists premium_requests_status_created_idx
  on public.premium_requests(status, created_at desc);
alter table public.premium_requests enable row level security;
drop policy if exists "Users can read own premium requests" on public.premium_requests;
create policy "Users can read own premium requests"
  on public.premium_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Users can submit own premium requests" on public.premium_requests;
create policy "Users can submit own premium requests"
  on public.premium_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and approved_by is null and approved_at is null);
revoke all on table public.premium_requests from anon;
grant select, insert on table public.premium_requests to authenticated;

-- Each user must have at most one cloud backup row for the app's upsert(user_id).
create unique index if not exists user_backups_user_id_uidx
  on public.user_backups(user_id);

alter table public.profiles enable row level security;
alter table public.user_backups enable row level security;

-- Remove unnecessary and dangerous table-level privileges. Keep the intended
-- authenticated profile read and per-user backup CRUD access.
revoke all on table public.profiles from anon;
revoke truncate, trigger, references on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;

revoke all on table public.user_backups from anon;
revoke truncate, trigger, references on table public.user_backups from authenticated;
grant select, insert, update, delete on table public.user_backups to authenticated;

-- These helper functions reveal only a boolean. They are used by authenticated
-- RLS policies, so public/anonymous execution is unnecessary.
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_user() to authenticated;

-- Automatically create a least-privilege profile for every new Auth signup.
-- A new account is always a normal user, never an administrator.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, email, full_name, role, is_active, created_at, updated_at
  ) values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'user',
    true,
    now(),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Do not add INSERT/UPDATE/DELETE policies to profiles for ordinary users.
-- Admin profile changes must continue to go through the server-side admin-users
-- Edge Function using the service-role key, never from the mobile client.
