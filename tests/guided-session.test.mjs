import test from "node:test";
import assert from "node:assert/strict";
import { compatibleHistory, stats, workingSets } from "../src/lib/workout/session.ts";

const row = { LogDate:"31-12-2025", WeightUsed:"42.50", RepsCompleted:"8", WeightUnit:"kg" };

test("previous values exclude later sessions and incompatible units", () => {
  const rows = [row, {...row, WeightUnit:"lbs"}, {...row, LogDate:"01-01-2026"}, {...row, LogDate:"02-01-2026"}];
  assert.deepEqual(compatibleHistory(rows, "01-01-2026", "kg"), [row]);
});

test("working totals exclude special sets and handle decimal strings", () => {
  const rows = [row, {...row, Notes:"[Warm-up]"}, {...row, Notes:"[Drop]"}, {...row, Notes:"slow tempo"}];
  assert.deepEqual(stats(workingSets(rows)), {weight:42.5, maxReps:8, reps:16, volume:680});
});

test("bodyweight records use best set reps", () => {
  assert.deepEqual(stats([{RepsCompleted:12},{RepsCompleted:10}]), {weight:0,maxReps:12,reps:22,volume:0});
});
