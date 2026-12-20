import test from "node:test";
import assert from "node:assert/strict";
import {summarizeWeek,direction,progress} from "../src/lib/weeklyReview.ts";

test("review windows isolate clients, use newest daily revision and exclude missing scores",()=>{
  const base={IdUser:1,Day:"01-01-2027",IdStats:1,Diet_Follow:1};
  const data={daily:[base,{...base,IdStats:2,Diet_Follow:5,Steps:"0",Weight:60,Water:2,Sleep:8,WorkOut:4},
    {...base,IdUser:2},{...base,Day:"26-12-2026",Diet_Follow:0},{...base,Day:"25-12-2026"}],
    workouts:[{IdUser:1,ScheduledDate:base.Day,Status:"Completed"},{IdUser:1,ScheduledDate:"25-12-2026",Status:"Planned"}]};
  const w=summarizeWeek(data,1,"2027-01-01");
  assert.deepEqual([w.days.length,w.complete,w.steps,w.diet,w.done,w.scheduled],[2,1,0,100,1,1]);
  assert.equal(summarizeWeek(data,1,"2026-12-25").diet,20);
  assert.equal(summarizeWeek(data,2,"2026-12-25").diet,null);
});
test("weight progress supports gain, loss, maintenance and missing targets",()=>{
  assert.equal(progress(55,57,59),50);
  assert.equal(progress(65,59,60),100);
  assert.equal(progress(65,65,65),null);
  assert.equal(direction(65,64,70),"further");
  assert.equal(direction(65,66,70),"closer");
  assert.equal(direction(65,64),"");
});
