import React from "react";
import moment from "moment";
import { CheckCheck, Eye } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { IDailyStats } from "../../interface/IDailyUpdates";
import { getDailyUpdate, acknowledgeDailyUpdate } from "../../services/UpdateServices";
import { sleepSummary } from "../../lib/sleep";
import DietAdherenceBadge from "../../components/ui/diet-adherence-badge";
import toast from "react-hot-toast";

export default function UserDailyDetailView({userId}:{userId:number}) {
  const history=useQuery({
    queryKey:[`daily_updates_for_${userId}`],
    queryFn:async()=>{
      const res=await getDailyUpdate({IdUser:userId,showEmpty:true});
      if(!Array.isArray(res.data.data)) throw Error("History unavailable");
      return res.data.data;
    }
  });
  const mark=useMutation({
    mutationFn:async(day:IDailyStats)=>{
      const res=await acknowledgeDailyUpdate({IdStats:day.IdStats!,IdUser:userId,Day:day.Day});
      if(!res.data.success) throw Error();
    },
    onSuccess:()=>{toast.success("Marked as seen");history.refetch()},
    onError:()=>toast.error("Could not acknowledge this check-in")
  });
  if(history.isLoading)return <p className="cr-empty">Loading daily history…</p>;
  if(history.isError)return <button className="cr-empty" onClick={()=>history.refetch()}>Unable to load daily history. Retry</button>;
  if(!history.data?.length)return <p className="cr-empty">No daily updates yet.</p>;
  const date=(day:IDailyStats)=>moment(day.Day||day.DayDate,"DD-MM-YYYY",true);
  const days=[...history.data].sort((a,b)=>date(b).valueOf()-date(a).valueOf());
  return <section className="cr-days">
    {days.map((day,index)=>{
      const workout=day.WorkOut_Follow??day.WorkOut;
      const sleep=sleepSummary(day.SleepDetails);
      const label=date(day).isValid()?date(day).format("ddd, D MMM YYYY"):"Date unavailable";
      return <article key={day.IdStats??label+index}>
        <div className="cr-heading">
          <div><small>Day {days.length-index}</small><h3>{label}</h3></div>
          {!day.IdStats?<small>No check-in</small>:day.SeenByCoach?
            <small title={day.SeenAt}><CheckCheck size={16}/> Seen {day.SeenAt&&moment(day.SeenAt).format("D MMM, h:mm a")}</small>:
            <button disabled={mark.isPending} onClick={()=>mark.mutate(day)} title="Mark as seen and notify client"><Eye size={16}/> Mark seen</button>}
        </div>
        {!!day.IdStats&&<>
          <div className="cr-values">
            <div><small>Steps</small>{day.Steps!=null?Number(day.Steps).toLocaleString():"—"}</div>
            <div><small>Water</small>{day.Water!=null?day.Water+" L":"—"}</div>
            <div><small>Sleep</small>{day.Sleep!=null?day.Sleep+" h":"—"}{sleep&&<small>{sleep}</small>}</div>
            <div><small>Weight</small>{day.Weight!=null?day.Weight+" kg":"—"}</div>
            <div><small>Diet</small>{day.Diet_Follow?<DietAdherenceBadge rating={day.Diet_Follow}/>:"—"}</div>
            <div><small>Workout</small>{workout!=null?workout+"/5":"—"}</div>
          </div>
          {day.Notes?.trim()&&<p><b>Notes</b> {day.Notes}</p>}
        </>}
      </article>;
    })}
  </section>;
}
