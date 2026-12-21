create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create function private.allow_personal_signup() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if lower(new.email) <> 'owner@example.invalid' or new.email is null then raise exception 'Registration is closed'; end if;
 return new;
end; $$;
create trigger allow_personal_signup before insert on auth.users for each row execute function private.allow_personal_signup();
create table public.push_subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 subscription jsonb not null
);
create table public.rest_alarms (
 user_id uuid primary key references auth.users(id) on delete cascade,
 id uuid not null,
 ends_at timestamptz not null check(ends_at < now() + interval '15 minutes'),
 state text not null default 'pending' check(state in ('pending','sending','sent','failed')),
 attempts integer not null default 0,
 label text not null check(length(label) <= 200)
);
alter table public.push_subscriptions enable row level security;
alter table public.rest_alarms enable row level security;
revoke all on public.push_subscriptions, public.rest_alarms from anon, authenticated;
grant select,insert,update,delete on public.push_subscriptions, public.rest_alarms to authenticated;
create policy personal_push on public.push_subscriptions for all to authenticated
using ((select auth.uid())=user_id and (select auth.jwt()->>'email')='owner@example.invalid')
with check ((select auth.uid())=user_id and (select auth.jwt()->>'email')='owner@example.invalid');
create policy personal_alarm on public.rest_alarms for all to authenticated
using ((select auth.uid())=user_id and (select auth.jwt()->>'email')='owner@example.invalid')
with check ((select auth.uid())=user_id and (select auth.jwt()->>'email')='owner@example.invalid');
create function public.claim_rest_alarms() returns setof public.rest_alarms language sql security invoker set search_path='' as $$
 update public.rest_alarms set state='sending', attempts=attempts+1
 where user_id in (select user_id from public.rest_alarms where state='pending' and ends_at<=now() and ends_at>now()-interval '30 seconds' and attempts<3 for update skip locked limit 10)
 returning *;
$$;
revoke all on function public.claim_rest_alarms() from public,anon,authenticated;
grant execute on function public.claim_rest_alarms() to service_role;
grant all on public.push_subscriptions,public.rest_alarms to service_role;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
