import type { IMealPlan, IMealFoodItem } from "../interface/IMealPlan";
import type { NutritionTarget } from "./nutrition";

type Target = Pick<NutritionTarget,"calories"|"proteinPct"|"carbsPct"|"fatPct">;
const valid = (n:unknown) => n != null && n !== "" && Number.isFinite(Number(n)) && Number(n)>=0;
export const hasCalories = (food:IMealFoodItem) =>
  food.Unit?.trim().toLowerCase()==="g" && valid(food.CaloriesPer100g) && valid(food.PlannedQty) && Number(food.PlannedQty)>0;
export const hasMacros = (food:IMealFoodItem) =>
  [food.ProteinPer100g,food.CarbsPer100g,food.FatPer100g].every(valid);
const roundQty = (n:number) => Math.max(.01,Math.round(n*100)/100);

// Keep total energy fixed. Project each gradient step onto a weighted mean
// of one, limiting how far individual foods move from proportional scaling.
function fitRatios(weights:number[], profiles:number[][], goal:number[]) {
  let ratios=weights.map(()=>1);
  const step=1/Math.max(1,...profiles.map(row=>row.reduce((sum,n)=>sum+n*n,0)));
  for(let iteration=0;iteration<400;iteration++){
    const error=goal.map((target,k)=>weights.reduce((sum,w,i)=>sum+w*ratios[i]*profiles[i][k],0)-target);
    if(Math.max(...error.map(Math.abs))<0.00005) break;
    const trial=profiles.map((row,i)=>ratios[i]-step*row.reduce((sum,n,k)=>sum+n*error[k],0));
    const clamp=(n:number)=>Math.min(4,Math.max(.1,n));
    let lo=Math.min(...trial)-1, hi=Math.max(...trial)-1;
    for(let j=0;j<36;j++){
      const mid=(lo+hi)/2;
      if(trial.reduce((sum,n,i)=>sum+weights[i]*clamp(n-mid),0)>1) lo=mid;
      else hi=mid;
    }
    const next=trial.map(n=>clamp(n-(lo+hi)/2));
    if(next.every((n,i)=>Math.abs(n-ratios[i])<1e-8)) break;
    ratios=next;
  }
  return ratios;
}

export function fitMealPlan(plan:IMealPlan,target:Target):{plan:IMealPlan;warning?:string} {
  const foods=plan.Meals.flatMap(m=>m.FoodItems);
  const split=[target.proteinPct,target.carbsPct,target.fatPct];
  if(!valid(target.calories)||target.calories<=0||!split.every(valid)||Math.abs(split.reduce((a,n)=>a+Number(n),0)-100)>.001)
    return {plan,warning:"Check the calorie target and macro percentages."};
  const missing=foods.filter(f=>!hasCalories(f));
  if(missing.length) return {plan,warning:"Portions unchanged. Add calories and gram quantities for "+missing.map(f=>f.FoodName).join(", ")+"."};
  const kcal=foods.map(f=>Number(f.CaloriesPer100g)*Number(f.PlannedQty)/100);
  const total=kcal.reduce((a,b)=>a+b,0);
  if(!total) return {plan,warning:"Add foods with calorie information to adjust portions."};
  const complete=foods.every(hasMacros);
  const profiles=foods.map(f=>[Number(f.ProteinPer100g)*4,Number(f.CarbsPer100g)*4,Number(f.FatPer100g)*9]
    .map(n=>Number(f.CaloriesPer100g)>0?n/Number(f.CaloriesPer100g):0));
  const ratios=complete ? fitRatios(kcal.map(n=>n/total),profiles,split.map(n=>n/100)) : foods.map(()=>1);
  let index=0;
  const Meals=plan.Meals.map(m=>({...m,FoodItems:m.FoodItems.map(f=>{
    const i=index++;
    if(!kcal[i]) return f;
    const factor=target.calories/total*ratios[i];
    return {...f,PlannedQty:roundQty(f.PlannedQty*factor),
      Alternatives:f.Alternatives?.map(a=>a.Unit==="g" && Number(a.PlannedQty)>0 ?
        {...a,PlannedQty:roundQty(Number(a.PlannedQty)*factor)} : a)};
  })}));
  return {plan:{...plan,Meals}, warning:complete?undefined:"Calories adjusted proportionally. Some macro values are missing."};
}
