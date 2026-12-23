import {useEffect,useRef,useState} from 'react';
import {LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts';
import {observationDate,pointLabel,setVolume,type Point} from './domain';

export function HistoryChart({points}:{points:Point[]}){
 const chart=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  function handleClick(event:MouseEvent){
   const root=chart.current;
   if(!root || !(event.target instanceof Node) || !root.contains(event.target)){
    setOpen(false);
    return;
   }
   // Recharts selects a whole vertical slice, even in empty space.
   const dots=root.querySelectorAll<SVGCircleElement>('.recharts-line-dot');
   setOpen(Array.from(dots).some(dot=>{
    const rect=dot.getBoundingClientRect();
    return Math.hypot(event.clientX-rect.x-rect.width/2,event.clientY-rect.y-rect.height/2)<=12;
   }));
  }
  function handleKey(event:KeyboardEvent){
   if(event.key==='Escape')setOpen(false);
   if(chart.current?.contains(event.target as Node) && ['ArrowLeft','ArrowRight'].includes(event.key))setOpen(true);
  }
  document.addEventListener('click',handleClick,true);
  document.addEventListener('keydown',handleKey);
  return ()=>{
   document.removeEventListener('click',handleClick,true);
   document.removeEventListener('keydown',handleKey);
  };
 },[]);
 const data=points.map((p,index)=>({...p,x:index,volume:setVolume(p),label:pointLabel(p)}));

 return <><div ref={chart} className="chart" aria-label="Letzte 15 Messwerte">
  <ResponsiveContainer width="100%" height="100%"><LineChart accessibilityLayer data={data} margin={{top:15,right:10,left:-20,bottom:0}}>
   <CartesianGrid vertical={false} stroke="#303b34"/>
   <XAxis dataKey="x" type="number" scale="linear" domain={['dataMin','dataMax']} hide/>
   <YAxis yAxisId="weight" tick={{fill:'#95a599',fontSize:11}} domain={['auto','auto']} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="reps" orientation="right" width={30} tick={{fill:'#ddc392',fontSize:11}} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="volume" hide domain={[0,'auto']}/>
   <Tooltip active={open?undefined:false} cursor={open} trigger="click" labelFormatter={value=>data[Number(value)]?.date?observationDate(data[Number(value)].date!).toLocaleDateString('de-DE'):data[Number(value)]?.label??''}
    contentStyle={{background:'#202a23',border:'1px solid #43513e',borderRadius:12}}/>
   <Line yAxisId="weight" type="linear" dataKey="weight" name="Gewicht (kg)" stroke="#c4f786" strokeWidth={3} dot={{fill:'#c4f786',r:4}} activeDot={open && {r:6}}/>
   <Line yAxisId="reps" type="linear" dataKey="reps" name="Wiederholungen" stroke="#ddc392" strokeWidth={2} activeDot={open} dot={{fill:'#ddc392',r:3}}/>
   <Line yAxisId="volume" type="linear" dataKey="volume" name="Satzvolumen (kg · Wdh.)" stroke="#9dbdf5" strokeWidth={2} activeDot={open} dot={{r:3}}/>
  </LineChart></ResponsiveContainer>
 </div></>;
}
