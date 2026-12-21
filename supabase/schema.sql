create table public.training_seed (
 id boolean primary key default true check(id),
 plan jsonb not null,
 archive jsonb not null default '[]'::jsonb check (jsonb_typeof(archive) = 'array')
);
alter table public.training_seed enable row level security;
revoke all on public.training_seed from anon, authenticated;
grant select on public.training_seed to authenticated;
create policy owner_seed on public.training_seed for select to authenticated
using ((select auth.jwt()->>'email') = 'owner@example.invalid');
create table public.training_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null,
 revision integer not null default 1 check(revision > 0),
 updated_at timestamptz not null default now()
);
alter table public.training_state enable row level security;
revoke all on public.training_state from anon, authenticated;
grant select,insert,update on public.training_state to authenticated;
create policy owner_state_read on public.training_state for select to authenticated
using ((select auth.uid()) = user_id and (select auth.jwt()->>'email') = 'owner@example.invalid');
create policy owner_state_insert on public.training_state for insert to authenticated
with check ((select auth.uid()) = user_id and (select auth.jwt()->>'email') = 'owner@example.invalid');
create policy owner_state_update on public.training_state for update to authenticated
using ((select auth.uid()) = user_id and (select auth.jwt()->>'email') = 'owner@example.invalid')
with check ((select auth.uid()) = user_id and (select auth.jwt()->>'email') = 'owner@example.invalid');
