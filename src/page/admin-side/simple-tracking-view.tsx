import React, { useEffect, useRef, useState } from "react";
import moment from "moment";
import { ArrowLeft, Bell, CheckCheck, ChevronRight, Eye, Loader2, Search } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ACCESS_STATUS, BASE_URL } from "../../common/Constant";
import { Snapshot, summarizeWeek, direction } from "../../lib/weeklyReview";
import { httpCall, setBaseUrl } from "../../services/HttpService";
import { getUserListWithUpdates_ForCoach, getUserListWithWeeklyUpdates_ForCoach, sendReminderNotification } from "../../services/AdminServices";
import { acknowledgeDailyUpdate, acknowledgeWeeklyUpdate } from "../../services/UpdateServices";
import { useAuth } from "../../hooks/use-auth";
import { IUpdatesForUser } from "../../interface/IDailyUpdates";
import { getReviewDate, isDailyUpdateComplete } from "../../lib/dailyUpdateStatus";
import { ClientBack } from "./ClientBack";
import { MobileAdminNav } from "../../components/layout/mobile-admin-nav";
import UserDailyDetailView from "./user-details-view";
import WeeklyTrackingView from "./weekly-track-view";
import "./coach-reviews.css";

type Mode = "daily" | "weekly";
const filters = ["All", "To review", "Missing", "Seen"] as const;
type Filter = typeof filters[number];
const fullName = (client:IUpdatesForUser) => [client.FirstName,client.LastName].filter(Boolean).join(" ") || "Client";
const metric = (value:unknown, unit:string) => value == null || value === "" ? "—" : Number(value).toLocaleString()+unit;

export default function SimpleTrackingView() {
  const {user} = useAuth();
  const coach = user?.info?.EmailID;
  const cache = useQueryClient();
  const [mode,setMode] = useState<Mode>(window.location.hash==="#weekly"?"weekly":"daily");
  const [filter,setFilter] = useState<Record<Mode,Filter>>({daily:"All",weekly:"All"});
  const [search,setSearch] = useState("");
  const [selected,setSelected] = useState<number|null>(null);
  const requested = useRef(window.history.state?.usr?.selectedUserID);
  const daily = mode==="daily";
  const yesterday = getReviewDate();
  const end = moment().startOf("day");
  const start = end.clone().subtract(6,"days");
  const period = daily ? "Yesterday · "+moment(yesterday,"DD-MM-YYYY").format("ddd, D MMM") :
    start.format("D MMM")+" – "+end.format("D MMM");
  useEffect(()=>{setBaseUrl(BASE_URL)},[]);
  const clients = useQuery({
    queryKey:["coach-userlist",yesterday,coach],
    queryFn:async()=>{
      const res = await getUserListWithUpdates_ForCoach({Day:yesterday});
      if(!Array.isArray(res.data.data)) throw Error("Clients unavailable");
      return res.data.data.filter(c=>c.ActiveStatus===ACCESS_STATUS.ACTIVE.NUMBER);
    }
  });
  const weeks = useQuery({
    queryKey:["coach-userlist-weekly",coach],
    queryFn:async()=>{
      const res = await getUserListWithWeeklyUpdates_ForCoach(0);
      if(!Array.isArray(res.data.data)) throw Error("Weekly updates unavailable");
      return res.data.data;
    }
  });
  useEffect(()=>{
    if(!requested.current || !clients.data) return;
    if(clients.data.some(c=>c.IdUser===requested.current)) setSelected(requested.current);
    requested.current=null;
  },[clients.data]);
  const asOf=end.clone().subtract(1,"day").format("YYYY-MM-DD");
  const snapshot=useQuery<Snapshot>({
    queryKey:["review-snapshot",coach,asOf],enabled:!daily && !!coach,
    queryFn:async()=>{
      const res=await httpCall({url:"/user/roster/weekly",method:"post",data:{day:asOf}});
      if(!res.data.success) throw Error("Weekly breakdown unavailable");
      return res.data.data;
    }
  });
  const byId = new Map(weeks.data?.map(w=>[w.IdUser,w]));
  const rows = (clients.data??[]).map(client=>{
    const week = byId.get(client.IdUser!);
    const date = moment(daily?client.Day:week?.DateRange,"DD-MM-YYYY",true);
    const current = daily ? client.Day===yesterday : date.isBetween(start,end,"day","[]");
    const complete = daily ? isDailyUpdateComplete(client,yesterday) : current && !!week?.IdWeeklyStats;
    const entry = daily ? client : week;
    const state:Filter = !complete ? "Missing" : entry?.SeenByCoach ? "Seen" : "To review";
    const caption = !date.isValid() ? "No check-ins yet" :
      (complete?"Submitted ":current?"Incomplete · ":"Latest ")+date.format("D MMM YYYY");
    return {client,week,state,caption,current,date,entry};
  });
  type Row = typeof rows[number];
  const act = useMutation({
    mutationFn:async({client,week,state}:Row)=>{
      const result = state==="Missing" ? await sendReminderNotification({IdUser:client.IdUser!}) :
        daily ? await acknowledgeDailyUpdate({IdStats:client.IdStats!,IdUser:client.IdUser!,Day:client.Day}) :
        await acknowledgeWeeklyUpdate({IdWeeklyStats:week!.IdWeeklyStats!,IdUser:client.IdUser!,DateRange:week!.DateRange});
      if(!result.data.success) throw Error(result.data.message || "Could not complete the request");
      return state;
    },
    onSuccess:state=>{
      toast.success(state==="Missing"?"Reminder sent":"Marked as seen");
      if(state!=="Missing"){
        cache.invalidateQueries({queryKey:["coach-userlist"]});
        cache.invalidateQueries({queryKey:["coach-userlist-weekly"]});
      }
    },
    onError:(err:Error)=>toast.error(err.message)
  });
  const count = (key:Filter)=>key==="All"?rows.length:rows.filter(r=>r.state===key).length;
  const completed = rows.length-count("Missing");
  const pct = rows.length ? Math.round(100*completed/rows.length) : 0;
  const visible = rows.filter(r=>(filter[mode]==="All"||filter[mode]===r.state) &&
    fullName(r.client).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b)=>filters.indexOf(a.state)-filters.indexOf(b.state) ||
      (b.date.valueOf()||0)-(a.date.valueOf()||0) || fullName(a.client).localeCompare(fullName(b.client)));
  const active = rows.find(r=>r.client.IdUser===selected);
  const pending=rows.find(r=>r.state==="To review" && r.client.IdUser!==selected);
  const loading = clients.isLoading || (!daily && weeks.isLoading);
  const failed = clients.isError || (!daily && weeks.isError);
  const scroll = useRef<HTMLDivElement>(null);
  const offset = useRef(0);
  useEffect(()=>{
    if(scroll.current) scroll.current.scrollTop=selected ? 0 : offset.current;
  },[selected,mode]);
  const back=()=>{
    setSelected(null);
    if(daily) clients.refetch(); else weeks.refetch();
  };

  return <div className="cr-page">
    <header>
      <div className="cr-wrap">
        <div className="cr-title">
          {window.history.state?.usr?.clientOrigin ? <ClientBack/> :
            active&&<button aria-label="Back to updates" onClick={back}><ArrowLeft size={20}/></button>}
          <div><small>{active?"Client history":"Coach dashboard"}</small>
            <h1>{active?fullName(active.client):"Updates"}</h1>
          </div>
        </div>
        <div className="cr-modes">
          {(["daily","weekly"] as const).map(key=>
            <button key={key} aria-pressed={mode===key} onClick={()=>{if(!selected)offset.current=0;setMode(key)}}>{key==="daily"?"Daily":"Weekly"}</button>)}
        </div>
      </div>
    </header>
    <div className="cr-scroll" ref={scroll}>
      <main className="cr-wrap">
        {!daily&&snapshot.isError&&<button className="cr-empty" onClick={()=>snapshot.refetch()}>Weekly breakdown unavailable. Retry</button>}
        {active ? (daily ? <UserDailyDetailView userId={selected!}/> :
          <WeeklyTrackingView key={selected} userId={selected!} snapshot={snapshot.data} asOf={asOf}
            onReviewed={()=>cache.invalidateQueries({queryKey:["coach-userlist-weekly"]})}
            next={pending?()=>setSelected(pending.client.IdUser!):undefined} clientName={fullName(active.client)}/>) :
        failed ? <button className="cr-empty" onClick={()=>{clients.refetch();weeks.refetch()}}>Unable to load updates. Retry</button> :
        loading ? <p className="cr-empty">Loading check-ins…</p> :
        <>
          <section className="cr-summary">
            <div className="cr-ring" style={{background:`conic-gradient(#c1fa63 ${pct}%, #ffffff24 0)`}}><strong>{rows.length?pct+"%":"—"}</strong></div>
            <div><small>{period}</small><h2>{completed} of {rows.length} checked in</h2>
              <p>{count("To review")} awaiting review · {count("Missing")} {daily?"missing or incomplete":"missing"}</p></div>
          </section>
          <div className={daily?"cr-tools":"cr-tools wr-tools"}>
            <label><Search size={18}/><input aria-label="Search clients" placeholder="Search clients" type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
            <div>{filters.map(key=><button key={key} aria-pressed={filter[mode]===key} onClick={()=>setFilter({...filter,[mode]:key})}>{daily?key:({All:"Clients",Seen:"Reviewed","To review":"To review",Missing:"Missing"})[key]} <b>{count(key)}</b></button>)}</div>
          </div>
          <div className="cr-list">
            {visible.map(r=>{
              const {client:c,week:w,state,entry}=r;
              const busy=act.isPending && act.variables.client.IdUser===c.IdUser;
              const profile=snapshot.data?.profiles.find(p=>p.IdUser===c.IdUser);
              const diet=!daily && snapshot.data?summarizeWeek(snapshot.data,c.IdUser!,asOf).diet:null;
              const delta=w?.Weight!=null && profile?.previous!=null?w.Weight-profile.previous:null;
              const values=daily?[["Steps",metric(c.Steps,"")],["Water",metric(c.Water," L")],["Sleep",metric(c.Sleep," h")],["Weight",metric(c.Weight," kg")]]:
                [["Weight",metric(w?.Weight," kg")],["Δ kg",delta==null?"—":(delta>0?"+":"")+delta.toFixed(1)],["Diet",metric(diet,"%")],["Waist",metric(w?.Waist," cm")],["Body fat",metric(w?.BodyFat,"%")],["Hips",metric(w?.BodyHip," cm")]];
              return <article key={c.IdUser}>
                <button className="cr-open" onClick={()=>{offset.current=scroll.current?.scrollTop??0;setSelected(c.IdUser!)}}>
                  <span className="cr-person"><i>{c.FirstName?.[0]}{c.LastName?.[0]}</i><span><strong>{fullName(c)}</strong><small>{r.caption}</small></span></span>
                  {r.current&&<span className={daily?"cr-metrics":"cr-metrics wr-metrics"}>{values.map(([key,value])=><span key={key} data-trend={key==="Δ kg"?direction(profile?.previous,w?.Weight,Number(profile?.target)):""}><small>{key}</small>{value}</span>)}</span>}
                  <ChevronRight size={17}/>
                </button>
                <div className="cr-actions">
                  <span data-state={state}>{state==="Missing"&&r.current?"Incomplete":!daily&&state==="Seen"?"Reviewed":state}</span>
                  {state==="Seen"?<small title={entry?.SeenAt}><CheckCheck size={15}/>{entry?.SeenAt?moment(entry.SeenAt).format("D MMM, h:mm a"):"Reviewed"}</small>:
                    (daily||state!=="Missing")&&<button disabled={act.isPending} onClick={()=>act.mutate(r)}
                      title={state==="Missing"?"Send a reminder":"Mark as seen and notify client"}>
                      {busy?<Loader2 size={15} className="animate-spin"/>:state==="Missing"?<Bell size={15}/>:<Eye size={15}/>}
                      {state==="Missing"?"Remind":daily?"Mark seen":"Review & notify"}
                    </button>}
                </div>
              </article>;
            })}
            {!visible.length&&<p className="cr-empty">{rows.length?"No clients match these filters.":"No active clients assigned."}</p>}
          </div>
        </>}
      </main>
    </div>
    {(!active||daily)&&<MobileAdminNav/>}
  </div>;
}
