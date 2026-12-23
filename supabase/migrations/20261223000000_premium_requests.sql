-- Manual premium upgrade requests with administrator-only approval.
alter table public.profiles
  add column if not exists subscription_plan text not null default 'free'
    check (subscription_plan in ('free','premium')),
  add column if not exists subscription_expires_at timestamptz;

create table if not exists public.premium_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_months integer not null check (requested_months in (1,6,12,9999)),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'AFN',
  payment_reference text not null,
  payment_note text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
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
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and approved_by is null
    and approved_at is null
  );

grant select, insert on public.premium_requests to authenticated;

-- Approval/rejection and subscription changes are intentionally performed only
-- by the premium-requests Edge Function using the server-side service-role key.
-- Never put the service-role key in the app.
