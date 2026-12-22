import React, { useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarClock, ClipboardCheck, History, MessageCircle, Search } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/use-auth";
import { RENDER_URL as routes } from "../../common/Urls";
import { httpCall } from "../../services/HttpService";
import { MobileAdminNav } from "../../components/layout/mobile-admin-nav";
import { AdminPageHeader } from "../../components/layout/page-header";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import "./action-centre.css";

const categories = {
  check: { label:"Check-ins", icon:ClipboardCheck },
  question: { label:"Messages", icon:MessageCircle },
  plan: { label:"Plans", icon:CalendarClock },
};
const priorities = ["Upcoming","Medium","High","Urgent"];
const verbs = { reply:"Reply sent", remind:"Reminder sent", resolve:"Followed up", snooze:"Snoozed" };
type Kind = keyof typeof categories;
type Action = keyof typeof verbs;
type Issue = { kind:Kind; key:string; detail:string; priority:number; question?:string; reminded?:boolean };
type Student = { id:number; name:string; issues:Issue[] };
type Event = { student:number; name:string; detail:string; action:Action; atTime:number; untilDay:string };
type Snapshot = { queue:Student[]; history:Event[]; today:string };
type Draft = { student:Student; issue:Issue; action:Action; message:string; days:number };
const endpoint = "/user/roster/actions";
const kinds = Object.keys(categories) as Kind[];
const calendar = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Dublin"});

export function ActionQueue({compact=false}:{compact?:boolean}) {
  const {user} = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [filter,setFilter] = useState<Kind|"all"|"history">("all");
  const [search,setSearch] = useState("");
  const [draft,setDraft] = useState<Draft|null>(null);
  const snapshot = useQuery<Snapshot>({
    queryKey:["coach-actions",user?.info.EmailID],
    enabled:!!user,
    queryFn:async()=>{
      const res = await httpCall({method:"post",url:endpoint,data:{}});
      if (!Array.isArray(res.data?.queue)) throw new Error("Queue unavailable");
      return res.data;
    },
    refetchInterval:60000, staleTime:0, retry:1,
  });
  const save = useMutation({
    mutationFn:async(d:Draft)=>{
      const res = await httpCall({method:"post",url:endpoint,data:{
        student:d.student.id,key:d.issue.key,action:d.action,message:d.message,days:d.days,
      }});
      if (!res.data?.success) throw new Error();
    },
    onSuccess:(_,d)=>{
      setDraft(null);
      toast.success(verbs[d.action]);
      cache.invalidateQueries({queryKey:["admin-thread",d.student.id]});
      cache.invalidateQueries({queryKey:["admin-pending-queries"]});
    },
    onError:(err:{response?:{status?:number}})=>{
      if (err.response?.status===409 || err.response?.status===404) {
        setDraft(null);
        toast.error("This item has changed. Refreshing the queue.");
      } else toast.error("Couldn’t save. Check the queue before retrying.");
    },
    onSettled:()=>cache.invalidateQueries({queryKey:["coach-actions"]}),
  });
  const queue = snapshot.data?.queue ?? [];
  const history = snapshot.data?.history ?? [];
  const matches = (s:{name:string})=>s.name.toLowerCase().includes(search.trim().toLowerCase());
  const visible = queue.filter(matches).map(s=>({...s,issues:s.issues.filter(i=>filter==="all" || i.kind===filter)}))
    .filter(s=>s.issues.length).sort((a,b)=>b.issues[0].priority-a.issues[0].priority);
  const events = history.filter(matches);
  const pending = queue.reduce((n,s)=>n+s.issues.length,0);
  const urgent = queue.reduce((n,s)=>n+s.issues.filter(i=>i.priority===3).length,0);
  const completed = history.filter(e=>["resolve","reply"].includes(e.action) &&
    calendar.format(new Date(Number(e.atTime)))===snapshot.data?.today).length;
  function open(student:Student,issue:Issue,action:Action) {
    const greeting = "Hi "+student.name.split(" ")[0]+", ";
    const message = action!=="remind" ? "" : greeting+(issue.kind==="plan"
      ? "would you like to renew your coaching plan? Let me know how you’d like to continue."
      : "please complete yesterday’s check-in when you can. Let me know if you need any help.");
    setDraft({student,issue,action,message,days:1});
  }
  function visit(path:string,id:number) {
    navigate(path,{state:{selectedUserID:id,clientOrigin:"action centre"}});
  }
  return <section className={compact?"ac ac-preview":"ac"} aria-label="Coach action centre">
    {compact && <div className="ac-heading"><h2>Action centre</h2>
      <button onClick={()=>navigate(routes.ADMIN_ACTIONS)}>View all <ArrowRight size={16}/></button></div>}
    {snapshot.isError && <p role="alert">Couldn’t refresh actions. {isAxiosError(snapshot.error) && (snapshot.error.response?.status
      ? "HTTP "+snapshot.error.response.status : "Connection unavailable.")} <button onClick={()=>snapshot.refetch()}>Retry</button></p>}
    {snapshot.isLoading && <p role="status">Checking student updates…</p>}
    {snapshot.data && <>
      <div className="ac-summary">
        <strong>{queue.length} {queue.length===1?"student needs":"students need"} attention</strong>
        <span>{pending} pending · {urgent} urgent · {completed} completed today</span>
      </div>
      <div className="ac-types">
        {kinds.map(k=>{
          const {icon:Icon,label} = categories[k];
          return <button key={k} aria-pressed={filter===k} onClick={()=>setFilter(filter===k?"all":k)}>
            <Icon size={18}/><b>{queue.reduce((n,s)=>n+s.issues.filter(i=>i.kind===k).length,0)}</b>{label}
          </button>;
        })}
      </div>
      {!compact && <div className="ac-tools">
        <button aria-pressed={filter==="all"} onClick={()=>setFilter("all")}>All</button>
        <button aria-pressed={filter==="history"} onClick={()=>setFilter("history")}><History size={16}/> History</button>
        <label><Search size={16}/><input aria-label="Search students" type="search" placeholder="Search students" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      </div>}
      {filter==="history" ? <>
        <h3>Follow-up history · Last 30 days</h3>
        {!events.length && <p>No matching follow-ups.</p>}
        {events.map((e,index)=><article key={index}>
          <div className="ac-heading"><strong>{e.name}</strong><small>{new Date(Number(e.atTime)).toLocaleString()}</small></div>
          <p>{e.detail}</p><b>{verbs[e.action]}{e.action==="snooze" && " until "+e.untilDay}</b>
        </article>)}
      </> : <>
        {!visible.length && <p>{search || filter!=="all"?"No matching actions.":"All caught up. No pending actions."}</p>}
        {visible.slice(0,compact?3:undefined).map(s=><article key={s.id}>
          <div className="ac-heading">
            <button onClick={()=>visit(routes.ADMIN_CLIENT_PROFILE,s.id)}>{s.name} <ArrowRight size={14}/></button>
            {compact && s.issues.length>1 && <small>+{s.issues.length-1} more</small>}
          </div>
          {s.issues.slice(0,compact?1:undefined).map(i=><div key={i.key} className="ac-issue">
            <div className="ac-detail"><span data-priority={i.priority}>{priorities[i.priority]}</span>{i.detail}</div>
            {i.question && <p>{i.question}</p>}
            <div className="ac-controls">
              {i.kind==="question" ? <button onClick={()=>open(s,i,"reply")}>Reply</button>
                : <button disabled={i.reminded} onClick={()=>open(s,i,"remind")}>{i.reminded?"Reminded today":"Send reminder"}</button>}
              {i.kind==="check" && <button onClick={()=>visit(routes.ADMIN_UPDATES,s.id)}>View updates</button>}
              {i.kind==="plan" && <>
                <button onClick={()=>visit(routes.ADMIN_COACH_PRICING,s.id)}>Renew plan</button>
                {!compact && <button onClick={()=>visit(routes.ADMIN_PAYMENT_HISTORY,s.id)}>Payment history</button>}
              </>}
              <button onClick={()=>open(s,i,"snooze")}>Snooze</button>
              {!compact && <button onClick={()=>open(s,i,"resolve")}>{i.kind==="plan"?"Not renewing":"Mark followed up"}</button>}
            </div>
          </div>)}
        </article>)}
      </>}
    </>}
    <Dialog open={!!draft} onOpenChange={v=>{if(!v && !save.isPending)setDraft(null);}}>
      {draft && <DialogContent className="max-w-md">
        <DialogTitle>{{reply:"Reply to ",remind:"Remind ",snooze:"Snooze for ",resolve:"Close action for "}[draft.action]}{draft.student.name}</DialogTitle>
        <DialogDescription className="max-h-40 overflow-auto break-words">{draft.issue.question || draft.issue.detail}</DialogDescription>
        <form className="ac-form" onSubmit={e=>{e.preventDefault();if(!save.isPending)save.mutate(draft);}}>
          {draft.action==="snooze" ? <select aria-label="Snooze duration" value={draft.days} onChange={e=>setDraft({...draft,days:Number(e.target.value)})}>
            <option value={1}>Until tomorrow</option><option value={3}>For 3 days</option>
          </select> : draft.action==="resolve" ?
            <p>This removes this item from your queue and records the follow-up. It won’t change the plan, submit a check-in or send a message.</p>
            : <textarea aria-label="Message" required maxLength={1000} rows={5} value={draft.message} onChange={e=>setDraft({...draft,message:e.target.value})}/>}
          <button disabled={save.isPending || (["reply","remind"].includes(draft.action) && !draft.message.trim())}>
            {save.isPending?"Saving…":({reply:"Send reply",remind:"Send reminder",resolve:"Confirm follow-up",snooze:"Snooze"})[draft.action]}
          </button>
        </form>
      </DialogContent>}
    </Dialog>
  </section>;
}

export default function ActionCentre(){
  const navigate = useNavigate();
  return <div className="studio min-h-screen pb-24">
    <AdminPageHeader title="Action centre" subtitle="Coaching" onBack={()=>navigate(routes.ADMIN_DASHBOARD)}/>
    <main className="studio-body p-4"><ActionQueue/></main>
    <MobileAdminNav/>
  </div>;
}
