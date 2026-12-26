import {useMemo,useRef,useState} from 'react';
import {Plus,X} from 'lucide-react';
import {activityDates,activitySessions,activityStats,localDate,observationDate,toggleCardio,type State} from './domain';

export function ActivityView({state,now,onChange}:{state:State;now:number;onChange:(fn:(s:State)=>State)=>void}) {
 const dayAction=useRef<HTMLDivElement>(null);
 const [month,setMonth]=useState('');
 const [selectedDay,setSelectedDay]=useState(()=>localDate(new Date(now)));
 const sessions=useMemo(()=>activitySessions(state),[state]);
 const days=activityDates(now,month);
 const stats=activityStats(sessions,days);
 const strengthDates=new Set(stats.visible.filter(s=>s.kind==='strength').map(s=>localDate(s.date)));
 const cardioDates=new Set(stats.visible.filter(s=>s.kind==='cardio').map(s=>localDate(s.date)));
 const today=localDate(new Date(now));
 const selected=days.find(day=>localDate(day)===selectedDay);
 const hasCardio=cardioDates.has(selectedDay);
 const average=(value:number)=>value.toLocaleString('de-DE',{maximumFractionDigits:1});

 return <section className="activity-view" aria-label="Aktivität">
  <label className="select-label">Monat auswählen<span className="month-picker">
   <input aria-label="Monat auswählen" aria-description={month?undefined:'Letzte 28 Tage'} type="month" value={month} onChange={event=>{setMonth(event.target.value);setSelectedDay('');}}/>
   {!month&&<span aria-hidden="true">Letzte 28 Tage</span>}
  </span></label>
  {month&&<button className="text" onClick={()=>{setMonth('');setSelectedDay(today);}}>Zurück zu den letzten 28 Tagen</button>}
  <div className="mini-stats activity-stats">
   <div><span className="muted">Einheiten</span><strong>{stats.visible.length}</strong><small>{stats.strength} Kraft · {stats.visible.length-stats.strength} Cardio</small></div>
   <div className="weekly-stats"><span className="muted">Ø pro Woche</span><dl>
    <div><dt>Kraft</dt><dd>{average(stats.strengthAverage)}</dd></div>
    <div><dt>Sport gesamt</dt><dd>{average(stats.sportAverage)}</dd></div>
   </dl></div>
  </div>
  <section className="calendar-card">
   <div className="section-title"><h3>{month?days[0].toLocaleDateString('de-DE',{month:'long',year:'numeric'}):'Die letzten 28 Tage'}</h3></div>
   <div className="calendar" role="group" aria-label="Kalendertage">{days.map(day=>{
    const key=localDate(day),strength=strengthDates.has(key),cardio=cardioDates.has(key);
    const label=day.toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
    return <button key={key} type="button" data-date={key} disabled={key>today} aria-pressed={selectedDay===key} aria-current={key===today?'date':undefined}
     aria-label={`${label}${strength?', Krafttraining':''}${cardio?', Cardio':''}`} title={label}
     className={`${strength?'trained':''} ${cardio?'cardio-day':''} ${key===today?'today':''}`} onClick={event=>{
      setSelectedDay(key);
      const keyboard=event.detail===0;
      requestAnimationFrame(()=>{
       dayAction.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
       if(keyboard)dayAction.current?.querySelector('button')?.focus({preventScroll:true});
      });
     }}>
     <small>{day.toLocaleDateString('de-DE',{weekday:'short'})}</small><span>{day.getDate()}</span>
     <span className="day-markers" aria-hidden="true">{strength&&<i className="strength-dot"/>}{cardio&&<i className="cardio-dot"/>}</span>
    </button>;
   })}</div>
   <div className="calendar-legend"><span><i className="strength-dot"/> Kraft</span><span><i className="cardio-dot"/> Cardio</span></div>
   {selected&&<div ref={dayAction} className="calendar-day-action">
    <span>{selectedDay===today?'Heute':observationDate(selectedDay).toLocaleDateString('de-DE',{day:'numeric',month:'long'})}</span>
    <button className={hasCardio?'remove-cardio':''} onClick={()=>onChange(current=>toggleCardio(current,selectedDay,new Date(now)))}>
     {hasCardio?<X size={15}/>:<Plus size={15}/>} {hasCardio?'Cardio entfernen':'Cardio hinzufügen'}
    </button>
   </div>}
  </section>
 </section>;
}
