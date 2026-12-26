import {test} from 'node:test';
import assert from 'node:assert/strict';
import plan from './demo-plan.json';
import {activitySessions,withHistoryDates,observationDate,initial,startWorkout,logSet,finishWorkout,discardWorkout,lastPoint,skipExercise,remaining,timeline,pointLabel,historyGroups,rangeTimeline,rangeKey,type Exercise} from './domain';

test('discard removes only the active workout, its performance and timer; restarting keeps the day',()=>{
 let s=finishWorkout(logSet(startWorkout(initial(plan as Exercise[])),12,25));
 const completed=structuredClone(s.workouts[0]);
 s=logSet(startWorkout(s),10,40);
 const activeId=s.activeId!;const id=s.workouts.at(-1)!.current;
 const before=structuredClone(s);
 const discarded=discardWorkout(s);
 assert.deepEqual(s,before);assert.equal(discarded.nextDay,2);
 assert.equal(discarded.activeId,undefined);assert.equal(discarded.timer,undefined);
 assert.deepEqual(discarded.workouts,[completed]);
 assert.equal(timeline(discarded,id).some(p=>p.phase==='app'),false);
 assert.equal(lastPoint(discarded,id)?.weight,20);
 const restarted=startWorkout(discarded);assert.equal(restarted.workouts.at(-1)?.day,2);
 assert.notEqual(restarted.activeId,activeId);assert.equal(restarted.workouts.at(-1)?.entries[id].setsDone,0);
 assert.equal(discardWorkout(discarded),discarded);
 assert.equal(discardWorkout({...discarded,activeId:completed.id}).workouts.length,1);
});

test('one exercise choice groups days but keeps repetition ranges and weight units separate',()=>{
 const base=(plan as Exercise[])[0];
 const low={...base,id:'low',name:'Leg Extension',minReps:6,maxReps:10,history:[{week:1,reps:8,weight:50}]};
 const high={...base,id:'high',day:3,name:' Leg  Extension ',minReps:12,maxReps:15,history:[{week:1,reps:14,weight:30}]};
 const sameRange={...low,id:'low2',day:4,history:[{date:'2026-12-01',reps:9,weight:55}]};
 const differentUnit={...low,id:'dumbbell',weightKind:'per_dumbbell',history:[{week:1,reps:8,weight:10}]};
 const s=initial([low,high,sameRange,differentUnit]);
 s.archive=[{...low,id:'old',currentExerciseId:'low',history:[{week:2,reps:7,weight:45,phase:'5-day'}]}];
 assert.equal(historyGroups(s).length,1);assert.equal(historyGroups(s)[0].length,4);
 assert.notEqual(rangeKey(low),rangeKey(high));assert.notEqual(rangeKey(low),rangeKey(differentUnit));
 assert.deepEqual(rangeTimeline(s,low).map(p=>p.weight),[45,50,55]);
 assert.deepEqual(rangeTimeline(s,high).map(p=>p.weight),[30]);
 assert.deepEqual(rangeTimeline(s,differentUnit).map(p=>p.weight),[10]);
});

test('grouped history preserves undated weeks and sorts real dates chronologically',()=>{
 const base=(plan as Exercise[])[0];const first={...base,id:'first',history:[{week:1,reps:8,weight:20}]};
 const second={...first,id:'second',day:3,history:[{date:'2026-12-20',reps:9,weight:25},{date:'2026-12-02',reps:8,weight:22.5}]};
 const s=initial([first,second]);
 s.archive=[{...first,id:'archive-only',name:'Previous exercise',history:[{week:3,reps:10,phase:'5-day'}]}];
 const points=rangeTimeline(s,first);assert.equal(points[0].date,undefined);
 assert.deepEqual(points.slice(1).map(p=>p.date),['2026-12-02','2026-12-20']);
 assert.equal(historyGroups(s).length,2);assert.equal(rangeTimeline(s,s.archive[0])[0].weight,undefined);
});

test('historical phases precede current weeks without affecting training defaults or workouts',()=>{
 let s=initial(plan as Exercise[]);
 const old:Exercise={...s.plan[0],id:'old-squat',day:1,currentExerciseId:'d1-e1',history:[{week:1,reps:5,weight:10,phase:'5-day',sourceDay:1}]};
 s={...s,archive:[old]};s=startWorkout(s);s=logSet(s,12,25);
 const points=timeline(s,'d1-e1');assert.equal(points.length,8);assert.equal(points[0].phase,'5-day');assert.equal(points[1].phase,'4-day');assert.equal(points.at(-1)?.phase,'app');
 assert.equal(s.plan.length,28);assert.equal(s.nextDay,1);assert.equal(lastPoint(initial(plan as Exercise[]),'d1-e1')?.weight,20);
 assert.equal(pointLabel(points[0]),'Woche 1');assert.equal(pointLabel(points[1]),'Woche 1');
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

test('last set automatically finishes after deferral, preserves skipped status and advances once',()=>{
 let s=startWorkout(initial(plan as Exercise[]));const id=s.activeId;
 s=skipExercise(s,true);s=skipExercise(s,false);
 while(s.activeId){s=logSet(s,10,25,Date.now());}
 const w=s.workouts.find(w=>w.id===id)!;
 assert.ok(w.finishedAt);assert.equal(s.timer,undefined);assert.equal(s.nextDay,2);
 assert.equal(w.entries['d1-e2'].status,'skipped');assert.equal(w.entries['d1-e1'].status,'done');
 assert.equal(finishWorkout(s),s);
});
test('volume and summary compare only prior entries and calendar handles leap years',async()=>{
 const {setVolume,workoutSummary,activityDates}=await import('./domain');
 assert.equal(setVolume({reps:10}),undefined);assert.equal(setVolume({reps:10,weight:25}),250);
 let s=startWorkout(initial(plan as Exercise[]));s=logSet(s,12,25);s=finishWorkout(s);
 const summary=workoutSummary(s,s.workouts[0]);assert.equal(summary.sets,1);assert.equal(summary.improvements[0].delta,140);
 assert.equal(activityDates(Date.now(),'2024-02').length,29);assert.equal(activityDates(Date.now(),'2025-02').length,28);
 const days=activityDates(new Date('2026-03-01T12:00:00').getTime());assert.equal(days.length,28);assert.equal(days.at(-1)?.getDate(),1);
});
test('inactivity reminder resets only on tracked sets and cancels on completion or discard',async()=>{
 const {inactivityAlarm,INACTIVITY_MS}=await import('./reminders');
 let s=startWorkout(initial(plan as Exercise[]));const first=inactivityAlarm(s)!;
 assert.equal(first.end,Date.parse(s.workouts[0].startedAt)+INACTIVITY_MS);
 assert.deepEqual(inactivityAlarm(skipExercise(s,true)),first);
 s=logSet(s,10,25,1000000);assert.equal(inactivityAlarm(s)?.end,1000000+INACTIVITY_MS);
 assert.equal(inactivityAlarm(discardWorkout(s)),undefined);assert.equal(inactivityAlarm(finishWorkout(s)),undefined);
});


test('dated history groups exercise rows into local training days and keeps the original split',()=>{
 const exercise=(plan as Exercise[])[0];
 const point={reps:8,week:2,date:'2024-02-29',phase:'5-day' as const,sourceDay:5};
 const state={...initial([exercise]),archive:[{...exercise,history:[point,{...point,reps:9},{week:1,reps:10}]}]};
 const sessions=activitySessions(state);
 assert.equal(sessions.length,1);
 assert.equal(sessions[0].day,5);
 assert.equal(sessions[0].date.getDate(),29);
 assert.equal(sessions[0].detail,'Woche 2');
 const finished=finishWorkout(startWorkout(state));
 finished.workouts[0].startedAt=observationDate(point.date).toISOString();
 assert.deepEqual(activitySessions(finished).map(s=>s.imported),[false]);
});

test('older local histories receive matching dates once without overwriting changed values',()=>{
 const exercise=(plan as Exercise[])[0];
 const local=[{...exercise,history:[{week:1,reps:10},{week:2,reps:12}]}];
 const seed=[{...exercise,history:[{week:1,reps:10,date:'2024-02-01'},{week:2,reps:10,date:'2024-02-08'}]}];
 const updated=withHistoryDates(local,seed);
 assert.deepEqual(updated[0].history,[seed[0].history[0],local[0].history[1]]);
 assert.deepEqual(withHistoryDates(updated,seed),updated);
});

test('undated benchmarks remain between the former split and the next training week',()=>{
 const ex={...(plan as Exercise[])[0],history:[{week:1,reps:9},{week:2,reps:10,date:'2024-02-25'}]};
 const state={...initial([ex]),archive:[{...ex,id:'old',currentExerciseId:ex.id,
  history:[{week:12,reps:8,phase:'5-day' as const,date:'2024-02-18'}]}]};
 assert.deepEqual(rangeTimeline(state,ex).map(p=>p.reps),[8,9,10]);
});

test('calendar cardio toggles a date without a form and updates only the sport average',async()=>{
 const {toggleCardio,activityStats,activityDates,validState,localDate}=await import('./domain');
 const now=new Date('2026-03-01T12:00:00');
 let state=finishWorkout(startWorkout(initial(plan as Exercise[])));
 state.workouts[0].startedAt=new Date('2026-02-28T12:00:00').toISOString();
 const workout=structuredClone(state.workouts[0]);
 state=toggleCardio(state,'2026-02-28',now);
 state=toggleCardio(state,'2026-03-01',now);
 assert.equal(state.cardio?.[0].name,undefined);assert.equal(state.cardio?.[0].minutes,undefined);
 assert.deepEqual(state.workouts[0],workout);assert.equal(state.nextDay,2);
 const restored=JSON.parse(JSON.stringify(state));assert.ok(validState(restored));
 const stats=activityStats(activitySessions(restored),activityDates(now.getTime()));
 assert.equal(stats.visible.length,3);assert.equal(stats.strength,1);
 assert.equal(stats.strengthAverage,.25);assert.equal(stats.sportAverage,.75);
 const feb=activityStats(activitySessions(state),activityDates(now.getTime(),'2026-02'));
 assert.equal(feb.visible.length,2);assert.equal(feb.strength,1);assert.equal(feb.sportAverage,.5);
 const removed=toggleCardio(state,'2026-02-28',now);
 assert.equal(removed.cardio?.length,1);assert.equal(removed.cardio?.[0].date,'2026-03-01');
 assert.equal(activityStats(activitySessions(removed),activityDates(now.getTime())).sportAverage,.5);
 assert.equal(localDate(now),'2026-03-01');assert.equal(validState(initial(plan as Exercise[])),true);
});

test('legacy named cardio survives loading and toggles off by calendar date, including multiple sessions',async()=>{
 const {toggleCardio,validState}=await import('./domain');
 const now=new Date('2026-03-01T12:00:00');
 const state={...initial(plan as Exercise[]),cardio:[
  {id:'run',date:'2026-02-28',name:'Laufen',minutes:30},
  {id:'swim',date:'2026-02-28',name:'Schwimmen',minutes:20},
  {id:'cycle',date:'2026-03-01',name:'Radfahren',minutes:45}
 ]};
 assert.equal(validState(state),true);assert.equal(activitySessions(state).filter(s=>s.kind==='cardio').length,3);
 const next=toggleCardio(state,'2026-02-28',now);
 assert.deepEqual(next.cardio,[state.cardio[2]]);assert.equal(state.cardio.length,3);
 assert.deepEqual(toggleCardio(next,'2026-02-28',now).cardio?.map(c=>c.date),['2026-03-01','2026-02-28']);
});

test('calendar cardio rejects invalid or future dates and malformed backups without changing state',async()=>{
 const {toggleCardio,validState}=await import('./domain');
 const state=initial(plan as Exercise[]),before=structuredClone(state),now=new Date('2026-03-01T12:00:00');
 for(const date of ['','not-a-date','2026-02-30','2026-03-02','2026-3-1'])assert.throws(()=>toggleCardio(state,date,now));
 assert.deepEqual(state,before);
 for(const cardio of [null,{},[null],[{id:'a',date:'2026-02-30'}],[{id:'a',date:'2026-03-01',minutes:0}],[{id:'a',date:'2026-03-01',name:''}]])assert.equal(validState({...state,cardio}),false);
});
