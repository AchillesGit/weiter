import type {State} from './domain';
import {returnToBase,startFocus,withTrainingBlock} from './trainingBlock';

export function BlockPanel({state,onChange,settings=false}:{state:State;onChange:(fn:(s:State)=>State)=>void;settings?:boolean}){
 const block=withTrainingBlock(state).trainingBlock!;
 const offered=block.offer&&(settings||!block.dismissed);
 return <section className="block-panel">
  <div className="card-top"><h3>{block.phase==='focus'?'Schwächenblock':'Basistraining'}</h3>
   <span className="pill">{block.initialPending?'Aktueller Durchlauf':`${block.cycles} / ${block.phase==='focus'?6:8} Durchläufe`}</span></div>
  <p>{block.phase==='focus'?'Fokus: seitliche und hintere Schultern, Bauch und Lat. Gleiche Anzahl Übungen und Sätze.':block.initialPending?'Nach diesem Durchlauf steht dein erster Schwächenblock bereit.':block.offer?'Dein Schwächenblock steht bereit.':'Nach acht Durchläufen steht der nächste Schwächenblock bereit.'}</p>
  {!block.initialPending&&!block.offer&&<small>{block.days.length} / 4 Trainingstage im aktuellen Durchlauf</small>}
  {offered&&<><p>Für sechs Durchläufe tauschen: Schulterdrücken gegen Seitheben, zweite Beinstrecker-Position gegen Rope Crunches und Trizepsdrücken gegen Reverse Fly. Lat-Pulldowns kommen zuerst; Rudern und Bizeps bleiben erhalten.</p>
   <button className="primary" disabled={!!state.activeId} onClick={()=>onChange(startFocus)}>Schwächenblock starten</button>
   {!settings&&<button className="text" onClick={()=>onChange(s=>({...s,trainingBlock:{...withTrainingBlock(s).trainingBlock!,dismissed:true}}))}>Vorerst Basis weitertrainieren</button>}
   {state.activeId&&<small>Nach Abschluss des laufenden Trainings verfügbar.</small>}</>}
  {settings&&block.phase==='focus'&&<button className="secondary" disabled={!!state.activeId} onClick={()=>{
   if(window.confirm('Schwächenblock vorzeitig beenden und zum Basisplan zurückkehren? Deine Trainingseinträge bleiben erhalten.'))onChange(returnToBase);
  }}>Zum Basisplan zurückkehren</button>}
 </section>;
}
