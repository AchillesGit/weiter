import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {cloud} from './cloud';
import {validState,type State} from './domain';
import {prepareCloudState,SnapshotQueue,SyncConflict,stateFingerprint,type RemoteState} from './stateSync';

const LOCAL_KEY='weiter-state-v1';
function safeStore(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* The app separately reports a full local store. */}}
function backupStates():State[]{
 return ['weiter-before-cloud','weiter-before-import'].flatMap(key=>{
  try {const value=JSON.parse(localStorage.getItem(key)??'null');return validState(value)?[value]:[];}catch{return [];}
 });
}

export function useTrainingSync(userId:string|undefined,state:State|undefined,setState:Dispatch<SetStateAction<State|undefined>>,onMessage:(message:string)=>void) {
 const [syncLabel,setSyncLabel]=useState('Nur lokal gespeichert – bitte anmelden');
 const [syncBusy,setSyncBusy]=useState(false);
 const latest=useRef(state);latest.current=state;
 const message=useRef(onMessage);message.current=onMessage;
 const queue=useRef<SnapshotQueue|undefined>(undefined);
 const manual=useRef<()=>Promise<void>>(async()=>{});
 const previous=useRef<State|undefined>(undefined);

 useEffect(()=>{
  let active=true,loading=false,ready=false,loadWarning=false;
  queue.current?.stop();queue.current=undefined;
  if(!userId){setSyncLabel('Nur lokal gespeichert – bitte anmelden');setSyncBusy(false);manual.current=async()=>{};return;}
  const revisionKey=`weiter-revision-${userId}`,savedKey=`weiter-synced-${userId}`;
  const update=(label:string,busy=false)=>{if(active){setSyncLabel(label);setSyncBusy(busy);}};
  const conflictLabel='Cloud-Konflikt – beide Stände erhalten. Unter Mehr synchronisieren.';
  async function bootstrap(preferCloud=false) {
   if(loading||!active)return;
   loading=true;update('Cloud-Stand wird geprüft …',true);
   try {
    const [seedResult,remoteResult]=await Promise.all([
     cloud.from('training_seed').select('plan,archive').eq('id',true).single(),
     cloud.from('training_state').select('data,revision').eq('user_id',userId!).maybeSingle()
    ]);
    if(seedResult.error)throw seedResult.error;
    if(remoteResult.error)throw remoteResult.error;
    if(!active)return;
    const remote=remoteResult.data as RemoteState|null;
    const prepared=prepareCloudState(latest.current,remote,seedResult.data,Number(localStorage.getItem(revisionKey)??0),localStorage.getItem(savedKey),backupStates(),preferCloud);
    if(prepared.conflict&&latest.current)safeStore(`weiter-conflict-${Date.now()}`,JSON.stringify(latest.current));
    const writer=new SnapshotQueue(remote?.revision??0,remote?stateFingerprint(remote.data):null,async(snapshot,expected)=>{
     if(!active)throw Error('Sitzung beendet');
     const {activityImportOnly:_,...data}=snapshot;
     const revision=expected+1,payload={user_id:userId!,data,revision,updated_at:new Date().toISOString()};
     const result=expected>0
      ?await cloud.from('training_state').update(payload).eq('user_id',userId!).eq('revision',expected).select('revision').maybeSingle()
      :await cloud.from('training_state').insert(payload).select('revision').maybeSingle();
     if(result.error){if(result.error.code==='23505'||result.error.code==='PGRST116')throw new SyncConflict();throw result.error;}
     if(!result.data)throw new SyncConflict();
     return result.data.revision;
    },status=>{
     if(status==='saving')update('Wird in der Cloud gesichert …',true);
     if(status==='saved')update('In der Cloud gesichert');
     if(status==='retry')update(navigator.onLine?'Cloud-Sicherung ausstehend – erneuter Versuch folgt.':'Offline – lokal gespeichert. Cloud-Sicherung folgt.');
     if(status==='conflict')update(conflictLabel);
    },(snapshot,revision)=>{
     safeStore(revisionKey,String(revision));safeStore(savedKey,stateFingerprint(snapshot));
    });
    writer.blocked=prepared.conflict;
    queue.current?.stop();queue.current=writer;ready=true;
    if(prepared.conflict)update(conflictLabel);
    else {
     safeStore(revisionKey,String(remote?.revision??0));
     if(writer.isSaved(prepared.state))safeStore(savedKey,stateFingerprint(prepared.state));
     update(writer.isSaved(prepared.state)?'In der Cloud gesichert':'Cloud-Sicherung ausstehend …');
    }
    latest.current=prepared.state;setState(prepared.state);
   } catch {
    update(navigator.onLine?'Cloud nicht erreichbar – lokal gespeichert, erneuter Versuch folgt.':'Offline – lokal gespeichert. Cloud-Sicherung folgt.');
    if(active&&!loadWarning){message.current('Cloud-Sicherung derzeit nicht erreichbar. Dein lokaler Stand bleibt erhalten; die App versucht es erneut.');loadWarning=true;}
   } finally {loading=false;}
  }
  const flush=()=>{
   if(!active)return;
   if(latest.current)safeStore(LOCAL_KEY,JSON.stringify(latest.current));
   if(!ready){void bootstrap();return;}
   if(latest.current)void queue.current?.enqueue(latest.current);
  };
  manual.current=async()=>{
   if(queue.current?.blocked){
    if(window.confirm('Der Cloud-Stand wurde auf einem anderen Gerät geändert. Diesen laden? Dein lokaler Stand wird vorher als Sicherung im Browser behalten.')){
     if(latest.current)safeStore(`weiter-conflict-${Date.now()}`,JSON.stringify(latest.current));
     await bootstrap(true);
    }
   }else if(!ready)await bootstrap();
   else if(latest.current)await queue.current?.enqueue(latest.current);
  };
  const hidden=()=>{if(document.visibilityState==='hidden')flush();};
  window.addEventListener('online',flush);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hidden);
  const retry=window.setInterval(flush,10000);
  void bootstrap();
  return ()=>{active=false;queue.current?.stop();queue.current=undefined;window.clearInterval(retry);window.removeEventListener('online',flush);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden);};
 },[userId,setState]);

 useEffect(()=>{
  const before=previous.current;previous.current=state;
  const writer=queue.current;
  if(!userId||!state||!writer||writer.blocked||writer.isSaved(state))return;
  setSyncLabel(navigator.onLine?'Cloud-Sicherung ausstehend …':'Offline – lokal gespeichert. Cloud-Sicherung folgt.');
  const finished=state.workouts.some(w=>w.finishedAt&&!before?.workouts.find(old=>old.id===w.id)?.finishedAt);
  const timer=window.setTimeout(()=>{if(latest.current)void writer.enqueue(latest.current);},finished?0:800);
  return ()=>window.clearTimeout(timer);
 },[state,userId]);
 return {syncLabel,syncBusy,sync:()=>manual.current()};
}
