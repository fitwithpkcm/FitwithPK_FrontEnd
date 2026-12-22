import test from "node:test";
import assert from "node:assert/strict";
import {fitMealPlan} from "../src/lib/fitMealPlan.ts";
const target={calories:2000,proteinPct:30,carbsPct:40,fatPct:30};
const food=(name,qty,p,c,f)=>({FoodName:name,PlannedQty:qty,Unit:"g",CaloriesPer100g:4*p+4*c+9*f,
  ProteinPer100g:p,CarbsPer100g:c,FatPer100g:f});
const plan=(...foods)=>({Notes:"keep",Meals:foods.map(f=>({FoodItems:[f]}))});
const totals=p=>["Calories","Protein","Carbs","Fat"].map(k=>p.Meals.flatMap(m=>m.FoodItems).reduce((sum,f)=>sum+f[k+"Per100g"]*f.PlannedQty/100,0));
test("1000 kcal becomes 2000 with a different 30/40/30 split and independent swaps",()=>{
  const base=plan(food("Protein",200,25,0,0),food("Carb",530,0,25,0),food("Fat",30,0,0,100));
  base.Meals[0].FoodItems[0].Alternatives=[{Unit:"g",PlannedQty:100}];
  const before=structuredClone(base);
  assert.equal(totals(base)[0],1000);
  const result=fitMealPlan(base,target);
  assert.deepEqual(totals(result.plan).map(Math.round),[2000,150,200,67]);
  assert.deepEqual(base,before);
  assert.equal(result.plan.Notes,"keep");
  assert.equal(Math.round(result.plan.Meals[0].FoodItems[0].Alternatives[0].PlannedQty),300);
});
test("matched proportions double, impossible split keeps calories and does not invent foods",()=>{
 const base=plan(food("Mixed",1000,7.5,10,30/9));
 assert.equal(fitMealPlan(base,target).plan.Meals[0].FoodItems[0].PlannedQty,2000);
 assert.deepEqual(totals(fitMealPlan(plan(food("One",100,25,0,0)),target).plan),[2000,500,0,0]);
});
test("incomplete records and invalid targets do not produce invalid portions",()=>{
 const f=food("Test",100,10,15,0);
 for(const patch of [{Unit:"cup"},{CaloriesPer100g:null},{PlannedQty:0}]){
   const base=plan({...f,...patch});
   assert.equal(fitMealPlan(base,target).plan,base);
 }
 const missing=fitMealPlan(plan({...f,FatPer100g:null}),target);
 assert.ok(missing.warning);
 assert.equal(missing.plan.Meals[0].FoodItems[0].PlannedQty,2000);
 assert.ok(fitMealPlan(plan(f),{...target,fatPct:5}).warning);
});
