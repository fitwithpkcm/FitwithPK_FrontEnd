import type { ISetLog } from "../../interface/IWorkout";
import moment from "moment";

export function workingSets(logs:ISetLog[]) {
  return logs.filter(l=>!/^\[(Warm-up|Drop)\]/.test(l.Notes??""));
}

export function compatibleHistory(logs:ISetLog[],date:string,unit:string) {
  const cutoff=moment(date,"DD-MM-YYYY",true);
  return workingSets(logs).filter(l=>(l.WeightUnit??"kg")===unit&&moment(l.LogDate,"DD-MM-YYYY",true).isBefore(cutoff));
}

export function stats(logs:ISetLog[]) {
  return logs.reduce((a,l)=>{
    const w=Number(l.WeightUsed??0),r=Number(l.RepsCompleted);
    return {weight:Math.max(a.weight,w),maxReps:Math.max(a.maxReps,r),reps:a.reps+r,volume:a.volume+w*r};
  },{weight:0,maxReps:0,reps:0,volume:0});
}
