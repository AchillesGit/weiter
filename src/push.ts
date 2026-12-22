import {cloud} from './cloud';
const VAPID_PUBLIC_KEY="BPqIHdTJoTqhIfpETtfS82RLNrNdNF2gu22jEtiBGrj1gylUT80tUG4SVKDeGJd1odMmmyfM7R8Te7j8EvOJEHk";
export async function enablePush(userId:string){
 if(!('serviceWorker' in navigator)||!('PushManager' in window))throw Error('Push wird hier nicht unterstützt. Auf dem iPhone die App zuerst zum Home-Bildschirm hinzufügen.');
 const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Bitte Benachrichtigungen für die App erlauben.');
 await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);const reg=await navigator.serviceWorker.ready;
 const bytes=Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const subscription=await reg.pushManager.getSubscription()??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
 const {error}=await cloud.from('push_subscriptions').upsert({user_id:userId,subscription:subscription.toJSON()});if(error)throw error;
}
let queue=Promise.resolve();
export function updateAlarm(userId:string,timer?:{end:number;label:string}){
 const snapshot=timer?{...timer}:undefined;
 const task=queue.catch(()=>{}).then(async()=>{if(snapshot&&snapshot.end>Date.now()){
 const {error}=await cloud.from('rest_alarms').upsert({user_id:userId,id:crypto.randomUUID(),ends_at:new Date(snapshot.end).toISOString(),state:'pending',attempts:0,label:snapshot.label.slice(0,200)});if(error)throw error;
 }else{const {error}=await cloud.from('rest_alarms').delete().eq('user_id',userId);if(error)throw error;}});queue=task;return task;
}

let inactivityQueue=Promise.resolve();
export function updateInactivityAlarm(userId:string,alarm?:{end:number;label:string}){
 const snapshot=alarm?{...alarm}:undefined;
 const task=inactivityQueue.catch(()=>{}).then(async()=>{
  const result=snapshot&&snapshot.end>Date.now()
   ?await cloud.from('inactivity_alarms').upsert({user_id:userId,id:crypto.randomUUID(),ends_at:new Date(snapshot.end).toISOString(),state:'pending',attempts:0,label:snapshot.label})
   :await cloud.from('inactivity_alarms').delete().eq('user_id',userId);
  if(result.error)throw result.error;
 });inactivityQueue=task;return task;
}
