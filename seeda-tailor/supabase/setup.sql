-- Seeda Tailor private backup bucket and per-user access rules
-- Run this script in Supabase SQL Editor for the seeda-tailor project only.
insert into storage.buckets (id, name, public)
values ('seeda-backups', 'seeda-backups', false)
on conflict (id) do update set public = false;

drop policy if exists "Seeda users can read own backups" on storage.objects;
create policy "Seeda users can read own backups"
on storage.objects for select
to authenticated
using (bucket_id = 'seeda-backups' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Seeda users can upload own backups" on storage.objects;
create policy "Seeda users can upload own backups"
on storage.objects for insert
to authenticated
with check (bucket_id = 'seeda-backups' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Seeda users can update own backups" on storage.objects;
create policy "Seeda users can update own backups"
on storage.objects for update
to authenticated
using (bucket_id = 'seeda-backups' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'seeda-backups' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Seeda users can delete own backups" on storage.objects;
create policy "Seeda users can delete own backups"
on storage.objects for delete
to authenticated
using (bucket_id = 'seeda-backups' and (storage.foldername(name))[1] = auth.uid()::text);
