import {useState} from 'react';
import {localDate} from './domain';

export function CardioForm({onSave,onClose}:{onSave:(name:string,date:string,minutes:number)=>void;onClose:()=>void}) {
 const [name,setName]=useState('');
 const [date,setDate]=useState(localDate());
 const [minutes,setMinutes]=useState('');
 const [error,setError]=useState('');
 return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><section className="modal cardio-modal" role="dialog" aria-modal="true" aria-labelledby="cardio-title" onKeyDown={e=>{if(e.key==='Escape')onClose();}}>
  <h2 id="cardio-title">Cardio eintragen</h2>
  <form className="account-form" onSubmit={e=>{e.preventDefault();try{onSave(name,date,Number(minutes));}catch(e){setError((e as Error).message);}}}>
   <label>Sportart<input autoFocus required maxLength={80} placeholder="z. B. Laufen, Radfahren, Schwimmen" value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>Datum<input required type="date" max={localDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
   <label>Dauer in Minuten<input required type="number" inputMode="numeric" min="1" max="1440" step="1" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
   {error&&<p role="alert">{error}</p>}
   <button className="primary" type="submit">Cardio speichern</button>
   <button className="text" type="button" onClick={onClose}>Abbrechen</button>
  </form>
 </section></div>;
}
