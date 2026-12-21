import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.89.0';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
let settings;
async function config(){if(settings)return settings;const {data,error}=await db.rpc('read_push_settings');if(error||!data?.weiter_dispatch_token)throw Error('Missing configuration');settings=data;return data;}
Deno.serve(async(req)=>{
 if(req.method!=='POST'||!req.headers.get('x-dispatch-token'))return new Response('Unauthorized',{status:401});
 const cfg=await config();
 if(req.headers.get('x-dispatch-token')!==cfg.weiter_dispatch_token)return new Response('Unauthorized',{status:401});
 webpush.setVapidDetails('mailto:owner@example.invalid',cfg.weiter_vapid_public,cfg.weiter_vapid_private);
 const {data:alarms,error}=await db.rpc('claim_rest_alarms');
 if(error)return new Response('Queue error',{status:500});
 let sent=0;
 for(const alarm of alarms??[]){
  const {data:current}=await db.from('rest_alarms').select('id').eq('user_id',alarm.user_id).single();
  if(current?.id!==alarm.id)continue;
  const {data:sub}=await db.from('push_subscriptions').select('subscription').eq('user_id',alarm.user_id).single();
  if(!sub){await db.from('rest_alarms').update({state:'failed'}).eq('id',alarm.id);continue;}
  try{
   await webpush.sendNotification(sub.subscription,JSON.stringify({title:'Pause vorbei',body:'Bereit für den nächsten Satz.',alarmId:alarm.id}),{TTL:10,urgency:'high',timeout:5000});
   await db.from('rest_alarms').update({state:'sent'}).eq('id',alarm.id);sent++;
  }catch(e){
   if(e.statusCode===410||e.statusCode===404)await db.from('push_subscriptions').delete().eq('user_id',alarm.user_id);
   await db.from('rest_alarms').update({state:alarm.attempts<3?'pending':'failed'}).eq('id',alarm.id);
  }
 }
 return Response.json({sent});
});
