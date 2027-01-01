import {BlockPanel} from './BlockPanel';
import {withTrainingBlock} from './trainingBlock';
import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,ArrowRight,Check,Cloud,Download,Dumbbell,History,LayoutList,Play,Settings,Square,Timer,TrendingUp,MoreHorizontal,X} from 'lucide-react';
import {VolumeSparkline} from './VolumeSparkline';
import {ActivityView} from './ActivityView';
import {useTrainingSync} from './useTrainingSync';
import {HistoryChart} from './HistoryChart';
import {cloud} from './cloud';
import {LoginForm,AccountPasswordForm} from './AccountForms';
import {enablePush,updateAlarm,updateInactivityAlarm} from './push';
import {allExercises,workoutExercises,editExercise,estimatedReps,initial,startWorkout,lastPoint,logSet,finishWorkout,updateWorkout,discardWorkout,historyGroups,rangeKey,rangeLabel,rangeTimeline,remaining,formatTime,validState,workoutSummary,withHistoryDates,type State,type Workout,type Exercise} from './domain';
import {inactivityAlarm} from './reminders';
import './style.css';
const KEY='weiter-state-v1';
function readLocal():State|undefined{try{const v=JSON.parse(localStorage.getItem(KEY)??'null');return validState(v)?withTrainingBlock(v):undefined;}catch{return undefined;}}
const TOAST_DURATION = 4000;

function useToast() {
 const nextId = useRef(0);
 const [message, setToast] = useState<{id: number; text: string}>();
 function setMessage(text: string) {
  setToast({id: ++nextId.current, text});
 }
 useEffect(() => {
  if (!message) return;
  const timeout = window.setTimeout(() => setToast(undefined), TOAST_DURATION);
  return () => window.clearTimeout(timeout);
 }, [message]);

 const toast = message && (
  <div key={message.id} className="toast" role="status" onClick={() => setToast(undefined)} style={{animationDuration: TOAST_DURATION + 'ms'}}>
   <span>{message.text}</span>
   <button aria-label="Meldung schließen" onClick={() => setToast(undefined)}><X size={17}/></button>
  </div>
 );
 return {toast, setMessage};
}

function App(){
 const {toast, setMessage} = useToast();
 const [pushEnabled,setPushEnabled]=useState(localStorage.getItem('weiter-push')==='true');const [state,setState]=useState<State|undefined>(readLocal);const [tab,setTab]=useState('training');const [userId,setUserId]=useState<string>();const [busy,setBusy]=useState(false);const [selected,setSelected]=useState('d1-e1');const [now,setNow]=useState(Date.now());const [reps,setReps]=useState('');const [weight,setWeight]=useState('');const [finish,setFinish]=useState(false);const [discard,setDiscard]=useState(false);const [edit,setEdit]=useState(false);const [storageError,setStorageError]=useState(false);const file=useRef<HTMLInputElement>(null);const alarmed=useRef<number|undefined>(undefined);
 const menuRef=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!menuRef.current?.contains(event.target)&&menuRef.current)menuRef.current.open=false;};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&menuRef.current?.open){menuRef.current.open=false;menuRef.current.querySelector('summary')?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[]);
 const [summary,setSummary]=useState<Workout>();const timelineRef=useRef<HTMLDivElement>(null);
 const s=state;const workout=s?.workouts.find(w=>w.id===s.activeId);const ex=s&&workout?workoutExercises(s,workout).find(e=>e.id===workout.current):undefined;const entry=ex&&workout?.entries[ex.id];const last=s&&ex?lastPoint({...s,workouts:s.workouts.filter(w=>w.id!==workout?.id)},ex.id):undefined;
 useEffect(()=>{const row=timelineRef.current;const active=row?.querySelector<HTMLElement>('.active');if(row&&active)row.scrollTo({left:row.scrollLeft+active.getBoundingClientRect().left-row.getBoundingClientRect().left,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});},[workout?.current,workout?.order.join(','),tab]);
 useEffect(()=>{
  const preventZoom=(event:Event)=>event.preventDefault();
  // Safari can ignore viewport scale limits. Leave single-finger scrolling native.
  const preventPinch=(event:TouchEvent)=>{if(event.touches.length>1&&event.cancelable)event.preventDefault();};
  document.addEventListener('touchstart',preventPinch,{passive:false});
  document.addEventListener('gesturestart',preventZoom,{passive:false});
  document.addEventListener('gesturechange',preventZoom,{passive:false});
  return ()=>{
   document.removeEventListener('touchstart',preventPinch);
   document.removeEventListener('gesturestart',preventZoom);
   document.removeEventListener('gesturechange',preventZoom);
  };
 },[]);
 function showFinished(next:State){if(s?.activeId&&!next.activeId){setSummary(next.workouts.find(w=>w.id===s.activeId));setEdit(false);}setState(next);}
 useEffect(()=>{if(!state&&import.meta.env.DEV&&new URLSearchParams(location.search).has('demo'))import('./demo-plan.json').then(m=>setState(withTrainingBlock(initial(m.default as Exercise[]))));},[]);
 useEffect(()=>{if(state)try{localStorage.setItem(KEY,JSON.stringify(state));setStorageError(false);}catch{setStorageError(true);}},[state]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t);},[]);
 useEffect(()=>{cloud.auth.getSession().then(({data})=>setUserId(data.session?.user.id));const {data}=cloud.auth.onAuthStateChange((_event,session)=>setUserId(session?.user.id));return()=>data.subscription.unsubscribe();},[]);

 useEffect(()=>{if(!ex)return;setReps(String(entry?.reps??last?.reps??ex.minReps));setWeight(String(entry?.weight??last?.weight??0));},[ex?.id,workout?.id]);
 useEffect(()=>{const t=state?.timer;if(t&&remaining(t.end,now)===0&&alarmed.current!==t.end){alarmed.current=t.end;setMessage('Pause vorbei – bereit für den nächsten Satz.');if('vibrate' in navigator)navigator.vibrate([150,80,150]);}},[now,state?.timer]);
 useEffect(()=>{if('serviceWorker' in navigator&&!import.meta.env.DEV)navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(()=>setMessage('Offline-Modus konnte nicht aktiviert werden.'));},[]);
 useEffect(()=>{if(userId&&pushEnabled)updateAlarm(userId,state?.timer).catch(()=>setMessage('Der Hintergrundalarm konnte nicht aktualisiert werden. Bitte die App für die Pause geöffnet halten.'));},[userId,pushEnabled,state?.timer?.end]);
 useEffect(()=>{if(userId&&pushEnabled)updateInactivityAlarm(userId,inactivityAlarm(state)).catch(()=>setMessage('Inaktivitäts-Reminder konnte nicht aktiviert werden. Bitte Push-Backend prüfen.'));},[userId,pushEnabled,workout?.id,workout?.lastTrackedAt]);
 const change=(fn:(s:State)=>State)=>setState(s=>s?fn(s):s);
 const value=(n:string)=>Number(n.replace(',','.'));
 function exportData(){if(!s)return;const url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`weiter-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);}
 async function importData(f?:File){if(!f)return;try{const v=JSON.parse(await f.text());if(!validState(v))throw Error('Das ist kein gültiges Weiter-Backup.');if(window.confirm('Dieses Backup laden und deinen lokalen Stand ersetzen?')){if(s)localStorage.setItem('weiter-before-import',JSON.stringify(s));setState(withTrainingBlock({...v,plan:s?withHistoryDates(v.plan,allExercises(s)):v.plan,archive:s?.archive??v.archive}));setMessage('Backup geladen.');}}catch(e){setMessage((e as Error).message);}}
 const {syncWarning,syncBusy,sync}=useTrainingSync(userId,state,setState);
 const loginForm=<LoginForm onMessage={setMessage}/>;
 if(!s)return <main className="shell"><div className="brand"><img className="brand-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt=""/>weiter<span className="brand-dot">.</span></div><section className="welcome"><h1>Dein Training.</h1>{loginForm}</section>{toast}</main>;
 const currentDay=workout?.day??s.nextDay;const dayPlan=workout?workoutExercises(s,workout):s.plan.filter(e=>e.day===currentDay).sort((a,b)=>a.order-b.order);const done=workout?Object.values(workout.entries).filter(e=>e.status==='done').length:0;const plotEx=[...allExercises(s),...s.archive??[]].find(e=>e.id===selected)??s.plan[0];const groups=historyGroups(s);const group=groups.find(g=>g.some(e=>e.id===plotEx.id))??[plotEx];const variants=group.filter((e,i)=>group.findIndex(other=>rangeKey(other)===rangeKey(e))===i).sort((a,b)=>a.minReps-b.minReps||a.maxReps-b.maxReps);const points=rangeTimeline(s,plotEx).slice(-15);const weighted=points.filter(p=>p.weight!==undefined);const diff=weighted.length>1?weighted.at(-1)!.weight!-weighted[0].weight!:0;
 const totalSets=dayPlan.reduce((n,e)=>n+e.sets,0);const doneSets=workout?Object.values(workout.entries).reduce((n,e)=>n+e.setsDone,0):0;
 const stats=summary?workoutSummary(s,summary):undefined;
 return <main className="shell"><header><div className="brand"><img className="brand-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt=""/>weiter<span className="brand-dot">.</span></div>{s.timer&&remaining(s.timer.end,now)>0&&<aside className="header-timer" aria-label="Pausentimer"><strong role="timer">{formatTime(remaining(s.timer.end,now))}</strong><button className="icon-btn" aria-label="Pause beenden" onClick={()=>change(s=>({...s,timer:undefined}))}><Square size={16} fill="currentColor"/></button><progress className="rest-progress" aria-label="Verbleibende Pause" max={s.timer.duration??120} value={Math.min(s.timer.duration??120,remaining(s.timer.end,now))}/></aside>}{workout&&<details ref={menuRef} className="workout-menu"><summary aria-label="Trainingsoptionen"><MoreHorizontal/></summary><div><button onClick={()=>{if(menuRef.current)menuRef.current.open=false;setFinish(true);}}>Training beenden</button><button onClick={()=>{if(menuRef.current)menuRef.current.open=false;setDiscard(true);}}>Training verwerfen</button></div></details>}</header>
 {syncWarning&&<p className="sync-warning" role="status">{syncWarning}</p>}
 {storageError&&<div className="warning">Speicher voll oder gesperrt. Bitte sofort ein Backup exportieren.<button onClick={exportData}>Exportieren</button></div>}
 {import.meta.env.DEV&&<div className="dev-note">Lokale Entwicklung <button onClick={async()=>{if(window.confirm('Lokalen Stand durch erfundene Demodaten ersetzen? Bitte echte Einträge vorher exportieren.')){const m=await import('./demo-plan.json');setState(withTrainingBlock(initial(m.default as Exercise[])));setTab('training');setMessage('Erfundene Demodaten geladen.');}}}>Demodaten laden</button></div>}
 {tab==='training'&&<>{!workout&&<div className="page-heading"><h1>Training</h1></div>}
 {!workout?<><BlockPanel state={s} onChange={change}/><section className="start-card"><span className="muted">{dayPlan.length} Übungen</span><div className="day-title"><h2>Tag {currentDay}</h2></div><button className="primary start" onClick={()=>change(startWorkout)}>Training starten <Play size={19} fill="currentColor"/></button></section><div className="section-title"><h3>Deine Übungen</h3></div><div className="plan-list">{dayPlan.map((e,i)=>{const p=lastPoint(s,e.id);return <div className="plan-row" key={e.id}><span className="number">{String(i+1).padStart(2,'0')}</span><div><strong>{e.name}</strong><small>{e.prescription} · {e.rest} s Pause</small></div><span className="last-value">{p?.weight??'–'}<small>kg</small></span></div>})}</div><details className="day-choice"><summary>Anderen Tag als Nächstes wählen</summary><div className="day-buttons">{[1,2,3,4].map(d=><button key={d} onClick={()=>change(s=>({...s,nextDay:d}))} className={d===s.nextDay?'chosen':''}>Tag {d}</button>)}</div></details></>:<>
 <div className="session-top"><span>Tag {currentDay}</span><span className="muted">{doneSets} / {totalSets} Sätze</span></div><div className="progress-track"><i style={{width:`${doneSets/totalSets*100}%`}}/></div><div ref={timelineRef} className="timeline" aria-label="Übungen im Training">{workout.order.map((id,i)=>{const e=dayPlan.find(e=>e.id===id)!;const status=workout.entries[id].status;return <button key={id} title={e.name} aria-label={`${e.name}, ${status==='done'?'erledigt':status==='skipped'?'ausgelassen':'offen'}`} className={`${workout.current===id?'active':''} ${status}`} onClick={()=>change(s=>updateWorkout(s,w=>({...w,current:id})))}><span>{status==='done'?<Check size={16}/>:status==='skipped'?<X size={15}/>:i+1}</span><small>{e.name.replace('Standing Calf Raises (Smith Machine or Leg Press)','Calf Raises').slice(0,18)}</small></button>})}</div>
 {ex&&entry&&<><section className="exercise-card"><div className="card-top"><span className="muted">Übung {ex.order} von {dayPlan.length}</span><button className="icon-btn" aria-label="Übung bearbeiten" onClick={()=>setEdit(!edit)}><Settings size={17}/></button></div><h2>{ex.name}</h2><div className="exercise-meta"><span>{ex.prescription}</span><span><Timer size={14}/> {ex.rest} s Pause</span></div>{edit&&<div className="editor"><label>Name<input value={ex.name} onChange={e=>change(s=>editExercise(s,ex.id,{name:e.target.value}))}/></label><label>Pause (Sekunden)<input type="number" min="10" max="600" value={ex.rest} onChange={e=>change(s=>editExercise(s,ex.id,{rest:Math.max(10,Math.min(600,Number(e.target.value)))}))}/></label><button onClick={()=>setEdit(false)}>Fertig</button></div>}
 {entry.setsDone===0&&<div className="last-session"><History size={17}/><span>Zuletzt</span><strong>{last?`${last.reps} × ${last.weight} kg`:'Noch kein Eintrag'}</strong></div>}{entry.setsDone===0&&last&&last.reps>=ex.progressionAt&&<div className="increase"><TrendingUp size={17}/><span>Gewicht erhöhen möglich{estimatedReps(last)!==undefined&&<small>Bei {(last.weight!+2.5).toLocaleString('de-DE')} kg theoretisch ca. {estimatedReps(last)} Wdh.</small>}</span></div>}
 <div className="set-history-row"><div className="set-dots" aria-label="Sätze">{Array.from({length:ex.sets},(_,i)=><span key={i} className={i<entry.setsDone?'checked':i===entry.setsDone?'current':''}>{i<entry.setsDone?<Check size={14}/>:i+1}</span>)}</div><VolumeSparkline points={rangeTimeline(s,ex)}/></div>
 {entry.status==='open'?<>{entry.setsDone===0?<div className="input-pair"><label>Gewicht <small>kg{ex.weightKind==='per_dumbbell'?' je Hantel':ex.weightKind==='barbell_total'?' inkl. Stange':''}</small><div className="stepper"><button aria-label="Gewicht verringern" disabled={entry.setsDone>0} onClick={()=>setWeight(String(Math.max(0,value(weight)-2.5)))}>−</button><input aria-label="Gewicht in Kilogramm" inputMode="decimal" disabled={entry.setsDone>0} value={weight} onChange={e=>setWeight(e.target.value)}/><button aria-label="Gewicht erhöhen" disabled={entry.setsDone>0} onClick={()=>setWeight(String(value(weight)+2.5))}>+</button></div></label><label>Wiederholungen <small>erster Satz</small><div className="stepper"><button aria-label="Wiederholungen verringern" disabled={entry.setsDone>0} onClick={()=>setReps(String(Math.max(1,value(reps)-1)))}>−</button><input aria-label="Wiederholungen" inputMode="numeric" disabled={entry.setsDone>0} value={reps} onChange={e=>setReps(e.target.value)}/><button aria-label="Wiederholungen erhöhen" disabled={entry.setsDone>0} onClick={()=>setReps(String(value(reps)+1))}>+</button></div></label></div>:<div className="recorded-set"><span>Erster Satz</span><strong>{entry.reps} × {entry.weight} kg</strong></div>}<button className="primary" onClick={()=>{try{showFinished(logSet(s,value(reps),value(weight)));}catch(e){setMessage((e as Error).message);}}}>{entry.setsDone===0?'Speichern & Pause':`Satz ${entry.setsDone+1} abschließen`} <ArrowRight size={20}/></button></>:<div className="done-panel"><Check size={24}/><strong>{entry.status==='done'?'Übung erledigt':'Heute ausgelassen'}</strong>{entry.status==='skipped'&&<button onClick={()=>change(s=>updateWorkout(s,w=>{w.entries[ex.id]={setsDone:0,status:'open'};return w;}))}>Wieder aufnehmen</button>}</div>}</section>
 </>}
 </>}
 </>}
 {tab==='progress'&&<><div className="page-heading"><h1>Verlauf</h1></div><label className="select-label">Übung<select value={group[0].id} onChange={e=>setSelected(e.target.value)}>{groups.map(g=><option key={g[0].id} value={g[0].id}>{g[0].name}</option>)}</select></label>{variants.length>1&&<div className="range-switch" role="group" aria-label="Wiederholungsbereich">{variants.map(e=><button key={e.id} aria-pressed={rangeKey(e)===rangeKey(plotEx)} onClick={()=>setSelected(e.id)}>{rangeLabel(e)}{variants.some(other=>other.id!==e.id&&other.minReps===e.minReps&&other.maxReps===e.maxReps)&&<small>{e.weightKind==='per_dumbbell'?'je Hantel':e.weightKind==='barbell_total'?'inkl. Stange':e.weightKind==='machine'?'Maschine':e.weightKind}</small>}</button>)}</div>}<section className="chart-card"><div className="card-top"><div><h2>{points.at(-1)?.weight??'–'} <small>{`kg${plotEx.weightKind==='per_dumbbell'?' je Hantel':''}`}</small></h2></div><span className="pill accent" style={{visibility:weighted.length?'visible':'hidden'}}>{diff>=0?'+':''}{diff.toLocaleString('de-DE')} kg</span></div>{points.length>0&&<HistoryChart key={plotEx.id} points={points}/>}{points.length===0&&<p>Noch keine Werte für diesen Wiederholungsbereich.</p>}<div className="chart-legend"><span>● Gewicht (kg)</span><span>● Satzvolumen</span></div></section></>}
 {tab==='activity'&&<ActivityView state={s} now={now} onChange={change}/>}
 {tab==='settings'&&<><div className="page-heading"><h1>Mehr</h1></div><BlockPanel state={s} onChange={change} settings/><section className="settings-card"><h3><Cloud size={19}/> Datensicherung</h3>{userId?<><button className="primary" disabled={busy||syncBusy} onClick={sync}>Synchronisieren <Cloud size={18}/></button><button className="text" onClick={()=>cloud.auth.signOut()}>Abmelden</button></>:loginForm}</section>{userId&&<details className="settings-details"><summary>Passwort für die App</summary><AccountPasswordForm onMessage={setMessage}/></details>}<details className="settings-details"><summary>Backup exportieren oder importieren</summary><section className="settings-card"><button className="secondary" onClick={exportData}>Backup exportieren <Download size={17}/></button><button className="text" onClick={()=>file.current?.click()}>Backup importieren</button><input ref={file} type="file" accept="application/json" hidden onChange={e=>importData(e.target.files?.[0])}/></section></details><section className="settings-card"><h3><Timer size={19}/> Pausenalarm</h3><p>Pausenmeldungen und eine Erinnerung nach 10 Minuten ohne abgehakten Satz, auch bei gesperrtem Bildschirm.</p>{userId?<button className="secondary" disabled={busy} onClick={async()=>{setBusy(true);try{await enablePush(userId);localStorage.setItem('weiter-push','true');setPushEnabled(true);setMessage('Pausenmeldungen aktiviert. Bitte einmal mit gesperrtem iPhone testen.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}>{pushEnabled?'Push-Verbindung erneuern':'Pausenmeldungen aktivieren'} <Timer size={17}/></button>:<p>Melde dich zuerst an, um Pausenmeldungen zu aktivieren.</p>}</section><p className="footnote">Weiter · 0.3</p></>}

 <nav className="bottom-nav" aria-label="Hauptnavigation">{[{id:'training',label:'Training',icon:Dumbbell},{id:'progress',label:'Verlauf',icon:TrendingUp},{id:'activity',label:'Aktivität',icon:Activity},{id:'settings',label:'Mehr',icon:LayoutList}].map(n=><button key={n.id} className={tab===n.id?'active':''} onClick={()=>{if(n.id==='progress'&&tab!=='progress'&&ex)setSelected(ex.id);setTab(n.id);}}><n.icon size={21}/><span>{n.label}</span></button>)}</nav>
 {summary&&stats&&<div className="modal-backdrop"><section className="modal summary-screen" role="dialog" aria-modal="true" aria-label="Trainingszusammenfassung"><span className="round-icon"><Check/></span><h2>Training geschafft!</h2><p>Tag {summary.day} ist abgeschlossen.</p><div className="mini-stats"><div><strong>{stats.minutes} Min.</strong><small>Trainingsdauer</small></div><div><strong>{stats.sets}</strong><small>Sätze abgehakt</small></div></div><h3>Dein Fortschritt</h3>{stats.improvements.length?<ul>{stats.improvements.map(e=><li key={e.id}>{e.name}<br/><span className="accent">+{e.delta.toLocaleString('de-DE')} kg · Wdh. im ersten Satz</span></li>)}</ul>:<p>Heute zählt die absolvierte Einheit. Beim Satzvolumen gab es keine Steigerung gegenüber dem letzten erfassten Wert.</p>}<button autoFocus className="primary" onClick={()=>setSummary(undefined)}>Fertig</button></section></div>}

 {toast}
 {discard&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Training verwerfen"><span className="round-icon"><X/></span><h2>Training verwerfen?</h2><p>Alle Einträge dieses laufenden Trainings und der Pausentimer werden entfernt. Tag {currentDay} bleibt als nächster Trainingstag ausgewählt.</p><button className="danger" onClick={()=>{change(discardWorkout);setDiscard(false);setEdit(false);setMessage('Training verworfen. Du kannst den Tag neu starten oder einen anderen wählen.');}}>Training verwerfen</button><button className="text" autoFocus onClick={()=>setDiscard(false)}>Weitertrainieren</button></section></div>}
 {finish&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Training abschließen"><span className="round-icon"><Check/></span><h2>Für heute geschafft?</h2><p>{done} von {dayPlan.length} Übungen abgeschlossen. Offene Übungen ohne Eintrag werden als ausgelassen markiert. Erfasste erste Sätze bleiben erhalten.</p><button className="primary" onClick={()=>{showFinished(finishWorkout(s));setFinish(false);}}>Training abschließen <Check size={18}/></button><button className="text" onClick={()=>setFinish(false)}>Weitertrainieren</button></section></div>}
 </main>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
