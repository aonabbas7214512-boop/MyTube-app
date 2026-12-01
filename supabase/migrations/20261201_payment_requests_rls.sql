-- MyTube Payment Verification & Pro Plan RLS Migration
-- Run in Supabase SQL Editor to ensure authenticated/guest payment submissions,
-- admin approvals, receipt storage uploads, and user Pro plan sync work reliably.

-- 1. Storage bucket for payment screenshots (`receipts`)
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do update set public = true;

drop policy if exists "Allow public & authenticated receipt uploads" on storage.objects;
create policy "Allow public & authenticated receipt uploads"
on storage.objects
for insert
to anon, authenticated
with check (bucket_id = 'receipts');

drop policy if exists "Allow public & authenticated receipt reads" on storage.objects;
create policy "Allow public & authenticated receipt reads"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'receipts');

-- 2. payment_requests RLS policies
alter table public.payment_requests enable row level security;

drop policy if exists "Allow users to insert payment requests" on public.payment_requests;
create policy "Allow users to insert payment requests"
on public.payment_requests
for insert
to anon, authenticated
with check (
  status = 'pending'
  and (
    auth.uid() is null
    or user_id is null
    or auth.uid() = user_id
  )
);

drop policy if exists "Allow users to view own payment requests" on public.payment_requests;
create policy "Allow users to view own payment requests"
on public.payment_requests
for select
to authenticated
using (
  auth.uid() = user_id
  or lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
);

drop policy if exists "Allow admins full read on payment_requests" on public.payment_requests;
create policy "Allow admins full read on payment_requests"
on public.payment_requests
for select
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
);

drop policy if exists "Allow admins update on payment_requests" on public.payment_requests;
create policy "Allow admins update on payment_requests"
on public.payment_requests
for update
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
);

-- 3. profiles RLS policies for Pro activation & self-sync
alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "Users can upsert own profile" on public.profiles;
create policy "Users can upsert own profile"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Admins can select all profiles" on public.profiles;
create policy "Admins can select all profiles"
on public.profiles
for select
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
);

drop policy if exists "Admins can update all profiles" on public.profiles;
create policy "Admins can update all profiles"
on public.profiles
for update
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'aonabbas7214512@gmail.com'
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  )
);
