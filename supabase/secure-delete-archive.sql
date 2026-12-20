-- Secure, append-only archive for user-requested full-data deletion.
-- Run once in Supabase SQL Editor. Archives are deliberately NOT linked with
-- ON DELETE CASCADE to auth.users, so deleting a login account does not erase them.

create table if not exists public.user_backup_archives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  payload jsonb not null,
  reason text not null default 'user_requested_full_data_deletion',
  created_at timestamptz not null default now()
);

create index if not exists user_backup_archives_user_created_idx
  on public.user_backup_archives (user_id, created_at desc);

alter table public.user_backup_archives enable row level security;

drop policy if exists "Users can read own archived backups" on public.user_backup_archives;
create policy "Users can read own archived backups"
  on public.user_backup_archives for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can create own archived backups" on public.user_backup_archives;
create policy "Users can create own archived backups"
  on public.user_backup_archives for insert to authenticated
  with check (user_id = auth.uid());

revoke all on public.user_backup_archives from anon;
revoke update, delete on public.user_backup_archives from authenticated;
grant select, insert on public.user_backup_archives to authenticated;
