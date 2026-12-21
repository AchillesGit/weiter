create function private.read_push_settings() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null or (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'Service access only'; end if;
 return (select jsonb_object_agg(name,decrypted_secret) from vault.decrypted_secrets where name in ('weiter_dispatch_token','weiter_vapid_private','weiter_vapid_public'));
end; $$;
revoke all on function private.read_push_settings() from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.read_push_settings() to service_role;
create function public.read_push_settings() returns jsonb language sql security invoker set search_path='' as $$ select private.read_push_settings(); $$;
revoke all on function public.read_push_settings() from public, anon, authenticated;
grant execute on function public.read_push_settings() to service_role;
