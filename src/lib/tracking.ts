import type { IMealLog } from "../interface/IMealPlan";
import type { ISetLog } from "../interface/IWorkout";

export type Entry = IMealLog | ISetLog;

export function entryKey(log: Entry) {
  return "IdFoodItem" in log
    ? [log.LogDate, log.IdMealPlan, log.IdFoodItem].join("/")
    : [log.LogDate, log.IdWorkout, log.IdExercise, log.SetNumber].join("/");
}

export function mergeEntries<T extends Entry>(saved: T[], pending: T[]) {
  const rows = new Map(saved.map(row => [entryKey(row), row]));
  for (const row of pending) rows.set(entryKey(row), row);
  return Array.from(rows.values());
}

export function requireSaved<T extends { data: { success?: boolean } }>(response: T) {
  if (response.data?.success !== true) throw new Error("The server did not save this entry");
  return response;
}
