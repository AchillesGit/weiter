import {setVolume,type Point} from './domain';

export function VolumeSparkline({points}:{points:Point[]}) {
 const volumes=points.slice(-7).map(setVolume);
 const values=volumes.filter((v):v is number=>v!==undefined);
 if(!values.length)return <div className="volume-sparkline empty"><small>Volumen</small><span>–</span></div>;
 const min=Math.min(...values),max=Math.max(...values);
 const coords=volumes.map((v,i)=>v===undefined?undefined:{x:6+i*100/Math.max(1,volumes.length-1),y:max===min?23:40-(v-min)/(max-min)*34});
 const path=coords.map((p,i)=>p?`${i===0||!coords[i-1]?'M':'L'}${p.x},${p.y}`:'').join(' ');
 return <div className="volume-sparkline"><small>Volumen</small><svg viewBox="0 0 112 46" role="img" aria-label={`Satzvolumen der letzten ${volumes.length} Trainings: ${volumes.map(v=>v?.toLocaleString('de-DE')??'nicht erfasst').join(', ')}`}>
  <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
  {coords.map((p,i)=>p&&<circle key={i} cx={p.x} cy={p.y} r={i===coords.length-1?3:2} fill="currentColor"/>)}
 </svg></div>;
}
