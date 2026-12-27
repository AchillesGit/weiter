import {initial,mergeActivityImports,recoverWorkoutBackups,validState,withHistoryDates,type Exercise,type State} from './domain';

export type RemoteState={data:State;revision:number};
export class SyncConflict extends Error {}
export function stateFingerprint(state:State):string {
 return JSON.stringify(state,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
}
export function prepareCloudState(local:State|undefined,remote:RemoteState|null,seed:{plan:Exercise[];archive?:Exercise[]},knownRevision:number,lastSaved:string|null,backups:State[]=[],preferCloud=false) {
 if(remote&&!validState(remote.data))throw Error('Cloud-Datenformat nicht unterstützt.');
 const importOnly=!!(remote&&remote.data.workouts.length===0&&(remote.data.activityImportOnly===true||(knownRevision===0&&local?.workouts.length&&remote.data.activityImports?.length)));
 const emptyLocal=!!local&&!local.workouts.length&&!local.cardio?.length&&!local.activityImports?.length&&!local.dismissedActivityImports?.length;
 const conflict=!!(local&&!emptyLocal&&remote&&!importOnly&&knownRevision!==remote.revision&&lastSaved!==stateFingerprint(local)&&lastSaved!==JSON.stringify(local)&&stateFingerprint(local)!==stateFingerprint(remote.data)&&!preferCloud);
 let state=local??initial(seed.plan);
 if(remote&&!importOnly&&(!local||emptyLocal||preferCloud||(!conflict&&knownRevision!==remote.revision)))state=remote.data;
 state={...state,plan:withHistoryDates(state.plan,seed.plan),archive:seed.archive??state.archive};
 if(importOnly&&remote){
  const localDates=new Set((state.cardio??[]).map(c=>c.date));
  state={...state,cardio:[...(state.cardio??[]),...(remote.data.cardio??[]).filter(c=>!localDates.has(c.date))],dismissedActivityImports:[...new Set([...(state.dismissedActivityImports??[]),...(remote.data.dismissedActivityImports??[])])]};
 }
 state=mergeActivityImports(state,remote?.data.activityImports);
 const {activityImportOnly:_,...ready}=recoverWorkoutBackups(state,backups);
 return {state:ready as State,conflict};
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
