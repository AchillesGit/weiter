import type {Exercise,State,Workout} from './domain';

export type TrainingBlock={
 phase:'base'|'focus';id:number;cycles:number;days:number[];
 initialPending:boolean;offer:boolean;dismissed:boolean;
};

export function withTrainingBlock(s:State):State {
 if(s.trainingBlock)return s;
 return {...s,trainingBlock:{phase:'base',id:0,cycles:0,days:[],initialPending:true,offer:false,dismissed:false}};
}

export function focusPlan(base:Exercise[],previous:Exercise[]=[]):Exercise[] {
 const replacements=[
  {day:3,order:3,name:'Cable Lateral Raise'},
  {day:3,order:7,name:'Rope Crunches'},
  {day:4,order:4,name:'Machine Reverse Fly'}
 ];
 const plan=base.map(ex=>{
  const replacement=replacements.find(r=>r.day===ex.day&&r.order===ex.order);
  if(!replacement)return {...ex};
  const id=ex.id+'-focus';
  return previous.find(e=>e.id===id)??{...ex,id,name:replacement.name,history:[],currentExerciseId:undefined,
   minReps:10,maxReps:20,progressionAt:20,weightKind:'machine',prescription:`${ex.sets}x10–20 @1–0`};
 });
 return [1,2,3,4].flatMap(day=>{
  const exercises=plan.filter(e=>e.day===day).sort((a,b)=>a.order-b.order);
  if(day===1||day===3){
   const index=exercises.findIndex(e=>/lat.*pull|pull.?down/i.test(e.name));
   if(index>0)exercises.unshift(...exercises.splice(index,1));
  }
  return exercises.map((e,i)=>({...e,order:i+1}));
 });
}

export function startFocus(s:State):State {
 const ready=withTrainingBlock(s),block=ready.trainingBlock!;
 if(ready.activeId||block.phase!=='base'||!block.offer)return s;
 const plan=focusPlan(ready.plan,ready.focusPlan);
 return {...ready,basePlan:ready.plan,focusPlan:plan,plan,nextDay:1,timer:undefined,
  trainingBlock:{phase:'focus',id:block.id+1,cycles:0,days:[],initialPending:false,offer:false,dismissed:false}};
}

export function returnToBase(s:State):State {
 if(s.activeId||s.trainingBlock?.phase!=='focus'||!s.basePlan)return s;
 return {...s,focusPlan:s.plan,plan:s.basePlan,basePlan:undefined,nextDay:1,timer:undefined,
  trainingBlock:{phase:'base',id:s.trainingBlock.id,cycles:0,days:[],initialPending:false,offer:false,dismissed:false}};
}

// Called exactly once by finishWorkout, never by opening or restoring a backup.
export function advanceTrainingBlock(s:State,w:Workout):State {
 const ready=withTrainingBlock(s),block=ready.trainingBlock!;
 if(!Object.values(w.entries).some(e=>e.setsDone>0))return ready;
 if(block.initialPending){
  return w.day===4?{...ready,trainingBlock:{...block,initialPending:false,offer:true}}:ready;
 }
 if(block.offer)return ready;
 const days=[...new Set([...block.days,w.day])];
 const complete=days.length===4;
 const cycles=block.cycles+(complete?1:0);
 const next={...ready,trainingBlock:{...block,cycles,days:complete?[]:days}};
 if(block.phase==='focus'&&cycles>=6)return returnToBase(next);
 if(block.phase==='base'&&cycles>=8)return {...next,trainingBlock:{...next.trainingBlock,offer:true,dismissed:false}};
 return next;
}

export function validTrainingBlock(value:unknown):value is TrainingBlock {
 if(!value||typeof value!=='object')return false;
 const b=value as TrainingBlock;
 return (b.phase==='base'||b.phase==='focus')&&Number.isInteger(b.id)&&b.id>=0
  &&Number.isInteger(b.cycles)&&b.cycles>=0&&b.cycles<=(b.phase==='focus'?5:8)
  &&Array.isArray(b.days)&&b.days.length<4&&new Set(b.days).size===b.days.length
  &&b.days.every(d=>Number.isInteger(d)&&d>=1&&d<=4)
  &&typeof b.initialPending==='boolean'&&typeof b.offer==='boolean'&&typeof b.dismissed==='boolean'
  &&!(b.phase==='focus'&&(b.initialPending||b.offer));
}
