// Run with Node 24 using node tests/daily-insights.mjs
import assert from "node:assert/strict";
import { byDay, feedback, missing, summarize } from "../src/lib/dailyInsights.ts";

const complete = { Steps: 0, Water: 2, Weight: 72, Sleep: 7.5, Diet_Follow: 4, WorkOut_Follow: 3 };
assert.deepEqual(missing(complete), []);
assert.deepEqual(missing({ ...complete, WorkOut_Follow: 0, Diet_Follow: 0 }), ["Diet_Follow", "WorkOut"]);
const history = byDay([
  { Day: "27-12-2026", Steps: 10000 },
  { ...complete, Day: "31-12-2026" },
  { DayDate: "01-01-2027", Water: 2.5, Steps: 2000 },
  { Day: "03-01-2027", Water: 3 },
  { Day: "04-01-2027", Steps: 9000 },
]);
const week = summarize(history, "28-12-2026", 2);
assert.equal(week.complete, 1);
assert.equal(week.logged, 3);
assert.equal(week.waterHits, 3);
assert.deepEqual(week.averages.map(a => a.mean), [1000, 2.5, 7.5, 72, 4, 3]);
assert.equal(summarize(history, "21-12-2026", 2).averages[1].mean, null);
const goals = { steps: 8000, water: 2, sleep: 8 };
assert.match(feedback(history, "01-01-2027", goals).text, /2,000 more steps.*2 days in a row/);
assert.equal(feedback(history, "03-01-2027", goals).text, "Water goal reached.");
console.log("Daily insight checks passed");
