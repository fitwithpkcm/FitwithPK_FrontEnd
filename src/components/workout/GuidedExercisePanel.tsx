import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, Play, Trophy, Volume2, Vibrate, ArrowRight } from "lucide-react";
import moment from "moment";
import { IExercise, ISetLog } from "../../interface/IWorkout";
import { getSetLogsForExercise } from "../../services/WorkoutService";
import { groupSetsBySession, suggestNextLoad } from "../../lib/workout/progression";
import ExerciseMuscleDiagram from "./ExerciseMuscleDiagram";
import { stats, workingSets, compatibleHistory } from "../../lib/workout/session";

interface Props {
  exercise:IExercise;
  workoutName?:string;
  todaySetLogs:ISetLog[];
  selectedDate:string;
  saving:boolean;
  onCommitSet:(n:number,reps:number,weight:number|undefined,unit:string,notes?:string)=>void;
  onDeleteSet:(log:ISetLog)=>void;
  onOpenVideo:()=>void;
  previous?:()=>void;
  next?:()=>void;
  finish:()=>void;
}

type Draft = {weight:string; reps:string};
export default function GuidedExercisePanel({exercise:ex,workoutName,todaySetLogs:logs,selectedDate,saving,onCommitSet,onDeleteSet,onOpenVideo,previous,next,finish}:Props){
  const unit=ex.WeightUnit??"kg";
  const body=unit==="bodyweight";
  const rest=Number(ex.RestSeconds??90);
  const id = ex.IdExercise!;
  const [extraRows, storeExtras] = useState<Record<number, Record<number,string>>>({});
  const [entries, storeDrafts] = useState<Record<number, Record<number,Draft>>>({});
  const extras = extraRows[id] ?? {};
  const drafts = entries[id] ?? {};
  const setExtras = (rows: Record<number,string>) => storeExtras(all => ({...all,[id]:rows}));
  const setDrafts = (rows: Record<number,Draft>) => storeDrafts(all => ({...all,[id]:rows}));
  const [deadline,setDeadline]=useState(0);
  const [seconds,setSeconds]=useState(0);
  const [sound,setSound]=useState(()=>sessionStorage.getItem("restSound")==="on");
  const [buzz,setBuzz]=useState(()=>sessionStorage.getItem("restBuzz")==="on");
  const audio=useRef<AudioContext|null>(null);
  const submitted=useRef<{id:number;n:number}|null>(null);
  const {data,isLoading}=useQuery({
    queryKey:["set-logs-for-exercise",ex.ExerciseName],
    queryFn:()=>getSetLogsForExercise({ExerciseName:ex.ExerciseName}),
    enabled:!!ex.ExerciseName, staleTime:60000
  });
  const history=compatibleHistory(Array.isArray(data?.data?.data)?data.data.data:[],selectedDate,unit);
  const norm=(s?:string)=>s?.trim().toLowerCase();
  const scoped=history.some(l=>l.WorkoutName!=null)?history.filter(l=>norm(l.WorkoutName)===norm(workoutName)):history;
  const last=groupSetsBySession(scoped,ex)[0];
  const suggestion=suggestNextLoad(ex,scoped);
  const before=stats(last?.sets??[]);
  const current=stats(workingSets(logs).filter(l=>(l.WeightUnit??"kg")===unit));
  const best=stats(history);
  const record=body?current.maxReps>best.maxReps:current.weight>best.weight;
  const delta=body?before.reps:before.volume;
  const change=delta?100*((body?current.reps:current.volume)/delta-1):0;
  const logged=(n:number)=>logs.find(l=>Number(l.SetNumber)===n);
  const prior=(n:number)=>last?.sets.find(l=>Number(l.SetNumber)===n);
  const kind=(n:number)=>logged(n)?.Notes?.match(/^\[(Warm-up|Drop)\]/)?.[1]??extras[n];
  const numbers=Array.from(new Set([...Array.from({length:ex.Sets},(_,i)=>i+1),...Object.keys(extras).map(Number),...logs.map(l=>Number(l.SetNumber))]))
    .sort((a,b)=>Number(kind(b)==="Warm-up")-Number(kind(a)==="Warm-up")||a-b);
  const active=numbers.find(n=>!logged(n));
  const values=(n:number):Draft=>{
    if(!logged(n)&&drafts[n])return drafts[n];
    const source=logged(n)??(n===1?suggestion:null)??prior(n)??logged(n-1)??last?.sets.at(-1);
    return {weight:String(Number(source?.WeightUsed??ex.TargetWeight??0)),reps:String(Number(source?.RepsCompleted??ex.TargetReps))};
  };
  const valid=(v:Draft)=>Number.isInteger(+v.reps)&&+v.reps>0&&(body||(v.weight!==""&&Number.isFinite(+v.weight)&&+v.weight>=0));
  const prepareAudio=()=>{
    if(!window.AudioContext)return;
    audio.current??=new AudioContext();
    void audio.current.resume().catch(()=>{});
  };
  useEffect(()=>()=>{void audio.current?.close()},[]);
  useEffect(()=>{
    if(!deadline)return;
    const update=()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setSeconds(left);
      if(left)return;
      setDeadline(0);
      if(buzz) navigator.vibrate?.([180,80,180]);
      const ctx=audio.current;
      if(sound&&ctx){
        const beep=ctx.createOscillator(),gain=ctx.createGain();
        gain.gain.value=.12;
        gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.45);
        beep.connect(gain).connect(ctx.destination);
        beep.start();beep.stop(ctx.currentTime+.46);
      }
    };
    update();
    const id=setInterval(update,250);
    return ()=>clearInterval(id);
  },[deadline,sound,buzz]);
  useEffect(()=>{
    if(submitted.current?.id!==id||!logs.some(l=>l.SetNumber===submitted.current?.n))return;
    submitted.current=null;
    if(rest>0&&(active||next)){
      setSeconds(rest);
      setDeadline(Date.now()+rest*1000);
    }
  },[logs,active,next,rest,id]);
  function commit(n:number){
    const v=values(n);
    if(saving||logged(n)||!valid(v))return;
    if(sound)prepareAudio();
    submitted.current={id,n};
    onCommitSet(n,+v.reps,body?undefined:+v.weight,unit,kind(n)?"["+kind(n)+"]":undefined);
  }
  function add(label:string){
    const n=Math.max(0,...numbers)+1;
    setExtras({...extras,[n]:label});
  }
  const input=(n:number,field:keyof Draft)=>{
    const v=values(n),weight=field==="weight",step=weight?2.5:1;
    const update=(s:string)=>setDrafts({...drafts,[n]:{...v,[field]:s}});
    if(logged(n))return <strong>{v[field]}</strong>;
    return <div className="gs-input">
      <button aria-label={"Decrease "+field+" "+n} onClick={()=>update(String(Math.max(weight?0:1,+v[field]-step)))}>−</button>
      <input type="number" aria-label={"Set "+n+" "+field} inputMode={weight?"decimal":"numeric"} min={weight?0:1} step={weight?"any":1}
        value={v[field]} onFocus={e=>e.target.select()} onChange={e=>update(e.target.value)}/>
      <button aria-label={"Increase "+field+" "+n} onClick={()=>update(String(+v[field]+step))}>+</button>
    </div>;
  };
  return <>
    <main key={id} className="min-h-0 flex-1 overflow-y-auto">
      <div className="gs-content">
        <section className="gs-card">
          <div className="gs-line">
            <div className="flex-1 min-w-0">
              <small>{ex.MuscleGroup??"Training"} {ex.SecondaryMuscles&&" · "+ex.SecondaryMuscles}</small>
              <h2>{ex.ExerciseName}</h2>
              <p>{ex.Sets} sets × {ex.TargetReps} reps {ex.TargetWeight!=null&&!body&&" · "+Number(ex.TargetWeight)+" "+unit} · {rest}s rest</p>
              {ex.VideoUrl&&<button onClick={onOpenVideo}><Play size={14}/> Watch demo</button>}
            </div>
            <div className="gs-anatomy"><ExerciseMuscleDiagram primary={ex.MuscleGroup} secondaryCsv={ex.SecondaryMuscles}/></div>
          </div>
          {ex.Notes&&<p className="gs-note"><b>Coach</b> {ex.Notes}</p>}
        </section>
        <div className="gs-line justify-between"><h3>Set log</h3>
          <span>{isLoading?"Loading history…":last?"Last session · "+moment(last.logDate,"DD-MM-YYYY").format("D MMM"):"No previous session"}</span>
        </div>
        {suggestion&&<p>{suggestion.Why}</p>}
        <section className={"gs-table "+(body?"gs-body":"")}>
          <div className="gs-row"><small>Set</small><small>Previous</small>{!body&&<small>{unit}</small>}<small>Reps</small><Check size={16}/></div>
          {numbers.map(n=>{
            const log=logged(n),old=prior(n);
            return <div key={n} className={"gs-row "+(active===n?"gs-active":"")}>
              <b>{kind(n)||n}</b>
              <span>{old&&!kind(n)?(body?"":Number(old.WeightUsed??0)+" × ")+Number(old.RepsCompleted):"—"}</span>
              {!body&&input(n,"weight")}{input(n,"reps")}
              <button className="gs-check" aria-pressed={!!log} aria-label={(log?"Undo":"Complete")+" set "+n}
                disabled={saving||(!log&&!valid(values(n)))} onClick={()=>log?onDeleteSet(log):commit(n)}><Check size={18}/></button>
            </div>;
          })}
          <div className="gs-add">
            <button onClick={()=>add("")}>+ Set</button><button onClick={()=>add("Warm-up")}>+ Warm-up</button><button onClick={()=>add("Drop")}>+ Drop set</button>
            {Object.keys(extras).some(n=>!logged(+n))&&<button onClick={()=>{
              const n=Math.max(...Object.keys(extras).map(Number).filter(n=>!logged(n)));
              const copy={...extras},pending={...drafts};delete copy[n];delete pending[n];setExtras(copy);setDrafts(pending);
            }}>Remove extra</button>}
          </div>
        </section>
        <div className="gs-line justify-between"><h3>Performance</h3>
          {history.length>0&&<b className="gs-best"><Trophy size={15}/>{record?"New best":"Best"} {body?Math.max(best.maxReps,current.maxReps)+" reps":Math.max(best.weight,current.weight)+" "+unit}</b>}
        </div>
        <section className="gs-stats">
          <div><small>Working sets</small><small>Last</small><small>Today</small></div>
          {!body&&<div><span>Top weight ({unit})</span><span>{last?before.weight:"—"}</span><b>{current.weight}</b></div>}
          <div><span>Total reps</span><span>{last?before.reps:"—"}</span><b>{current.reps}</b></div>
          {!body&&<div><span>Volume ({unit})</span><span>{last?before.volume.toLocaleString():"—"}</span><b>{current.volume.toLocaleString()}</b></div>}
          {delta>0&&current.reps>0&&<p>{body?"Reps":"Volume"} so far · {change>0?"+":""}{change.toFixed(1)}% vs last session</p>}
        </section>
        <div className="gs-alerts">
          <span>Rest alerts</span>
          {typeof AudioContext!=="undefined"&&<button aria-pressed={sound} onClick={()=>{
            if(!sound)prepareAudio();sessionStorage.setItem("restSound",sound?"off":"on");setSound(!sound);
          }}><Volume2 size={16}/> Sound</button>}
          {typeof navigator.vibrate==="function"&&<button aria-pressed={buzz} onClick={()=>{
            sessionStorage.setItem("restBuzz",buzz?"off":"on");setBuzz(!buzz);
          }}><Vibrate size={16}/> Vibrate</button>}
        </div>
      </div>
    </main>
    <footer>
      {deadline>0&&<section className="gs-rest">
        <div><small>Rest</small><strong role="timer">{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</strong></div>
        <button onClick={()=>setDeadline(t=>t-15000)}>−15s</button>
        <button onClick={()=>setDeadline(0)}>Skip</button>
        <button onClick={()=>setDeadline(t=>t+15000)}>+15s</button>
        {active&&<p>Next · {!body&&values(active).weight+" "+unit+" × "}{values(active).reps} reps</p>}
      </section>}
      <div className="gs-line">
        <button aria-label="Previous exercise" disabled={!previous} onClick={previous}><ChevronLeft/></button>
        <button className="gs-action" disabled={saving||!!(active&&!valid(values(active)))} onClick={active?()=>commit(active):next??finish}>
          {saving?"Saving…":active?"Complete "+(kind(active)?.toLowerCase()||"set "+active):next?"Next exercise":"Finish workout"} <ArrowRight size={18}/>
        </button>
      </div>
    </footer>
  </>;
}
