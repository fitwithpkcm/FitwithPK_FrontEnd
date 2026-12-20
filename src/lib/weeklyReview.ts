import moment from "moment";
import type { IDailyStats } from "../interface/IDailyUpdates";

export type Snapshot = {
  daily: IDailyStats[];
  workouts: {IdUser:number; ScheduledDate:string; Status:string}[];
  profiles: {IdUser:number; previous?:number; target?:string; targets?:unknown}[];
};

export function summarizeWeek(data:Snapshot,id:number,end:string) {
  const last = moment(end,"YYYY-MM-DD",true);
  const within = (value?:string)=>moment(value,"DD-MM-YYYY",true)
    .isBetween(last.clone().subtract(6,"days"),last,"day","[]");
  const unique = new Map<string,IDailyStats>();
  for(const d of data.daily){
    if(d.IdUser===id && d.Day && within(d.Day) && Number(d.IdStats)>(unique.get(d.Day)?.IdStats??0))
      unique.set(d.Day,d);
  }
  const days = [...unique.values()].sort((a,b)=>moment(b.Day,"DD-MM-YYYY").diff(moment(a.Day,"DD-MM-YYYY")));
  const average = (key:keyof IDailyStats, rating=false)=>{
    const values=days.flatMap(d=>{
      const n=Number(d[key]);
      return d[key]!=null && d[key]!=="" && Number.isFinite(n) && (!rating || n>=1 && n<=5)?[n]:[];
    });
    return values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
  };
  const sessions=data.workouts.filter(w=>w.IdUser===id && within(w.ScheduledDate));
  const diet=average("Diet_Follow",true);
  return {
    days, diet:diet==null?null:Math.round(diet*20), workout:average("WorkOut",true),
    scheduled:sessions.length, done:sessions.filter(w=>w.Status==="Completed").length,
    steps:average("Steps"),sleep:average("Sleep"),water:average("Water"),
    complete:days.filter(d=>[d.Weight,d.Steps,d.Water,d.Sleep,d.Diet_Follow,d.WorkOut].every(v=>v!=null)).length
  };
}

export function progress(start?:number,current?:number,target?:number){
  if(!start || !current || !target || start===target) return null;
  return Math.min(100,Math.max(0,Math.round((current-start)*100/(target-start))));
}
export function direction(previous?:number,current?:number,target?:number){
  if(!previous || !current || !target) return "";
  const change=Math.abs(current-target)-Math.abs(previous-target);
  return change<0?"closer":change>0?"further":"";
}
