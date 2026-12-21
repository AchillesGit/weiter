import {test} from 'node:test';
import assert from 'node:assert/strict';
import plan from './demo-plan.json';
import {initial,startWorkout,logSet,finishWorkout,lastPoint,skipExercise,remaining,timeline,pointLabel,type Exercise} from './domain';

test('historical phases precede current weeks without affecting training defaults or workouts',()=>{
 let s=initial(plan as Exercise[]);
 const old:Exercise={...s.plan[0],id:'old-squat',day:1,currentExerciseId:'d1-e1',history:[{week:1,reps:5,weight:10,phase:'5-day',sourceDay:1}]};
 s={...s,archive:[old]};s=startWorkout(s);s=logSet(s,12,25);
 const points=timeline(s,'d1-e1');assert.equal(points.length,8);assert.equal(points[0].phase,'5-day');assert.equal(points[1].phase,'4-day');assert.equal(points.at(-1)?.phase,'app');
 assert.equal(s.plan.length,28);assert.equal(s.nextDay,1);assert.equal(lastPoint(initial(plan as Exercise[]),'d1-e1')?.weight,20);
 assert.equal(pointLabel(points[0]),'5er · W1');assert.equal(pointLabel(points[1]),'4er · W1');
});
test('archive-only replacement with reps-only data is visible without inventing a weight',()=>{
 const s=initial(plan as Exercise[]);s.archive=[{...s.plan[0],id:'old-bodyweight',day:5,history:[{week:9,reps:10,phase:'5-day'}]}];
 const points=timeline(s,'old-bodyweight');assert.equal(points.length,1);assert.equal(points[0].weight,undefined);assert.equal(points[0].reps,10);
 assert.equal(timeline(s,'d1-e1').length,6);assert.equal(startWorkout(s).workouts[0].order.length,7);
});
test('fixture keeps training-day positions separate',()=>{const s=initial(plan as Exercise[]);assert.equal(s.plan.length,28);assert.equal(s.plan.reduce((n,e)=>n+e.history.length,0),168);assert.equal(lastPoint(s,'d1-e6')?.weight,20);assert.equal(lastPoint(s,'d3-e1')?.weight,20);});
test('only first set is logged, all three start a pause, next exercise follows third',()=>{let s=startWorkout(initial(plan as Exercise[]));const id=s.activeId!;s=logSet(s,12,97.5,1000);assert.equal(s.workouts[0].entries['d1-e1'].weight,97.5);assert.equal(s.timer?.end,121000);s=logSet(s,8,90,2000);s=logSet(s,7,85,3000);assert.equal(s.workouts[0].entries['d1-e1'].reps,12);assert.equal(s.workouts[0].current,'d1-e2');assert.equal(s.activeId,id);assert.equal(timeline(s,'d1-e1').length,7);});
test('deferred exercise stays open; skipping adds no invented performance',()=>{let s=startWorkout(initial(plan as Exercise[]));s=skipExercise(s,true);assert.equal(s.workouts[0].current,'d1-e2');assert.equal(s.workouts[0].order.at(-1),'d1-e1');s=skipExercise(s,false);assert.equal(s.workouts[0].entries['d1-e2'].status,'skipped');assert.equal(timeline(s,'d1-e2').length,6);});
test('finishing advances independent of calendar, start cannot duplicate active session',()=>{let s=initial(plan as Exercise[]);for(let i=1;i<=4;i++){s=startWorkout(s);assert.equal(startWorkout(s).workouts.length,i);s=finishWorkout(s);assert.equal(s.nextDay,i%4+1);assert.equal(s.activeId,undefined);}});
test('timer uses absolute deadline, even after backgrounding',()=>{assert.equal(remaining(120000,30000),90);assert.equal(remaining(120000,500000),0);});
test('invalid inputs never change data',()=>{const s=startWorkout(initial(plan as Exercise[]));assert.throws(()=>logSet(s,NaN,95));assert.throws(()=>logSet(s,10,-1));assert.throws(()=>logSet(s,1.5,95));assert.equal(s.workouts[0].entries['d1-e1'].setsDone,0);});
