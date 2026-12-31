import {SyncFailures} from './syncFailures';
import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {cloud} from './cloud';
import {validState,type State} from './domain';
import {prepareCloudState,saveSnapshot,SnapshotQueue,stateFingerprint,type RemoteState} from './stateSync';

const LOCAL_KEY='weiter-state-v1';
function safeStore(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* The app separately reports a full local store. */}}
function backupStates():State[]{
 return ['weiter-before-cloud','weiter-before-import'].flatMap(key=>{
  try {const value=JSON.parse(localStorage.getItem(key)??'null');return validState(value)?[value]:[];}catch{return [];}
 });
}

export function useTrainingSync(userId:string|undefined,state:State|undefined,setState:Dispatch<SetStateAction<State|undefined>>) {
 const [syncWarning,setSyncWarning]=useState<string>();
 const [syncBusy,setSyncBusy]=useState(false);
 const latest=useRef(state);latest.current=state;
 const queue=useRef<SnapshotQueue|undefined>(undefined);
 const manual=useRef<()=>Promise<void>>(async()=>{});
 const previous=useRef<State|undefined>(undefined);

 useEffect(()=>{
  let active=true,loading=false,ready=false;
  const failures=new SyncFailures();
  setSyncWarning(undefined);
  queue.current?.stop();queue.current=undefined;
  if(!userId){setSyncWarning(undefined);setSyncBusy(false);manual.current=async()=>{};return;}
  const revisionKey=`weiter-revision-${userId}`,savedKey=`weiter-synced-${userId}`;
  const update=(busy=false,warning?:string)=>{if(active){if(warning)setSyncWarning(warning);setSyncBusy(busy);}};
  const clearWarning=()=>{failures.reset();if(active)setSyncWarning(undefined);};
  const failedAttempt=()=>update(false,failures.failed()?'Cloud-Sicherung ausstehend – lokal gespeichert. Erneuter Versuch folgt.':undefined);
  const conflictLabel='Cloud-Sicherung ausstehend. Dein Stand bleibt lokal erhalten. Unter Mehr synchronisieren.';
  const backupCloud=(remote:RemoteState)=>{
   const key=`weiter-cloud-backups-${userId}`;
   const backups=JSON.parse(localStorage.getItem(key)??'[]') as RemoteState[];
   localStorage.setItem(key,JSON.stringify([remote,...backups.filter(b=>b.revision!==remote.revision)].slice(0,3)));
  };
  async function bootstrap(preferLocal=false) {
   if(loading||!active)return;
   loading=true;update(true);
   try {
    const [seedResult,remoteResult]=await Promise.all([
     cloud.from('training_seed').select('plan,archive').eq('id',true).single(),
     cloud.from('training_state').select('data,revision').eq('user_id',userId!).maybeSingle()
    ]);
    if(seedResult.error)throw seedResult.error;
    if(remoteResult.error)throw remoteResult.error;
    if(!active)return;
    const remote=remoteResult.data as RemoteState|null;
    const prepared=prepareCloudState(latest.current,remote,seedResult.data,Number(localStorage.getItem(revisionKey)??0),localStorage.getItem(savedKey),backupStates(),false,preferLocal);
    if(remote&&stateFingerprint(prepared.state)!==stateFingerprint(remote.data))backupCloud(remote);
    if(prepared.conflict&&latest.current)safeStore(`weiter-conflict-${Date.now()}`,JSON.stringify(latest.current));
    const writer=new SnapshotQueue(remote?.revision??0,remote?stateFingerprint(remote.data):null,async(snapshot,expected)=>{
     if(!active)throw Error('Sitzung beendet');
     const {activityImportOnly:_,...data}=snapshot;
     return saveSnapshot(data,expected,async()=>{
      const result=await cloud.from('training_state').select('data,revision').eq('user_id',userId!).maybeSingle();
      if(result.error)throw result.error;
      return result.data as RemoteState|null;
     },async(data,current)=>{
      if(!active)throw Error('Sitzung beendet');
      const revision=current+1,payload={user_id:userId!,data,revision,updated_at:new Date().toISOString()};
      const result=current>0
       ?await cloud.from('training_state').update(payload).eq('user_id',userId!).eq('revision',current).select('revision').maybeSingle()
       :await cloud.from('training_state').insert(payload).select('revision').maybeSingle();
      if(result.error){if(result.error.code==='23505'||result.error.code==='PGRST116')return null;throw result.error;}
      return result.data?.revision??null;
     },backupCloud);
    },status=>{
     if(status==='saving')update(true);
     if(status==='saved'){clearWarning();update();}
     if(status==='retry')failedAttempt();
     if(status==='conflict')update(false,conflictLabel);
    },(snapshot,revision)=>{
     safeStore(revisionKey,String(revision));safeStore(savedKey,stateFingerprint(snapshot));
    });
    writer.blocked=prepared.conflict;
    queue.current?.stop();queue.current=writer;ready=true;
    if(prepared.conflict)update(false,conflictLabel);
    else {
     clearWarning();
     safeStore(revisionKey,String(remote?.revision??0));
     if(writer.isSaved(prepared.state))safeStore(savedKey,stateFingerprint(prepared.state));
     if(writer.isSaved(prepared.state))clearWarning();
     update();
    }
    latest.current=prepared.state;setState(prepared.state);
   } catch {
    failedAttempt();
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
    if(window.confirm('Deinen Stand auf diesem Gerät in die Cloud übernehmen? Der bisherige Cloud-Stand wird vorher als Sicherung in diesem Browser behalten.')){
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
  const finished=state.workouts.some(w=>w.finishedAt&&!before?.workouts.find(old=>old.id===w.id)?.finishedAt);
  const timer=window.setTimeout(()=>{if(latest.current)void writer.enqueue(latest.current);},finished?0:800);
  return ()=>window.clearTimeout(timer);
 },[state,userId]);
 return {syncWarning,syncBusy,sync:()=>manual.current()};
}
