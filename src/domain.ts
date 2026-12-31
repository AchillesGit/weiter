import {advanceTrainingBlock,validTrainingBlock,withTrainingBlock,type TrainingBlock} from './trainingBlock';
export type Point={week?:number;date?:string;reps:number;weight?:number;rir?:number;raw?:string;phase?:'5-day'|'4-day'|'app';sourceDay?:number};
export type Exercise={id:string;day:number;order:number;name:string;prescription:string;sets:number;minReps:number;maxReps:number;progressionAt:number;rest:number;weightKind:string;history:Point[];currentExerciseId?:string};
export type Entry={setsDone:number;status:'open'|'done'|'skipped';reps?:number;weight?:number};
export type Workout={id:string;day:number;startedAt:string;finishedAt?:string;lastTrackedAt?:string;entries:Record<string,Entry>;order:string[];current:string;exercises?:Exercise[];blockId?:number};
export type CardioSession={id:string;date:string;name?:string;minutes?:number};
export type ActivityImport={id:string;date:string;kind:'strength'|'cardio';source?:string;estimated?:boolean};
export type State={version:1;trainingBlock?:TrainingBlock;basePlan?:Exercise[];focusPlan?:Exercise[];activityImports?:ActivityImport[];dismissedActivityImports?:string[];activityImportOnly?:boolean;cardio?:CardioSession[];nextDay:number;plan:Exercise[];archive?:Exercise[];workouts:Workout[];activeId?:string;timer?:{end:number;label:string;duration?:number};};
export const initial=(plan:Exercise[]):State=>({version:1,nextDay:1,plan,workouts:[]});
export function lastPoint(s:State,id:string):Point|undefined {for(const w of [...s.workouts].reverse()){const e=w.entries[id];if(e?.weight!==undefined&&e.reps!==undefined&&e.status!=='skipped')return {weight:e.weight,reps:e.reps,date:w.startedAt};}return allExercises(s).find(e=>e.id===id)?.history.at(-1);}
export function startWorkout(s:State):State {if(s.activeId)return s;s=withTrainingBlock(s);const exercises=s.plan.filter(e=>e.day===s.nextDay).sort((a,b)=>a.order-b.order);const order=exercises.map(e=>e.id);const w:Workout={id:crypto.randomUUID(),day:s.nextDay,startedAt:new Date().toISOString(),entries:Object.fromEntries(order.map(id=>[id,{setsDone:0,status:'open'}])),order,current:order[0],exercises:exercises.map(e=>({...e,history:[]})),blockId:s.trainingBlock!.id};return {...s,activeId:w.id,workouts:[...s.workouts,w]};}
export function updateWorkout(s:State,fn:(w:Workout)=>Workout):State {return {...s,workouts:s.workouts.map(w=>w.id===s.activeId?fn(structuredClone(w)):w)};}
function nextOpen(w:Workout):string {const i=w.order.indexOf(w.current);const candidates=[...w.order.slice(i+1),...w.order.slice(0,i)];return candidates.find(id=>w.entries[id].status==='open')??w.current;}
export function logSet(s:State,reps:number,weight:number,now=Date.now()):State {const w=s.workouts.find(w=>w.id===s.activeId);if(!w)return s;const ex=workoutExercises(s,w).find(e=>e.id===w.current)!;const entry=w.entries[ex.id];if(entry.status!=='open'||entry.setsDone>=ex.sets)return s;if(!Number.isFinite(reps)||!Number.isFinite(weight)||reps<1||reps>200||!Number.isInteger(reps)||weight<0||weight>2000)throw Error('Bitte gültige Wiederholungen und ein Gewicht eingeben.');const next=updateWorkout(s,w=>{const e=w.entries[w.current];if(e.setsDone===0){e.reps=reps;e.weight=weight;}e.setsDone++;if(e.setsDone>=ex.sets){e.status='done';w.current=nextOpen(w);}return w;});const tracked=updateWorkout(next,w=>({...w,lastTrackedAt:new Date(now).toISOString()}));const active=tracked.workouts.find(w=>w.id===tracked.activeId)!;if(active.order.every(id=>active.entries[id].status!=='open'))return finishWorkout(tracked,now);return {...tracked,timer:{end:now+ex.rest*1000,label:ex.name,duration:ex.rest}};}
export function skipExercise(s:State,defer:boolean):State{return updateWorkout(s,w=>{const id=w.current;if(defer){w.order=[...w.order.filter(x=>x!==id),id];const other=w.order.find(x=>x!==id&&w.entries[x].status==='open');w.current=other??id;}else{w.entries[id]={setsDone:0,status:'skipped'};w.current=nextOpen(w);}return w;});}
export function finishWorkout(s:State,now=Date.now()):State {const w=s.workouts.find(w=>w.id===s.activeId);if(!w||w.finishedAt)return s;const updated=updateWorkout(s,w=>{for(const id of w.order){if(w.entries[id].status==='open'&&w.entries[id].setsDone===0)w.entries[id].status='skipped';}w.finishedAt=new Date(now).toISOString();return w;});return advanceTrainingBlock({...updated,activeId:undefined,timer:undefined,nextDay:w.day%4+1},w);}
export const remaining=(end:number,now=Date.now())=>Math.max(0,Math.ceil((end-now)/1000));
export const formatTime=(seconds:number)=>`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
export function discardWorkout(s:State):State {
 const active=s.workouts.find(w=>w.id===s.activeId&&!w.finishedAt);
 if(!active)return s;
 return {...s,workouts:s.workouts.filter(w=>w.id!==active.id),activeId:undefined,timer:undefined};
}
export const exerciseKey=(e:Exercise)=>e.name.trim().replace(/\s+/g,' ').toLocaleLowerCase('de-DE');
export const rangeKey=(e:Exercise)=>`${e.minReps}:${e.maxReps}:${e.weightKind}`;
export const rangeLabel=(e:Exercise)=>`${e.minReps===e.maxReps?e.minReps:`${e.minReps}–${e.maxReps}`} Wdh.`;
export function historyGroups(s:State):Exercise[][] {
 const groups=new Map<string,Exercise[]>();
 for(const e of [...allExercises(s),...(s.archive??[]).filter(e=>!e.currentExerciseId)]){
  const key=exerciseKey(e);groups.set(key,[...(groups.get(key)??[]),e]);
 }
 return [...groups.values()];
}
export function rangeTimeline(s:State,selected:Exercise):Point[]{
 const group=historyGroups(s).find(g=>g.some(e=>e.id===selected.id))??[selected];
 const phaseOrder=(p:Point)=>p.phase==='5-day'?0:p.phase==='app'?2:1;
 return group.filter(e=>rangeKey(e)===rangeKey(selected)).flatMap(e=>timeline(s,e.id))
  .sort((a,b)=>phaseOrder(a)-phaseOrder(b)
   || (a.week??Number.MAX_SAFE_INTEGER)-(b.week??Number.MAX_SAFE_INTEGER)
   || (a.date && b.date ? Date.parse(a.date)-Date.parse(b.date) : 0));
}
export function timeline(s:State,id:string):Point[]{
 const archived=s.archive?.find(e=>e.id===id);if(archived)return archived.history;
 const previous=(s.archive??[]).filter(e=>e.currentExerciseId===id).flatMap(e=>e.history);
 return [...previous,...(allExercises(s).find(e=>e.id===id)?.history??[]).map(p=>({...p,phase:'4-day' as const})),...s.workouts.flatMap(w=>{const e=w.entries[id];return e?.status!=='skipped'&&e?.weight!==undefined&&e?.reps!==undefined?[{date:w.startedAt,weight:e.weight,reps:e.reps,phase:'app' as const}]:[]})];
}
export function pointLabel(p:Point){return p.week?`Woche ${p.week}`:new Date(p.date!).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});}
export function validExercise(v:unknown):v is Exercise {
 if(!v||typeof v!=='object')return false;
 const e=v as Exercise;
 return typeof e.id==='string'&&typeof e.name==='string'&&Array.isArray(e.history)
  &&Number.isInteger(e.day)&&e.day>=1&&e.day<=4&&Number.isInteger(e.order)&&e.order>=1
  &&Number.isInteger(e.sets)&&e.sets>=1&&Number.isFinite(e.rest)&&e.rest>=0
  &&typeof e.weightKind==='string'&&typeof e.prescription==='string'
  &&Number.isFinite(e.minReps)&&e.minReps>=1&&Number.isFinite(e.maxReps)&&e.maxReps>=e.minReps
  &&Number.isFinite(e.progressionAt)&&e.progressionAt>=1;
}
const validPlan=(v:unknown):v is Exercise[]=>Array.isArray(v)&&v.length>0&&v.every(validExercise)&&new Set(v.map(e=>e.id)).size===v.length;
export function validState(v:unknown):v is State {
 if(!v||typeof v!=='object')return false;
 const s=v as State;
 return s.version===1&&Number.isInteger(s.nextDay)&&s.nextDay>=1&&s.nextDay<=4&&validPlan(s.plan)
  &&(s.trainingBlock===undefined||validTrainingBlock(s.trainingBlock))
  &&(s.basePlan===undefined||validPlan(s.basePlan))&&(s.focusPlan===undefined||validPlan(s.focusPlan))
  &&(s.trainingBlock?.phase!=='focus'||!!s.basePlan)
  &&(s.activityImports===undefined||(Array.isArray(s.activityImports)&&s.activityImports.every(validActivityImport)))
  &&(s.dismissedActivityImports===undefined||(Array.isArray(s.dismissedActivityImports)&&s.dismissedActivityImports.every(id=>typeof id==='string')))
  &&(s.cardio===undefined||(Array.isArray(s.cardio)&&s.cardio.every(validCardio)))
  &&Array.isArray(s.workouts)&&s.workouts.every(w=>!!w&&typeof w.id==='string'&&typeof w.entries==='object'&&w.entries!==null&&Array.isArray(w.order)
   &&(w.exercises===undefined||(validPlan(w.exercises)&&w.order.every(id=>w.exercises!.some(e=>e.id===id)))));
}

export function allExercises(s:State):Exercise[] {
 const exercises=new Map<string,Exercise>();
 for(const e of [...s.plan,...s.basePlan??[],...s.focusPlan??[],...s.workouts.flatMap(w=>w.exercises??[])]){
  if(!exercises.has(e.id))exercises.set(e.id,e);
 }
 return [...exercises.values()];
}
export function workoutExercises(s:State,w:Workout):Exercise[] {
 return w.exercises??w.order.flatMap(id=>allExercises(s).filter(e=>e.id===id));
}
export function editExercise(s:State,id:string,patch:Partial<Pick<Exercise,'name'|'rest'>>):State {
 const edit=(exercises:Exercise[])=>exercises.map(e=>e.id===id?{...e,...patch}:e);
 return {...s,plan:edit(s.plan),workouts:s.workouts.map(w=>w.id===s.activeId&&w.exercises?{...w,exercises:edit(w.exercises)}:w)};
}
export function estimatedReps(point:{weight?:number;reps:number},increment=2.5):number|undefined {
 if(!point.weight||point.weight<=0||!Number.isFinite(point.weight)||!Number.isFinite(point.reps)||point.reps<1||!Number.isFinite(increment)||increment<=0)return;
 const reps=Math.floor(30*(point.weight*(1+point.reps/30)/(point.weight+increment)-1));
 return Number.isFinite(reps)&&reps>=1?reps:undefined;
}

export const setVolume=(p:{weight?:number;reps:number})=>p.weight===undefined?undefined:p.weight*p.reps;
export function workoutSummary(s:State,w:Workout){
 const prior={...s,workouts:s.workouts.filter(other=>Date.parse(other.startedAt)<Date.parse(w.startedAt)&&other.id!==w.id)};
 const improvements=w.order.flatMap(id=>{const e=w.entries[id],previous=lastPoint(prior,id),ex=workoutExercises(s,w).find(ex=>ex.id===id);
  if(!ex||e.status==='skipped'||e.reps===undefined||e.weight===undefined||!previous||previous.weight===undefined)return [];
  const volume=e.reps*e.weight,old=previous.reps*previous.weight;
  return volume>old?[{id,name:ex.name,delta:volume-old}]:[];
 });
 return {minutes:Math.max(0,Math.round((Date.parse(w.finishedAt??w.startedAt)-Date.parse(w.startedAt))/60000)),sets:Object.values(w.entries).reduce((n,e)=>n+e.setsDone,0),improvements};
}
export function activityDates(now:number,month=''):Date[]{
 const start=month?new Date(`${month}-01T12:00:00`):new Date(now);
 if(!month)start.setDate(start.getDate()-27);
 const count=month?new Date(start.getFullYear(),start.getMonth()+1,0).getDate():28;
 return Array.from({length:count},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});
}

// Dates inferred from Sheets are local calendar days without a time zone.
export function observationDate(value:string){
 return new Date(value.length===10 ? value+'T12:00:00' : value);
}

// Refresh only matching historical dates, including after loading an older backup.
export function withHistoryDates(plan:Exercise[],seed:Exercise[]){
 return plan.map(ex=>{
  const source=seed.find(other=>other.id===ex.id && exerciseKey(other)===exerciseKey(ex));
  if(!source)return ex;
  return {...ex,history:ex.history.map(point=>{
   const match=source.history.find(p=>p.week===point.week && p.reps===point.reps && p.weight===point.weight);
   return !point.date && match?.date ? {...point,date:match.date} : point;
  })};
 });
}

type ActivitySession={id:string;day:number;date:Date;detail:string;imported:boolean;kind:'strength'|'cardio';name?:string};
export function activitySessions(state:State):ActivitySession[]{
 const sessions=state.workouts.filter(w=>w.finishedAt).map(w=>({
  id:w.id,day:w.day,date:new Date(w.startedAt),imported:false,kind:'strength' as const,
  detail:Object.values(w.entries).filter(e=>e.status==='done').length+'/'+w.order.length
 }));
 const recorded=new Set(sessions.map(s=>s.date.toDateString()));
 const imported=new Map<string,ActivitySession>();
 for(const ex of [...allExercises(state),...state.archive??[]]){
  for(const point of ex.history){
   if(!point.date)continue;
   const date=observationDate(point.date);
   const id='history-'+date.toDateString();
   if(recorded.has(date.toDateString()) || imported.has(id))continue;
   imported.set(id,{id,date,day:point.sourceDay??ex.day,imported:true,kind:'strength',detail:pointLabel(point)});
  }
 }
 const cardio=(state.cardio??[]).map(c=>({id:c.id,day:0,date:observationDate(c.date),detail:c.minutes===undefined?'':`${c.minutes} Min.`,imported:false,kind:'cardio' as const,name:c.name}));
 const all:ActivitySession[]=[...sessions,...imported.values(),...cardio];
 const recordedKinds=new Set(all.map(s=>`${s.kind}:${localDate(s.date)}`));
 const dismissed=new Set(state.dismissedActivityImports??[]);
 for(const item of state.activityImports??[]){
  const key=`${item.kind}:${item.date}`;
  if(dismissed.has(item.id)||recordedKinds.has(key))continue;
  all.push({id:item.id,day:0,date:observationDate(item.date),detail:'',imported:true,kind:item.kind});
  recordedKinds.add(key);
 }
 return all.sort((a,b)=>a.date.getTime()-b.date.getTime());
}

function validCardio(value:unknown):value is CardioSession {
 if(!value||typeof value!=='object')return false;
 const c=value as CardioSession;
 return typeof c.id==='string' && (c.name===undefined || (typeof c.name==='string' && c.name.trim().length>0 && c.name.length<=80))
  && typeof c.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date)
  && Number.isFinite(observationDate(c.date).getTime())
  && localDate(observationDate(c.date))===c.date
  && (c.minutes===undefined || (Number.isInteger(c.minutes) && c.minutes>=1 && c.minutes<=1440));
}
export function localDate(date=new Date()):string {
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function toggleCardio(s:State,date:string,now=new Date()):State {
 const session={id:crypto.randomUUID(),date};
 if(!validCardio(session)||date>localDate(now))throw Error('Bitte einen gültigen Kalendertag bis heute wählen.');
 const cardio=s.cardio??[];
 const imported=(s.activityImports??[]).filter(item=>item.kind==='cardio'&&item.date===date&&!(s.dismissedActivityImports??[]).includes(item.id));
 if(cardio.some(c=>c.date===date)||imported.length)return {...s,cardio:cardio.filter(c=>c.date!==date),dismissedActivityImports:[...new Set([...(s.dismissedActivityImports??[]),...imported.map(item=>item.id)])]};
 return {...s,cardio:[...cardio,session]};
}
export function activityStats(sessions:ReturnType<typeof activitySessions>,days:Date[]) {
 const dates=new Set(days.map(d=>d.toDateString()));
 const visible=sessions.filter(s=>dates.has(s.date.toDateString()));
 const strength=visible.filter(s=>s.kind==='strength').length;
 const weeks=days.length/7;
 return {visible,strength,strengthAverage:weeks?strength/weeks:0,sportAverage:weeks?visible.length/weeks:0};
}

function validActivityImport(value:unknown):value is ActivityImport {
 if(!value||typeof value!=='object')return false;
 const item=value as ActivityImport;
 return validCardio({id:item.id,date:item.date})&&(item.kind==='cardio'||item.kind==='strength')
  &&(item.estimated===undefined||typeof item.estimated==='boolean')&&(item.source===undefined||typeof item.source==='string');
}
export function mergeActivityImports(s:State,items:unknown):State {
 if(items===undefined)return s;
 if(!Array.isArray(items)||!items.every(validActivityImport))throw Error('Die Aktivitätsimporte haben ein ungültiges Format.');
 const imports=new Map((s.activityImports??[]).map(item=>[item.id,item]));
 for(const item of items)imports.set(item.id,item);
 return {...s,activityImports:[...imports.values()]};
}
export function recoverWorkoutBackups(s:State,backups:State[]):State {
 const dates=new Set((s.activityImports??[]).filter(item=>item.kind==='strength').map(item=>item.date));
 const workouts=[...s.workouts],ids=new Set(workouts.map(w=>w.id));
 const planIds=new Set(allExercises(s).map(e=>e.id));
 for(const backup of backups){
  for(const w of backup.workouts){
   if(!w.finishedAt||ids.has(w.id)||!dates.has(localDate(new Date(w.startedAt)))||!w.order.every(id=>planIds.has(id)))continue;
   if(workouts.some(other=>other.startedAt===w.startedAt&&other.day===w.day))continue;
   workouts.push(structuredClone(w));ids.add(w.id);
  }
 }
 return {...s,workouts:workouts.sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt))};
}
