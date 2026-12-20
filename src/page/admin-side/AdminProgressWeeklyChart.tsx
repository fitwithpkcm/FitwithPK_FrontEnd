import React, { useState } from "react";
import moment from "moment";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { RefreshCw } from "lucide-react";
import { IBodyMeasurement } from "../../interface/IBodyMeasurement";

const measures = {
  Weight:"Weight (kg)", Waist:"Waist (cm)", BodyFat:"Body fat (%)", BodyHip:"Hips (cm)",
  Neck:"Neck (cm)", Chest:"Chest (cm)", UpperArm:"Upper arm (cm)", Quadriceps:"Thigh (cm)"
};
const periods = ["Week","Month","6 months","Year"] as const;

export default function GraphDataChart({records, refresh}:{
  records:IBodyMeasurement[]; refresh:()=>void;
}) {
  const [period,setPeriod]=useState<typeof periods[number]>("6 months");
  const [key,setKey]=useState<keyof typeof measures>("Weight");
  const today=moment().startOf("day");
  const start=period==="Week"?today.clone().subtract(6,"days"):
    today.clone().subtract(period==="Month"?1:period==="Year"?12:6,"months");
  const points=records.flatMap(row=>{
    const d=moment(row.DateRange,"DD-MM-YYYY",true);
    if (!d.isBetween(start,today,"day","[]") || row[key]==null) return [];
    return [{date:d.format("D MMM"),value:Number(row[key])}];
  });
  const last=points.at(-1);
  return <section className="cr-chart">
    <div>
      <select aria-label="Measurement" value={key} onChange={e=>setKey(e.target.value as keyof typeof measures)}>
        {Object.entries(measures).map(([field,label])=><option key={field} value={field}>{label}</option>)}
      </select>
      <button aria-label="Refresh history" onClick={refresh}><RefreshCw size={17}/></button>
    </div>
    <div>{periods.map(p=><button key={p} aria-pressed={p===period} onClick={()=>setPeriod(p)}>{p}</button>)}</div>
    {last ? <>
      <ResponsiveContainer width="100%" height={205}>
        <LineChart data={points} margin={{top:12,right:24,left:0,bottom:0}}>
          <CartesianGrid vertical={false} stroke="#e0eae7" strokeDasharray="4 4"/>
          <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{fontSize:11}} minTickGap={12}/>
          <YAxis width={42} domain={["auto","auto"]} tickLine={false} axisLine={false} tick={{fontSize:11}}/>
          <Tooltip/>
          <Line dataKey="value" name={measures[key]} type="linear" stroke="#078270" strokeWidth={2.5} dot={{r:4}}/>
        </LineChart>
      </ResponsiveContainer>
      <div><span>{last.date} · {last.value}</span><span>Average {(points.reduce((s,p)=>s+p.value,0)/points.length).toFixed(1)}</span></div>
    </> : <p className="py-6 text-center">No measurements in this period.</p>}
  </section>;
}
