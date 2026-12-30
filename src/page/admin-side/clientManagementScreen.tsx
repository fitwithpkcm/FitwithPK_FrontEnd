import { GuestManager } from "./GuestManager";
import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpDown, CalendarClock, Check, ClipboardCheck, Dumbbell, MessageCircle, MoreHorizontal, Search, UserPlus, Utensils, X } from "lucide-react";
import moment from "moment";
import { MobileAdminNav } from "../../components/layout/mobile-admin-nav";
import { Dialog, DialogContent, DialogTitle } from "../../components/ui/dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "../../components/ui/dropdown-menu";
import { IUpdatesForUser } from "../../interface/IDailyUpdates";
import { IUser } from "../../interface/models/User";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getUserListForACoach, setUpdateActiveStatus, addClientByAdmin } from "../../services/AdminServices";
import { getPendingQueriesForCoach, IPendingMealQuery } from "../../services/MealQueryService";
import { useAuth } from "../../hooks/use-auth";
import { ACCESS_STATUS, BASE_URL } from "../../common/Constant";
import { httpCall, setBaseUrl } from "../../services/HttpService";
import { isDailyUpdateComplete } from "../../lib/dailyUpdateStatus";
import { queryClient } from "../../lib/queryClient";
import { RENDER_URL as routes } from "@/common/Urls";
import { useNavigate } from "react-router-dom";
import { ThreadView } from "./admin-notifications-page";
import toast from "react-hot-toast";
import "./roster.css";
import { clientMeasurements } from "../../lib/clientMeasurements";

const { ACTIVE, PAUSE, DE_ACTIVE, DELETE, PENDING, PAYMENT_FAILED } = ACCESS_STATUS;
const statuses = new Map<number,string>([
  [ACTIVE.NUMBER,"Active"], [PAUSE.NUMBER,"Paused"], [DE_ACTIVE.NUMBER,"Inactive"],
  [PENDING.NUMBER,"Pending"], [PAYMENT_FAILED.NUMBER,"Payment failed"]
]);
const flags = [
  ["missed","Missed check-in", ClipboardCheck],
  ["expiry","Expiring soon", CalendarClock],
  ["low","Low adherence", ArrowUpDown],
  ["messages","Unanswered", MessageCircle],
] as const;
type Flag = typeof flags[number][0];
type Sort = "name"|"status"|"weight"|"adherence"|"last"|"days";
const columns: [Sort,string][] = [["name","Client"],["status","Status"],["weight","Weight"],["adherence","Adherence"],["last","Last check-in"],["days","Plan left"]];
const display = (c:IUser) => [c.FirstName,c.LastName].filter(Boolean).join(" ") || c.EmailID || "Client";

function summarize(client:IUser, logs:IUpdatesForUser[]|undefined, unread:number|undefined, today:moment.Moment) {
  const dates = Array.from({length:7},(_,i)=>today.clone().subtract(7-i,"days").format("DD-MM-YYYY"));
  const start = client.StartDate && moment(client.StartDate).startOf("day");
  const week = dates.map(day=>{
    if (start && moment(day,"DD-MM-YYYY").isBefore(start)) return null;
    return logs?.some(log=>isDailyUpdateComplete(log,day)) ?? null;
  });
  const eligible = week.filter(v=>v!=null).length;
  const adherence = eligible ? Math.round(100*week.filter(Boolean).length/eligible) : null;
  const sorted = [...(logs??[])].sort((a,b)=>moment(b.Day,"DD-MM-YYYY").valueOf()-moment(a.Day,"DD-MM-YYYY").valueOf());
  const weights = sorted.filter((l,i)=>Number(l.Weight)>0 && sorted.findIndex(s=>s.Day===l.Day && Number(s.Weight)>0)===i);
  const weight = weights.length ? Number(weights[0].Weight) : clientMeasurements(client).weight ?? null;
  const change = weights.length>1 ? Number((Number(weights[0].Weight)-Number(weights[1].Weight)).toFixed(1)) : null;
  const end = client.EndDate ? moment(client.EndDate).startOf("day") : null;
  const days = end?.isValid()?end.diff(today,"days"):null;
  const active = client.ActiveStatus===ACTIVE.NUMBER;
  const status = statuses.get(client.ActiveStatus??0)??"Other";
  const attention = {
    missed:active && week[6]===false,
    expiry:active && days!=null && days>=0 && days<=7,
    low:active && adherence!=null && adherence<70,
    messages:!!unread
  };
  const last = sorted.length ? moment(sorted[0].Day,"DD-MM-YYYY").valueOf() : null;
  const points = weights.filter(l=>dates.includes(l.Day!) || l.Day===today.format("DD-MM-YYYY")).reverse();
  return { client, name:display(client), status, active, week, eligible, dates, adherence, weight, profileWeight: !weights.length && weight!=null, change, days, last, points, attention, unread };
}
type Row = ReturnType<typeof summarize>;

function Trend({row}:{row:Row}) {
  const values = row.points.map(l=>Number(l.Weight));
  if(values.length<2) return <p>Two recent weights are needed for a trend.</p>;
  const min=Math.min(...values), range=Math.max(...values)-min;
  const xy=values.map((v,i)=>[10+300*i/(values.length-1),range?76-64*(v-min)/range:44]);
  return <figure>
    <svg viewBox="0 0 320 88" aria-label="Recent weight trend in kilograms" role="img">
      <path d="M10 12H310 M10 44H310 M10 76H310" stroke="#dceae6"/>
      <polyline points={xy.map(p=>p.join(",")).join(" ")} fill="none" stroke="#078270" strokeWidth="3" strokeLinejoin="round"/>
      {xy.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={4} fill="#078270"><title>{row.points[i].Day} · {values[i]} kg</title></circle>)}
    </svg>
    <figcaption>{[0,values.length-1].map(i=><span key={i}>{moment(row.points[i].Day,"DD-MM-YYYY").format("D MMM")} · {values[i]} kg</span>)}</figcaption>
  </figure>;
}

export default function ClientManagementScreen() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const email=user?.info?.EmailID;
  const saved = window.history.state?.clientFilters;
  const [searchTerm,setSearchTerm]=useState<string>(saved?.searchTerm ?? "");
  const [status,setStatus]=useState<string>(saved?.status ?? "Active");
  const [flag,setFlag]=useState<Flag|null>(saved?.flag ?? null);
  const [sort,setSort]=useState<Sort>(saved?.sort ?? "status");
  const [reverse,setReverse]=useState<boolean>(saved?.reverse ?? false);
  const [selected,setSelected]=useState<number>();
  const [mode,setMode]=useState<"profile"|"edit"|"chat">("profile");
  const today=moment().startOf("day");
  const date=today.format("YYYY-MM-DD");
  useEffect(()=>{setBaseUrl(BASE_URL)},[]);
  const roster=useQuery({
    queryKey:["coach-userlist",email],
    queryFn:async()=>{
      const res=await getUserListForACoach(null);
      if(!Array.isArray(res.data.data)) throw Error("Roster unavailable");
      return res.data.data;
    }
  });
  const activity=useQuery<IUpdatesForUser[]>({
    queryKey:["roster-activity",email,date],
    queryFn:async()=>{
      const res=await httpCall({url:"/user/roster/activity",method:"post",data:{day:date}});
      if(!Array.isArray(res.data.data)) throw Error("Activity unavailable");
      return res.data.data;
    }
  });
  const inbox=useQuery<IPendingMealQuery[]>({
    queryKey:["admin-pending-queries",email],
    queryFn:async()=> (await getPendingQueriesForCoach()).data.data,
    refetchInterval:60000
  });
  function refresh(){
    for(const key of ["coach-userlist","coach-userlist-dashboard","coach-userlist-updates-dashboard","users-for-coach-workout","coach-userlist-mealplan","coach-userlist-messenger","roster-activity"]){
      queryClient.invalidateQueries({queryKey:[key]});
    }
  }
  const update=useMutation({
    mutationFn:async({client,value}:{client:IUser;value:number})=>{
      const res=await setUpdateActiveStatus({AcceptingUserID:client.IdUser,ActiveStatus:value});
      if(!res.data.success) throw Error();
    },
    onSuccess:()=>{refresh();toast.success("Client status updated");},
    onError:()=>toast.error("Could not update client status")
  });
  const edit=useMutation({
    mutationFn:async(data:Record<string,unknown>)=>{
      const res=await httpCall({url:"/user/roster/edit",method:"post",data});
      if(!res.data.success) throw Error();
    },
    onSuccess:()=>{refresh();setMode("profile");toast.success("Contact details updated");},
    onError:()=>toast.error("Could not save contact details")
  });
  // Add Client modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");

  const { mutate: addClient, isPending: addingClient } = useMutation({
    mutationFn: () => addClientByAdmin({ EmailID: newEmail, FirstName: newFirstName, LastName: newLastName }),
    onSuccess: (res: any) => {
      if (res.data?.success) {
        toast.success("Client added! They can now log in with their email and set their password.");
        setShowAddModal(false);
        setNewEmail(""); setNewFirstName(""); setNewLastName("");
        refresh();
      } else {
        toast.error(res.data?.message || "Failed to add client");
      }
    },
    onError: () => toast.error("Failed to add client"),
  });


  const byClient=new Map<number,IUpdatesForUser[]>();
  activity.data?.forEach(log=>{
    const group=byClient.get(log.IdUser!)??[];
    group.push(log);
    byClient.set(log.IdUser!,group);
  });
  const rows=(roster.data??[]).filter(c=>c.ActiveStatus!==DELETE.NUMBER).map(c=>
    summarize(c,activity.data?byClient.get(c.IdUser!)??[]:undefined,inbox.data?.filter(q=>q.IdUser===c.IdUser).length,today));
  const row=rows.find(r=>r.client.IdUser===selected);
  const searched=rows.filter(r=>[r.name,r.client.EmailID,r.client.Mobile].some(v=>String(v??"").toLowerCase().includes(searchTerm.trim().toLowerCase())));
  const statusList=["All","Active","Paused","Inactive",...new Set(rows.map(r=>r.status).filter(s=>!["Active","Paused","Inactive"].includes(s)))];
  const visible=searched.filter(r=>(status==="All"||r.status===status)&&(!flag||r.attention[flag])).sort((a,b)=>{
    const x=a[sort],y=b[sort];
    if(x==null||y==null) return x==null?(y==null?0:1):-1;
    const cmp=sort==="status"?statusList.indexOf(a.status)-statusList.indexOf(b.status):
      typeof x==="string"?x.localeCompare(String(y)):x-Number(y);
    return (reverse?-cmp:cmp)||a.name.localeCompare(b.name);
  });
  function open(r:Row,view:typeof mode="profile"){setSelected(r.client.IdUser);setMode(view);}
  function go(r:Row,url:string,managePlan=false){
    window.history.replaceState({...window.history.state,clientFilters:{searchTerm,status,flag,sort,reverse}}, "");
    navigate(url,{state:{selectedUserID:r.client.IdUser,managePlan,clientStatus:r.client.ActiveStatus,clientOrigin:"clients"}});
  }
  function change(r:Row,label:string,value:number){
    if(window.confirm(label+" "+r.name+"?"+(value===DELETE.NUMBER?" This cannot be undone.":"")))update.mutate({client:r.client,value});
  }
  const planLeft=(days:number|null)=>days==null?"—":days<0?"Expired":days===0?"Today":days+"d";
  const delta=(r:Row)=>r.profileWeight?"Profile":r.change==null?"":(r.change>0?"+":"")+r.change+" kg";
  const available=(key:Flag)=>roster.data && (key==="messages"?inbox.data:key==="expiry"||activity.data);
  const clear=()=>{setStatus("Active");setFlag(null);setSearchTerm("");};

  return (<div className="roster">
    <header><div className="rs-width">
      <button aria-label="Dashboard" onClick={()=>navigate(routes.ADMIN_DASHBOARD)}><ArrowLeft size={20}/></button>
      <h1>Clients</h1>
      {Number(user?.info?.IsAdmin)===1 && <GuestManager onSaved={()=>roster.refetch()} />}
      <button className="rs-add" onClick={()=>setShowAddModal(true)}><UserPlus size={17}/> Add client</button>
    </div></header>
    <div className="rs-sticky">
      <div className="rs-width">
        <label><Search size={18}/><input aria-label="Search clients" placeholder="Search name, email or phone" type="search" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/></label>
        <div className="rs-tabs">{statusList.map(s=><button key={s} aria-pressed={status===s&&!flag} onClick={()=>{setFlag(null);setStatus(s)}}>
          {s} <b>{s==="All"?searched.length:searched.filter(r=>r.status===s).length}</b>
        </button>)}</div>
      </div>
    </div>
    <main className="rs-width">
      <h2>Needs attention</h2>
      <div className="rs-flags">{flags.map(([key,label,Icon])=>
        <button key={key} aria-pressed={flag===key} disabled={!available(key)} onClick={()=>{setStatus("All");setFlag(flag===key?null:key)}}>
          <i><Icon size={18}/></i><span>{label}</span><b>{available(key)?searched.filter(r=>r.attention[key]).length:"—"}</b>
        </button>)}</div>
      <p className="rs-caption">Missed or incomplete yesterday · Plans ending within 7 days · Low adherence below 70% of daily check-ins</p>
      {(activity.isError||inbox.isError)&&<p role="alert">{activity.isError?"Activity":"Messages"} unavailable. <button onClick={()=>{activity.refetch();inbox.refetch()}}>Retry</button></p>}
      <div className="rs-heading">
        <h2>{flags.find(f=>f[0]===flag)?.[1]??(status==="All"?"All clients":status)} <small>{visible.length}</small></h2>
        {(flag||searchTerm||status!=="Active")&&<button onClick={clear}>Clear filters</button>}
        <select aria-label="Sort clients" value={sort} onChange={e=>{setSort(e.target.value as Sort);setReverse(false)}}>
          {columns.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <button aria-label="Reverse order" onClick={()=>setReverse(!reverse)}><ArrowUpDown size={16}/></button>
      </div>
      {roster.isLoading?<p>Loading clients…</p>:roster.isError?<button onClick={()=>roster.refetch()}>Couldn’t load clients. Retry</button>:!visible.length?<p>No matching clients.</p>:
      <table>
        <thead><tr>{columns.map(([key,label])=><th key={key} aria-sort={sort!==key?"none":reverse?"descending":"ascending"}>
          <button onClick={()=>{setReverse(key===sort&&!reverse);setSort(key)}}>{label} {sort===key?(reverse?"↓":"↑"):""}</button></th>)}<th aria-label="Actions"/></tr></thead>
        <tbody>{visible.map(r=>{
          const c=r.client;
          return <tr key={c.IdUser} data-status={r.status}>
            <td><button className="rs-name" onClick={()=>open(r)}>
              <i>{c.FirstName?.[0]}{c.LastName?.[0]}</i><span><strong>{r.name} {!!r.unread&&<MessageCircle size={14}/>}</strong><small>{c.PlanName||"No plan assigned"}</small></span>
            </button></td>
            <td><span className="rs-status" data-status={r.status}>{r.status}</span></td>
            <td data-label="Weight">{r.weight==null?"—":r.weight+" kg"} <small>{delta(r)}</small></td>
            <td data-label="Adherence">{r.adherence==null?"—":r.adherence+"%"}{r.adherence!=null&&<progress value={r.adherence} max={100}/>}</td>
            <td data-label="Last check-in">{r.last?moment(r.last).format("D MMM"):activity.data?"None":"—"}{r.attention.missed&&<small>Missed yesterday</small>}</td>
            <td data-label="Plan left" className={r.attention.expiry?"rs-warning":""}>{planLeft(r.days)}</td>
            <td>
              <DropdownMenu><DropdownMenuTrigger disabled={update.isPending} aria-label={"Actions for "+r.name}><MoreHorizontal size={20}/></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={()=>go(r,routes.ADMIN_CLIENT_HEALTH)}>Health overview</DropdownMenuItem>
                  <DropdownMenuItem onSelect={()=>go(r,routes.ADMIN_CLIENT_PROFILE)}>View full profile</DropdownMenuItem>
                  <DropdownMenuItem onSelect={()=>open(r,"chat")}>Send message</DropdownMenuItem>
                  <DropdownMenuItem onSelect={()=>open(r,"edit")}>Edit client</DropdownMenuItem>
                  <DropdownMenuItem onSelect={()=>go(r,routes.ADMIN_CLIENT_PROFILE,true)}>Manage subscription</DropdownMenuItem>
                  <DropdownMenuSeparator/>
                  {r.active?<DropdownMenuItem onSelect={()=>change(r,"Pause",PAUSE.NUMBER)}>Pause coaching</DropdownMenuItem>:
                    <DropdownMenuItem onSelect={()=>change(r,"Activate",ACTIVE.NUMBER)}>Activate</DropdownMenuItem>}
                  {c.ActiveStatus!==DE_ACTIVE.NUMBER&&<DropdownMenuItem onSelect={()=>change(r,"Deactivate",DE_ACTIVE.NUMBER)}>Deactivate</DropdownMenuItem>}
                  <DropdownMenuSeparator/>
                  <DropdownMenuItem className="text-red-600" onSelect={()=>change(r,"Delete",DELETE.NUMBER)}>Delete client</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </td>
          </tr>;
        })}</tbody>
      </table>}
    </main>
    <MobileAdminNav/>
    {row&&<Dialog open onOpenChange={v=>{if(!v)setSelected(undefined)}}>
      <DialogContent className={"rs-sheet "+(mode==="chat"?"rs-chat":"")} aria-describedby={undefined}>
        <DialogTitle className={mode==="chat"?"sr-only":"pr-6"}>{mode==="edit"?"Edit client":row.name}</DialogTitle>
        {mode==="chat"?<ThreadView client={row.client} onBack={()=>setMode("profile")}/>:mode==="edit"?
          <form onSubmit={e=>{e.preventDefault();edit.mutate({IdUser:row.client.IdUser,...Object.fromEntries(new FormData(e.currentTarget))})}}>
            {(["FirstName","LastName","Mobile"] as const).map((field,i)=><label key={field}>{["First name","Last name","Phone"][i]}
              <input name={field} maxLength={50} required={!i} defaultValue={row.client[field]??""}/></label>)}
            <button className="rs-primary" disabled={edit.isPending}>Save changes</button>
          </form>:
          <>
            <p>{row.client.EmailID} {row.client.Mobile&&" · "+row.client.Mobile}</p>
            <div className="rs-plan"><strong>{row.client.PlanName||"No subscription"}</strong>
              <span>{row.days!=null?"Ends "+moment(row.client.EndDate).format("D MMM YYYY"):""}</span>
              <button onClick={()=>go(row,routes.ADMIN_CLIENT_PROFILE,true)}>Manage</button></div>
            <div><h3>Check-ins · {row.adherence==null?"—":row.adherence+"%"}</h3>
              <div className="rs-week">{row.dates.map((day,i)=><span key={day}>{moment(day,"DD-MM-YYYY").format("ddd D")}
                <i data-done={row.week[i]}>{row.week[i]?<Check size={16}/>:row.week[i]===false?"×":"—"}</i></span>)}</div>
            </div>
            <div><h3>Weight {row.weight!=null&&"· "+row.weight+" kg"} <small>{delta(row)}</small></h3><Trend row={row}/></div>
            <div className="rs-shortcuts">
              <button disabled={!row.active} onClick={()=>go(row,routes.ADMIN_MEAL_PLAN)}><Utensils/>Meals</button>
              <button disabled={!row.active} onClick={()=>go(row,routes.ADMIN_WORKOUT_PLAN)}><Dumbbell/>Workouts</button>
              <button disabled={!row.active} onClick={()=>go(row,routes.ADMIN_UPDATES)}><ClipboardCheck/>Updates</button>
              <button onClick={()=>setMode("chat")}><MessageCircle/>Message</button>
            </div>
            {!row.active&&<p>Meals, workouts and updates require an active client.</p>}
            <button className="w-full rounded-xl border py-3 font-semibold" onClick={()=>go(row,routes.ADMIN_CLIENT_HEALTH)}>Health overview</button>
            <button className="rs-primary" onClick={()=>go(row,routes.ADMIN_CLIENT_PROFILE)}>View full profile</button>
          </>}
      </DialogContent>
    </Dialog>}
      {/* Add Client Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900">Add New Client</h2>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <p className="text-sm text-gray-500 mb-5 leading-relaxed">
              Enter the client's details. They will log in with this email and set their own password on first login.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Email Address *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">First Name *</label>
                <input
                  type="text"
                  value={newFirstName}
                  onChange={e => setNewFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={newLastName}
                  onChange={e => setNewLastName(e.target.value)}
                  placeholder="Last name (optional)"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => addClient()}
                disabled={!newEmail || !newFirstName || addingClient}
                className="flex-1 py-3 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {addingClient ? "Adding…" : "Add Client"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

  );
}
