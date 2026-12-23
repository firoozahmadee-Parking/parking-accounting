-- One active app installation session per account.
create table if not exists public.active_device_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.active_device_sessions enable row level security;
revoke all on public.active_device_sessions from anon, authenticated;
