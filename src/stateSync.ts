import {advanceTrainingBlock,withTrainingBlock} from './trainingBlock';
import {initial,mergeActivityImports,recoverWorkoutBackups,validState,withHistoryDates,type Exercise,type State} from './domain';

export type RemoteState={data:State;revision:number};
export class SyncConflict extends Error {}
export function stateFingerprint(state:unknown):string {
 return JSON.stringify(state,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
}
// A newer local snapshot may finish an upload whose acknowledgement was lost.
// Only adopt it automatically when every cloud workout and recorded set survives.
export function advancesCloud(local:State,remote:State):boolean {
 const stable=(s:State)=>{const {workouts,activeId,timer,nextDay,...rest}=s;return rest;};
 // Replay only deterministic completion counters. An independent plan edit or
 // manual block switch must still conflict, rather than disappear in a retry.
 let expected=withTrainingBlock(remote);
 for(const w of local.workouts){
  if(w.finishedAt&&!remote.workouts.find(old=>old.id===w.id)?.finishedAt){
   expected=advanceTrainingBlock({...expected,activeId:undefined},w);
  }
 }
 if(stateFingerprint(stable(withTrainingBlock(local)))!==stateFingerprint(stable(expected)))return false;
 return remote.workouts.every(old=>{
  const next=local.workouts.find(w=>w.id===old.id);
  if(!next||next.startedAt!==old.startedAt||next.day!==old.day)return false;
  if(old.finishedAt&&stateFingerprint(old)!==stateFingerprint(next))return false;
  return Object.entries(old.entries).every(([id,entry])=>{
   const newer=next.entries[id];
   return newer&&newer.setsDone>=entry.setsDone
    &&(entry.reps===undefined||newer.reps===entry.reps)
    &&(entry.weight===undefined||newer.weight===entry.weight)
    &&(entry.status!=='done'||newer.status==='done')
    &&(entry.status!=='skipped'||newer.status==='skipped');
  });
 });
}

export async function saveSnapshot(snapshot:State,expected:number,read:()=>Promise<RemoteState|null>,write:(state:State,revision:number)=>Promise<number|null>,backup:(remote:RemoteState)=>void):Promise<number> {
 for(let attempt=0;attempt<3;attempt++){
  const remote=await read();
  if(remote&&!validState(remote.data))throw Error('Cloud-Datenformat nicht unterstützt.');
  if(remote&&stateFingerprint(remote.data)===stateFingerprint(snapshot))return remote.revision;
  if((remote?.revision??0)!==expected){
   if(!remote||expected===0||!advancesCloud(snapshot,remote.data))throw new SyncConflict();
   backup(remote);expected=remote.revision;
  }
  const revision=await write(snapshot,expected);
  if(revision!==null)return revision;
 }
 throw Error('Cloud-Sicherung wird erneut versucht.');
}
export function prepareCloudState(local:State|undefined,remote:RemoteState|null,seed:{plan:Exercise[];archive?:Exercise[]},knownRevision:number,lastSaved:string|null,backups:State[]=[],preferCloud=false,preferLocal=false) {
 if(remote&&!validState(remote.data))throw Error('Cloud-Datenformat nicht unterstützt.');
 const importOnly=!!(remote&&remote.data.workouts.length===0&&(remote.data.activityImportOnly===true||(knownRevision===0&&local?.workouts.length&&remote.data.activityImports?.length)));
 const emptyLocal=!!local&&!local.workouts.length&&!local.cardio?.length&&!local.activityImports?.length&&!local.dismissedActivityImports?.length;
 const localAdvances=!!(local&&remote&&knownRevision>0&&advancesCloud(local,remote.data));
 const conflict=!!(local&&!emptyLocal&&remote&&!importOnly&&knownRevision!==remote.revision&&lastSaved!==stateFingerprint(local)&&lastSaved!==JSON.stringify(local)&&stateFingerprint(local)!==stateFingerprint(remote.data)&&!preferCloud&&!preferLocal&&!localAdvances);
 let state=local??initial(seed.plan);
 if(remote&&!importOnly&&!preferLocal&&(!local||emptyLocal||preferCloud||(!conflict&&!localAdvances&&knownRevision!==remote.revision)))state=remote.data;
 state={...state,plan:withHistoryDates(state.plan,seed.plan),basePlan:state.basePlan?withHistoryDates(state.basePlan,seed.plan):undefined,archive:seed.archive??state.archive};
 if(importOnly&&remote){
  const localDates=new Set((state.cardio??[]).map(c=>c.date));
  state={...state,cardio:[...(state.cardio??[]),...(remote.data.cardio??[]).filter(c=>!localDates.has(c.date))],dismissedActivityImports:[...new Set([...(state.dismissedActivityImports??[]),...(remote.data.dismissedActivityImports??[])])]};
 }
 state=mergeActivityImports(state,remote?.data.activityImports);
 const {activityImportOnly:_,...ready}=recoverWorkoutBackups(state,backups);
 return {state:withTrainingBlock(ready as State),conflict};
}

// One writer per signed-in session. New edits queue behind an in-flight snapshot.
export class SnapshotQueue {
 private latest?:State;
 private running?:Promise<void>;
 private saved:string|null;
 private stopped=false;
 private failed=false;
 blocked=false;
 constructor(public revision:number,lastSaved:string|null,private write:(state:State,revision:number)=>Promise<number>,private status:(status:'saving'|'saved'|'retry'|'conflict',error?:unknown)=>void,private committed:(state:State,revision:number)=>void) {this.saved=lastSaved;}
 isSaved(state:State){return this.saved===stateFingerprint(state);}
 stop(){this.stopped=true;}
 enqueue(state:State):Promise<void> {
  this.latest=structuredClone(state);
  if(this.stopped||this.blocked)return Promise.resolve();
  if(this.running)return this.running;
  this.failed=false;
  const task=Promise.resolve().then(()=>this.drain());
  this.running=task;
  void task.finally(()=>{if(this.running===task)this.running=undefined;if(!this.stopped&&!this.blocked&&!this.failed&&this.latest&&!this.isSaved(this.latest))void this.enqueue(this.latest);});
  return task;
 }
 private async drain() {
  while(!this.stopped&&this.latest&&!this.isSaved(this.latest)){
   const snapshot=this.latest;
   this.status('saving');
   try {
    const revision=await this.write(snapshot,this.revision);
    if(this.stopped)return;
    this.revision=revision;this.saved=stateFingerprint(snapshot);this.committed(snapshot,revision);
    this.status('saved');
   } catch(error) {
    if(this.stopped)return;
    this.failed=true;this.blocked=error instanceof SyncConflict;this.status(this.blocked?'conflict':'retry',error);return;
   }
  }
 }
}
