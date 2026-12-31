import {useEffect,useRef,useState} from 'react';
import {LineChart,Line,XAxis,YAxis,ResponsiveContainer,CartesianGrid,ReferenceDot} from 'recharts';
import {observationDate,pointLabel,setVolume,type Point} from './domain';

export function HistoryChart({points}:{points:Point[]}){
 const chart=useRef<HTMLDivElement>(null);
 const [selected,setSelected]=useState<number>();
 const touch=useRef<{x:number;y:number;moved:boolean}|undefined>(undefined);
 const signature=JSON.stringify(points);
 useEffect(()=>setSelected(undefined),[signature]);
 useEffect(()=>{
  function handleClick(event:MouseEvent){
   if(!(event.target instanceof Element))return;
   if(!chart.current?.contains(event.target))setSelected(undefined);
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
 return <div ref={chart} className="history-chart" aria-label="Gewicht und Satzvolumen im Verlauf">
  <div className="chart" onPointerDown={event=>{touch.current={x:event.clientX,y:event.clientY,moved:false};}}
   onPointerMove={event=>{if(touch.current&&Math.hypot(event.clientX-touch.current.x,event.clientY-touch.current.y)>10)touch.current.moved=true;}}
   onPointerCancel={()=>{touch.current=undefined;}}
   onPointerUp={event=>{
    const start=touch.current;touch.current=undefined;
    if(!start||start.moved||Math.hypot(event.clientX-start.x,event.clientY-start.y)>10||event.button!==0||!data.length)return;
    if(event.target instanceof Element&&event.target.closest('.point-details,.history-dot'))return;
    const plot=chart.current?.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect();
    if(!plot?.width)return;
    setSelected(Math.max(0,Math.min(data.length-1,Math.round((event.clientX-plot.left)/plot.width*Math.max(1,data.length-1)))));
   }}>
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
  </div>
  {data.length>0&&<div className="point-navigation" role="group" aria-label="Datenpunkte auswählen">
   <button aria-label="Vorheriger Datenpunkt" disabled={selected===0} onClick={()=>setSelected(selected===undefined?data.length-1:Math.max(0,selected-1))}>←</button>
   <span>{selected===undefined?'Tippe ins Diagramm':`Eintrag ${selected+1} von ${data.length}`}</span>
   <button aria-label="Nächster Datenpunkt" disabled={selected===data.length-1} onClick={()=>setSelected(selected===undefined?0:Math.min(data.length-1,selected+1))}>→</button>
  </div>}
 </div>;
}
