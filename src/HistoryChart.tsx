import {useEffect,useRef,useState} from 'react';
import {LineChart,Line,XAxis,YAxis,ResponsiveContainer,CartesianGrid,ReferenceDot} from 'recharts';
import {observationDate,pointLabel,setVolume,type Point} from './domain';

export function HistoryChart({points}:{points:Point[]}){
 const chart=useRef<HTMLDivElement>(null);
 const [selected,setSelected]=useState<number>();
 useEffect(()=>{
  function handleClick(event:MouseEvent){
   if(!(event.target instanceof Element))return;
   if(!chart.current?.contains(event.target)||!event.target.closest('.recharts-line-dot,.point-details'))setSelected(undefined);
  }
  function handleKey(event:KeyboardEvent){if(event.key==='Escape')setSelected(undefined);}
  document.addEventListener('click',handleClick,true);
  document.addEventListener('keydown',handleKey);
  return ()=>{document.removeEventListener('click',handleClick,true);document.removeEventListener('keydown',handleKey);};
 },[]);
 const data=points.map((p,index)=>({...p,x:index,volume:setVolume(p),label:pointLabel(p)}));
 const point=selected===undefined?undefined:data[selected];
 const dot=(color:string)=>(props:{cx?:number;cy?:number;index?:number})=>{
  const {cx,cy,index}=props;
  if(cx===undefined||cy===undefined||index===undefined)return <g/>;
  return <circle key={index} className="recharts-line-dot history-dot" cx={cx} cy={cy} r={index===selected?6:4} fill={color==='#91a096'?'#171f19':color} stroke={color} tabIndex={0} role="button"
   aria-label={`Details ${data[index].date?observationDate(data[index].date!).toLocaleDateString('de-DE'):data[index].label}`}
   onClick={()=>setSelected(index)} onKeyDown={event=>{
    if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(index);}
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
     event.preventDefault();setSelected(Math.max(0,Math.min(data.length-1,(selected??index)+(event.key==='ArrowLeft'?-1:1))));
    }
   }}/>;
 };
 return <div ref={chart} className="chart" aria-label="Gewicht und Satzvolumen im Verlauf">
  <ResponsiveContainer width="100%" height="100%"><LineChart accessibilityLayer={false} data={data} margin={{top:15,right:10,left:data.some(p=>p.weight!==undefined)?-20:12,bottom:10}}>
   <CartesianGrid vertical={false} stroke="#303b34"/>
   <XAxis dataKey="x" type="number" scale="linear" domain={[0,Math.max(1,data.length-1)]} hide/>
   <YAxis yAxisId="weight" hide={!data.some(p=>p.weight!==undefined)} tick={{fill:'#95a599',fontSize:11}} domain={['auto','auto']} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="volume" hide={!data.some(p=>p.volume!==undefined)} orientation="right" width={45} tick={{fill:'#9dbdf5',fontSize:11}} axisLine={false} tickLine={false} domain={[0,data.some(p=>p.volume)?'auto':1]}/>
   {data.map((p,index)=>p.weight===undefined&&<ReferenceDot key={index} yAxisId="volume" x={index} y={0} ifOverflow="extendDomain" shape={props=>dot('#91a096')({...props,index})}/>)}
   <Line yAxisId="weight" isAnimationActive={false} type="linear" dataKey="weight" name="Gewicht (kg)" stroke="#c4f786" strokeWidth={3} dot={dot('#c4f786')} activeDot={false}/>
   <Line yAxisId="volume" isAnimationActive={false} type="linear" dataKey="volume" name="Satzvolumen" stroke="#9dbdf5" strokeWidth={2} dot={dot('#9dbdf5')} activeDot={false}/>
  </LineChart></ResponsiveContainer>
  {point&&<div className="point-details" role="status"><strong>{point.date?observationDate(point.date).toLocaleDateString('de-DE'):point.label}</strong>
   <span>Gewicht: {point.weight?.toLocaleString('de-DE')??'–'} kg</span>
   <span>Satzvolumen: {point.volume?.toLocaleString('de-DE')??'–'}</span>
   <span>Wiederholungen: {point.reps}</span></div>}
 </div>;
}
