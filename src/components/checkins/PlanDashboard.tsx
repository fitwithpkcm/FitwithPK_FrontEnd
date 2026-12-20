import React from "react";
import { Check, ChevronDown, Coffee, Moon, Sun, Apple } from "lucide-react";
import type { IMealPlanWithLogs, MealType } from "../../interface/IMealPlan";
import type { IWorkout, ISetLog } from "../../interface/IWorkout";
import MuscleTargetDiagram from "../workout/MuscleTargetDiagram";
import "./plan-dashboard.css";

const format = (n: number) => Math.round(n).toLocaleString("en-US");
const percent = (n: number, target: number) => target > 0 ? Math.min(100, Math.max(0, Math.round(n / target * 100))) : 0;
type Macros = {kcal:number;protein:number;carbs:number;fat:number};
const macroKeys = [["protein","Protein","#c2ff59"],["carbs","Carbs","#67d7ff"],["fat","Fat","#ffb371"]] as const;

export function MealOverview({plan,eaten,target,children}: {
  plan: IMealPlanWithLogs; eaten: Macros; target?: Macros; children: React.ReactNode;
}) {
  const foods = plan.mealsWithLogs.flatMap(m => m.foodItemsWithLogs);
  const planned = foods.reduce((t,f) => {
    const scale = Number(f.PlannedQty || 0)/100;
    t.kcal += scale*Number(f.CaloriesPer100g || 0);
    t.protein += scale*Number(f.ProteinPer100g || 0);
    t.carbs += scale*Number(f.CarbsPer100g || 0);
    t.fat += scale*Number(f.FatPer100g || 0);
    return t;
  },{kcal:0,protein:0,carbs:0,fat:0});
  const totals = target ?? planned;
  const remaining = Math.round(totals.kcal - eaten.kcal);
  const done = foods.filter(f=>f.isConsumed).length;
  return <section className="plan-hero">
    <div className="plan-line"><h2>{plan.PlanName || "Meal plan"}</h2><span>{done}/{foods.length} foods</span></div>
    <div className="meal-energy">
      <div className="meal-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" stroke="#304145"/>
          <circle cx="60" cy="60" r="52" stroke="#c2ff59" strokeLinecap="round" pathLength="100" strokeDasharray={percent(eaten.kcal,totals.kcal)+" 100"}/>
        </svg>
        <div><strong>{format(eaten.kcal)}</strong><small>kcal eaten</small></div>
      </div>
      <div className="macro-list">
        {macroKeys.map(([key,name,color])=><div key={key}>
          <div className="plan-line"><span>{name}</span><b>{format(eaten[key])} <small>/ {format(totals[key])} g</small></b></div>
          <div className="plan-track"><span style={{background:color,width:percent(eaten[key],totals[key])+"%"}}/></div>
        </div>)}
      </div>
    </div>
    <div className="plan-line energy-foot"><span>{target ? "Daily target" : "Plan total"} · {format(totals.kcal)} kcal</span>
      {totals.kcal>0 && <b>{format(Math.abs(remaining))} {remaining<0 ? "over" : "left"}</b>}</div>
    {children}
  </section>;
}

export function MealLabel({type,count,total,calories,collapsed}: {type: MealType; count:number; total:number; calories:number; collapsed:boolean}) {
  const Icon = {Breakfast:Coffee,Lunch:Sun,Snack:Apple,Dinner:Moon}[type];
  return <><span className="meal-icon"><Icon size={18}/></span>
    <span className="meal-name">{type}<small>{calories ? format(calories)+" kcal planned" : "Planned foods"}</small></span>
    <span className="meal-count">{count===total && <Check size={14}/>} {count}/{total}</span>
    <span className="meal-pct">{percent(count,total)}%</span>
    <ChevronDown size={17} style={{transform:collapsed?"":"rotate(180deg)"}}/></>;
}

export function TrainingOverview({workouts,logs,muscles}: {workouts:IWorkout[];logs:ISetLog[];muscles:string[]}) {
  const exercises = workouts.flatMap(w => w.Exercises);
  const assigned = exercises.reduce((n,ex)=> n+Number(ex.Sets),0);
  const tracked = exercises.map(ex => {
    const numbers = new Set(logs.filter(l=>l.IdExercise===ex.IdExercise && l.SetNumber>0 && l.SetNumber<=ex.Sets).map(l=>l.SetNumber));
    return {ex, count:numbers.size};
  });
  const complete = tracked.reduce((n,item)=>n+item.count,0);
  const next = tracked.find(({ex,count})=> count<ex.Sets);
  const reps = logs.reduce((n,l)=>n+Number(l.RepsCompleted),0);
  const volume = logs.reduce((n,l)=>n+Number(l.WeightUsed || 0)*Number(l.RepsCompleted)*(/^lbs?$/i.test(l.WeightUnit || "") ? 0.45359237 : 1),0);
  return <section className="plan-hero training-overview">
    <div className="training-top">
      <div>
        <small className="plan-eyebrow">{workouts.length===1 ? "Session overview" : workouts.length+" sessions"}</small>
        <h2>{workouts.length===1 ? workouts[0].WorkoutName : "Training overview"}</h2>
        <div className="training-percent">{percent(complete,assigned)}% <small>complete</small></div>
        <div className="plan-track"><span style={{width:percent(complete,assigned)+"%"}}/></div>
        <small>{complete} of {assigned} planned sets</small>
      </div>
      {muscles.length>0 && <div className="training-body"><MuscleTargetDiagram muscleGroups={muscles}/></div>}
    </div>
    {muscles.length>0 && <p className="training-muscles">{muscles.join(" · ")}</p>}
    <div className="training-stats">
      {[[logs.length,"Sets"],[reps,"Reps"],[format(volume),"Volume (kg)"],[tracked.filter(({count,ex})=>count>=ex.Sets).length,"Done"]].map(([value,label])=>
        <div key={label}><b>{value}</b><small>{label}</small></div>)}
    </div>
    {next && <div className="training-next"><span>{complete ? "Up next" : "First exercise"}</span><b>{next.ex.ExerciseName}</b></div>}
  </section>;
}
