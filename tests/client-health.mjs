import assert from "node:assert/strict";
import { bodyMetrics, tenYearRisk, waistHipStatus } from "../src/lib/clientHealth.ts";
assert.equal(waistHipStatus(0.87, "male").status, "Below threshold");
assert.equal(waistHipStatus(0.87, "female").status, "Elevated risk");
assert.equal(waistHipStatus(0.90, "male").status, "At threshold");
assert.equal(waistHipStatus(0.85, "female").status, "At threshold");
assert.equal(waistHipStatus(0.851, "female").display, ">0.85");
assert.equal(waistHipStatus(0.87, "").status, "Unclassified");
assert.equal(waistHipStatus(null, "male").status, "Unavailable");
const m = bodyMetrics(50, "male", 81, 180, 88, 100);
assert.equal(m.bmr, 1690);
assert.equal(m.bmi, 25);
assert.equal(m.category, "Overweight");
assert.equal(m.whr, .88);
assert.equal(m.whtr, 88 / 180);
assert.equal(bodyMetrics(50, "", 81, 180, 88, 100).bmr, null);
assert.equal(bodyMetrics(19, "female", 81, 180, 88, 100).bmi, null);
assert.equal(bodyMetrics(50, "female", 81, 180, 88, 0).whr, null);
const baseline = { age: 50, sex: "male", bmi: 25, sbp: 120, treated: "no", smoking: "no", diabetes: "no", prior: "no" };
assert.ok(Math.abs(tenYearRisk(baseline) - 8.47726763) < 1e-6);
assert.ok(Math.abs(tenYearRisk({...baseline, sex:"female", treated:"yes", smoking:"yes", diabetes:"yes"}) - 20.66231633) < 1e-6);
for (const invalid of [{age:29},{age:75},{prior:"yes"},{prior:""},{sbp:0},{sex:""},{smoking:""},{diabetes:""},{treated:""},{bmi:null}]) {
  assert.equal(tenYearRisk({...baseline, ...invalid}), null);
}
console.log("Health overview calculations passed");
