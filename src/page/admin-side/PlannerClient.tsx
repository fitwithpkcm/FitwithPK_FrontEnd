import React, { useEffect, useState } from "react";
import { ArrowRight, ArrowRightLeft, Check, ChevronDown, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle } from "../../components/ui/dialog";
import { IUser } from "../../interface/models/User";
import { RENDER_URL } from "../../common/Urls";
import { useAuth } from "../../hooks/use-auth";
import "./planner.css";

type DirectoryProps = {
  clients: IUser[];
  selected?: number | null;
  onPick: (id: number) => void;
  loading?: boolean;
  error?: boolean;
  retry?: () => void;
};

const name = (c: IUser) => [c.FirstName, c.LastName].filter(Boolean).join(" ") || c.EmailID || "Client";

export function ClientDirectory({clients, selected, onPick, loading, error, retry}: DirectoryProps) {
  const {user} = useAuth();
  const key = "planner-recent-" + user?.info?.IdUser;
  const [query, setQuery] = useState("");
  const [recent] = useState<number[]>(() => {
    try {
      const ids = JSON.parse(sessionStorage.getItem(key) || "[]");
      return Array.isArray(ids) ? ids.filter(Number.isInteger) : [];
    } catch { return []; }
  });
  const matches = clients.filter(c => [name(c), c.EmailID, c.Mobile, c.PlanName].some(
    v => String(v ?? "").toLowerCase().includes(query.trim().toLowerCase())
  )).sort((a,b) => name(a).localeCompare(name(b)));
  const last = recent.map(id => matches.find(c => c.IdUser === id)).filter((c): c is IUser => !!c);
  const rest = matches.filter(c => !last.includes(c));
  function group(label:string, list:IUser[]) {
    if (!list.length) return null;
    return <section>
      <h3>{label} <span>{list.length}</span></h3>
      <div className="cp-list">{list.map(c =>
        <button key={c.IdUser} aria-pressed={selected === c.IdUser} onClick={() => {
          try { sessionStorage.setItem(key, JSON.stringify([c.IdUser,...recent.filter(id => id!==c.IdUser)].slice(0,3))); }
          catch { /* Storage is optional. */ }
          onPick(c.IdUser!);
        }}>
          <i>{c.FirstName?.[0]}{c.LastName?.[0]}</i>
          <span><strong>{name(c)}</strong><small>{c.PlanName || "No coaching plan"} · {c.EmailID}</small></span>
          {selected === c.IdUser ? <Check size={18}/> : <ArrowRight size={17}/>}
        </button>
      )}</div>
    </section>;
  }
  return <div className="cp-directory">
    <label><Search size={18}/><input aria-label="Search active clients" type="search" placeholder="Search name, email, phone or plan" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {loading ? <p>Loading clients…</p> : error ? <button onClick={retry}>Unable to load clients. Retry</button> :
      !matches.length ? <p>{query ? "No clients match this search." : "No active clients assigned."}</p> :
      <>{group("Recent",last)}{group(last.length?"Other clients":"Active clients",rest)}</>}
  </div>;
}

export function PlannerClient({clients, selected, onPick, date, meals=false, guard}:DirectoryProps & {
  date:string; meals?:boolean; guard?: (action:()=>void)=>void;
}) {
  const [open,setOpen]=useState(false);
  const navigate=useNavigate();
  const client=clients.find(c=>c.IdUser===selected);
  const run=(action:()=>void)=>guard ? guard(action) : action();
  useEffect(()=>{setOpen(false)},[selected]);
  if(!client)return null;
  return <div className="cp-client">
    <button onClick={()=>setOpen(true)} aria-label={"Change client, "+name(client)}>
      <i>{client.FirstName?.[0]}{client.LastName?.[0]}</i>
      <span><strong>{name(client)}</strong><small>{client.PlanName || client.EmailID}</small></span>
      <ChevronDown size={17}/>
    </button>
    <button onClick={()=>run(()=>{
      const current = window.history.state;
      const selection = {selectedUserID:selected, plannerDate:date};
      window.history.replaceState({...current,usr:{...current?.usr,...selection}}, "");
      navigate(meals?RENDER_URL.ADMIN_WORKOUT_PLAN:RENDER_URL.ADMIN_MEAL_PLAN,
        {state:{...selection,clientOrigin:meals?"meals":"workouts"}});
    })}>
      <ArrowRightLeft size={15}/>{meals?"Workouts":"Meals"}
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="cp-dialog" aria-describedby={undefined}>
        <DialogTitle>Switch client</DialogTitle>
        <ClientDirectory clients={clients} selected={selected} onPick={id=>{
          setOpen(false);
          if(id!==selected) run(()=>onPick(id));
        }}/>
      </DialogContent>
    </Dialog>
  </div>;
}
