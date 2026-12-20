import test from "node:test";
import assert from "node:assert/strict";
import { dashboardTargets, previousWeight } from "../src/lib/dashboard.ts";
import { mergeEntries, requireSaved } from "../src/lib/tracking.ts";

const defaults = { STEPS: 10000, WATER: 4, SLEEP: 8 };

test("coach targets accept JSON or objects and fall back per field", () => {
  const targets = { steps: 6500, water: 2.5, sleep: 7 };
  assert.deepEqual(dashboardTargets(targets, defaults), targets);
  assert.deepEqual(dashboardTargets(JSON.stringify(targets), defaults), targets);
  assert.deepEqual(dashboardTargets({ steps: 0, water: "2.5", sleep: -1 }, defaults),
    { steps: 10000, water: 2.5, sleep: 8 });
  assert.equal(dashboardTargets("bad JSON", defaults).water, 4);
});

test("weight comparison ignores missing, current and future values", () => {
  const days = ["75.4", "0", 74, 76].map((Weight, i) => ({ Weight, Day: String(i) }));
  assert.deepEqual(previousWeight(days, "2"), { Weight: 75.4 });
  assert.equal(previousWeight(days, "0"), null);
  assert.equal(previousWeight([], "2"), null);
});

test("multiple edits to a meal leave the latest edit for each date and plan", () => {
  const item = { IdFoodItem: 4, IdMealPlan: 5, LogDate: "12-05-2026", ConsumedQty: 1 };
  const edit = { ...item, ConsumedQty: 2 };
  const tomorrow = { ...item, LogDate: "13-05-2026" };
  const otherPlan = { ...item, IdMealPlan: 6 };
  assert.deepEqual(mergeEntries([item], [edit, tomorrow, otherPlan]), [edit, tomorrow, otherPlan]);
});

test("sets are independent across exercises, workouts and set numbers", () => {
  const set = { IdExercise: 1, IdWorkout: 3, SetNumber: 1, LogDate: "12-05-2026" };
  const updated = { ...set, RepsCompleted: 8 };
  const more = [{ ...set, SetNumber: 2 }, { ...set, IdWorkout: 7 }, { ...set, IdExercise: 2 }];
  assert.deepEqual(mergeEntries([set], [updated, ...more]), [updated, ...more]);
});

test("HTTP success alone does not confirm a write", () => {
  assert.throws(() => requireSaved({ data: { success: false } }));
  assert.throws(() => requireSaved({ data: {} }));
  const saved = { data: { success: true } };
  assert.equal(requireSaved(saved), saved);
});

import { clockTime, sleepMinutes, sleepSummary } from "../src/lib/sleep.ts";

test("sleep uses wake day and supports same-day and overnight ranges", () => {
  assert.equal(sleepMinutes("23:15", "06:45"), 450);
  assert.equal(sleepMinutes("01:00", "09:00"), 480);
  assert.equal(sleepMinutes("23:59", "00:00"), 1);
  assert.equal(sleepMinutes("07:00", "07:00"), 0);
  assert.ok(Number.isNaN(sleepMinutes("", "08:00")));
  assert.equal(clockTime(1430 + 15), "00:05");
});

test("sleep history handles optional ratings and older duration-only entries", () => {
  assert.equal(sleepSummary({ bedtime: "23:00", wakeTime: "07:00", quality: 4 }), "23:00 – 07:00 · Good");
  assert.equal(sleepSummary({ quality: 5 }), "Excellent");
  assert.equal(sleepSummary(null), "");
});

import { trackerWeek } from "../src/lib/checkinSummary.ts";

test("tracker distinguishes partial and future days and carries streaks across Mondays", () => {
  const full = { Steps: 1200, Water: 2, Weight: 75, Sleep: 8, WorkOut_Follow: 4, Diet_Follow: 3 };
  const rows = ["31-12-2023","01-01-2024","03-01-2024"].map(Day => ({ ...full, Day }));
  rows.push({ DayDate: "02-01-2024", Steps: 500 });
  const today = new Date(2024, 0, 2);
  const week = trackerWeek(rows, today, today);
  assert.equal(week.count, 1);
  assert.equal(week.streak, 2);
  assert.deepEqual(week.days.map(d => d.status), ["Complete","Partial", ...Array(5).fill("Future")]);
  const prior = trackerWeek(rows, new Date(2023, 11, 31), today);
  assert.equal(prior.days[0].status, "Not logged");
  assert.equal(prior.days[6].status, "Complete");
  assert.equal(trackerWeek([], today, today).streak, 0);
});

import { previousWeek, weeklyDraft } from "../src/lib/weeklyDraft.ts";

test("weekly copy chooses the latest measurement in the previous calendar week", () => {
  const selected = new Date(2026, 0, 7);
  const rows = [
    { DateRange: "06-01-2026", Weight: 70 },
    { DateRange: "30-12-2025", Weight: 72 },
    { DateRange: "04-01-2026", Weight: 71, Waist: 80, FileName: ["photo.jpg"] },
  ];
  const copy = previousWeek(rows, selected);
  assert.equal(copy.source, rows[2]);
  assert.equal(copy.isPreviousWeek, true);
  const draft = { ...weeklyDraft(), Neck: "37", Weight: "73" };
  assert.deepEqual(weeklyDraft(copy.source, draft), { ...draft, Weight: "71", Waist: "80" });
  assert.equal(draft.Weight, "73");
});

test("weekly copy labels older records and excludes empty, current and future weeks", () => {
  const selected = new Date(2026, 0, 7);
  const rows = [{ DateRange: "04-01-2026" }, { DateRange: "05-01-2026", Weight: 72 },
    { DateRange: "20-01-2026", Weight: 71 }];
  assert.equal(previousWeek(rows, selected), undefined);
  assert.equal(previousWeek([...rows, { DateRange: "23-12-2025", Weight: 77 }], selected).isPreviousWeek, false);
});

import { distinctAlternatives } from "../src/lib/nutriSwap.ts";
test("NutriSwap removes the original ingredient and keeps the best ranked preparation", () => {
  const foods = ["Chicken breast (grilled)", "Tuna (in water)", "Baked potato", "Potato (boiled)", "Egg Whites"].map(name => ({name}));
  assert.deepEqual(distinctAlternatives("Chicken Breast", foods), [foods[1], foods[2], foods[4]]);
  assert.deepEqual(distinctAlternatives("Idli (100g)", [{name:"Idli"}, {name:"Dosa"}]), [{name:"Dosa"}]);
});
