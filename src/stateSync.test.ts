import {test} from 'node:test';
import assert from 'node:assert/strict';
import plan from './demo-plan.json';
import {activitySessions,finishWorkout,initial,logSet,mergeActivityImports,recoverWorkoutBackups,startWorkout,toggleCardio,validState,type Exercise,type State} from './domain';
import {advancesCloud,prepareCloudState,saveSnapshot,SnapshotQueue,SyncConflict} from './stateSync';
const seed={plan:plan as Exercise[],archive:[]};
const markers=[{id:'padel',date:'2026-12-22',kind:'cardio' as const},{id:'reported',date:'2026-12-22',kind:'strength' as const,estimated:true}];
const base=()=>initial(seed.plan);

test('activity imports preserve performance, deduplicate dates and can be removed without returning on reload',()=>{
 let state=finishWorkout(logSet(startWorkout(base()),10,25));
 state.workouts[0].startedAt='2026-12-22T12:00:00Z';
 state.cardio=[{id:'manual',date:'2026-12-22'}];
 const original=structuredClone(state.workouts);
 state=mergeActivityImports(state,markers);
 assert.deepEqual(state.workouts,original);assert.equal(activitySessions(state).filter(s=>s.date.getDate()===22).length,2);
 assert.equal(validState(JSON.parse(JSON.stringify(state))),true);
 state=toggleCardio(state,'2026-12-22',new Date('2026-12-27T12:00:00'));
 state=mergeActivityImports(JSON.parse(JSON.stringify(state)),markers);
 assert.equal(activitySessions(state).filter(s=>s.kind==='cardio').length,0);
 assert.deepEqual(state.dismissedActivityImports,['padel']);
 state=toggleCardio(state,'2026-12-22',new Date('2026-12-27T12:00:00'));
 assert.equal(activitySessions(state).filter(s=>s.kind==='cardio').length,1);
 assert.equal(state.activityImports?.length,2);
 assert.throws(()=>mergeActivityImports(state,[{id:'bad',date:'2026-02-30',kind:'cardio'}]));
 assert.equal(validState({...base(),activityImports:[{id:'bad',date:'2026-02-30',kind:'cardio'}]}),false);
});

test('a report creates only a calendar mark, never fabricated weights, reps or sets',()=>{
 const state=mergeActivityImports(base(),markers);
 assert.equal(state.workouts.length,0);assert.equal(state.plan,seed.plan);
 assert.deepEqual(activitySessions(state).map(s=>s.kind),['cardio','strength']);
 assert.equal(activitySessions(state)[1].day,0);
});

test('local recovery restores only completed backups on reported days, preserving the active workout',()=>{
 let backup=finishWorkout(logSet(startWorkout(base()),11,32.5));backup.workouts[0].startedAt='2026-12-22T12:00:00Z';
 const unrelated=structuredClone(backup.workouts[0]);unrelated.id='unrelated';unrelated.startedAt='2026-12-20T12:00:00Z';backup.workouts.push(unrelated);
 let local=startWorkout(mergeActivityImports(base(),markers));const activeId=local.activeId;
 const recovered=recoverWorkoutBackups(local,[backup,backup]);
 assert.equal(recovered.workouts.length,2);assert.equal(recovered.activeId,activeId);
 assert.deepEqual(recovered.workouts.find(w=>w.id===backup.workouts[0].id),backup.workouts[0]);
 assert.equal(recovered.workouts.find(w=>w.id===unrelated.id),undefined);assert.equal(local.workouts.length,1);
 assert.equal(activitySessions(recovered).filter(s=>s.kind==='strength').length,1);
});

test('import-only cloud bootstrap never replaces existing local workouts or timer',()=>{
 const local=logSet(startWorkout(base()),10,25);
 const remote={revision:1,data:{...base(),activityImports:markers,activityImportOnly:true}};
 const prepared=prepareCloudState(local,remote,seed,0,null);
 assert.equal(prepared.conflict,false);assert.deepEqual(prepared.state.workouts,local.workouts);
 assert.deepEqual(prepared.state.timer,local.timer);assert.equal(prepared.state.activeId,local.activeId);
 assert.equal(prepared.state.activityImportOnly,undefined);assert.equal(prepared.state.activityImports?.length,2);
});

test('a fresh installation restores the real cloud state, while dirty-device conflicts preserve both copies',()=>{
 const remote={revision:4,data:finishWorkout(logSet(startWorkout(base()),10,30))};
 assert.deepEqual(prepareCloudState(undefined,remote,seed,0,null).state.workouts,remote.data.workouts);
 assert.deepEqual(prepareCloudState(base(),remote,seed,0,null).state.workouts,remote.data.workouts);
 const local=logSet(startWorkout(base()),12,40);
 const conflict=prepareCloudState(local,remote,seed,3,JSON.stringify(base()));
 assert.equal(conflict.conflict,true);assert.deepEqual(conflict.state.workouts,local.workouts);
 assert.deepEqual(prepareCloudState(local,remote,seed,3,JSON.stringify(local)).state.workouts,remote.data.workouts);
 assert.deepEqual(prepareCloudState(local,remote,seed,3,null,[],true).state.workouts,remote.data.workouts);
 assert.deepEqual(prepareCloudState(local,remote,seed,4,null).state.workouts,local.workouts);
});

test('snapshot writes serialize revisions and save completion even when the previous set is still in flight',async()=>{
 let release!:()=>void;
 const first=new Promise<void>(resolve=>{release=resolve;});const writes:{state:State;revision:number}[]=[];
 const queue=new SnapshotQueue(1,null,async(state,revision)=>{writes.push({state,revision});if(writes.length===1)await first;return revision+1;},()=>{},()=>{});
 const set=logSet(startWorkout(base()),10,25);const finished=finishWorkout(set);
 const saving=queue.enqueue(set);await Promise.resolve();
 void queue.enqueue(finished);assert.equal(writes.length,1);release();await saving;
 assert.equal(writes.length,2);assert.equal(writes[1].revision,2);assert.ok(writes[1].state.workouts[0].finishedAt);
 assert.equal(queue.revision,3);assert.equal(queue.isSaved(finished),true);
 await queue.enqueue(finished);assert.equal(writes.length,2);
});

test('failed saves retain the latest state for retry, and revision conflicts never overwrite the cloud',async()=>{
 const statuses:string[]=[];let calls=0;
 const state=logSet(startWorkout(base()),10,25);
 const queue=new SnapshotQueue(2,null,async(_,revision)=>{if(++calls===1)throw Error('offline');return revision+1;},s=>statuses.push(s),()=>{});
 await queue.enqueue(state);assert.equal(queue.isSaved(state),false);assert.equal(queue.revision,2);
 await queue.enqueue(finishWorkout(state));assert.equal(queue.revision,3);assert.deepEqual(statuses,['saving','retry','saving','saved']);
 let conflicts=0;const blocked=new SnapshotQueue(1,null,async()=>{conflicts++;throw new SyncConflict();},()=>{},()=>{});
 await blocked.enqueue(state);await blocked.enqueue(finishWorkout(state));assert.equal(conflicts,1);assert.equal(blocked.blocked,true);
});

test('an acknowledged remote snapshot with reordered JSON keys is not mistaken for a dirty conflict',()=>{
 const local=logSet(startWorkout(base()),10,25);
 const remoteData=JSON.parse(JSON.stringify(local,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).reverse().map(key=>[key,value[key]])):value));
 assert.notEqual(JSON.stringify(local),JSON.stringify(remoteData));
 const prepared=prepareCloudState(local,{revision:5,data:remoteData},seed,4,null);
 assert.equal(prepared.conflict,false);assert.deepEqual(prepared.state.workouts,local.workouts);
});

test('legacy Chrome data can safely join a workoutless recovery backup already opened by a fresh home-screen app',()=>{
 const local=logSet(startWorkout(base()),10,25);local.cardio=[{id:'local-cardio',date:'2026-12-22'}];
 const remote={revision:2,data:{...base(),activityImports:markers,cardio:[{id:'cloud-cardio',date:'2026-12-24'}],dismissedActivityImports:['padel']}};
 const prepared=prepareCloudState(local,remote,seed,0,null);
 assert.equal(prepared.conflict,false);assert.deepEqual(prepared.state.workouts,local.workouts);
 assert.equal(prepared.state.activeId,local.activeId);assert.equal(prepared.state.cardio?.length,2);
 assert.deepEqual(prepared.state.dismissedActivityImports,['padel']);
 // The special adoption applies only to a device without any prior cloud revision.
 assert.equal(prepareCloudState(local,remote,seed,1,null).conflict,true);
});

test('known phone keeps completed local progress after losing an upload acknowledgement',()=>{
 const cloud=logSet(startWorkout(base()),10,25);
 const local=finishWorkout(logSet(cloud,10,25));
 const prepared=prepareCloudState(local,{revision:10,data:cloud},seed,9,null);
 assert.equal(prepared.conflict,false);
 assert.deepEqual(prepared.state.workouts,local.workouts);
 assert.equal(prepared.state.activeId,undefined);
 assert.equal(prepareCloudState(local,{revision:10,data:cloud},seed,0,null).conflict,true);
});

test('an accepted upload with a lost response is acknowledged without another write',async()=>{
 const local=logSet(startWorkout(base()),10,25);
 const revision=await saveSnapshot(local,9,async()=>({data:local,revision:10}),async()=>{assert.fail('duplicate upload');},()=>{assert.fail('unnecessary backup');});
 assert.equal(revision,10);
});

test('local completion retries against an advanced cloud revision after backing it up',async()=>{
 const cloud=logSet(startWorkout(base()),10,25),local=finishWorkout(cloud);
 const events:string[]=[];
 const revision=await saveSnapshot(local,9,async()=>({data:cloud,revision:10}),async(snapshot,expected)=>{
  events.push('write');assert.equal(expected,10);assert.deepEqual(snapshot,local);return 11;
 },remote=>{events.push('backup');assert.deepEqual(remote.data,cloud);});
 assert.equal(revision,11);assert.deepEqual(events,['backup','write']);
});

test('old, empty and conflicting local snapshots cannot silently replace cloud progress',async()=>{
 const cloud=logSet(startWorkout(base()),10,25);
 const different=structuredClone(cloud);different.workouts[0].entries[cloud.workouts[0].current].weight=99;
 for(const local of [base(),startWorkout(base()),different]){
  await assert.rejects(saveSnapshot(local,9,async()=>({data:cloud,revision:10}),async()=>{assert.fail('unsafe overwrite');},()=>{}),SyncConflict);
 }
 assert.equal(advancesCloud(cloud,finishWorkout(cloud)),false);
});

test('concurrent revisions are reread and transport errors leave the save queued',async()=>{
 const local=finishWorkout(logSet(startWorkout(base()),10,25));
 const cloud={data:base(),revision:3};let writes=0,reads=0;
 assert.equal(await saveSnapshot(local,3,async()=>{reads++;return cloud;},async()=>++writes===1?null:4,()=>{}),4);
 assert.equal(reads,2);
 await assert.rejects(saveSnapshot(local,3,async()=>cloud,async()=>{throw Error('offline');},()=>{}),/offline/);
 await assert.rejects(saveSnapshot(local,2,async()=>cloud,async()=>{assert.fail('backup must finish first');},()=>{throw Error('storage full');}),/storage full/);
});
