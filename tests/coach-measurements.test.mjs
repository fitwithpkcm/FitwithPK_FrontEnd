import test from "node:test";
import assert from "node:assert/strict";
import { chronologicalMeasurements } from "../src/lib/coachMeasurements.ts";

test("weekly reviews pick the most recent date and latest revision, regardless of insert order",()=>{
  const rows=chronologicalMeasurements([
    {DateRange:"01-01-2027",IdWeeklyStats:8,Weight:70},
    {DateRange:"25-12-2026",IdWeeklyStats:9,Weight:71.4},
    {DateRange:"01-01-2027",IdWeeklyStats:7,Weight:80},
    {DateRange:"bad date",Weight:100}
  ]);
  assert.equal(rows.length,2);
  assert.equal(rows[1].Weight,70);
  assert.equal(rows[1].WeightDifference,-1.4);
  assert.equal(rows[1].BodyFatDifference,undefined);
});
