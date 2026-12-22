-- Additive migration. Apply before deploying the updated dispatcher/frontend.
begin;
create table public.inactivity_alarms (
 user_id uuid primary key references auth.users(id) on delete cascade,
 id uuid not null,
 ends_at timestamptz not null check(ends_at < now() + interval '16 minutes'),
 state text not null default 'pending' check(state in ('pending','sending','sent','failed')),
 attempts integer not null default 0,
 label text not null check(length(label) <= 200)
);
alter table public.inactivity_alarms enable row level security;
revoke all on public.inactivity_alarms from anon, authenticated;
grant select,insert,update,delete on public.inactivity_alarms to authenticated;
-- Reuse the personal-account policy already enforced on push_subscriptions.
create policy personal_inactivity on public.inactivity_alarms for all to authenticated
using ((select auth.uid())=user_id and exists(select 1 from public.push_subscriptions p where p.user_id=(select auth.uid())))
with check ((select auth.uid())=user_id and exists(select 1 from public.push_subscriptions p where p.user_id=(select auth.uid())));
create function public.claim_inactivity_alarms() returns setof public.inactivity_alarms language sql security invoker set search_path='' as $$
 update public.inactivity_alarms set state='sending', attempts=attempts+1
 where user_id in (select user_id from public.inactivity_alarms where state='pending' and ends_at<=now() and ends_at>now()-interval '30 seconds' and attempts<3 for update skip locked limit 10)
 returning *;
$$;
revoke all on function public.claim_inactivity_alarms() from public,anon,authenticated;
grant execute on function public.claim_inactivity_alarms() to service_role;
grant all on public.inactivity_alarms to service_role;
commit;
