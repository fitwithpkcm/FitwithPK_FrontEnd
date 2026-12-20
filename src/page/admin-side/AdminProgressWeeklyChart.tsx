import React, { useState } from "react";
import moment from "moment";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { RefreshCw } from "lucide-react";
import { IBodyMeasurement } from "../../interface/IBodyMeasurement";

export const measures = {
  Weight:"Weight (kg)", Waist:"Waist (cm)", BodyFat:"Body fat (%)", BodyHip:"Hips (cm)",
  Neck:"Neck (cm)", Chest:"Chest (cm)", UpperArm:"Upper arm (cm)", Quadriceps:"Thigh (cm)"
};
const periods = ["Week","Month","6 months","Year"] as const;

export default function GraphDataChart({records, refresh,keyName:key,setKey}:{
  keyName:keyof typeof measures; setKey:(key:keyof typeof measures)=>void; records:IBodyMeasurement[]; refresh:()=>void;
}) {
  const [period,setPeriod]=useState<typeof periods[number]>("6 months");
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
      <strong className="cr-trend-title">{measures[key]} trend</strong>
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
    <fieldset className="cr-tiles" aria-label="Chart measurement">
      {(Object.keys(measures) as (keyof typeof measures)[]).map(field=>{
        const row=records.slice().reverse().find(r=>r[field]!=null && moment(r.DateRange,"DD-MM-YYYY").isBetween(start,today,"day","[]"));
        const [name,unit]=measures[field].split(" (");
        return <button key={field} aria-pressed={field===key} onClick={()=>setKey(field)}>
          <span>{name}</span><b>{row?.[field]??"—"}</b> {unit.slice(0,-1)}
        </button>
      })}
    </fieldset>
  </section>;
}
