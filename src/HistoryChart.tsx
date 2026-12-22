import {LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts';
import {pointLabel,type Point} from './domain';

export function HistoryChart({points,dated}:{points:Point[];dated:boolean}){
 const data=points.map((p,index)=>({...p,x:dated?Date.parse(p.date!):index,label:pointLabel(p)}));
 const dateLabel=(value:number)=>new Date(value).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'2-digit'});
 return <><div className="chart" aria-label={dated?'Trainingsverlauf nach Datum':'Historischer Verlauf nach Trainingswoche'}>
  <ResponsiveContainer width="100%" height="100%"><LineChart accessibilityLayer data={data} margin={{top:15,right:10,left:-20,bottom:0}}>
   <CartesianGrid vertical={false} stroke="#303b34"/>
   <XAxis dataKey="x" type="number" scale={dated?'time':'linear'} domain={['dataMin','dataMax']} allowDecimals={false} minTickGap={25}
    ticks={[...new Set(data.map(p=>p.x))]} tickFormatter={value=>dated?dateLabel(value):data[value]?.label??''}
    tick={{fill:'#95a599',fontSize:10}} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="weight" tick={{fill:'#95a599',fontSize:11}} domain={['auto','auto']} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="reps" orientation="right" width={30} tick={{fill:'#ddc392',fontSize:11}} axisLine={false} tickLine={false}/>
   <Tooltip trigger="click" labelFormatter={value=>dated?new Date(Number(value)).toLocaleDateString('de-DE'):data[Number(value)]?.label??''}
    contentStyle={{background:'#202a23',border:'1px solid #43513e',borderRadius:12}}/>
   <Line yAxisId="weight" type="linear" dataKey="weight" name="Gewicht (kg)" stroke="#c4f786" strokeWidth={3} dot={{fill:'#c4f786',r:4}} activeDot={{r:6}}/>
   <Line yAxisId="reps" type="linear" dataKey="reps" name="Wiederholungen" stroke="#ddc392" strokeWidth={2} dot={{fill:'#ddc392',r:3}}/>
  </LineChart></ResponsiveContainer>
 </div></>;
}
