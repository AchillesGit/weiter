select cron.schedule('weiter-rest-dispatch','5 seconds',$job$
select net.http_post(
 url:='https://htziqaxhhlcihknmjxzo.supabase.co/functions/v1/dispatch-rest-alarms',
 headers:=jsonb_build_object('Content-Type','application/json','x-dispatch-token',(select decrypted_secret from vault.decrypted_secrets where name='weiter_dispatch_token')),
 body:='{}'::jsonb
) where exists(select 1 from public.rest_alarms where state='pending' and ends_at<=now() and ends_at>now()-interval '30 seconds' and attempts<3)
 or exists(select 1 from public.inactivity_alarms where state='pending' and ends_at<=now() and ends_at>now()-interval '30 seconds' and attempts<3);
$job$);
