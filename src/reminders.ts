import type {State} from './domain';
export const INACTIVITY_MS=10*60*1000;
export function inactivityAlarm(s?:State){
 const w=s?.workouts.find(w=>w.id===s.activeId&&!w.finishedAt);
 if(!w)return undefined;
 return {end:Date.parse(w.lastTrackedAt??w.startedAt)+INACTIVITY_MS,label:'Trainierst du noch? Vielleicht fehlt noch der letzte Satz.'};
}
