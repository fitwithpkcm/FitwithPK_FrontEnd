import React, {useRef,useState} from "react";
import moment from "moment";
import {useNavigate} from "react-router-dom";
import {Dumbbell,MessageCircle,Utensils,CheckCheck,ArrowRight,ChartNoAxesCombined} from "lucide-react";
import {RENDER_URL} from "../../common/Urls";
import {Dialog, DialogContent, DialogTitle} from "../../components/ui/dialog";
import {ThreadView} from "./admin-notifications-page";
import "./roster.css";
import "./weekly-review.css";
import {dashboardTargets} from "../../lib/dashboard";
import {Snapshot, summarizeWeek, progress, direction} from "../../lib/weeklyReview";
import type {IBodyMeasurement} from "../../interface/IBodyMeasurement";
import type {ProgressPhoto} from "./weekly-track-view";
import GraphDataChart,{measures} from "./AdminProgressWeeklyChart";

type Metric=keyof typeof measures;
const fmt=(n?:number|null,unit="")=>n==null?"—":Number(n).toLocaleString("en-US",{maximumFractionDigits:1})+unit;
const change=(a?:number,b?:number)=>a==null||b==null?"—":(a>b?"+":"")+fmt(a-b);
const label=(s?:string)=>moment(s,"DD-MM-YYYY").format("D MMM YY");

export function ReviewPanel({rows,data,id,asOf,goal,refresh}:{
  rows:IBodyMeasurement[];data?:Snapshot;id:number;asOf:string;goal?:string;refresh:()=>void
}){
  const [metric,setMetric]=useState<Metric>("Weight");
  const chart=useRef<HTMLDivElement>(null);
  const first=rows[0],prev=rows.at(-2),now=rows.at(-1);
  const profile=data?.profiles.find(p=>p.IdUser===id);
  const target=Number(profile?.target)||undefined;
  const pct=progress(first?.Weight,now?.Weight,target);
  const goals=dashboardTargets(profile?.targets,{STEPS:0,SLEEP:0,WATER:0});
  const curr=data&&summarizeWeek(data,id,asOf);
  const prior=data&&summarizeWeek(data,id,moment(asOf).subtract(7,"days").format("YYYY-MM-DD"));
  const insights:string[]=[];
  if(curr && prior){
    if(curr.diet!=null && prior.diet!=null && curr.diet!==prior.diet)
      insights.push("Diet rating "+(curr.diet>prior.diet?"rose":"fell")+" by "+Math.abs(curr.diet-prior.diet)+" percentage points.");
    if(curr.sleep!=null && goals.sleep && curr.sleep<goals.sleep)
      insights.push("Sleep averaged "+fmt(goals.sleep-curr.sleep," h below target."));
    if(curr.scheduled>curr.done) insights.push((curr.scheduled-curr.done)+" of "+curr.scheduled+" workouts still marked incomplete.");
    if(curr.complete<7) insights.push(curr.complete+" of 7 daily check-ins complete.");
  }
  if(now?.Weight!=null && prev?.Weight!=null && now?.Waist!=null && prev?.Waist!=null && Math.abs(now.Weight-prev.Weight)<0.2 && prev.Waist>now.Waist)
    insights.push("Weight stayed within 0.2 kg while waist decreased "+fmt(prev.Waist-now.Waist," cm."));
  const range=(offset:number)=>moment(asOf).subtract(offset+6,"days").format("D MMM")+" – "+moment(asOf).subtract(offset,"days").format("D MMM");
  const values=(w:ReturnType<typeof summarizeWeek>)=>[fmt(w.diet,"%"),w.scheduled?w.done+" / "+w.scheduled:"—",fmt(w.workout," / 5"),fmt(w.steps==null?null:Math.round(w.steps)),fmt(w.water," L"),fmt(w.sleep," h"),w.complete+" / 7"];
  const notes=curr?.days.filter(d=>d.Notes?.trim());
  return <>
    {now?<section className="wr-hero">
      <div><b>{goal||"Weight progress"}</b><span>{rows.length} check-in{rows.length===1?"":"s"} since {label(first.DateRange)}</span></div>
      <div className="wr-kpis">
        {(["Weight","Waist","BodyFat"] as const).map(k=><div key={k}>{measures[k]}<strong>{fmt(now[k])}</strong>
          <small>{change(now[k],prev?.[k])} vs previous</small></div>)}
        <div>Total change<strong>{rows.length>1?change(now.Weight,first.Weight):"—"}</strong><small>kg since start</small></div>
      </div>
      {target && <><div><span>Start {fmt(first.Weight," kg")}</span><b>{pct!=null?pct+"% of goal":first.Weight===target?"Maintain":"—"}</b><span>Goal {target} kg</span></div>
      {pct!=null&&<progress aria-label="Weight goal" value={pct} max={100}/>}</>}
    </section>:<p className="cr-empty">No weekly measurements yet.</p>}
    {!!insights.length&&<section className="wr-insights"><h3>Coach insights</h3>{insights.map(s=><p key={s}>{s}</p>)}</section>}
    <div className="wr-grid">
      <div ref={chart}><GraphDataChart keyName={metric} setKey={setMetric} records={rows} refresh={refresh}/></div>
      {curr&&prior&&<article className="wr-panel"><h3>Weekly adherence</h3>
        <table><thead><tr><th>Daily logs</th><th>{range(7)}</th><th>{range(0)}</th></tr></thead>
        <tbody>{["Diet score","Workouts done","Workout rating","Avg. steps","Avg. water","Avg. sleep","Full check-ins"].map((item,i)=>{
          const g=[0,0,0,goals.steps,goals.water,goals.sleep][i];
          return <tr key={item}><td>{item}{!!g&&<small>Target {fmt(g)}</small>}</td><td>{values(prior)[i]}</td><td>{values(curr)[i]}</td></tr>
        })}</tbody></table>
        <small>Past 7 full days vs prior 7. Averages use logged values. Diet score = average rating ÷ 5. Workouts use scheduled sessions.</small>
      </article>}
    </div>
    {now&&<article className="wr-panel"><h3>Measurements</h3><small>Select a row to chart its history.</small>
      <table><thead><tr><th>Metric</th><th>Start</th><th>Previous</th><th>Latest</th><th>Change</th></tr></thead>
      <tbody>{(Object.keys(measures) as Metric[]).map(k=><tr key={k} className={metric===k?"wr-active":""}
        onClick={()=>{setMetric(k);chart.current?.scrollIntoView({block:"center"})}}>
        <td><button aria-pressed={metric===k}><ChartNoAxesCombined size={14}/>{measures[k]}</button></td>
        <td>{fmt(first[k])}</td><td>{fmt(prev?.[k])}</td><td>{fmt(now[k])}</td>
        <td data-trend={k==="Weight"?direction(prev?.Weight,now.Weight,target):""}>{change(now[k],prev?.[k])}</td>
      </tr>)}</tbody></table>
      <small>Change since {prev?label(prev.DateRange):"previous check-in"} · Latest {label(now.DateRange)}</small>
    </article>}
    {!!notes?.length&&<article className="wr-panel"><h3>Client notes</h3>{notes.map(d=><p key={d.Day}><small>{label(d.Day)}</small>{d.Notes}</p>)}</article>}
  </>;
}

export function ReviewActions({id,name,reviewed,mark,next,busy}:{
  id:number;name:string;reviewed:boolean;mark?:()=>void;next?:()=>void;busy:boolean
}){
  const [chat,setChat]=useState(false);
  const navigate=useNavigate();
  const go=(url:string)=>navigate(url,{state:{selectedUserID:id}});
  return <>
    <div className="wr-actions"><div>
      <button onClick={()=>go(RENDER_URL.ADMIN_MEAL_PLAN)}><Utensils/>Diet</button>
      <button onClick={()=>go(RENDER_URL.ADMIN_WORKOUT_PLAN)}><Dumbbell/>Workout</button>
      <button onClick={()=>setChat(true)}><MessageCircle/>Message</button>
      {reviewed&&next?<button onClick={next}>Next pending<ArrowRight/></button>:
        <button disabled={!mark||busy||reviewed} title="Review and notify client" onClick={mark}><CheckCheck/>{reviewed?"Reviewed":busy?"Saving…":mark?"Review & notify":"No update"}</button>}
    </div></div>
    <Dialog open={chat} onOpenChange={setChat}><DialogContent className="rs-sheet rs-chat" aria-describedby={undefined}>
      <DialogTitle className="sr-only">Message {name}</DialogTitle>
      <ThreadView client={{IdUser:id,FirstName:name}} onBack={()=>setChat(false)}/>
    </DialogContent></Dialog>
  </>
}

export function PhotoPair({photos,open}:{photos:ProgressPhoto[];open:(photo:ProgressPhoto)=>void}){
  const dates=[...new Set(photos.map(p=>p.date).filter((d):d is string=>!!d))]
    .sort((a,b)=>moment(a,"DD-MM-YYYY").diff(moment(b,"DD-MM-YYYY")));
  const [left,setLeft]=useState(dates.at(-2)??dates[0]);
  const [right,setRight]=useState(dates.at(-1)!);
  const [angle,setAngle]=useState("front");
  const [manual,setManual]=useState(["",""]);
  const [zoom,setZoom]=useState(1);
  const dialog=useRef<HTMLDialogElement>(null);
  if(!dates.length)return <p>No photos yet.</p>;
  const pair=(large:boolean)=><div className="wr-photos">{[left,right].map((date,i)=>{
    const files=photos.filter(p=>p.date===date);
    const tagged=files.find(p=>new RegExp("(^|[-_/])"+angle+"[-_.]","i").test(p.imageUrl??""));
    const chosen=manual[i]||tagged?.imageUrl||(!files.some(p=>/[-_/](front|side|back)[-_.]/i.test(p.imageUrl??""))?files[["front","side","back"].indexOf(angle)]?.imageUrl:"");
    return <div key={i}>
      <select aria-label={i?"Second photo date":"First photo date"} value={date} onChange={e=>{(i?setRight:setLeft)(e.target.value);setManual(["",""])}}>
        {dates.map(d=><option key={d} value={d}>{label(d)}</option>)}
      </select>
      <div>{chosen?large?<img style={{width:zoom*100+"%",height:zoom===1?"100%":"auto"}} src={chosen} alt={"Check-in "+date}/>:
        <button className="wr-single" onClick={()=>open(files.find(f=>f.imageUrl===chosen)!)}><img src={chosen} alt={"View photo from "+date}/></button>:<p>No matching photo</p>}</div>
      <select aria-label={"Match photo "+(i+1)} value={chosen||""} onChange={e=>setManual(manual.map((v,j)=>i===j?e.target.value:v))}>
        <option value="">Choose photo</option>{files.map((f,j)=><option key={f.id} value={f.imageUrl}>Photo {j+1}</option>)}
      </select>
    </div>
  })}</div>;
  const controls=<div className="wr-angles">{["front","side","back"].map(a=><button key={a} aria-pressed={angle===a} onClick={()=>{setManual(["",""]);setAngle(a)}}>{a}</button>)}</div>;
  return <div className="wr-pair">
    {controls}{pair(false)}
    <small>Untagged photos follow upload order. Adjust each selection to match angles.</small>
    <div className="wr-angles"><button onClick={()=>{setLeft(dates[0]);setRight(dates.at(-1)!);setManual(["",""])}}>Start vs latest</button>
    <button onClick={()=>dialog.current?.showModal()}>Fullscreen</button></div>
    <dialog aria-label="Compare photos" ref={dialog}><button onClick={()=>dialog.current?.close()}>Close</button>
      {controls}{pair(true)}<label>Zoom <input type="range" min="1" max="3" step=".1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label>
    </dialog>
  </div>
}
