import {LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts';
import {pointLabel,setVolume,type Point} from './domain';

export function HistoryChart({points}:{points:Point[]}){
 const data=points.map((p,index)=>({...p,x:index,volume:setVolume(p),label:pointLabel(p)}));

 return <><div className="chart" aria-label="Letzte 15 Messwerte">
  <ResponsiveContainer width="100%" height="100%"><LineChart accessibilityLayer data={data} margin={{top:15,right:10,left:-20,bottom:0}}>
   <CartesianGrid vertical={false} stroke="#303b34"/>
   <XAxis dataKey="x" type="number" scale="linear" domain={['dataMin','dataMax']} allowDecimals={false} minTickGap={25}
    ticks={[...new Set(data.map(p=>p.x))]} tickFormatter={value=>data[value]?.label??''}
    tick={{fill:'#95a599',fontSize:10}} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="weight" tick={{fill:'#95a599',fontSize:11}} domain={['auto','auto']} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="reps" orientation="right" width={30} tick={{fill:'#ddc392',fontSize:11}} axisLine={false} tickLine={false}/>
   <YAxis yAxisId="volume" hide domain={[0,'auto']}/>
   <Tooltip trigger="click" labelFormatter={value=>data[Number(value)]?.date?new Date(data[Number(value)].date!).toLocaleDateString('de-DE'):data[Number(value)]?.label??''}
    contentStyle={{background:'#202a23',border:'1px solid #43513e',borderRadius:12}}/>
   <Line yAxisId="weight" type="linear" dataKey="weight" name="Gewicht (kg)" stroke="#c4f786" strokeWidth={3} dot={{fill:'#c4f786',r:4}} activeDot={{r:6}}/>
   <Line yAxisId="reps" type="linear" dataKey="reps" name="Wiederholungen" stroke="#ddc392" strokeWidth={2} dot={{fill:'#ddc392',r:3}}/>
   <Line yAxisId="volume" type="linear" dataKey="volume" name="Satzvolumen (kg · Wdh.)" stroke="#9dbdf5" strokeWidth={2} dot={{r:3}}/>
  </LineChart></ResponsiveContainer>
 </div></>;
}
