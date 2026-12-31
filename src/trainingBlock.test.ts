import {test} from 'node:test';
import assert from 'node:assert/strict';
import plan from './demo-plan.json';
import {allExercises,discardWorkout,editExercise,estimatedReps,finishWorkout,initial,lastPoint,logSet,rangeTimeline,startWorkout,timeline,validState,workoutExercises,workoutSummary,type Exercise,type State} from './domain';
import {focusPlan,returnToBase,startFocus,withTrainingBlock} from './trainingBlock';
import {advancesCloud,prepareCloudState,saveSnapshot,stateFingerprint,SyncConflict} from './stateSync';
import {SyncFailures} from './syncFailures';
const base=()=>initial(structuredClone(plan) as Exercise[]);
function complete(s:State,day=s.nextDay):State {
 s=startWorkout({...s,nextDay:day});
 return finishWorkout(logSet(s,12,25));
}
function offered():State {return complete(base(),4);}

test('legacy state starts with one shortened introductory cycle and does not recount history on restore',()=>{
 let s=base();
 s=complete(s,1);s=complete(s,2);s=complete(s,3);
 assert.equal(s.trainingBlock?.offer,false);assert.equal(s.trainingBlock?.initialPending,true);
 assert.deepEqual(withTrainingBlock(s),s);
 s=complete(s,4);
 assert.equal(s.trainingBlock?.offer,true);assert.equal(s.trainingBlock?.initialPending,false);
 assert.equal(s.trainingBlock?.cycles,0);assert.equal(validState(s),true);
 const restored=prepareCloudState(undefined,{revision:5,data:JSON.parse(JSON.stringify(s))},{plan:base().plan},0,null).state;
 assert.deepEqual(restored.trainingBlock,s.trainingBlock);
 assert.equal(startFocus(restored).trainingBlock?.phase,'focus');
 const active=startWorkout({...base(),nextDay:4});
 assert.equal(discardWorkout(active).trainingBlock?.offer,false);
 assert.equal(finishWorkout(active).trainingBlock?.offer,false);
 assert.equal(finishWorkout(complete(active,4)).trainingBlock?.offer,true);
});

test('focus keeps all seven positions and 21 sets per day, preserves rows and both curls, and prioritizes existing pulldowns',()=>{
 const s=offered(),original=structuredClone(s.plan),focused=startFocus(s);
 assert.deepEqual(s.plan,original);
 assert.equal(focused.plan.length,28);assert.deepEqual(focused.basePlan,original);
 for(const day of [1,2,3,4]){
  assert.equal(focused.plan.filter(e=>e.day===day).reduce((n,e)=>n+e.sets,0),21);
 }
 for(const id of ['d1-e7','d2-e6','d4-e3','d2-e5'])assert.deepEqual(focused.plan.find(e=>e.id===id)?.name,original.find(e=>e.id===id)?.name);
 assert.deepEqual(focused.plan.filter(e=>e.id.endsWith('-focus')).map(e=>[e.id,e.name]),[
  ['d3-e3-focus','Cable Lateral Raise'],['d3-e7-focus','Rope Crunches'],['d4-e4-focus','Machine Reverse Fly']
 ]);
 for(const replacement of focused.plan.filter(e=>e.id.endsWith('-focus'))){
  const source=original.find(e=>e.id===replacement.id.replace('-focus',''))!;
  assert.equal(replacement.rest,source.rest);assert.equal(replacement.weightKind,'machine');assert.deepEqual(replacement.history,[]);
 }
 assert.match(focused.plan.find(e=>e.day===1&&e.order===1)!.name,/pull.down/i);
 assert.deepEqual(returnToBase(focused).plan,original);
 assert.deepEqual(focusPlan(original),focused.plan);
});

test('active sessions block manual phase switches; six distinct-day cycles return to base and eight base cycles offer again',()=>{
 let s=startFocus(offered());
 let active=startWorkout(s);
 assert.equal(returnToBase(active),active);assert.equal(startFocus(active),active);
 s=complete(s,1);s=complete(s,1);s=complete(s,2);s=complete(s,3);
 assert.equal(s.trainingBlock?.cycles,0);assert.deepEqual(s.trainingBlock?.days,[1,2,3]);
 s=complete(s,4);assert.equal(s.trainingBlock?.cycles,1);
 for(let cycle=1;cycle<6;cycle++)for(const day of [1,2,3,4])s=complete(s,day);
 assert.equal(s.trainingBlock?.phase,'base');assert.equal(s.trainingBlock?.cycles,0);assert.equal(s.trainingBlock?.initialPending,false);
 for(let cycle=0;cycle<8;cycle++)for(const day of [1,2,3,4])s=complete(s,day);
 assert.equal(s.trainingBlock?.offer,true);assert.equal(s.trainingBlock?.cycles,8);
 assert.equal(startFocus(s).trainingBlock?.id,2);
});

test('replacement history, settings and workout snapshots survive return, export, cloud restore and another focus block',()=>{
 let s=startFocus(offered());
 s=startWorkout({...s,nextDay:4});
 const w=s.workouts.at(-1)!;w.current='d4-e4-focus';
 s=editExercise(s,'d4-e4-focus',{rest:100,name:'Machine Reverse Fly'});
 s=finishWorkout(logSet(s,14,40));
 const recorded=s.workouts.at(-1)!;
 s=returnToBase(s);
 assert.equal(workoutExercises(s,recorded).find(e=>e.id==='d4-e4-focus')?.rest,100);
 assert.equal(workoutSummary(s,recorded).sets,1);
 assert.equal(lastPoint(s,'d4-e4-focus')?.weight,40);
 const replacement=allExercises(s).find(e=>e.id==='d4-e4-focus')!;
 assert.equal(rangeTimeline(s,replacement).at(-1)?.reps,14);
 const json=JSON.parse(JSON.stringify(s));assert.equal(validState(json),true);
 s=prepareCloudState(undefined,{revision:9,data:json},{plan:base().plan},0,null).state;
 assert.deepEqual(s.trainingBlock,json.trainingBlock);assert.equal(lastPoint(s,replacement.id)?.weight,40);
 s=startFocus({...s,trainingBlock:{...s.trainingBlock!,offer:true}});
 assert.equal(s.plan.find(e=>e.id===replacement.id)?.rest,100);
 assert.equal(s.plan.find(e=>e.id===replacement.id)?.history.length,0);
 assert.equal(lastPoint(s,replacement.id)?.weight,40);
 assert.equal(timeline(s,'d4-e4').some(p=>p.weight===40),false);
});

test('first-set timeline updates at once, later sets add no points and discarding removes only the live point',()=>{
 let s=startWorkout(base());const ex=s.plan[0],before=rangeTimeline(s,ex).length;
 s=logSet(s,12,25);assert.equal(rangeTimeline(s,ex).length,before+1);
 s=logSet(s,10,20);assert.equal(rangeTimeline(s,ex).length,before+1);
 assert.equal(rangeTimeline(s,ex).at(-1)?.weight,25);
 assert.equal(rangeTimeline(discardWorkout(s),ex).length,before);
});

test('Epley hint estimates the next 2.5 kg step conservatively without changing inputs',()=>{
 const point={reps:12,weight:40};
 assert.equal(estimatedReps(point),9);assert.deepEqual(point,{reps:12,weight:40});
 assert.equal(estimatedReps({reps:10,weight:27.5}),6);
 for(const point of [{reps:10,weight:0},{reps:10},{reps:NaN,weight:40},{reps:10,weight:Infinity},{reps:1,weight:1}])assert.equal(estimatedReps(point),undefined);
});

test('malformed block data and missing focus base plans are rejected while old backups still load',()=>{
 assert.equal(validState(base()),true);
 const s=startFocus(offered());
 assert.equal(validState(s),true);assert.equal(validState({...s,basePlan:undefined}),false);
 for(const patch of [{days:[1,1]},{days:[5]},{cycles:-1},{phase:'unknown'},{initialPending:true},{id:NaN},{cycles:6}]){
  assert.equal(validState({...s,trainingBlock:{...s.trainingBlock,...patch}}),false);
 }
 assert.equal(validState({...s,focusPlan:[null]}),false);
 assert.equal(validState({...s,workouts:[{...s.workouts[0],exercises:[null]}]}),false);
});

test('cloud retries replay completion counters, retain snapshots, and still reject independent edits and manual switches',async()=>{
 let remote=startFocus(offered());
 let local=complete(remote,1);
 assert.equal(advancesCloud(local,remote),true);
 assert.equal(await saveSnapshot(local,3,async()=>({data:remote,revision:4}),async()=>5,()=>{}),5);
 const edited={...local,plan:local.plan.map((e,i)=>i===0?{...e,rest:75}:e)};
 assert.equal(advancesCloud(edited,remote),false);
 assert.equal(advancesCloud(returnToBase(remote),remote),false);
 assert.equal(advancesCloud(startFocus(offered()),offered()),false);
 for(let i=0;i<5;i++)for(const day of [1,2,3,4])remote=complete(remote,day);
 for(const day of [1,2,3])remote=complete(remote,day);
 local=complete(remote,4);
 assert.equal(local.trainingBlock?.phase,'base');assert.equal(advancesCloud(local,remote),true);
 const cloudRestored=prepareCloudState(local,{data:remote,revision:4},{plan:base().plan},3,stateFingerprint(remote));
 assert.equal(cloudRestored.conflict,false);assert.equal(cloudRestored.state.trainingBlock?.phase,'base');
 await assert.rejects(saveSnapshot(edited,3,async()=>({data:remote,revision:4}),async()=>5,()=>{}),SyncConflict);
});

test('backup warning waits for three actual failures and resets after recovery',()=>{
 const failures=new SyncFailures();
 assert.equal(failures.failed(),false);assert.equal(failures.failed(),false);
 assert.equal(failures.failed(),true);assert.equal(failures.failed(),true);
 failures.reset();assert.equal(failures.failed(),false);assert.equal(failures.failed(),false);
});
