import moment from "moment";
import type { IDailyStats } from "../interface/IDailyUpdates";

export type Goals = { steps: number; water: number; sleep: number };
export const wire = "DD-MM-YYYY";
export const fields = ["Steps", "Water", "Sleep", "Weight", "Diet_Follow", "WorkOut"] as const;
type Field = typeof fields[number];
export const labels = {
  Steps: "Steps", Water: "Water", Sleep: "Sleep", Weight: "Weight",
  Diet_Follow: "Diet rating", WorkOut: "Workout rating",
};

export function reading(row: IDailyStats | undefined, field: Field) {
  const raw = field === "WorkOut" ? row?.WorkOut ?? row?.WorkOut_Follow : row?.[field];
  if (raw == null || !String(raw).trim() || !Number.isFinite(Number(raw))) return null;
  if (["Diet_Follow", "WorkOut", "Weight"].includes(field) && Number(raw) <= 0) return null;
  return Number(raw);
}

export const missing = (row?: IDailyStats) => fields.filter(field => reading(row, field) == null);
export const byDay = (rows: IDailyStats[]) => new Map(rows.map(row => [row.DayDate || row.Day, row]));
type History = ReturnType<typeof byDay>;

export function feedback(history: History, key: string, goals: Goals) {
  const row = history.get(key);
  const date = moment(key, wire);
  const yesterday = history.get(date.clone().subtract(1, "day").format(wire));
  const steps = reading(row, "Steps");
  const prior = reading(yesterday, "Steps");
  const lines: string[] = [];
  if (steps !== null && prior !== null && steps > prior) {
    lines.push((steps - prior).toLocaleString("en-US") + " more steps than the day before.");
  }
  for (const [field, goal] of [["Water", goals.water], ["Sleep", goals.sleep], ["Steps", goals.steps]] as const) {
    let count = 0;
    const cursor = date.clone();
    while (goal > 0 && (reading(history.get(cursor.format(wire)), field) ?? -1) >= goal) {
      count++;
      cursor.subtract(1, "day");
    }
    if (count) lines.push(field + " goal reached" + (count > 1 ? " for " + count + " days in a row." : "."));
  }
  if (!lines.length && steps !== null && steps < goals.steps)
    lines.push((goals.steps - steps).toLocaleString("en-US") + " steps to your goal of " + goals.steps.toLocaleString("en-US") + ".");
  if (!lines.length && reading(row, "Sleep") !== null && reading(yesterday, "Sleep") !== null) {
    const minutes = Math.round((Number(row?.Sleep) - Number(yesterday?.Sleep)) * 60);
    if (minutes) lines.push(Math.abs(minutes) + " minutes " + (minutes > 0 ? "more" : "less") + " sleep than the previous night.");
  }
  const remaining = missing(row);
  return { remaining, text: lines.slice(0, 2).join(" ") ||
    (remaining.length === 6 ? "Start with weight and sleep. You can add the rest later."
      : remaining.length ? (6 - remaining.length) + " of 6 fields logged. Pick up where you left off."
      : "All six fields logged. Your weekly comparison is up to date.") };
}

export function summarize(history: History, monday: string, waterGoal: number) {
  const days = Array.from({ length: 7 }, (_, index) =>
    history.get(moment(monday, wire).add(index, "days").format(wire)));
  const averages = fields.map(field => {
    const values = days.map(row => reading(row, field)).filter((v): v is number => v !== null);
    return { field, count: values.length,
      mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
  });
  return {
    averages,
    logged: days.filter(row => missing(row).length < 6).length,
    complete: days.filter(row => !missing(row).length).length,
    waterHits: days.filter(row => (reading(row, "Water") ?? -1) >= waterGoal).length,
  };
}
